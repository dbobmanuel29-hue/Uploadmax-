import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ uid: string }> }) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    await requirePlatformAdmin(request);
    const { uid } = await context.params;
    const db = getAdminDb();
    const [owned, legacy] = await Promise.all([
      db.collection("workspaces").where("ownerId", "==", uid).get(),
      db.collection("workspaces").doc(uid).get(),
    ]);
    const refs = new Map<string, FirebaseFirestore.DocumentSnapshot>();
    owned.docs.forEach(doc => refs.set(doc.id, doc));
    if (legacy.exists) {
      const ownerId = legacy.data()?.ownerId;
      const legacyMember = await legacy.ref.collection("members").doc(uid).get();
      if (ownerId === uid || (!ownerId && legacyMember.exists && legacyMember.data()?.status === "active" && legacyMember.data()?.role === "owner")) refs.set(legacy.id, legacy);
    }
    const workspaces = await Promise.all([...refs.values()].map(async workspace => {
      const members = await workspace.ref.collection("members").where("status", "==", "active").get();
      const eligibleMembers = (await Promise.all(members.docs.filter(member => member.id !== uid && member.data()?.role !== "owner").map(async member => {
        try {
          const [profile, authUser] = await Promise.all([
            db.collection("users").doc(member.id).get(),
            getAdminAuth().getUser(member.id),
          ]);
          if (authUser.disabled) return null;
          const data = profile.data() || {};
          return { uid: member.id, displayName: typeof data.displayName === "string" ? data.displayName : authUser.displayName || "", email: typeof data.email === "string" ? data.email : authUser.email || "", role: member.data()?.role || "viewer" };
        } catch { return null; }
      }))).filter((member): member is { uid: string; displayName: string; email: string; role: string } => member !== null);
      return { id: workspace.id, name: String(workspace.data()?.name || "Untitled workspace"), members: eligibleMembers };
    }));
    return Response.json({ workspaces }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return adminError(error); }
}

export async function POST(request: Request, context: { params: Promise<{ uid: string }> }) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const { uid: formerOwnerUid } = await context.params;
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const newOwnerUid = typeof body.newOwnerUid === "string" ? body.newOwnerUid.trim() : "";
    if (!workspaceId || !newOwnerUid || newOwnerUid === formerOwnerUid) return Response.json({ error: "Choose a workspace and a different active member." }, { status: 400 });
    const authUser = await getAdminAuth().getUser(newOwnerUid);
    if (authUser.disabled) return Response.json({ error: "The selected member account is suspended. Reactivate it before transferring ownership." }, { status: 400 });
    const db = getAdminDb();
    const workspaceRef = db.collection("workspaces").doc(workspaceId);
    const oldMemberRef = workspaceRef.collection("members").doc(formerOwnerUid);
    const newMemberRef = workspaceRef.collection("members").doc(newOwnerUid);
    const oldMirrorRef = db.collection("users").doc(formerOwnerUid).collection("workspaceMemberships").doc(workspaceId);
    const newMirrorRef = db.collection("users").doc(newOwnerUid).collection("workspaceMemberships").doc(workspaceId);

    await db.runTransaction(async transaction => {
      const [workspace, oldMember, newMember] = await Promise.all([
        transaction.get(workspaceRef), transaction.get(oldMemberRef), transaction.get(newMemberRef),
      ]);
      if (!workspace.exists || workspace.data()?.status === "deleting") throw new Error("Workspace not found or currently being deleted.");
      if (workspace.data()?.ownerId !== formerOwnerUid && !(workspaceId === formerOwnerUid && !workspace.data()?.ownerId)) {
        throw new Error("The selected user is no longer the recorded workspace owner.");
      }
      if (!oldMember.exists || oldMember.data()?.status !== "active" || oldMember.data()?.role !== "owner") {
        throw new Error("The former owner is not an active owner of this workspace.");
      }
      if (!newMember.exists || newMember.data()?.status !== "active" || newMember.data()?.role === "owner") {
        throw new Error("The new owner must be an existing active workspace member.");
      }
      transaction.update(workspaceRef, { ownerId: newOwnerUid, updatedAt: FieldValue.serverTimestamp() });
      transaction.update(oldMemberRef, { role: "admin", updatedAt: FieldValue.serverTimestamp() });
      transaction.update(newMemberRef, { role: "owner", updatedAt: FieldValue.serverTimestamp() });
      transaction.set(oldMirrorRef, { role: "admin", status: "active", workspaceId, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      transaction.set(newMirrorRef, { role: "owner", status: "active", workspaceId, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      transaction.set(db.collection("users").doc(newOwnerUid), { defaultWorkspaceId: workspaceId, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    });
    await writeAdminAudit(admin.uid, "workspace.ownership.transferred", "workspace", workspaceId, { fromUid: formerOwnerUid, toUid: newOwnerUid });
    return Response.json({ ok: true, workspaceId, formerOwnerUid, newOwnerUid });
  } catch (error) { return adminError(error); }
}
