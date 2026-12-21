import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured, isPostMaxOwner } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ uid: string }> }) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const { uid } = await context.params;
    if (await isPostMaxOwner(uid)) return Response.json({ error: "The platform-owner account cannot be modified here." }, { status: 403 });
    const body = await request.json();
    if (typeof body.disabled === "boolean") {
      await getAdminAuth().updateUser(uid, { disabled: body.disabled });
      await writeAdminAudit(admin.uid, body.disabled ? "user.suspended" : "user.reactivated", "user", uid, { disabled: body.disabled });
      return Response.json({ ok: true, disabled: body.disabled });
    }
    if (typeof body.displayName === "string") {
      const displayName = body.displayName.trim();
      if (!displayName || displayName.length > 80) return Response.json({ error: "Display name must be between 1 and 80 characters." }, { status: 400 });
      await getAdminAuth().updateUser(uid, { displayName });
      await writeAdminAudit(admin.uid, "user.profile_updated", "user", uid, { displayName });
      return Response.json({ ok: true, displayName });
    }
    return Response.json({ error: "Provide a supported account change." }, { status: 400 });
  } catch (error) { return adminError(error); }
}

export async function DELETE(request: Request, context: { params: Promise<{ uid: string }> }) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const { uid } = await context.params;
    if (uid === admin.uid || await isPostMaxOwner(uid)) return Response.json({ error: "The platform-owner account cannot be deleted." }, { status: 403 });
    const db = getAdminDb();
    // Confirm the Auth account exists before removing any Firestore profile or membership data.
    await getAdminAuth().getUser(uid);
    const owned = await db.collection("workspaces").where("ownerId", "==", uid).limit(1).get();
    const legacy = await db.collection("workspaces").doc(uid).get();
    let ownsLegacy = false;
    if (legacy.exists) {
      const legacyData = legacy.data() || {};
      if (legacyData.ownerId === uid) ownsLegacy = true;
      else if (!legacyData.ownerId) {
        const legacyMember = await legacy.ref.collection("members").doc(uid).get();
        ownsLegacy = legacyMember.exists && legacyMember.data()?.status === "active" && legacyMember.data()?.role === "owner";
      }
    }
    if (!owned.empty || ownsLegacy) return Response.json({ error: "This user still owns a workspace. Transfer ownership or delete the workspace first to avoid orphaning customer data." }, { status: 409 });
    const userRef = db.collection("users").doc(uid);
    // Remove the departing account's membership records from every workspace after
    // confirming it no longer owns any workspace. This prevents orphaned team entries.
    const allWorkspaces = await db.collection("workspaces").get();
    for (const workspace of allWorkspaces.docs) {
      const memberRef = workspace.ref.collection("members").doc(uid);
      const member = await memberRef.get();
      if (member.exists) await memberRef.delete();
    }
    await writeAdminAudit(admin.uid, "user.deleted", "user", uid, { note: "Firebase Auth account, profile data and workspace memberships deleted after ownership checks." });
    await db.recursiveDelete(userRef);
    await db.collection("publicReviews").doc(uid).delete();
    await getAdminAuth().deleteUser(uid);
    return Response.json({ ok: true });
  } catch (error) { return adminError(error); }
}
