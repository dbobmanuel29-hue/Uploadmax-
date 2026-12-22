import { FieldValue } from "firebase-admin/firestore";
import { decryptSocialToken, metaConfig } from "@/lib/social/meta";
import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function isTrustedCloudinaryUrl(value: string, cloudName: string, kind: "image" | "video", uid: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.pathname.startsWith(`/${cloudName}/${kind}/upload/`) && url.pathname.includes(`/postmax/${uid}/`) &&
      !url.username && !url.password;
  } catch { return false; }
}

async function graphRequest(url: URL, token: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: { ...(init?.headers || {}), Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.error?.error_user_msg === "string" ? data.error.error_user_msg :
      typeof data.error?.message === "string" ? data.error.message : "Instagram rejected the publishing request.";
    throw new Error(message.slice(0, 500));
  }
  return data;
}

async function waitForContainer(base: string, containerId: string, token: string) {
  const statusUrl = new URL(`${base}/${encodeURIComponent(containerId)}`);
  statusUrl.searchParams.set("fields", "status_code,status");
  for (let attempt = 0; attempt < 12; attempt++) {
    const statusData = await graphRequest(statusUrl, token);
    const status = String(statusData.status_code || "");
    if (status === "FINISHED") return;
    if (status === "ERROR" || status === "EXPIRED") {
      throw new Error(typeof statusData.status === "string" ? statusData.status : "Instagram could not process this media.");
    }
    await new Promise(resolve => setTimeout(resolve, 5000));
  }
  throw new Error("Instagram is still processing this media. Please try publishing again shortly.");
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const caption = typeof body.caption === "string" ? body.caption.trim() : "";
    const mediaType = body.mediaType === "video" ? "video" : body.mediaType === "image" ? "image" : "";
    const mediaUrls = Array.isArray(body.mediaUrls) ? body.mediaUrls.filter((value: unknown): value is string => typeof value === "string") : [];
    if (!workspaceId || !mediaType || !mediaUrls.length) return jsonError("Choose at least one image or one video and a workspace before publishing.", 400);
    if (mediaUrls.length > 10) return jsonError("An Instagram post can contain up to 10 images.", 400);
    if (mediaType === "video" && mediaUrls.length !== 1) return jsonError("A video post must contain exactly one video.", 400);
    if (caption.length > 2200) return jsonError("Instagram captions cannot exceed 2,200 characters.", 400);

    const { workspaceRef, user } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor"]);
    const accountRef = workspaceRef.collection("socialAccounts").doc("instagram-meta");
    const snapshot = await accountRef.get();
    if (!snapshot.exists) return jsonError("Connect Instagram before publishing.", 409);
    const account = snapshot.data() || {};
    if (account.status !== "connected" || !account.confirmedAccount?.id || !account.token?.ciphertext) {
      return jsonError("Confirm an Instagram account in Social Accounts before publishing.", 409);
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
    const expectedKind = mediaType;
    if (!cloudName || mediaUrls.some((url: string) => !isTrustedCloudinaryUrl(url, cloudName, expectedKind, user.uid))) {
      return jsonError("All media must be uploaded to this PostMax Cloudinary account before Instagram can fetch them. Check Cloudinary configuration.", 503);
    }

    const config = metaConfig();
    const token = decryptSocialToken(account.token);
    const base = `https://graph.facebook.com/${config.version}`;
    const igId = String(account.confirmedAccount.id);
    let containerId = "";

    if (mediaType === "image" && mediaUrls.length > 1) {
      const childIds: string[] = [];
      for (const imageUrl of mediaUrls) {
        const child = await graphRequest(new URL(`${base}/${encodeURIComponent(igId)}/media`), token, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ image_url: imageUrl, is_carousel_item: "true" }),
        });
        if (typeof child.id !== "string") throw new Error("Meta did not return an image item container ID.");
        childIds.push(child.id);
      }
      for (const childId of childIds) await waitForContainer(base, childId, token);
      const carousel = await graphRequest(new URL(`${base}/${encodeURIComponent(igId)}/media`), token, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ media_type: "CAROUSEL", children: childIds.join(","), caption }),
      });
      if (typeof carousel.id !== "string") throw new Error("Meta did not return a carousel container ID.");
      containerId = carousel.id;
    } else {
      const createUrl = new URL(`${base}/${encodeURIComponent(igId)}/media`);
      const createBody = new URLSearchParams({ caption });
      if (mediaType === "image") createBody.set("image_url", mediaUrls[0]);
      else {
        createBody.set("video_url", mediaUrls[0]);
        createBody.set("media_type", "REELS");
      }
      const container = await graphRequest(createUrl, token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: createBody });
      if (typeof container.id !== "string") throw new Error("Meta did not return a media container ID.");
      containerId = container.id;
    }

    await waitForContainer(base, containerId, token);
    const publishUrl = new URL(`${base}/${encodeURIComponent(igId)}/media_publish`);
    const published = await graphRequest(publishUrl, token, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ creation_id: containerId }),
    });
    if (typeof published.id !== "string") return jsonError("Instagram did not confirm the published media ID.", 502);

    let publishedDetails: Record<string, unknown> = {};
    try {
      publishedDetails = await graphRequest(new URL(`${base}/${encodeURIComponent(published.id)}?fields=id,permalink,media_type,timestamp,caption,like_count,comments_count`), token);
    } catch {
      // A published post remains valid even if Meta does not return optional display fields.
    }
    const postRef = workspaceRef.collection("publishedPosts").doc(`instagram_${published.id}`);
    await Promise.all([
      accountRef.set({
        lastPublishedAt: FieldValue.serverTimestamp(),
        lastPublishedMediaId: published.id,
        lastPublishStatus: "published",
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true }),
      postRef.set({
        provider: "instagram",
        platform: "Instagram",
        providerMediaId: published.id,
        workspaceId,
        caption,
        mediaType,
        mediaUrls,
        mediaCount: mediaUrls.length,
        permalink: typeof publishedDetails.permalink === "string" ? publishedDetails.permalink : null,
        providerMediaType: typeof publishedDetails.media_type === "string" ? publishedDetails.media_type : (mediaType === "video" ? "REELS" : mediaUrls.length > 1 ? "CAROUSEL_ALBUM" : "IMAGE"),
        publishedAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
        status: "published",
        createdBy: user.uid,
      }, { merge: true }),
    ]);
    return Response.json({
      ok: true,
      status: "published",
      mediaId: published.id,
      permalink: typeof publishedDetails.permalink === "string" ? publishedDetails.permalink : null,
      username: account.confirmedAccount.username || null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Instagram publishing failed.";
    console.error("Instagram publish failed:", message);
    return jsonError(message, message.includes("Authentication") ? 401 : 502);
  }
}
