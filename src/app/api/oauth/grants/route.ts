import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const snapshot = await getAdminDb().collection("users").doc(user.uid).collection("authorizedApps").get();
    const grants = snapshot.docs.map(doc => {
      const data = doc.data();
      return { clientId: doc.id, name: data.name || "Application", scopes: data.scopes || [], status: data.status || "active", connectedAt: data.connectedAt?.toDate?.()?.toISOString?.() || null };
    }).filter(grant => grant.status === "active");
    return NextResponse.json({ grants });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Authentication required." }, { status: 401 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const clientId = String(body.clientId || "");
    if (!clientId) return NextResponse.json({ error: "clientId is required." }, { status: 400 });
    const db = getAdminDb();
    const grantRef = db.collection("users").doc(user.uid).collection("authorizedApps").doc(clientId);
    const grant = await grantRef.get();
    if (!grant.exists) return NextResponse.json({ error: "Connected application not found." }, { status: 404 });

    const families = await db.collection("oauthTokenFamilies").where("uid", "==", user.uid).get();
    const matching = families.docs.filter(doc => doc.data().clientId === clientId);
    for (let offset = 0; offset < matching.length; offset += 450) {
      const batch = db.batch();
      matching.slice(offset, offset + 450).forEach(doc => batch.set(doc.ref, { active: false, revokedAt: FieldValue.serverTimestamp() }, { merge: true }));
      await batch.commit();
    }
    await grantRef.set({ status: "revoked", revokedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to revoke this application." }, { status: 400 });
  }
}
