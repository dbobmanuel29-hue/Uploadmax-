import { getAdminAuth, getAdminDb, isPostMaxOwner, verifyRequestUser } from "@/lib/firebase/admin";

export async function requirePlatformAdmin(request: Request) {
  const caller = await verifyRequestUser(request);
  if (!(await isPostMaxOwner(caller.uid))) throw new Error("Platform administrator access required.");
  return caller;
}

export async function writeAdminAudit(adminUid: string, action: string, targetType: string, targetId: string, details: Record<string, unknown> = {}) {
  await getAdminDb().collection("adminAuditLogs").add({
    adminUid, action, targetType, targetId, details,
    createdAt: new Date(),
  });
}

export function adminError(error: unknown) {
  const message = error instanceof Error ? error.message : "Admin operation failed.";
  const status = message === "Authentication required." ? 401 : message === "Platform administrator access required." ? 403 : 400;
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
