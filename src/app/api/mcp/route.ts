import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { getWorkspaceEntitlement } from "@/lib/firebase/plan-entitlements";

export const runtime = "nodejs";

function rpc(id: unknown, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, result });
}
function fail(id: unknown, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status: 200 });
}
async function authenticate(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (token.startsWith("pm_live_")) {
    const hash = createHash("sha256").update(token).digest("hex");
    const key = await getAdminDb().collection("developerApiKeys").doc(hash).get();
    const data = key.data();
    if (!key.exists || !data?.active) return null;
    const app = await getAdminDb().collection("users").doc(String(data.uid)).collection("developerApps").doc(String(data.appId)).get();
    if (!app.exists || app.data()?.status !== "active") return null;
    return { uid: String(data.uid), appId: String(data.appId), scopes: (data.scopes || []) as string[], keyHash: hash };
  }
  if (token.startsWith("pm_at_")) {
    const db = getAdminDb();
    const hash = createHash("sha256").update(token).digest("hex");
    const access = await db.collection("oauthAccessTokens").doc(hash).get();
    const data = access.data();
    if (!access.exists || !data?.active || data.expiresAt?.toMillis?.() <= Date.now()) return null;
    const family = await db.collection("oauthTokenFamilies").doc(String(data.familyId)).get();
    if (!family.exists || family.data()?.active !== true) return null;
    const client = await db.collection("oauthClients").doc(String(data.clientId)).get();
    if (!client.exists || client.data()?.status !== "active") return null;
    const grant = await db.collection("users").doc(String(data.uid)).collection("authorizedApps").doc(String(data.clientId)).get();
    if (!grant.exists || grant.data()?.status !== "active") return null;
    const scopes = (data.scopes || []) as string[];
    const grantedScopes = (grant.data()?.scopes || []) as string[];
    if (scopes.some(scope => !grantedScopes.includes(scope))) return null;
    return { uid: String(data.uid), appId: String(data.clientId), scopes };
  }
  return null;
}

async function getWorkspaceContext(uid: string) {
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
  return { id: workspaceId, name: String(workspace.data()?.name || "PostMax workspace") };
}
async function recordUsage(uid: string, appId: string, method: string, outcome: string, durationMs: number, detail?: string) {
  try {
    await getAdminDb().collection("developerApiUsage").add({
      uid, appId, endpoint: "/api/mcp", method, outcome, durationMs, ...(detail ? { detail } : {}), createdAt: new Date(),
    });
  } catch { /* Analytics must not interrupt a valid API response. */ }
}

async function enforceRateLimit(uid: string, appId: string) {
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

export async function GET() {
  return NextResponse.json({
    name: "postmax-mcp",
    version: "1.0.0",
    transport: "Streamable HTTP (JSON-RPC POST)",
    authentication: "Bearer PostMax API key or OAuth 2.1 access token",
    note: "Use a PostMax API key or OAuth access token with workspace:read and media:read scopes.",
  });
}

export async function POST(request: Request) {
  const auth = await authenticate(request);
  if (!auth) {
    const origin = new URL(request.url).origin;
    return NextResponse.json({ error: "A valid PostMax access token is required." }, { status: 401, headers: { "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`, "Cache-Control": "no-store" } });
  }
  if ("keyHash" in auth && auth.keyHash) { try { await getAdminDb().collection("developerApiKeys").doc(auth.keyHash).update({ lastUsedAt: new Date() }); } catch {} }
  if (!(await enforceRateLimit(auth.uid, auth.appId))) {
    return NextResponse.json({ error: "PostMax developer API rate limit exceeded. Try again in one minute." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  }
  let body: { id?: unknown; method?: string; params?: Record<string, unknown> };
  try { body = await request.json(); } catch { return fail(null, -32700, "Invalid JSON."); }
  const id = body.id;
  const method = body.method || "";
  const startedAt = Date.now();

  if (method === "initialize") {
    await recordUsage(auth.uid, auth.appId, method, "success", Date.now() - startedAt);
    return rpc(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "PostMax", version: "1.0.0" },
      instructions: "PostMax read-only tools. Only return data belonging to the authenticated account.",
    });
  }
  if (method === "notifications/initialized") return new NextResponse(null, { status: 202 });
  if (method === "ping") {
    await recordUsage(auth.uid, auth.appId, method, "success", Date.now() - startedAt);
    return rpc(id, {});
  }
  if (method === "tools/list") {
    await recordUsage(auth.uid, auth.appId, method, "success", Date.now() - startedAt);
    return rpc(id, { tools: [
      { name: "postmax_list_media", description: "List the authenticated user's recent media library items.", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50, description: "Maximum number of items (default 20)." } } } },
      { name: "postmax_workspace_summary", description: "Get a small summary of the authenticated PostMax workspace.", inputSchema: { type: "object", properties: {} } },
    ] });
  }
  if (method === "tools/call") {
    const params = body.params || {};
    const name = String(params.name || "");
    const args = (params.arguments || {}) as Record<string, unknown>;
    const db = getAdminDb();
    if (name === "postmax_workspace_summary") {
      if (!auth.scopes.includes("workspace:read")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing workspace:read permission"); return fail(id, -32003, "This API key does not have workspace:read permission."); }
      const workspace = await getWorkspaceContext(auth.uid);
      const mediaRef = db.collection("users").doc(auth.uid).collection("media");
      const mediaQuery = workspace.id === auth.uid ? mediaRef : mediaRef.where("workspaceId", "==", workspace.id);
      const media = await mediaQuery.count().get();
      const result = { mediaItems: media.data().count, workspace: workspace.name };
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result, isError: false });
    }
    if (name === "postmax_list_media") {
      if (!auth.scopes.includes("media:read")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:read permission"); return fail(id, -32003, "This API key does not have media:read permission."); }
      const requested = Number(args.limit || 20);
      const limit = Number.isFinite(requested) ? Math.min(50, Math.max(1, Math.floor(requested))) : 20;
      const workspace = await getWorkspaceContext(auth.uid);
      const mediaRef = db.collection("users").doc(auth.uid).collection("media");
      const mediaQuery = workspace.id === auth.uid ? mediaRef : mediaRef.where("workspaceId", "==", workspace.id);
      const media = await mediaQuery.limit(200).get();
      const items = media.docs.map(doc => {
        const data = doc.data();
        return { id: doc.id, name: data.name || data.originalFilename || "Untitled media", type: data.resourceType || data.type || "unknown", format: data.format || null, bytes: data.bytes || null, url: data.secureUrl || data.url || null, createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null };
      }).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, limit);
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(items) }], structuredContent: { items, workspace: workspace.name }, isError: false });
    }
    await recordUsage(auth.uid, auth.appId, name || "unknown_tool", "failed", Date.now() - startedAt, "Unknown MCP tool");
    return fail(id, -32602, "Unknown tool.");
  }
  await recordUsage(auth.uid, auth.appId, method || "unknown_method", "failed", Date.now() - startedAt, "Unknown JSON-RPC method");
  return fail(id, -32601, "Method not found.");
}
