import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const snapshot = await getAdminDb().collection("users").doc(user.uid).get();
    return Response.json({ ok: true, profile: snapshot.exists ? snapshot.data() : null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load profile.";
    return Response.json({ error: message }, { status: 401 });
  }
}

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json().catch(() => ({}));
    const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : user.name || "";
    const db = getAdminDb();
    const ref = db.collection("users").doc(user.uid);
    const existing = await ref.get();
    await ref.set({
      uid: user.uid,
      email: user.email || null,
      displayName: displayName || user.name || "",
      photoURL: user.picture || null,
      emailVerified: user.email_verified === true,
      updatedAt: FieldValue.serverTimestamp(),
      ...(existing.exists ? {} : { createdAt: FieldValue.serverTimestamp(), accountStatus: "active", onboardingComplete: false }),
    }, { merge: true });
    return Response.json({ ok: true, uid: user.uid });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create profile.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
