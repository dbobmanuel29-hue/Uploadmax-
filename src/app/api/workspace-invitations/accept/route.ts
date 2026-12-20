import { createHash } from "node:crypto";
import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";
import { isWorkspaceRole } from "@/lib/firebase/workspaces";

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
    // Invitation documents are keyed by the SHA-256 token hash. Query the\n    // collection-group document name directly instead of filtering a custom\n    // tokenHash field, which requires a manually-created collection-group index.\n    const matches = await db.collectionGroup("invitations").where(FieldPath.documentId(), "==", tokenHash).limit(1).get();
    if (matches.empty) return Response.json({ error: "This invitation is invalid, expired or already used." }, { status: 404 });

    const inviteRef = matches.docs[0].ref;
    const workspaceRef = inviteRef.parent.parent;
    if (!workspaceRef) return Response.json({ error: "The invitation is not linked to a workspace." }, { status: 400 });
    const workspaceId = workspaceRef.id;
    const memberRef = workspaceRef.collection("members").doc(user.uid);
    const profileRef = db.collection("users").doc(user.uid);
    const membershipRef = profileRef.collection("workspaceMemberships").doc(workspaceId);

    await db.runTransaction(async transaction => {
      const [inviteSnapshot, workspaceSnapshot, memberSnapshot, profileSnapshot] = await Promise.all([
        transaction.get(inviteRef),
        transaction.get(workspaceRef),
        transaction.get(memberRef),
        transaction.get(profileRef),
      ]);
      if (!inviteSnapshot.exists || !workspaceSnapshot.exists) throw new Error("This invitation is no longer available.");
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
