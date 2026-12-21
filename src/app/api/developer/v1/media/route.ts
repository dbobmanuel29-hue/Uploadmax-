import { NextResponse } from "next/server";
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
