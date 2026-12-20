import { FieldValue } from "firebase-admin/firestore";
import { isWorkspaceRole, requireWorkspaceRole, workspaceErrorResponse, type WorkspaceRole } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") || "";
    const context = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor", "viewer"]);
    const snapshot = await context.workspaceRef.collection("members").get();
    const members = await Promise.all(snapshot.docs.map(async memberDoc => {
      const member = memberDoc.data();
      const profile = await context.db.collection("users").doc(memberDoc.id).get();
      const user = profile.data() || {};
      return {
        uid: memberDoc.id,
        displayName: typeof user.displayName === "string" ? user.displayName : "",
        email: typeof user.email === "string" ? user.email : "",
        photoURL: typeof user.photoURL === "string" ? user.photoURL : null,
        role: isWorkspaceRole(member.role) ? member.role : "viewer",
        status: typeof member.status === "string" ? member.status : "inactive",
        joinedAt: member.joinedAt?.toDate?.()?.toISOString?.() ?? null,
      };
    }));
    return Response.json({ ok: true, members }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    const targetUid = typeof body.uid === "string" ? body.uid : "";
    const nextRole = body.role;
    if (!targetUid || !isWorkspaceRole(nextRole)) {
      return Response.json({ error: "A member uid and valid role are required." }, { status: 400 });
    }

    const context = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const targetRef = context.workspaceRef.collection("members").doc(targetUid);
    const targetSnapshot = await targetRef.get();
    if (!targetSnapshot.exists || targetSnapshot.data()?.status !== "active") {
      return Response.json({ error: "Active workspace member not found." }, { status: 404 });
    }

    const currentRole = targetSnapshot.data()?.role as WorkspaceRole;
    if (currentRole === "owner" || nextRole === "owner") {
      return Response.json({ error: "Workspace ownership cannot be changed through role editing." }, { status: 403 });
    }
    if (context.role === "admin" && (currentRole === "admin" || nextRole === "admin")) {
      return Response.json({ error: "Only the workspace owner can change administrator access." }, { status: 403 });
    }

    const membershipRef = context.db.collection("users").doc(targetUid)
      .collection("workspaceMemberships").doc(workspaceId);
    await context.db.runTransaction(async transaction => {
      const [actorSnapshot, fresh] = await Promise.all([
        transaction.get(context.memberRef),
        transaction.get(targetRef),
      ]);
      const actorRole = actorSnapshot.data()?.role;
      const freshRole = fresh.data()?.role;
      if (!actorSnapshot.exists || actorSnapshot.data()?.status !== "active" || !isWorkspaceRole(actorRole) || !["owner", "admin"].includes(actorRole)) {
        throw new Error("Your workspace permissions changed. Refresh and try again.");
      }
      if (!fresh.exists || fresh.data()?.status !== "active" || freshRole === "owner" || !isWorkspaceRole(freshRole)) {
        throw new Error("This member's role changed. Refresh and try again.");
      }
      if (actorRole === "admin" && (freshRole === "admin" || nextRole === "admin")) {
        throw new Error("Only the workspace owner can change administrator access.");
      }
      transaction.update(targetRef, { role: nextRole, updatedAt: FieldValue.serverTimestamp() });
      transaction.set(membershipRef, { role: nextRole, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    });

    return Response.json({ ok: true, uid: targetUid, role: nextRole }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    const targetUid = typeof body.uid === "string" ? body.uid : "";
    if (!targetUid) return Response.json({ error: "A member uid is required." }, { status: 400 });

    const context = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const targetRef = context.workspaceRef.collection("members").doc(targetUid);
    const targetSnapshot = await targetRef.get();
    if (!targetSnapshot.exists) return Response.json({ error: "Workspace member not found." }, { status: 404 });
    const targetRole = targetSnapshot.data()?.role as WorkspaceRole;

    if (targetRole === "owner") return Response.json({ error: "The workspace owner cannot be removed." }, { status: 403 });
    if (context.role === "admin" && targetRole === "admin") {
      return Response.json({ error: "Only the workspace owner can remove an administrator." }, { status: 403 });
    }

    const membershipRef = context.db.collection("users").doc(targetUid)
      .collection("workspaceMemberships").doc(workspaceId);
    await context.db.runTransaction(async transaction => {
      const [actorSnapshot, fresh] = await Promise.all([
        transaction.get(context.memberRef),
        transaction.get(targetRef),
      ]);
      const actorRole = actorSnapshot.data()?.role;
      const freshRole = fresh.data()?.role;
      if (!actorSnapshot.exists || actorSnapshot.data()?.status !== "active" || !isWorkspaceRole(actorRole) || !["owner", "admin"].includes(actorRole)) {
        throw new Error("Your workspace permissions changed. Refresh and try again.");
      }
      if (!fresh.exists || fresh.data()?.status !== "active" || freshRole === "owner" || !isWorkspaceRole(freshRole)) {
        throw new Error("This member cannot be removed.");
      }
      if (actorRole === "admin" && freshRole === "admin") throw new Error("Only the workspace owner can remove an administrator.");
      transaction.delete(targetRef);
      transaction.delete(membershipRef);
    });

    return Response.json({ ok: true, removedUid: targetUid }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
