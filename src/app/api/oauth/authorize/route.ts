import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
const allowedScopes = new Set(["workspace:read", "media:read", "media:write", "media:delete", "media:upload", "content:read", "content:write", "content:delete", "social:publish"]);
function hash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function validRequest(params: URLSearchParams) {
  const clientId = params.get("client_id") || "";
  const redirectUri = params.get("redirect_uri") || "";
  const challenge = params.get("code_challenge") || "";
  const method = params.get("code_challenge_method") || "";
  const scopes = (params.get("scope") || "").split(/\s+/).filter(Boolean);
  if (!clientId || !redirectUri || params.get("response_type") !== "code") return "Missing or unsupported OAuth parameters.";
  if (method !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge)) return "PKCE with S256 is required.";
  if (!scopes.length || scopes.some(scope => !allowedScopes.has(scope))) return "One or more requested scopes are not supported.";
  if ((params.get("state") || "").length > 500) return "State parameter is too long.";
  return null;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const invalid = validRequest(params);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
  const db = getAdminDb();
  const client = await db.collection("oauthClients").doc(params.get("client_id")!).get();
  if (!client.exists || client.data()?.status !== "active") return NextResponse.json({ error: "Unknown or inactive client application." }, { status: 400 });
  const data = client.data()!;
  if (!(data.redirectUris || []).includes(params.get("redirect_uri"))) return NextResponse.json({ error: "This redirect URI is not registered for the application." }, { status: 400 });
  return NextResponse.json({ clientId: client.id, name: data.name || "PostMax application", scopes: (params.get("scope") || "").split(/\s+/).filter(Boolean), redirectUri: params.get("redirect_uri") });
}

export async function POST(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const params = new URLSearchParams();
    for (const key of ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "scope", "state"]) {
      if (body[key] !== undefined && body[key] !== null) params.set(key, String(body[key]));
    }
    const invalid = validRequest(params);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
    const db = getAdminDb();
    const clientRef = db.collection("oauthClients").doc(params.get("client_id")!);
    const client = await clientRef.get();
    if (!client.exists || client.data()?.status !== "active") return NextResponse.json({ error: "Unknown or inactive client application." }, { status: 400 });
    if (!(client.data()?.redirectUris || []).includes(params.get("redirect_uri"))) return NextResponse.json({ error: "This redirect URI is not registered for the application." }, { status: 400 });

    const redirectUri = new URL(params.get("redirect_uri")!);
    const approved = body.approved === true;
    if (!approved) {
      redirectUri.searchParams.set("error", "access_denied");
      redirectUri.searchParams.set("error_description", "The user declined the PostMax connection.");
      if (params.get("state")) redirectUri.searchParams.set("state", params.get("state")!);
      return NextResponse.json({ redirectUrl: redirectUri.toString() });
    }

    const code = `pm_code_${randomBytes(32).toString("base64url")}`;
    await db.collection("oauthAuthorizationCodes").doc(hash(code)).set({
      clientId: client.id,
      uid: user.uid,
      redirectUri: params.get("redirect_uri"),
      codeChallenge: params.get("code_challenge"),
      codeChallengeMethod: "S256",
      scopes: params.get("scope")!.split(/\s+/).filter(Boolean),
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 5 * 60 * 1000),
      used: false,
    });
    const grantRef = db.collection("users").doc(user.uid).collection("authorizedApps").doc(client.id);
    const existingGrant = await grantRef.get();
    const grantStatus = existingGrant.data()?.status === "active" ? "active" : "pending";
    await grantRef.set({
      clientId: client.id,
      name: client.data()?.name || "PostMax application",
      scopes: params.get("scope")!.split(/\s+/).filter(Boolean),
      status: grantStatus,
      updatedAt: FieldValue.serverTimestamp(),
      connectedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    redirectUri.searchParams.set("code", code);
    if (params.get("state")) redirectUri.searchParams.set("state", params.get("state")!);
    return NextResponse.json({ redirectUrl: redirectUri.toString() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Authorization could not be completed." }, { status: 401 });
  }
}
