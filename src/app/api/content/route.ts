import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const platforms = new Set(["Instagram", "TikTok", "Facebook", "WhatsApp", "YouTube", "LinkedIn", "X"]);
const statuses = new Set(["draft", "scheduled"]);

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function serialize(doc: FirebaseFirestore.QueryDocumentSnapshot) {
  const item = doc.data();
  const scheduledAt = item.scheduledAt?.toDate?.() || null;
  const createdAt = item.createdAt?.toDate?.() || null;
  const updatedAt = item.updatedAt?.toDate?.() || null;
  return {
    id: doc.id,
    title: item.title || "",
    caption: item.caption || "",
    platformCaptions: item.platformCaptions || {},
    firstComment: item.firstComment || "",
    platforms: Array.isArray(item.platforms) ? item.platforms : [],
    mediaUrls: Array.isArray(item.mediaUrls) ? item.mediaUrls : [],
    mediaType: item.mediaType || "text",
    status: item.status || "draft",
    scheduledAt: scheduledAt?.toISOString() || null,
    createdAt: createdAt?.toISOString() || null,
    updatedAt: updatedAt?.toISOString() || null,
    createdBy: item.createdBy || null,
    lastError: item.lastError || null,
  };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const status = url.searchParams.get("status") || "";
    if (status && !statuses.has(status)) return Response.json({ error: "Invalid content status." }, { status: 400 });
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor", "viewer"]);
    let query: FirebaseFirestore.Query = workspaceRef.collection("contentPosts");
    if (status) query = query.where("status", "==", status);
    const snapshot = await query.orderBy("updatedAt", "desc").limit(200).get();
    return Response.json({ ok: true, posts: snapshot.docs.map(serialize) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = cleanText(body.workspaceId, 128);
    const { user, workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor"]);
    const status = cleanText(body.status, 20);
    if (!statuses.has(status)) return Response.json({ error: "Choose Draft or Scheduled." }, { status: 400 });
    const platformsSelected = Array.isArray(body.platforms) ? body.platforms.filter((value: unknown): value is string => typeof value === "string" && platforms.has(value)).slice(0, 7) : [];
    if (status === "scheduled" && !platformsSelected.length) return Response.json({ error: "Select at least one publishing destination." }, { status: 400 });
    const mediaUrls = Array.isArray(body.mediaUrls) ? body.mediaUrls.filter((value: unknown): value is string => typeof value === "string" && /^https:\/\//i.test(value) && value.length <= 2048).slice(0, 10) : [];
    const scheduledAt = status === "scheduled" && typeof body.scheduledAt === "string" ? new Date(body.scheduledAt) : null;
    if (status === "scheduled" && (!scheduledAt || !Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now())) {
      return Response.json({ error: "Choose a valid future date and time." }, { status: 400 });
    }
    const caption = cleanText(body.caption, 63206);
    const platformCaptions = body.platformCaptions && typeof body.platformCaptions === "object" && !Array.isArray(body.platformCaptions) ? Object.fromEntries(Object.entries(body.platformCaptions).filter(([key, value]) => platforms.has(key) && typeof value === "string").map(([key, value]) => [key, cleanText(value, 63206)])) : {};
    if (!caption && !Object.values(platformCaptions).some(value => value) && !mediaUrls.length) return Response.json({ error: "Add a caption or media before saving." }, { status: 400 });
    const ref = workspaceRef.collection("contentPosts").doc();
    await ref.set({
      title: cleanText(body.title, 200),
      caption,
      platformCaptions,
      firstComment: cleanText(body.firstComment, 5000),
      platforms: platformsSelected,
      mediaUrls,
      mediaType: ["image", "video", "text"].includes(body.mediaType) ? body.mediaType : "text",
      status,
      scheduledAt: scheduledAt ? Timestamp.fromDate(scheduledAt) : null,
      createdBy: user.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      lastError: null,
    });
    return Response.json({ ok: true, postId: ref.id, status }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = cleanText(body.workspaceId, 128);
    const postId = cleanText(body.postId, 128);
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor"]);
    if (!postId || !/^[A-Za-z0-9_-]{1,128}$/.test(postId)) return Response.json({ error: "A valid postId is required." }, { status: 400 });
    const ref = workspaceRef.collection("contentPosts").doc(postId);
    const snapshot = await ref.get();
    if (!snapshot.exists) return Response.json({ error: "Post not found." }, { status: 404 });
    const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    if (body.status === "draft") {
      update.status = "draft";
      update.scheduledAt = null;
      update.lastError = null;
    } else if (body.status === "scheduled") {
      const scheduledAt = typeof body.scheduledAt === "string" ? new Date(body.scheduledAt) : null;
      if (!scheduledAt || !Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) return Response.json({ error: "Choose a valid future date and time." }, { status: 400 });
      update.status = "scheduled";
      update.scheduledAt = Timestamp.fromDate(scheduledAt);
      update.lastError = null;
    } else return Response.json({ error: "Only draft and scheduled statuses can be changed here." }, { status: 400 });
    await ref.update(update);
    return Response.json({ ok: true });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const postId = url.searchParams.get("postId") || "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor"]);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(postId)) return Response.json({ error: "A valid postId is required." }, { status: 400 });
    const ref = workspaceRef.collection("contentPosts").doc(postId);
    const snapshot = await ref.get();
    if (!snapshot.exists) return Response.json({ error: "Post not found." }, { status: 404 });
    await ref.delete();
    return Response.json({ ok: true });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
