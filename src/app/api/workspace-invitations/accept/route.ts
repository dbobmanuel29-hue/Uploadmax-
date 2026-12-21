import { createHash } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";
import { isWorkspaceRole } from "@/lib/firebase/workspaces";
import { getWorkspaceEntitlement } from "@/lib/firebase/plan-entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  }

  try {
    const user = await verifyRequestUser(request);
    if (user.email_verified !== true || !user.email) {
      return Response.json({ error: "Verify your email address before accepting a workspace invitation." }, { status: 403 });
    }
    const body = await request.json().catch(() => ({}));
    const token = typeof body.token === "string" ? body.token : "";
    if (token.length < 32 || token.length > 256) {
      return Response.json({ error: "This invitation link is invalid or incomplete." }, { status: 400 });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const db = getAdminDb();
    // Resolve the hashed token through a direct document lookup. Collection-group
    // document-ID queries require a full document path and are not suitable here.
    const tokenRef = db.collection("workspaceInvitationTokens").doc(tokenHash);
    const tokenSnapshot = await tokenRef.get();
    if (!tokenSnapshot.exists || tokenSnapshot.data()?.status !== "pending") {
      return Response.json({ error: "This invitation is invalid, expired or already used. Ask the workspace owner for a fresh link." }, { status: 404 });
    }
    const workspaceId = tokenSnapshot.data()?.workspaceId;
    if (typeof workspaceId !== "string" || !workspaceId) return Response.json({ error: "The invitation is not linked to a workspace." }, { status: 400 });
    const workspaceRef = db.collection("workspaces").doc(workspaceId);
    // Invitations do not grant a way around the workspace owner's plan.
    // Check entitlement before creating membership records; all later workspace
    // APIs independently enforce the same entitlement for existing members.
    const entitlement = await getWorkspaceEntitlement(db, workspaceId);
    if (!entitlement.allowed) {
      return Response.json({
        error: "This workspace is currently locked because its owner's subscription does not include it. Ask the workspace owner to upgrade or renew before accepting this invitation.",
        code: "WORKSPACE_LOCKED",
        plan: entitlement.plan,
        limit: entitlement.limit,
      }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    const inviteRef = workspaceRef.collection("invitations").doc(tokenHash);
    const memberRef = workspaceRef.collection("members").doc(user.uid);
    const profileRef = db.collection("users").doc(user.uid);
    const membershipRef = profileRef.collection("workspaceMemberships").doc(workspaceId);

    await db.runTransaction(async transaction => {
      const [tokenState, inviteSnapshot, workspaceSnapshot, memberSnapshot, profileSnapshot] = await Promise.all([
        transaction.get(tokenRef),
        transaction.get(inviteRef),
        transaction.get(workspaceRef),
        transaction.get(memberRef),
        transaction.get(profileRef),
      ]);
      if (!tokenState.exists || tokenState.data()?.status !== "pending" || !inviteSnapshot.exists || !workspaceSnapshot.exists) throw new Error("This invitation is no longer available.");
      const invite = inviteSnapshot.data() || {};
      const expiry = invite.expiresAt as Timestamp | undefined;
      if (invite.status !== "pending" || !expiry || expiry.toMillis() <= Date.now()) {
        throw new Error("This invitation has expired or has already been used.");
      }
      if (typeof invite.email !== "string" || invite.email.toLowerCase() !== user.email!.toLowerCase()) {
        throw new Error("Sign in with the email address this invitation was sent to.");
      }
      if (!isWorkspaceRole(invite.role) || invite.role === "owner") throw new Error("This invitation has an invalid role.");
      if (workspaceSnapshot.data()?.status === "suspended") throw new Error("This workspace is not accepting members.");
      if (memberSnapshot.exists && memberSnapshot.data()?.status === "active") {
        throw new Error("You are already an active member of this workspace.");
      }

      const role = invite.role;
      transaction.set(memberRef, {
        uid: user.uid,
        role,
        status: "active",
        joinedAt: FieldValue.serverTimestamp(),
        invitedBy: invite.invitedBy || null,
      });
      transaction.set(membershipRef, {
        workspaceId,
        workspaceName: typeof workspaceSnapshot.data()?.name === "string" ? workspaceSnapshot.data()?.name : "Workspace",
        role,
        status: "active",
        joinedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.set(profileRef, {
        uid: user.uid,
        email: user.email,
        ...(typeof user.name === "string" && user.name ? { displayName: user.name } : {}),
        updatedAt: FieldValue.serverTimestamp(),
        ...(profileSnapshot.exists ? {} : {
          accountStatus: "active",
          onboardingComplete: true,
          createdAt: FieldValue.serverTimestamp(),
        }),
      }, { merge: true });
      transaction.update(tokenRef, { status: "accepted", acceptedBy: user.uid, acceptedAt: FieldValue.serverTimestamp() });
      transaction.update(inviteRef, {
        status: "accepted",
        acceptedBy: user.uid,
        acceptedAt: FieldValue.serverTimestamp(),
      });
    });

    return Response.json({ ok: true, workspaceId }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to accept this invitation.";
    const status = message.includes("Authentication required") ? 401 : message.includes("already") ? 409 : 400;
    return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
