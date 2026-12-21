import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    await requirePlatformAdmin(request);
    const snapshot = await getAdminDb().collection("publicReviews").orderBy("createdAt", "desc").limit(200).get();
    const reviews = snapshot.docs.map(doc => {
      const data = doc.data();
      return { id: doc.id, uid: data.uid || doc.id, displayName: data.displayName || "PostMax customer", email: data.email || "", rating: Number(data.rating) || 0, message: data.message || "", published: data.published === true, moderationStatus: data.moderationStatus || (data.published === true ? "approved" : "pending"), createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null };
    });
    return Response.json({ reviews }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return adminError(error); }
}

export async function PATCH(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const action = body.action;
    if (!id || !["approve", "reject"].includes(action)) return Response.json({ error: "Choose a review and approve or reject it." }, { status: 400 });
    const ref = getAdminDb().collection("publicReviews").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return Response.json({ error: "Review not found." }, { status: 404 });
    const approved = action === "approve";
    await ref.update({ published: approved, moderationStatus: approved ? "approved" : "rejected", moderatedAt: FieldValue.serverTimestamp(), moderatedBy: admin.uid });
    await writeAdminAudit(admin.uid, approved ? "review.approved" : "review.rejected", "review", id);
    return Response.json({ ok: true, published: approved });
  } catch (error) { return adminError(error); }
}

export async function DELETE(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return Response.json({ error: "Review ID is required." }, { status: 400 });
    await getAdminDb().collection("publicReviews").doc(id).delete();
    await writeAdminAudit(admin.uid, "review.deleted", "review", id);
    return Response.json({ ok: true });
  } catch (error) { return adminError(error); }
}
