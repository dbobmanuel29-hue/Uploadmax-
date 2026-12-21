import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ uid: string; workspaceId: string }> }) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const { uid, workspaceId } = await context.params;
    if (!uid || !workspaceId || workspaceId.length > 128) return Response.json({ error: "Invalid account or workspace." }, { status: 400 });
    const db = getAdminDb();
    const workspaceRef = db.collection("workspaces").doc(workspaceId);
    const workspace = await workspaceRef.get();
    if (!workspace.exists) return Response.json({ error: "Workspace not found." }, { status: 404 });
    const data = workspace.data() || {};
    const legacyMember = await workspaceRef.collection("members").doc(uid).get();
    const isOwner = data.ownerId === uid || (!data.ownerId && workspaceId === uid && legacyMember.exists && legacyMember.data()?.status === "active" && legacyMember.data()?.role === "owner");
    if (!isOwner) return Response.json({ error: "This account does not own the selected workspace." }, { status: 409 });
    if (data.status === "deleting") return Response.json({ error: "Workspace deletion is already in progress. Refresh and retry if necessary." }, { status: 409 });
    const workspaceName = String(data.name || "Untitled workspace");
    const membersSnapshot = await workspaceRef.collection("members").get();
    const memberIds = membersSnapshot.docs.map(doc => doc.id);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    await workspaceRef.set({ status: "deleting", deletionStartedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    try {
      for (const memberUid of memberIds) {
        const mediaSnapshot = await db.collection("users").doc(memberUid).collection("media").get();
        for (const mediaDoc of mediaSnapshot.docs) {
          const asset = mediaDoc.data() || {};
          const assetWorkspaceId = typeof asset.workspaceId === "string" ? asset.workspaceId : memberUid;
          if (assetWorkspaceId !== workspaceId) continue;
          const publicId = typeof asset.publicId === "string" ? asset.publicId : "";
          const resourceType = asset.resourceType === "video" ? "video" : asset.resourceType === "image" ? "image" : "";
          if (publicId && resourceType) {
            if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary is not configured. Workspace media was retained.");
            const timestamp = Math.floor(Date.now() / 1000);
            const params = { invalidate: "true", public_id: publicId, timestamp: String(timestamp) };
            const signatureBase = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&");
            const signature = createHash("sha1").update(signatureBase + apiSecret).digest("hex");
            const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, {
              method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams({ ...params, api_key: apiKey, signature }), cache: "no-store",
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !["ok", "not found"].includes(String(result.result || "").toLowerCase())) throw new Error("Cloudinary could not remove all workspace media. Retry deletion to continue.");
          }
          await mediaDoc.ref.delete();
        }
      }
      const tokens = await db.collection("workspaceInvitationTokens").where("workspaceId", "==", workspaceId).get();
      if (!tokens.empty) { const batch = db.batch(); tokens.docs.forEach(doc => batch.delete(doc.ref)); await batch.commit(); }
      for (const memberUid of memberIds) {
        const profileRef = db.collection("users").doc(memberUid);
        const profile = await profileRef.get();
        if (profile.data()?.defaultWorkspaceId === workspaceId) {
          const memberships = await profileRef.collection("workspaceMemberships").where("status", "==", "active").get();
          const next = memberships.docs.find(doc => doc.id !== workspaceId);
          await profileRef.set({ defaultWorkspaceId: next?.id || FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        }
        await profileRef.collection("workspaceMemberships").doc(workspaceId).delete();
      }
      await db.recursiveDelete(workspaceRef);
      await writeAdminAudit(admin.uid, "workspace.deleted_by_admin", "workspace", workspaceId, { ownerUid: uid, workspaceName, memberCount: memberIds.length, reason: "Platform administrator chose workspace deletion instead of ownership transfer." });
      return Response.json({ ok: true, workspaceId, workspaceName, deleted: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      await workspaceRef.set({ status: "active", deletionError: error instanceof Error ? error.message : "Workspace deletion failed.", updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      throw error;
    }
  } catch (error) { return adminError(error); }
}
