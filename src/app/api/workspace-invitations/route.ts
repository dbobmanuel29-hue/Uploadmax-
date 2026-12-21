import { createHash, randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isPostMaxOwner } from "@/lib/firebase/admin";
import { getEffectivePlan, PLAN_LIMITS } from "@/lib/firebase/plan-entitlements";
import { isWorkspaceRole, requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") || "";
    const context = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const snapshot = await context.workspaceRef.collection("invitations")
      .where("status", "==", "pending").limit(100).get();
    const invitations = snapshot.docs.map(doc => {
      const item = doc.data();
      return {
        tokenHash: doc.id,
        email: item.email,
        role: item.role,
        status: item.status,
        inviteUrl: typeof item.token === "string" && item.token
          ? (() => {
              const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
              const url = new URL("/auth/accept-invite", origin);
              url.searchParams.set("token", item.token);
              return url.toString();
            })()
          : null,
        expiresAt: item.expiresAt?.toDate?.()?.toISOString?.() ?? null,
        createdAt: item.createdAt?.toDate?.()?.toISOString?.() ?? null,
      };
    });
    return Response.json({ ok: true, invitations }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
    const role = body.role;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isWorkspaceRole(role) || role === "owner") {
      return Response.json({ error: "Enter a valid email and a non-owner workspace role." }, { status: 400 });
    }

    const context = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const ownerId = typeof context.workspace.ownerId === "string" ? context.workspace.ownerId : workspaceId;
    const plan = await getEffectivePlan(context.db, ownerId);
    const [members, pendingInvitations] = await Promise.all([
      context.workspaceRef.collection("members").where("status", "==", "active").get(),
      context.workspaceRef.collection("invitations").where("status", "==", "pending").get(),
    ]);
    if (!(await isPostMaxOwner(ownerId)) && members.size + pendingInvitations.size >= PLAN_LIMITS[plan].teamMembers) {
      return Response.json({ error: "Your " + plan + " plan allows up to " + PLAN_LIMITS[plan].teamMembers + " team members per workspace, including pending invitations.", code: "TEAM_LIMIT_REACHED", plan, limit: PLAN_LIMITS[plan].teamMembers }, { status: 403 });
    }
    if (context.role === "admin" && role === "admin") {
      return Response.json({ error: "Only the workspace owner can invite another administrator." }, { status: 403 });
    }

    const existingForEmail = await context.workspaceRef.collection("invitations")
      .where("email", "==", email).get();
    if (existingForEmail.docs.some(invitation => invitation.data().status === "pending")) {
      return Response.json({ error: "A pending invitation already exists for this email." }, { status: 409 });
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const inviteRef = context.workspaceRef.collection("invitations").doc(tokenHash);
    const expiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const tokenRef = getAdminDb().collection("workspaceInvitationTokens").doc(tokenHash);
    const batch = getAdminDb().batch();
    batch.create(inviteRef, {
      workspaceId,
      tokenHash,
      // Kept server-side only so workspace admins can copy the same active link again.
      // Firestore client rules deny all direct access to invitation documents.
      token,
      email,
      role,
      status: "pending",
      invitedBy: context.user.uid,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt,
    });
    batch.create(tokenRef, { workspaceId, invitationId: tokenHash, status: "pending", createdAt: FieldValue.serverTimestamp() });
    await batch.commit();

    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const inviteUrl = new URL("/auth/accept-invite", origin);
    inviteUrl.searchParams.set("token", token);

    return Response.json({
      ok: true,
      invitation: { email, role, expiresAt: expiresAt.toDate().toISOString() },
      inviteUrl: inviteUrl.toString(),
      delivery: "copy_link",
      note: "Email delivery is not configured yet. Share this private link with the invited person.",
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    const tokenHash = typeof body.tokenHash === "string" ? body.tokenHash : "";
    if (!/^[a-f0-9]{64}$/.test(tokenHash)) return Response.json({ error: "A valid invitation reference is required." }, { status: 400 });
    const context = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const inviteRef = context.workspaceRef.collection("invitations").doc(tokenHash);
    const invite = await inviteRef.get();
    if (!invite.exists || invite.data()?.status !== "pending") return Response.json({ error: "Pending invitation not found." }, { status: 404 });
    if (context.role === "admin" && invite.data()?.role === "admin") {
      return Response.json({ error: "Only the workspace owner can revoke an administrator invitation." }, { status: 403 });
    }
    const tokenRef = getAdminDb().collection("workspaceInvitationTokens").doc(tokenHash);
    const batch = getAdminDb().batch();
    batch.update(inviteRef, { status: "revoked", revokedAt: FieldValue.serverTimestamp(), revokedBy: context.user.uid });
    const tokenSnapshot = await tokenRef.get();
    if (tokenSnapshot.exists) batch.update(tokenRef, { status: "revoked", revokedAt: FieldValue.serverTimestamp() });
    await batch.commit();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
