import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getWorkspaceMember(db: FirebaseFirestore.Firestore, workspaceId: string, uid: string) {
  return db.collection("workspaces").doc(workspaceId).collection("members").doc(uid).get();
}

export async function PATCH(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
    if (!workspaceId || name.length < 2) return Response.json({ error: "Choose a workspace and enter a name of at least 2 characters." }, { status: 400 });
    const db = getAdminDb();
    const ref = db.collection("workspaces").doc(workspaceId);
    const member = await getWorkspaceMember(db, workspaceId, user.uid);
    if (!member.exists || member.data()?.status !== "active" || member.data()?.role !== "owner") {
      return Response.json({ error: "Only an active workspace owner can rename this workspace." }, { status: 403 });
    }
    await ref.set({ name, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await db.collection("users").doc(user.uid).collection("workspaceMemberships").doc(workspaceId).set({
      workspaceName: name, updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return Response.json({ ok: true, workspace: { id: workspaceId, name } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update workspace settings.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}

export async function DELETE(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const confirmName = typeof body.confirmName === "string" ? body.confirmName.trim() : "";
    if (!workspaceId) return Response.json({ error: "Choose a workspace to delete." }, { status: 400 });

    const db = getAdminDb();
    const workspaceRef = db.collection("workspaces").doc(workspaceId);
    const memberRef = workspaceRef.collection("members").doc(user.uid);
    const [workspaceSnapshot, memberSnapshot] = await Promise.all([workspaceRef.get(), memberRef.get()]);
    if (!workspaceSnapshot.exists) return Response.json({ error: "Workspace not found." }, { status: 404 });
    if (!memberSnapshot.exists || memberSnapshot.data()?.status !== "active" || memberSnapshot.data()?.role !== "owner") {
      return Response.json({ error: "Only an active workspace owner can delete this workspace." }, { status: 403 });
    }
    const workspaceName = String(workspaceSnapshot.data()?.name || "this workspace");
    if (confirmName !== workspaceName) return Response.json({ error: "The confirmation name does not match this workspace." }, { status: 400 });

    const memberships = await db.collection("users").doc(user.uid).collection("workspaceMemberships")
      .where("status", "==", "active").get();
    const legacyRef = db.collection("workspaces").doc(user.uid);
    const legacyMember = await legacyRef.collection("members").doc(user.uid).get();
    const hasUnmirroredLegacyOwnership = legacyMember.exists &&
      legacyMember.data()?.status === "active" &&
      legacyMember.data()?.role === "owner" &&
      !memberships.docs.some(item => item.id === user.uid);
    const ownedCount = memberships.docs.filter(item => item.data().role === "owner").length +
      (hasUnmirroredLegacyOwnership ? 1 : 0);
    if (ownedCount < 2) return Response.json({ error: "You cannot delete your last owned workspace. Create or own another workspace first." }, { status: 409 });

    // Mark first so a retry can safely resume cleanup and the workspace is no longer offered for normal use.
    await workspaceRef.set({ status: "deleting", deletionStartedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });

    const membersSnapshot = await workspaceRef.collection("members").get();
    const memberIds = membersSnapshot.docs.map(doc => doc.id);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    // Media is stored under each uploader's account, tagged with its workspace ID.
    // Clean Cloudinary first; keep the Firestore record if Cloudinary reports a failure.
    for (const uid of memberIds) {
      const mediaRef = db.collection("users").doc(uid).collection("media");
      const mediaSnapshot = await mediaRef.get();
      for (const mediaDoc of mediaSnapshot.docs) {
        const asset = mediaDoc.data() || {};
        const assetWorkspaceId = typeof asset.workspaceId === "string" ? asset.workspaceId : uid;
        if (assetWorkspaceId !== workspaceId) continue;
        const publicId = typeof asset.publicId === "string" ? asset.publicId : "";
        const resourceType = asset.resourceType === "video" ? "video" : asset.resourceType === "image" ? "image" : "";
        if (publicId && resourceType) {
          if (!cloudName || !apiKey || !apiSecret) {
            await workspaceRef.set({ status: "active", deletionError: "Cloudinary credentials are unavailable; media was not removed." }, { merge: true });
            return Response.json({ error: "Cloudinary is not configured, so workspace media could not be safely deleted. The workspace was reactivated; any remaining data was retained." }, { status: 503 });
          }
          const timestamp = Math.floor(Date.now() / 1000);
          const params = { invalidate: "true", public_id: publicId, timestamp: String(timestamp) };
          const signatureBase = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&");
          const signature = createHash("sha1").update(signatureBase + apiSecret).digest("hex");
          const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, {
            method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ ...params, api_key: apiKey, signature }), cache: "no-store",
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !["ok", "not found"].includes(String(result.result || "").toLowerCase())) {
            await workspaceRef.set({ status: "active", deletionError: "Cloudinary could not remove all workspace media." }, { merge: true });
            return Response.json({ error: "Cloudinary could not remove all workspace media. The workspace has been reactivated and its remaining records were retained. Some media may already have been removed; retry deletion to continue." }, { status: 502 });
          }
        }
        await mediaDoc.ref.delete();
      }
    }

    // Revoke invitation lookup tokens, then remove each member's workspace mirror.
    const tokenDocs = await db.collection("workspaceInvitationTokens").where("workspaceId", "==", workspaceId).get();
    const tokenBatch = db.batch();
    tokenDocs.docs.forEach(doc => tokenBatch.delete(doc.ref));
    if (!tokenDocs.empty) await tokenBatch.commit();

    for (const uid of memberIds) {
      const profileRef = db.collection("users").doc(uid);
      const membershipRef = profileRef.collection("workspaceMemberships").doc(workspaceId);
      const profileSnapshot = await profileRef.get();
      if (profileSnapshot.data()?.defaultWorkspaceId === workspaceId) {
        const otherMemberships = await profileRef.collection("workspaceMemberships").where("status", "==", "active").get();
        const next = otherMemberships.docs.find(doc => doc.id !== workspaceId);
        await profileRef.set({
          defaultWorkspaceId: next?.id || FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
      }
      await membershipRef.delete();
    }

    // Current posts, drafts, scheduled content and social-account cards are UI previews;
    // this app version does not persist those as workspace records. Remove the workspace
    // document and all its subcollections (members and invitations) recursively.
    await db.recursiveDelete(workspaceRef);
    return Response.json({ ok: true, deletedWorkspaceId: workspaceId, deletedWorkspaceName: workspaceName }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete workspace.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400, headers: { "Cache-Control": "no-store" } });
  }
}
