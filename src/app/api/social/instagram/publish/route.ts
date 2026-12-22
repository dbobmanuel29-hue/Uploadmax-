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

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const caption = typeof body.caption === "string" ? body.caption.trim() : "";
    const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl : "";
    const mediaType = body.mediaType === "video" ? "video" : body.mediaType === "image" ? "image" : "";
    if (!workspaceId || !mediaType || !mediaUrl) return jsonError("Choose one image or video and a workspace before publishing.", 400);
    if (caption.length > 2200) return jsonError("Instagram captions cannot exceed 2,200 characters.", 400);

    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager"]);
    const accountRef = workspaceRef.collection("socialAccounts").doc("instagram-meta");
    const snapshot = await accountRef.get();
    if (!snapshot.exists) return jsonError("Connect Instagram before publishing.", 409);
    const account = snapshot.data() || {};
    if (account.status !== "connected" || !account.confirmedAccount?.id || !account.token?.ciphertext) {
      return jsonError("Confirm an Instagram account in Social Accounts before publishing.", 409);
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
    if (!cloudName || !isTrustedCloudinaryUrl(mediaUrl, cloudName, mediaType, (await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager"])).user.uid)) {
      return jsonError("Media must be uploaded to this PostMax Cloudinary account before Instagram can fetch it. Check Cloudinary configuration.", 503);
    }

    const config = metaConfig();
    const token = decryptSocialToken(account.token);
    const base = `https://graph.facebook.com/${config.version}`;
    const igId = String(account.confirmedAccount.id);
    const createUrl = new URL(`${base}/${encodeURIComponent(igId)}/media`);
    const createBody = new URLSearchParams({ caption });
    if (mediaType === "image") createBody.set("image_url", mediaUrl);
    else {
      createBody.set("video_url", mediaUrl);
      createBody.set("media_type", "REELS");
    }
    const container = await graphRequest(createUrl, token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: createBody });
    if (typeof container.id !== "string") return jsonError("Meta did not return a media container ID.", 502);

    const statusUrl = new URL(`${base}/${encodeURIComponent(container.id)}`);
    statusUrl.searchParams.set("fields", "status_code,status");
    let status = "";
    for (let attempt = 0; attempt < 12; attempt++) {
      const statusData = await graphRequest(statusUrl, token);
      status = String(statusData.status_code || "");
      if (status === "FINISHED") break;
      if (status === "ERROR" || status === "EXPIRED") {
        return jsonError(typeof statusData.status === "string" ? statusData.status : "Instagram could not process this media.", 422);
      }
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    if (status !== "FINISHED") return jsonError("Instagram is still processing this media. Please try publishing again shortly.", 202);

    const publishUrl = new URL(`${base}/${encodeURIComponent(igId)}/media_publish`);
    const published = await graphRequest(publishUrl, token, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ creation_id: container.id }),
    });
    if (typeof published.id !== "string") return jsonError("Instagram did not confirm the published media ID.", 502);

    await accountRef.set({
      lastPublishedAt: new Date(),
      lastPublishedMediaId: published.id,
      lastPublishStatus: "published",
      updatedAt: new Date(),
    }, { merge: true });
    return Response.json({ ok: true, status: "published", mediaId: published.id, username: account.confirmedAccount.username || null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Instagram publishing failed.";
    console.error("Instagram publish failed:", message);
    return jsonError(message, message.includes("Authentication") ? 401 : 502);
  }
}
