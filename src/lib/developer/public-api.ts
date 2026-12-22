import { createHash } from "node:crypto";
import { getAdminDb } from "@/lib/firebase/admin";
import { getWorkspaceEntitlement } from "@/lib/firebase/plan-entitlements";

export type DeveloperPrincipal = { uid: string; appId: string; scopes: string[] };

export async function authenticateDeveloperRequest(request: Request): Promise<DeveloperPrincipal | null> {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const db = getAdminDb();
  const hash = createHash("sha256").update(token).digest("hex");
  if (token.startsWith("pm_live_")) {
    const key = await db.collection("developerApiKeys").doc(hash).get();
    const data = key.data();
    if (!key.exists || data?.active !== true) return null;
    const app = await db.collection("users").doc(String(data.uid)).collection("developerApps").doc(String(data.appId)).get();
    if (!app.exists || app.data()?.status !== "active") return null;
    await key.ref.update({ lastUsedAt: new Date() }).catch(() => undefined);
    return { uid: String(data.uid), appId: String(data.appId), scopes: Array.isArray(data.scopes) ? data.scopes : [] };
  }
  if (token.startsWith("pm_at_")) {
    const access = await db.collection("oauthAccessTokens").doc(hash).get();
    const data = access.data();
    if (!access.exists || data?.active !== true || (data.expiresAt?.toMillis?.() ?? 0) <= Date.now()) return null;
    const [family, client, grant] = await Promise.all([
      db.collection("oauthTokenFamilies").doc(String(data.familyId)).get(),
      db.collection("oauthClients").doc(String(data.clientId)).get(),
      db.collection("users").doc(String(data.uid)).collection("authorizedApps").doc(String(data.clientId)).get(),
    ]);
    if (!family.exists || family.data()?.active !== true || !client.exists || client.data()?.status !== "active" || !grant.exists || grant.data()?.status !== "active") return null;
    const scopes = Array.isArray(data.scopes) ? data.scopes : [];
    const grantedScopes = Array.isArray(grant.data()?.scopes) ? grant.data()!.scopes : [];
    if (scopes.some((scope: string) => !grantedScopes.includes(scope))) return null;
    return { uid: String(data.uid), appId: String(data.clientId), scopes };
  }
  return null;
}

export async function getDeveloperWorkspace(uid: string) {
  const db = getAdminDb();
  const profile = await db.collection("users").doc(uid).get();
  const workspaceId = typeof profile.data()?.defaultWorkspaceId === "string" ? profile.data()!.defaultWorkspaceId : uid;
  const [workspace, member] = await Promise.all([
    db.collection("workspaces").doc(workspaceId).get(),
    db.collection("workspaces").doc(workspaceId).collection("members").doc(uid).get(),
  ]);
  if (!workspace.exists || !member.exists || member.data()?.status !== "active") throw new Error("The active workspace could not be verified.");
  const entitlement = await getWorkspaceEntitlement(db, workspaceId);
  if (!entitlement.allowed) throw new Error(entitlement.reason || "This workspace is locked by its owner's plan.");
  return { id: workspaceId, name: String(workspace.data()?.name || "PostMax workspace"), role: String(member.data()?.role || "viewer") };
}

export async function enforceDeveloperRateLimit(uid: string, appId: string) {
  const db = getAdminDb();
  const ref = db.collection("developerRateLimits").doc(`${uid}_${appId}`);
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const now = Date.now();
    const windowStart = Number(snapshot.data()?.windowStart || 0);
    const count = windowStart > 0 && now - windowStart < 60000 ? Number(snapshot.data()?.count || 0) : 0;
    if (count >= 120) return false;
    transaction.set(ref, { uid, appId, windowStart: count === 0 ? now : windowStart, count: count + 1, updatedAt: new Date() });
    return true;
  });
}
