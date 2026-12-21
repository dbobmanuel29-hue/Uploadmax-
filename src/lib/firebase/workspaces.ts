import "server-only";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";
import { getWorkspaceEntitlement } from "@/lib/firebase/plan-entitlements";

export const WORKSPACE_ROLES = ["owner", "admin", "manager", "editor", "viewer"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === "string" && (WORKSPACE_ROLES as readonly string[]).includes(value);
}

export async function requireWorkspaceRole(request: Request, workspaceId: string, allowed: WorkspaceRole[]) {
  if (!isFirebaseAdminConfigured()) throw Object.assign(new Error("Firebase server credentials are not configured."), { status: 503 });
  let user: Awaited<ReturnType<typeof verifyRequestUser>>;
  try {
    user = await verifyRequestUser(request);
  } catch {
    throw Object.assign(new Error("Authentication required."), { status: 401 });
  }
  if (!workspaceId || workspaceId.length > 128) throw Object.assign(new Error("A valid workspaceId is required."), { status: 400 });

  const db = getAdminDb();
  const workspaceRef = db.collection("workspaces").doc(workspaceId);
  const memberRef = workspaceRef.collection("members").doc(user.uid);
  const [workspaceSnapshot, memberSnapshot] = await Promise.all([workspaceRef.get(), memberRef.get()]);

  if (!workspaceSnapshot.exists) throw Object.assign(new Error("Workspace not found."), { status: 404 });
  const entitlement = await getWorkspaceEntitlement(db, workspaceId);
  if (!entitlement.allowed) throw Object.assign(new Error(entitlement.reason || "This workspace is locked by its owner plan."), { status: 403, code: "WORKSPACE_LOCKED" });
  if (!memberSnapshot.exists || memberSnapshot.data()?.status !== "active") {
    throw Object.assign(new Error("You are not an active member of this workspace."), { status: 403 });
  }

  const role = memberSnapshot.data()?.role;
  if (!isWorkspaceRole(role) || !allowed.includes(role)) {
    throw Object.assign(new Error("Your workspace role does not permit this action."), { status: 403 });
  }

  return { db, user, workspaceRef, workspace: workspaceSnapshot.data() || {}, memberRef, role };
}

export function workspaceErrorResponse(error: unknown) {
  const status = error && typeof error === "object" && "status" in error && typeof error.status === "number" ? error.status : 400;
  const message = error instanceof Error ? error.message : "Workspace operation failed.";
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
