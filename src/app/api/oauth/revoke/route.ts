import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";
function hash(value: string) { return createHash("sha256").update(value).digest("hex"); }

export async function POST(request: Request) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/x-www-form-urlencoded")) return NextResponse.json({ error: "Use application/x-www-form-urlencoded." }, { status: 400 });
  const form = new URLSearchParams(await request.text());
  const token = form.get("token") || "";
  const clientId = form.get("client_id") || "";
  if (!token || !clientId) return new NextResponse(null, { status: 200, headers: { "Cache-Control": "no-store" } });
  const db = getAdminDb();
  const collection = token.startsWith("pm_rt_") ? "oauthRefreshTokens" : token.startsWith("pm_at_") ? "oauthAccessTokens" : "";
  if (!collection) return new NextResponse(null, { status: 200, headers: { "Cache-Control": "no-store" } });
  const ref = db.collection(collection).doc(hash(token));
  const doc = await ref.get();
  if (doc.exists && doc.data()?.clientId === clientId) {
    const familyId = doc.data()?.familyId;
    if (familyId) {
      const familyRef = db.collection("oauthTokenFamilies").doc(familyId);
      const family = await familyRef.get();
      const familyData = family.data();
      await familyRef.set({ active: false, revokedAt: FieldValue.serverTimestamp() }, { merge: true });
      if (familyData?.uid && familyData?.clientId) {
        await db.collection("users").doc(String(familyData.uid)).collection("authorizedApps").doc(String(familyData.clientId)).set({ status: "revoked", revokedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      }
    }
    await ref.set({ active: false, revokedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
  return new NextResponse(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}
