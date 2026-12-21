import { createHash, randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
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
      instructions: "PostMax workspace and media tools. Only access the active workspace. Upload preparation requires media:upload; metadata edits require media:write; deletion requires media:delete. Permanent deletion requires the exact confirmation value DELETE.",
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
      ...(auth.scopes.includes("media:read") ? [
        { name: "postmax_list_media", description: "List recent media in the active workspace. Returns basic metadata and asset URLs.", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50, description: "Maximum number of items (default 20)." }, resourceType: { type: "string", enum: ["image", "video"], description: "Optional media type filter." } } } },
        { name: "postmax_search_media", description: "Search the active workspace media library by filename or media type.", inputSchema: { type: "object", properties: { query: { type: "string", maxLength: 100, description: "Filename or title search." }, resourceType: { type: "string", enum: ["image", "video"] }, limit: { type: "integer", minimum: 1, maximum: 50 } } } },
        { name: "postmax_get_media", description: "Get metadata for one media item by its PostMax media ID.", inputSchema: { type: "object", properties: { mediaId: { type: "string", minLength: 1, maxLength: 128 } }, required: ["mediaId"] } },
        { name: "postmax_list_media_groups", description: "List the folders and collections represented in the active workspace media library, with item counts.", inputSchema: { type: "object", properties: {} } },
      ] : []),
      ...(auth.scopes.includes("media:upload") ? [
        { name: "postmax_prepare_media_upload", description: "Prepare a five-minute signed Cloudinary upload for an image or video in the active workspace. Requires media:upload; upload bytes directly to the returned Cloudinary URL.", inputSchema: { type: "object", properties: { resourceType: { type: "string", enum: ["image", "video"] } }, required: ["resourceType"], additionalProperties: false } },
      ] : []),
      ...(auth.scopes.includes("media:write") ? [
        { name: "postmax_update_media", description: "Update a media item's name, folder or collection in the active workspace. Requires media:write.", inputSchema: { type: "object", properties: { mediaId: { type: "string", pattern: "^[a-f0-9]{64}$" }, name: { type: "string", maxLength: 240 }, folder: { type: "string", maxLength: 80 }, collection: { type: "string", maxLength: 80 } }, required: ["mediaId"], additionalProperties: false } },
      ] : []),
      ...(auth.scopes.includes("media:delete") ? [
        { name: "postmax_delete_media", description: "Permanently delete one media item from Cloudinary and PostMax. Destructive: requires media:delete and confirmation set exactly to DELETE.", inputSchema: { type: "object", properties: { mediaId: { type: "string", pattern: "^[a-f0-9]{64}$" }, confirmation: { type: "string", enum: ["DELETE"] } }, required: ["mediaId", "confirmation"], additionalProperties: false } },
      ] : []),
      ...(auth.scopes.includes("workspace:read") ? [
        { name: "postmax_workspace_summary", description: "Get a small summary of the authenticated PostMax workspace.", inputSchema: { type: "object", properties: {} } },
      ] : []),
    ] });
  }
  if (method === "tools/call") {
    const params = body.params || {};
    const name = String(params.name || "");
    const args = (params.arguments || {}) as Record<string, unknown>;
    const db = getAdminDb();
    if (name === "postmax_search_media") {
      if (!auth.scopes.includes("media:read")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:read permission"); return fail(id, -32003, "This API key does not have media:read permission."); }
      const queryText = typeof args.query === "string" ? args.query.trim().slice(0, 100).toLowerCase() : "";
      const resourceType = args.resourceType === "image" || args.resourceType === "video" ? args.resourceType : "";
      const requested = Number(args.limit || 20);
      const limit = Number.isFinite(requested) ? Math.min(50, Math.max(1, Math.floor(requested))) : 20;
      const workspace = await getWorkspaceContext(auth.uid);
      const mediaRef = db.collection("users").doc(auth.uid).collection("media");
      const snapshot = await mediaRef.limit(500).get();
      const items = snapshot.docs.filter(doc => {
        const assetWorkspaceId = typeof doc.data().workspaceId === "string" ? doc.data().workspaceId : auth.uid;
        return assetWorkspaceId === workspace.id;
      }).map(doc => {
        const data = doc.data();
        return { id: doc.id, name: data.name || data.originalFilename || "Untitled media", type: data.resourceType || data.type || "unknown", format: data.format || null, bytes: data.bytes || null, url: data.secureUrl || data.url || null, createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null };
      }).filter(item => (!resourceType || item.type === resourceType) && (!queryText || String(item.name).toLowerCase().includes(queryText)))
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, limit);
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(items) }], structuredContent: { items, workspace: workspace.name }, isError: false });
    }
    if (name === "postmax_prepare_media_upload") {
      if (!auth.scopes.includes("media:upload")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:upload permission"); return fail(id, -32003, "This credential does not have media:upload permission."); }
      const resourceType = args.resourceType === "image" || args.resourceType === "video" ? args.resourceType : "";
      if (!resourceType) return fail(id, -32602, "resourceType must be image or video.");
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      const apiKey = process.env.CLOUDINARY_API_KEY;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;
      if (!cloudName || !apiKey || !apiSecret) return fail(id, -32000, "Cloudinary server credentials are not configured.");
      const workspace = await getWorkspaceContext(auth.uid);
      const timestamp = Math.floor(Date.now() / 1000);
      const params: Record<string, string> = { folder: `postmax/${auth.uid}/${workspace.id}`, public_id: randomUUID(), timestamp: String(timestamp) };
      const toSign = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => key + "=" + value).join("&");
      const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");
      const payload = { cloudName, apiKey, resourceType, uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`, params: { ...params, api_key: apiKey, signature }, expiresAt: new Date((timestamp + 300) * 1000).toISOString() };
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(payload) }], structuredContent: payload, isError: false });
    }
    if (name === "postmax_update_media") {
      if (!auth.scopes.includes("media:write")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:write permission"); return fail(id, -32003, "This API key does not have media:write permission."); }
      const mediaId = typeof args.mediaId === "string" ? args.mediaId.trim() : "";
      if (!/^[a-f0-9]{64}$/.test(mediaId)) return fail(id, -32602, "A valid mediaId is required.");
      const updates: Record<string, string> = {};
      for (const field of ["name", "folder", "collection"] as const) {
        const value = args[field];
        if (value !== undefined) {
          if (typeof value !== "string" || value.trim().length > (field === "name" ? 240 : 80)) return fail(id, -32602, field + " must be text and within the allowed length.");
          updates[field] = value.trim() || (field === "folder" || field === "collection" ? "Unsorted" : "");
          if (field === "name" && !updates[field]) return fail(id, -32602, "Media name cannot be empty.");
        }
      }
      if (!Object.keys(updates).length) return fail(id, -32602, "Provide at least one field: name, folder or collection.");
      const workspace = await getWorkspaceContext(auth.uid);
      const ref = db.collection("users").doc(auth.uid).collection("media").doc(mediaId);
      const snapshot = await ref.get();
      if (!snapshot.exists) return fail(id, -32004, "Media item not found.");
      const data = snapshot.data() || {};
      const assetWorkspaceId = typeof data.workspaceId === "string" ? data.workspaceId : auth.uid;
      if (assetWorkspaceId !== workspace.id) return fail(id, -32004, "Media item not found in the active workspace.");
      await ref.update({ ...updates, updatedAt: FieldValue.serverTimestamp() });
      await db.collection("developerAuditLogs").add({ uid: auth.uid, appId: auth.appId, action: "media.updated", targetId: mediaId, fields: Object.keys(updates), createdAt: FieldValue.serverTimestamp() });
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify({ success: true, mediaId, updated: updates }) }], structuredContent: { success: true, mediaId, updated: updates }, isError: false });
    }
    if (name === "postmax_delete_media") {
      if (!auth.scopes.includes("media:delete")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:delete permission"); return fail(id, -32003, "This API key does not have media:delete permission."); }
      const mediaId = typeof args.mediaId === "string" ? args.mediaId.trim() : "";
      if (!/^[a-f0-9]{64}$/.test(mediaId) || args.confirmation !== "DELETE") return fail(id, -32602, "A valid mediaId and confirmation set exactly to DELETE are required.");
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      const apiKey = process.env.CLOUDINARY_API_KEY;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;
      if (!cloudName || !apiKey || !apiSecret) return fail(id, -32000, "Cloudinary server credentials are not configured.");
      const workspace = await getWorkspaceContext(auth.uid);
      const ref = db.collection("users").doc(auth.uid).collection("media").doc(mediaId);
      const snapshot = await ref.get();
      if (!snapshot.exists) return fail(id, -32004, "Media item not found.");
      const asset = snapshot.data() || {};
      const assetWorkspaceId = typeof asset.workspaceId === "string" ? asset.workspaceId : auth.uid;
      if (assetWorkspaceId !== workspace.id) return fail(id, -32004, "Media item not found in the active workspace.");
      const publicId = typeof asset.publicId === "string" ? asset.publicId : "";
      const resourceType = asset.resourceType === "video" ? "video" : asset.resourceType === "image" ? "image" : "";
      if (!resourceType || !publicId.startsWith("postmax/" + auth.uid + "/")) return fail(id, -32003, "This media item cannot be verified as belonging to your account.");
      const timestamp = Math.floor(Date.now() / 1000);
      const deleteParams: Record<string, string> = { invalidate: "true", public_id: publicId, timestamp: String(timestamp) };
      const toSign = Object.entries(deleteParams).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => key + "=" + value).join("&");
      const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");
      const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloudName) + "/" + resourceType + "/destroy", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...deleteParams, api_key: apiKey, signature }), cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !["ok", "not found"].includes(String(result.result || "").toLowerCase())) return fail(id, -32000, typeof result.error?.message === "string" ? result.error.message : "Cloudinary could not delete this asset.");
      await ref.delete();
      await db.collection("developerAuditLogs").add({ uid: auth.uid, appId: auth.appId, action: "media.deleted", targetId: mediaId, createdAt: FieldValue.serverTimestamp() });
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify({ success: true, mediaId, deleted: true }) }], structuredContent: { success: true, mediaId, deleted: true }, isError: false });
    }
    if (name === "postmax_get_media") {
      if (!auth.scopes.includes("media:read")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:read permission"); return fail(id, -32003, "This API key does not have media:read permission."); }
      const mediaId = typeof args.mediaId === "string" ? args.mediaId.trim() : "";
      if (!mediaId || mediaId.length > 128) return fail(id, -32602, "A valid mediaId is required.");
      const workspace = await getWorkspaceContext(auth.uid);
      const snapshot = await db.collection("users").doc(auth.uid).collection("media").doc(mediaId).get();
      if (!snapshot.exists) return fail(id, -32004, "Media item not found.");
      const data = snapshot.data() || {};
      const assetWorkspaceId = typeof data.workspaceId === "string" ? data.workspaceId : auth.uid;
      if (assetWorkspaceId !== workspace.id) return fail(id, -32004, "Media item not found in the active workspace.");
      const item = { id: snapshot.id, name: data.name || data.originalFilename || "Untitled media", type: data.resourceType || data.type || "unknown", format: data.format || null, mime: data.mime || null, bytes: data.bytes || null, width: data.width || null, height: data.height || null, duration: data.duration || null, folder: data.folder || "Unsorted", collection: data.collection || "Unsorted", url: data.secureUrl || data.url || null, createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null, updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || null };
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(item) }], structuredContent: item, isError: false });
    }
    if (name === "postmax_list_media_groups") {
      if (!auth.scopes.includes("media:read")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:read permission"); return fail(id, -32003, "This API key does not have media:read permission."); }
      const workspace = await getWorkspaceContext(auth.uid);
      const mediaRef = db.collection("users").doc(auth.uid).collection("media");
      const snapshot = await mediaRef.limit(500).get();
      const workspaceDocs = snapshot.docs.filter(doc => {
        const assetWorkspaceId = typeof doc.data().workspaceId === "string" ? doc.data().workspaceId : auth.uid;
        return assetWorkspaceId === workspace.id;
      });
      const folders = new Map<string, number>();
      const collections = new Map<string, number>();
      for (const doc of workspaceDocs) {
        const data = doc.data();
        const folder = typeof data.folder === "string" && data.folder.trim() ? data.folder.trim() : "Unsorted";
        const collection = typeof data.collection === "string" && data.collection.trim() ? data.collection.trim() : "Unsorted";
        folders.set(folder, (folders.get(folder) || 0) + 1);
        collections.set(collection, (collections.get(collection) || 0) + 1);
      }
      const result = { workspace: workspace.name, sampledMediaItems: workspaceDocs.length, folders: [...folders].map(([name, count]) => ({ name, count })).sort((a,b) => a.name.localeCompare(b.name)), collections: [...collections].map(([name, count]) => ({ name, count })).sort((a,b) => a.name.localeCompare(b.name)), truncated: snapshot.size === 500 };
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result, isError: false });
    }
    if (name === "postmax_workspace_summary") {
      if (!auth.scopes.includes("workspace:read")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing workspace:read permission"); return fail(id, -32003, "This API key does not have workspace:read permission."); }
      const workspace = await getWorkspaceContext(auth.uid);
      const mediaRef = db.collection("users").doc(auth.uid).collection("media");
      const media = await mediaRef.limit(500).get();
      const mediaItems = media.docs.filter(doc => {
        const assetWorkspaceId = typeof doc.data().workspaceId === "string" ? doc.data().workspaceId : auth.uid;
        return assetWorkspaceId === workspace.id;
      }).length;
      const result = { mediaItems, mediaSampleTruncated: media.size === 500, workspace: workspace.name };
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result, isError: false });
    }
    if (name === "postmax_list_media") {
      if (!auth.scopes.includes("media:read")) { await recordUsage(auth.uid, auth.appId, name, "failed", Date.now() - startedAt, "Missing media:read permission"); return fail(id, -32003, "This API key does not have media:read permission."); }
      const requested = Number(args.limit || 20);
      const limit = Number.isFinite(requested) ? Math.min(50, Math.max(1, Math.floor(requested))) : 20;
      const workspace = await getWorkspaceContext(auth.uid);
      const mediaRef = db.collection("users").doc(auth.uid).collection("media");
      const media = await mediaRef.limit(500).get();
      const resourceType = args.resourceType === "image" || args.resourceType === "video" ? args.resourceType : "";
      const items = media.docs.filter(doc => {
        const assetWorkspaceId = typeof doc.data().workspaceId === "string" ? doc.data().workspaceId : auth.uid;
        return assetWorkspaceId === workspace.id;
      }).map(doc => {
        const data = doc.data();
        return { id: doc.id, name: data.name || data.originalFilename || "Untitled media", type: data.resourceType || data.type || "unknown", format: data.format || null, bytes: data.bytes || null, url: data.secureUrl || data.url || null, createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null };
      }).filter(item => !resourceType || item.type === resourceType).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, limit);
      await recordUsage(auth.uid, auth.appId, name, "success", Date.now() - startedAt);
      return rpc(id, { content: [{ type: "text", text: JSON.stringify(items) }], structuredContent: { items, workspace: workspace.name }, isError: false });
    }
    await recordUsage(auth.uid, auth.appId, name || "unknown_tool", "failed", Date.now() - startedAt, "Unknown MCP tool");
    return fail(id, -32602, "Unknown tool.");
  }
  await recordUsage(auth.uid, auth.appId, method || "unknown_method", "failed", Date.now() - startedAt, "Unknown JSON-RPC method");
  return fail(id, -32601, "Method not found.");
}
