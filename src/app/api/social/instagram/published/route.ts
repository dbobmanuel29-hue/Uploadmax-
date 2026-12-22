import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor", "viewer"]);
    const snapshot = await workspaceRef.collection("publishedPosts").orderBy("publishedAt", "desc").limit(100).get();
    const posts = snapshot.docs.map(doc => {
      const item = doc.data();
      const publishedAt = item.publishedAt?.toDate?.() || item.createdAt?.toDate?.() || null;
      return {
        id: doc.id,
        platform: typeof item.platform === "string" ? item.platform : "Instagram",
        caption: typeof item.caption === "string" ? item.caption : "",
        mediaUrls: Array.isArray(item.mediaUrls) ? item.mediaUrls : [],
        mediaType: typeof item.mediaType === "string" ? item.mediaType : "image",
        permalink: typeof item.permalink === "string" ? item.permalink : null,
        publishedAt: publishedAt?.toISOString?.() || null,
        status: item.status || "published",
      };
    });
    return Response.json({ ok: true, posts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
