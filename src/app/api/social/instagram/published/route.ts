import { decryptSocialToken, metaConfig } from "@/lib/social/meta";
import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor", "viewer"]);
    const snapshot = await workspaceRef.collection("publishedPosts").orderBy("publishedAt", "desc").limit(100).get();
    const postsById = new Map<string, any>();
    snapshot.docs.forEach(doc => {
      const item = doc.data();
      const publishedAt = item.publishedAt?.toDate?.() || item.createdAt?.toDate?.() || null;
      postsById.set(String(item.providerMediaId || doc.id.replace(/^instagram_/, "")), {
        id: doc.id,
        platform: typeof item.platform === "string" ? item.platform : "Instagram",
        caption: typeof item.caption === "string" ? item.caption : "",
        mediaUrls: Array.isArray(item.mediaUrls) ? item.mediaUrls : [],
        mediaType: typeof item.mediaType === "string" ? item.mediaType : "image",
        permalink: typeof item.permalink === "string" ? item.permalink : null,
        publishedAt: publishedAt?.toISOString?.() || null,
        status: item.status || "published",
      });
    });

    // Also import recent posts already published directly on Instagram before PostMax
    // began recording successful publishes, so the history is useful immediately.
    let importError: string | null = null;
    try {
      const accountSnapshot = await workspaceRef.collection("socialAccounts").doc("instagram-meta").get();
      const account = accountSnapshot.data() || {};
      if (account.status === "connected" && account.confirmedAccount?.id && account.token?.ciphertext) {
        const config = metaConfig();
        const token = decryptSocialToken(account.token);
        const mediaUrl = new URL(`https://graph.facebook.com/${config.version}/${encodeURIComponent(String(account.confirmedAccount.id))}/media`);
        mediaUrl.searchParams.set("fields", "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count");
        mediaUrl.searchParams.set("limit", "50");
        const response = await fetch(mediaUrl, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(typeof data.error?.message === "string" ? data.error.message : "Instagram history could not be imported.");
        for (const item of Array.isArray(data.data) ? data.data : []) {
          const id = String(item.id || "");
          if (!id || postsById.has(id)) continue;
          const media = typeof item.media_url === "string" ? item.media_url : typeof item.thumbnail_url === "string" ? item.thumbnail_url : "";
          postsById.set(id, {
            id: `instagram_${id}`,
            platform: "Instagram",
            caption: typeof item.caption === "string" ? item.caption : "",
            mediaUrls: media ? [media] : [],
            mediaType: item.media_type === "VIDEO" ? "video" : "image",
            permalink: typeof item.permalink === "string" ? item.permalink : null,
            publishedAt: typeof item.timestamp === "string" ? item.timestamp : null,
            status: "published",
          });
        }
      }
    } catch (error) {
      importError = error instanceof Error ? error.message : "Recent Instagram posts could not be imported.";
    }
    const posts = Array.from(postsById.values()).sort((a, b) => Date.parse(b.publishedAt || "") - Date.parse(a.publishedAt || ""));
    return Response.json({ ok: true, posts, importError }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
