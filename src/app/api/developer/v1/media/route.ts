import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import type { DocumentData } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { authenticateDeveloperRequest, enforceDeveloperRateLimit, getDeveloperWorkspace } from "@/lib/developer/public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const principal = await authenticateDeveloperRequest(request);
  if (!principal) return NextResponse.json({ error: "A valid PostMax API key or OAuth access token is required." }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" } });
  if (!principal.scopes.includes("media:read")) return NextResponse.json({ error: "Missing required permission: media:read." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!(await enforceDeveloperRateLimit(principal.uid, principal.appId))) return NextResponse.json({ error: "Developer API rate limit exceeded." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  try {
    const workspace = await getDeveloperWorkspace(principal.uid);
    const params = new URL(request.url).searchParams;
    const mediaId = (params.get("id") || "").trim();
    const query = (params.get("q") || "").trim().slice(0, 100).toLowerCase();
    const type = params.get("type") === "image" || params.get("type") === "video" ? params.get("type") : "";
    const requested = Number(params.get("limit") || 20);
    const limit = Number.isFinite(requested) ? Math.min(50, Math.max(1, Math.floor(requested))) : 20;
    const collection = getAdminDb().collection("users").doc(principal.uid).collection("media");
    if (mediaId) {
      const doc = await collection.doc(mediaId).get();
      if (!doc.exists) return NextResponse.json({ error: "Media item not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
      const data = doc.data() || {};
      const workspaceId = typeof data.workspaceId === "string" ? data.workspaceId : principal.uid;
      if (workspaceId !== workspace.id) return NextResponse.json({ error: "Media item not found in the active workspace." }, { status: 404, headers: { "Cache-Control": "no-store" } });
      return NextResponse.json({ item: serializeMedia(doc.id, data), workspace: { id: workspace.id, name: workspace.name } }, { headers: { "Cache-Control": "no-store" } });
    }
    const snapshot = await collection.limit(500).get();
    const workspaceDocs = snapshot.docs.filter(doc => {
      const data = doc.data();
      const assetWorkspaceId = typeof data.workspaceId === "string" ? data.workspaceId : principal.uid;
      return assetWorkspaceId === workspace.id;
    });
    const items = workspaceDocs.map(doc => serializeMedia(doc.id, doc.data()))
      .filter(item => (!type || item.type === type) && (!query || item.name.toLowerCase().includes(query)))
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, limit);
    return NextResponse.json({ items, count: items.length, workspace: { id: workspace.id, name: workspace.name }, truncated: snapshot.size === 500 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to read media." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
}

function serializeMedia(id: string, data: DocumentData) {
  return {
    id,
    name: String(data.name || data.originalFilename || "Untitled media"),
    type: String(data.resourceType || data.type || "unknown"),
    format: data.format || null,
    mime: data.mime || null,
    bytes: data.bytes || null,
    width: data.width || null,
    height: data.height || null,
    duration: data.duration || null,
    folder: data.folder || "Unsorted",
    collection: data.collection || "Unsorted",
    url: data.secureUrl || data.url || null,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
  };
}

export async function PATCH(request: Request) {
  const principal = await authenticateDeveloperRequest(request);
  if (!principal) return NextResponse.json({ error: "A valid PostMax API key or OAuth access token is required." }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" } });
  if (!principal.scopes.includes("media:write")) return NextResponse.json({ error: "Missing required permission: media:write." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!(await enforceDeveloperRateLimit(principal.uid, principal.appId))) return NextResponse.json({ error: "Developer API rate limit exceeded." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!/^[a-f0-9]{64}$/.test(id)) return NextResponse.json({ error: "A valid media ID is required." }, { status: 400 });
    const updates: Record<string, string> = {};
    for (const field of ["name", "folder", "collection"] as const) {
      if (body[field] !== undefined) {
        if (typeof body[field] !== "string" || body[field].trim().length > (field === "name" ? 240 : 80)) return NextResponse.json({ error: field + " must be text and within the allowed length." }, { status: 400 });
        updates[field] = body[field].trim() || (field === "folder" || field === "collection" ? "Unsorted" : "");
        if (field === "name" && !updates[field]) return NextResponse.json({ error: "Media name cannot be empty." }, { status: 400 });
      }
    }
    if (!Object.keys(updates).length) return NextResponse.json({ error: "Provide at least one field to update: name, folder or collection." }, { status: 400 });
    const workspace = await getDeveloperWorkspace(principal.uid);
    const ref = getAdminDb().collection("users").doc(principal.uid).collection("media").doc(id);
    const snapshot = await ref.get();
    if (!snapshot.exists) return NextResponse.json({ error: "Media item not found." }, { status: 404 });
    const data = snapshot.data() || {};
    const assetWorkspaceId = typeof data.workspaceId === "string" ? data.workspaceId : principal.uid;
    if (assetWorkspaceId !== workspace.id) return NextResponse.json({ error: "Media item not found in the active workspace." }, { status: 404 });
    await ref.update({ ...updates, updatedAt: FieldValue.serverTimestamp() });
    await getAdminDb().collection("developerAuditLogs").add({ uid: principal.uid, appId: principal.appId, action: "media.updated", targetId: id, fields: Object.keys(updates), createdAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ success: true, id, updated: updates }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to update media." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}

export async function DELETE(request: Request) {
  const principal = await authenticateDeveloperRequest(request);
  if (!principal) return NextResponse.json({ error: "A valid PostMax API key or OAuth access token is required." }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" } });
  if (!principal.scopes.includes("media:delete")) return NextResponse.json({ error: "Missing required permission: media:delete." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!(await enforceDeveloperRateLimit(principal.uid, principal.appId))) return NextResponse.json({ error: "Developer API rate limit exceeded." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return NextResponse.json({ error: "Cloudinary server credentials are not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    if (request.headers.get("x-postmax-confirm") !== "DELETE") return NextResponse.json({ error: "Permanent deletion requires the X-PostMax-Confirm: DELETE header." }, { status: 428, headers: { "Cache-Control": "no-store" } });
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!/^[a-f0-9]{64}$/.test(id)) return NextResponse.json({ error: "Provide one valid media ID using ?id=MEDIA_ID. Bulk deletion is not available through the developer API." }, { status: 400 });
    const workspace = await getDeveloperWorkspace(principal.uid);
    const ref = getAdminDb().collection("users").doc(principal.uid).collection("media").doc(id);
    const snapshot = await ref.get();
    if (!snapshot.exists) return NextResponse.json({ error: "Media item not found." }, { status: 404 });
    const asset = snapshot.data() || {};
    const assetWorkspaceId = typeof asset.workspaceId === "string" ? asset.workspaceId : principal.uid;
    if (assetWorkspaceId !== workspace.id) return NextResponse.json({ error: "Media item not found in the active workspace." }, { status: 404 });
    const publicId = typeof asset.publicId === "string" ? asset.publicId : "";
    const resourceType = asset.resourceType === "video" ? "video" : asset.resourceType === "image" ? "image" : "";
    if (!resourceType || !publicId.startsWith("postmax/" + principal.uid + "/")) return NextResponse.json({ error: "This media item cannot be verified as belonging to your account." }, { status: 403 });
    const timestamp = Math.floor(Date.now() / 1000);
    const params: Record<string, string> = { invalidate: "true", public_id: publicId, timestamp: String(timestamp) };
    const toSign = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => key + "=" + value).join("&");
    const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");
    const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloudName) + "/" + resourceType + "/destroy", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ ...params, api_key: apiKey, signature }), cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !["ok", "not found"].includes(String(result.result || "").toLowerCase())) throw new Error(typeof result.error?.message === "string" ? result.error.message : "Cloudinary could not delete this asset.");
    await ref.delete();
    await getAdminDb().collection("developerAuditLogs").add({ uid: principal.uid, appId: principal.appId, action: "media.deleted", targetId: id, createdAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ success: true, id, deleted: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to delete media." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
