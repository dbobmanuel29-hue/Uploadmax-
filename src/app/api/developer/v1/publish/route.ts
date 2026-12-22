import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { authenticateDeveloperRequest, enforceDeveloperRateLimit, getDeveloperWorkspace } from "@/lib/developer/public-api";
import { decryptSocialToken, metaConfig } from "@/lib/social/meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(message: string, status = 400) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
function trustedMediaUrl(value: string, cloudName: string, kind: "image" | "video", uid: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" &&
      url.pathname.startsWith(`/${cloudName}/${kind}/upload/`) &&
      url.pathname.includes(`/postmax/${uid}/`) && !url.username && !url.password;
  } catch { return false; }
}
async function graph(url: URL, token: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, headers: { ...(init?.headers || {}), Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(30000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error?.error_user_msg === "string" ? data.error.error_user_msg : typeof data.error?.message === "string" ? data.error.message : "Instagram rejected the publishing request.");
  return data;
}
async function waitUntilReady(base: string, id: string, token: string) {
  const url = new URL(`${base}/${encodeURIComponent(id)}`);
  url.searchParams.set("fields", "status_code,status");
  for (let i = 0; i < 12; i++) {
    const data = await graph(url, token);
    if (data.status_code === "FINISHED") return;
    if (data.status_code === "ERROR" || data.status_code === "EXPIRED") throw new Error(String(data.status || "Instagram could not process this media."));
    await new Promise(resolve => setTimeout(resolve, 5000));
  }
  throw new Error("Instagram is still processing this media. Retry shortly.");
}

export async function POST(request: Request) {
  try {
    const principal = await authenticateDeveloperRequest(request);
    if (!principal) return fail("A valid PostMax API key or OAuth access token is required.", 401);
    if (!principal.scopes.includes("social:publish")) return fail("Missing required permission: social:publish.", 403);
    if (!(await enforceDeveloperRateLimit(principal.uid, principal.appId))) return fail("Developer API rate limit exceeded.", 429);
    const workspace = await getDeveloperWorkspace(principal.uid);
    if (!["owner", "admin", "manager", "editor"].includes(workspace.role)) return fail("Your workspace role does not allow publishing.", 403);

    const body = await request.json().catch(() => ({}));
    const platform = typeof body.platform === "string" ? body.platform : "Instagram";
    if (platform !== "Instagram") return fail("The Developer API currently supports direct publishing to Instagram only.", 400);
    const db = getAdminDb();
    const workspaceRef = db.collection("workspaces").doc(workspace.id);
    const postId = typeof body.postId === "string" ? body.postId.trim() : "";
    let sourcePostRef: FirebaseFirestore.DocumentReference | null = null;
    let caption = typeof body.caption === "string" ? body.caption.trim() : "";
    let mediaType: "image" | "video" | "" = body.mediaType === "video" ? "video" : body.mediaType === "image" ? "image" : "";
    let mediaUrls = Array.isArray(body.mediaUrls) && body.mediaUrls.every((value: unknown) => typeof value === "string")
      ? body.mediaUrls as string[] : [];
    if (postId) {
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(postId)) return fail("A valid calendar postId is required.", 400);
      sourcePostRef = workspaceRef.collection("contentPosts").doc(postId);
      const sourceSnapshot = await sourcePostRef.get();
      if (!sourceSnapshot.exists) return fail("Calendar post not found in this workspace.", 404);
      const sourcePost = sourceSnapshot.data() || {};
      if (!["draft", "scheduled"].includes(String(sourcePost.status))) return fail("Only draft or scheduled calendar posts can be published from this endpoint.", 409);
      if (!Array.isArray(sourcePost.platforms) || !sourcePost.platforms.includes("Instagram")) return fail("Add Instagram as a destination on this calendar post before publishing.", 400);
      caption = typeof sourcePost.caption === "string" ? sourcePost.caption.trim() : "";
      mediaType = sourcePost.mediaType === "video" ? "video" : sourcePost.mediaType === "image" ? "image" : "";
      mediaUrls = Array.isArray(sourcePost.mediaUrls) && sourcePost.mediaUrls.every((value: unknown) => typeof value === "string") ? sourcePost.mediaUrls : [];
    }
    if (!mediaType || !mediaUrls.length || mediaUrls.length > 10) return fail("Provide one to ten uploaded images, or exactly one video.", 400);
    if (mediaType === "video" && mediaUrls.length !== 1) return fail("A video publish must contain exactly one video.", 400);
    if (caption.length > 2200) return fail("Instagram captions cannot exceed 2,200 characters.", 400);
    const accountRef = workspaceRef.collection("socialAccounts").doc("instagram-meta");
    const snapshot = await accountRef.get();
    if (!snapshot.exists) return fail("Connect Instagram in PostMax before publishing.", 409);
    const account = snapshot.data() || {};
    if (account.status !== "connected" || !account.confirmedAccount?.id || !account.token?.ciphertext) return fail("Confirm an Instagram account in Social Accounts before publishing.", 409);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
    if (!cloudName || mediaUrls.some(url => !trustedMediaUrl(url, cloudName, mediaType, principal.uid))) return fail("Media must be uploaded to this PostMax Cloudinary account before Instagram can fetch it.", 503);

    const token = decryptSocialToken(account.token);
    const config = metaConfig();
    const base = `https://graph.facebook.com/${config.version}`;
    const igId = String(account.confirmedAccount.id);
    let containerId = "";
    if (mediaType === "image" && mediaUrls.length > 1) {
      const childIds: string[] = [];
      for (const imageUrl of mediaUrls) {
        const child = await graph(new URL(`${base}/${encodeURIComponent(igId)}/media`), token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ image_url: imageUrl, is_carousel_item: "true" }) });
        if (typeof child.id !== "string") throw new Error("Meta did not return an image container ID.");
        childIds.push(child.id);
      }
      for (const id of childIds) await waitUntilReady(base, id, token);
      const carousel = await graph(new URL(`${base}/${encodeURIComponent(igId)}/media`), token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ media_type: "CAROUSEL", children: childIds.join(","), caption }) });
      if (typeof carousel.id !== "string") throw new Error("Meta did not return a carousel container ID.");
      containerId = carousel.id;
    } else {
      const params = new URLSearchParams({ caption });
      if (mediaType === "image") params.set("image_url", mediaUrls[0]);
      else { params.set("video_url", mediaUrls[0]); params.set("media_type", "REELS"); }
      const container = await graph(new URL(`${base}/${encodeURIComponent(igId)}/media`), token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params });
      if (typeof container.id !== "string") throw new Error("Meta did not return a media container ID.");
      containerId = container.id;
    }
    await waitUntilReady(base, containerId, token);
    const published = await graph(new URL(`${base}/${encodeURIComponent(igId)}/media_publish`), token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ creation_id: containerId }) });
    if (typeof published.id !== "string") throw new Error("Instagram did not confirm the published media ID.");
    let details: Record<string, unknown> = {};
    try { details = await graph(new URL(`${base}/${encodeURIComponent(published.id)}?fields=id,permalink,media_type,timestamp,caption`), token); } catch {}
    await Promise.all([
      accountRef.set({ lastPublishedAt: FieldValue.serverTimestamp(), lastPublishedMediaId: published.id, lastPublishStatus: "published", updatedAt: FieldValue.serverTimestamp() }, { merge: true }),
      workspaceRef.collection("publishedPosts").doc(`instagram_${published.id}`).set({
        provider: "instagram", platform: "Instagram", providerMediaId: published.id, workspaceId: workspace.id,
        caption, mediaType, mediaUrls, mediaCount: mediaUrls.length,
        permalink: typeof details.permalink === "string" ? details.permalink : null,
        providerMediaType: typeof details.media_type === "string" ? details.media_type : (mediaType === "video" ? "REELS" : mediaUrls.length > 1 ? "CAROUSEL_ALBUM" : "IMAGE"),
        publishedAt: FieldValue.serverTimestamp(), createdAt: FieldValue.serverTimestamp(), status: "published", createdBy: principal.uid, source: "developer_api",
        sourceContentPostId: postId || null,
      }, { merge: true }),
      ...(sourcePostRef ? [sourcePostRef.update({ status: "published", publishedAt: FieldValue.serverTimestamp(), provider: "instagram", providerMediaId: published.id, permalink: typeof details.permalink === "string" ? details.permalink : null, updatedAt: FieldValue.serverTimestamp(), lastError: null })] : []),
      db.collection("developerAuditLogs").add({ uid: principal.uid, appId: principal.appId, action: "social.instagram.published", targetId: published.id, sourcePostId: postId || null, createdAt: FieldValue.serverTimestamp() }),
    ]);
    return Response.json({ ok: true, status: "published", platform: "Instagram", mediaId: published.id, permalink: typeof details.permalink === "string" ? details.permalink : null, username: account.confirmedAccount.username || null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Instagram publishing failed.";
    console.error("Developer API Instagram publish failed:", message);
    return fail(message.slice(0, 500), 502);
  }
}
