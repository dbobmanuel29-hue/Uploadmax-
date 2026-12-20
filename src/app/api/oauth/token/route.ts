import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";
function hash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function errorResponse(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}
function issueTokens() {
  return {
    access: `pm_at_${randomBytes(32).toString("base64url")}`,
    refresh: `pm_rt_${randomBytes(40).toString("base64url")}`,
    familyId: randomBytes(18).toString("base64url"),
  };
}
async function storeTokens(db: FirebaseFirestore.Firestore, uid: string, clientId: string, scopes: string[], tokens: ReturnType<typeof issueTokens>, familyId?: string) {
  const family = familyId || tokens.familyId;
  const accessExpires = Date.now() + 60 * 60 * 1000;
  const refreshExpires = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const batch = db.batch();
  batch.set(db.collection("oauthTokenFamilies").doc(family), { uid, clientId, active: true, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  batch.set(db.collection("oauthAccessTokens").doc(hash(tokens.access)), {
    uid, clientId, scopes, familyId: family, active: true,
    createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(accessExpires),
  });
  batch.set(db.collection("oauthRefreshTokens").doc(hash(tokens.refresh)), {
    uid, clientId, scopes, familyId: family, active: true,
    createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(refreshExpires),
  });
  await batch.commit();
  return { access_token: tokens.access, token_type: "Bearer", expires_in: 3600, refresh_token: tokens.refresh, scope: scopes.join(" ") };
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/x-www-form-urlencoded")) return errorResponse("Send token requests as application/x-www-form-urlencoded.");
  const form = new URLSearchParams(await request.text());
  const grantType = form.get("grant_type") || "";
  const clientId = form.get("client_id") || "";
  if (!clientId) return errorResponse("client_id is required.");
  const db = getAdminDb();
  const client = await db.collection("oauthClients").doc(clientId).get();
  if (!client.exists || client.data()?.status !== "active") return errorResponse("Unknown or inactive client.");

  if (grantType === "authorization_code") {
    const code = form.get("code") || "";
    const redirectUri = form.get("redirect_uri") || "";
    const verifier = form.get("code_verifier") || "";
    if (!code.startsWith("pm_code_") || verifier.length < 43 || verifier.length > 128 || !/^[A-Za-z0-9._~-]+$/.test(verifier)) return errorResponse("Invalid authorization code or PKCE verifier.");
    const codeRef = db.collection("oauthAuthorizationCodes").doc(hash(code));
    const accessTokens = issueTokens();
    let identity: { uid: string; scopes: string[] } | null = null;
    try {
      await db.runTransaction(async transaction => {
        const snapshot = await transaction.get(codeRef);
        const data = snapshot.data();
        if (!snapshot.exists || !data || data.used || data.clientId !== clientId || data.redirectUri !== redirectUri || data.expiresAt.toMillis() <= Date.now()) throw new Error("invalid_grant");
        const challenge = createHash("sha256").update(verifier).digest("base64url");
        if (challenge !== data.codeChallenge) throw new Error("invalid_grant");
        identity = { uid: data.uid, scopes: data.scopes || [] };
        transaction.update(codeRef, { used: true, usedAt: FieldValue.serverTimestamp() });
      });
    } catch { return errorResponse("Authorization code is invalid, expired or already used."); }
    if (!identity) return errorResponse("Authorization code could not be verified.");
    return NextResponse.json(await storeTokens(db, identity.uid, clientId, identity.scopes, accessTokens), { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
  }

  if (grantType === "refresh_token") {
    const refresh = form.get("refresh_token") || "";
    if (!refresh.startsWith("pm_rt_")) return errorResponse("Invalid refresh token.");
    const refreshRef = db.collection("oauthRefreshTokens").doc(hash(refresh));
    const replacement = issueTokens();
    let identity: { uid: string; scopes: string[]; familyId: string } | null = null;
    try {
      await db.runTransaction(async transaction => {
        const snapshot = await transaction.get(refreshRef);
        const data = snapshot.data();
        if (!snapshot.exists || !data || !data.active || data.clientId !== clientId || data.expiresAt.toMillis() <= Date.now()) throw new Error("invalid_grant");
        const familyRef = db.collection("oauthTokenFamilies").doc(data.familyId);
        const family = await transaction.get(familyRef);
        if (!family.exists || family.data()?.active !== true) throw new Error("invalid_grant");
        identity = { uid: data.uid, scopes: data.scopes || [], familyId: data.familyId };
        transaction.update(refreshRef, { active: false, rotatedAt: FieldValue.serverTimestamp() });
      });
    } catch { return errorResponse("Refresh token is invalid, expired, revoked or already used."); }
    if (!identity) return errorResponse("Refresh token could not be verified.");
    const result = await storeTokens(db, identity.uid, clientId, identity.scopes, replacement, identity.familyId);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
  }

  return errorResponse("Unsupported grant_type. Use authorization_code or refresh_token.");
}
