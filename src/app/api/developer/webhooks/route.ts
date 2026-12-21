import { randomBytes } from "node:crypto";
import { resolvePublicWebhookTarget } from "@/lib/developer/webhook-http";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyRequestUser } from "@/lib/firebase/admin";
export const runtime = "nodejs";
const allowedEvents = new Set(["media.created", "application.created", "application.updated", "application.paused", "application.activated", "application.deleted", "api_key.created", "api_key.revoked", "oauth.connected"]);

export async function GET(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const db = getAdminDb();
    const [snapshot, deliveries] = await Promise.all([
      db.collection("developerWebhooks").where("uid", "==", user.uid).get(),
      db.collection("developerWebhookDeliveries").where("uid", "==", user.uid).limit(100).get(),
    ]);
    const recentDeliveries = deliveries.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.()?.toISOString?.() || null })).sort((a,b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return NextResponse.json({ webhooks: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), secret: undefined })), deliveries: recentDeliveries }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Authentication required." }, { status: 401 }); }
}
export async function POST(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const url = String(body.url || "").trim();
    const events = Array.isArray(body.events) ? [...new Set(body.events.filter((event: unknown): event is string => typeof event === "string" && allowedEvents.has(event)))] : [];
    try {
      await resolvePublicWebhookTarget(url);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook destination could not be verified." }, { status: 400 });
    }
    if (!events.length) return NextResponse.json({ error: "Select at least one supported event." }, { status: 400 });
    const existing = await getAdminDb().collection("developerWebhooks").where("uid", "==", user.uid).get();
    if (existing.docs.filter(doc => doc.data().active === true).length >= 10) return NextResponse.json({ error: "You can have up to 10 active webhook endpoints." }, { status: 429 });
    const secret = `pm_whsec_${randomBytes(32).toString("base64url")}`;
    const ref = getAdminDb().collection("developerWebhooks").doc();
    await ref.set({ uid: user.uid, url, events, secret, active: true, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    await getAdminDb().collection("developerAuditLogs").add({ uid: user.uid, action: "webhook.created", targetId: ref.id, createdAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ webhook: { id: ref.id, url, events, active: true }, secret }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook could not be created." }, { status: 400 }); }
}
export async function DELETE(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const ref = getAdminDb().collection("developerWebhooks").doc(String(body.id || ""));
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.uid !== user.uid) return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
    await ref.update({ active: false, deletedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    await getAdminDb().collection("developerAuditLogs").add({ uid: user.uid, action: "webhook.disabled", targetId: ref.id, createdAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ success: true });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook could not be disabled." }, { status: 400 }); }
}
