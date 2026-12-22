import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { authenticateDeveloperRequest, enforceDeveloperRateLimit, getDeveloperWorkspace } from "@/lib/developer/public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const platforms = new Set(["Instagram", "TikTok", "Facebook", "WhatsApp", "YouTube", "LinkedIn", "X"]);
const statuses = new Set(["draft", "scheduled"]);

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
function serialize(id: string, data: FirebaseFirestore.DocumentData) {
  return {
    id, title: data.title || "", caption: data.caption || "",
    platforms: Array.isArray(data.platforms) ? data.platforms : [],
    mediaUrls: Array.isArray(data.mediaUrls) ? data.mediaUrls : [],
    mediaType: data.mediaType || "text", status: data.status || "draft",
    scheduledAt: data.scheduledAt?.toDate?.()?.toISOString?.() || null,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || null,
  };
}
async function authorize(request: Request, scope: string) {
  const principal = await authenticateDeveloperRequest(request);
  if (!principal) return { error: fail("A valid PostMax API key or OAuth access token is required.", 401) } as const;
  if (!principal.scopes.includes(scope)) return { error: fail("Missing required permission: " + scope + ".", 403) } as const;
  if (!(await enforceDeveloperRateLimit(principal.uid, principal.appId))) return { error: fail("Developer API rate limit exceeded.", 429) } as const;
  const workspace = await getDeveloperWorkspace(principal.uid);
  if (scope !== "content:read" && !["owner", "admin", "manager", "editor"].includes(workspace.role)) {
    return { error: fail("Your workspace role does not allow content changes.", 403) } as const;
  }
  return { principal, workspace } as const;
}

export async function GET(request: Request) {
  try {
    const auth = await authorize(request, "content:read");
    if ("error" in auth) return auth.error;
    const params = new URL(request.url).searchParams;
    const status = params.get("status") || "";
    if (status && !statuses.has(status)) return fail("Status must be draft or scheduled.");
    const requested = Number(params.get("limit") || 25);
    const limit = Number.isFinite(requested) ? Math.min(100, Math.max(1, Math.floor(requested))) : 25;
    let query: FirebaseFirestore.Query = getAdminDb().collection("workspaces").doc(auth.workspace.id).collection("contentPosts");
    if (status) query = query.where("status", "==", status);
    const snapshot = await query.orderBy("updatedAt", "desc").limit(limit).get();
    return NextResponse.json({ posts: snapshot.docs.map(doc => serialize(doc.id, doc.data())), count: snapshot.size, workspace: { id: auth.workspace.id, name: auth.workspace.name } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to read content.", 403);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authorize(request, "content:write");
    if ("error" in auth) return auth.error;
    const body = await request.json().catch(() => ({}));
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
    const caption = typeof body.caption === "string" ? body.caption.trim().slice(0, 63206) : "";
    const platformsSelected = Array.isArray(body.platforms) ? [...new Set(body.platforms.filter((v: unknown): v is string => typeof v === "string" && platforms.has(v)))] .slice(0, 7) : [];
    const mediaUrls = Array.isArray(body.mediaUrls) ? body.mediaUrls.filter((v: unknown): v is string => typeof v === "string" && /^https:\/\//i.test(v) && v.length <= 2048).slice(0, 10) : [];
    const status = statuses.has(body.status) ? body.status : "draft";
    if (!caption && !mediaUrls.length) return fail("Add a caption or at least one media URL.");
    if (status === "scheduled" && !platformsSelected.length) return fail("Select at least one publishing destination.");
    const scheduledAt = status === "scheduled" && typeof body.scheduledAt === "string" ? new Date(body.scheduledAt) : null;
    if (status === "scheduled" && (!scheduledAt || !Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now())) return fail("Scheduled posts need a valid future date and time.");
    const mediaType = ["image", "video", "text"].includes(body.mediaType) ? body.mediaType : "text";
    const ref = getAdminDb().collection("workspaces").doc(auth.workspace.id).collection("contentPosts").doc();
    await ref.set({
      title, caption, platforms: platformsSelected, mediaUrls, mediaType, status,
      scheduledAt: scheduledAt ? Timestamp.fromDate(scheduledAt) : null,
      createdBy: auth.principal.uid, createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(), lastError: null, source: "developer_api",
    });
    await getAdminDb().collection("developerAuditLogs").add({ uid: auth.principal.uid, appId: auth.principal.appId, action: "content.created", targetId: ref.id, status, createdAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ post: { id: ref.id, title, caption, platforms: platformsSelected, mediaUrls, mediaType, status, scheduledAt: scheduledAt?.toISOString() || null }, note: status === "scheduled" ? "The scheduled record was saved. Automatic background publishing is not enabled yet." : "Draft saved." }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create content.", 400);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await authorize(request, "content:write");
    if ("error" in auth) return auth.error;
    const body = await request.json().catch(() => ({}));
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return fail("A valid post ID is required.");
    if (!statuses.has(body.status)) return fail("Status must be draft or scheduled.");
    const ref = getAdminDb().collection("workspaces").doc(auth.workspace.id).collection("contentPosts").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return fail("Post not found.", 404);
    const scheduledAt = body.status === "scheduled" && typeof body.scheduledAt === "string" ? new Date(body.scheduledAt) : null;
    if (body.status === "scheduled" && (!scheduledAt || !Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now())) return fail("Scheduled posts need a valid future date and time.");
    await ref.update({ status: body.status, scheduledAt: scheduledAt ? Timestamp.fromDate(scheduledAt) : null, updatedAt: FieldValue.serverTimestamp(), lastError: null });
    await getAdminDb().collection("developerAuditLogs").add({ uid: auth.principal.uid, appId: auth.principal.appId, action: "content.updated", targetId: id, status: body.status, createdAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ success: true, id, status: body.status, note: body.status === "scheduled" ? "Saved as scheduled; automatic background publishing is not enabled yet." : "Returned to drafts." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update content.", 400);
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await authorize(request, "content:delete");
    if ("error" in auth) return auth.error;
    if (request.headers.get("x-postmax-confirm") !== "DELETE") return fail("Permanent deletion requires the X-PostMax-Confirm: DELETE header.", 428);
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return fail("Provide one valid post ID using ?id=POST_ID. Bulk deletion is not supported.");
    const ref = getAdminDb().collection("workspaces").doc(auth.workspace.id).collection("contentPosts").doc(id);
    const snapshot = await ref.get();
    if (!snapshot.exists) return fail("Post not found.", 404);
    await ref.delete();
    await getAdminDb().collection("developerAuditLogs").add({ uid: auth.principal.uid, appId: auth.principal.appId, action: "content.deleted", targetId: id, createdAt: FieldValue.serverTimestamp() });
    return NextResponse.json({ success: true, id, deleted: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete content.", 400);
  }
}
