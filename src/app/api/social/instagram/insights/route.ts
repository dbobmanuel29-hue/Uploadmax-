import { decryptSocialToken, metaConfig } from "@/lib/social/meta";
import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function graphGet(url: URL, token: string) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.error?.error_user_msg === "string" ? data.error.error_user_msg :
      typeof data.error?.message === "string" ? data.error.message : "Meta could not return this Instagram data.";
    throw new Error(message.slice(0, 400));
  }
  return data;
}

function metricValue(item: any): number | null {
  const direct = item?.total_value?.value;
  if (typeof direct === "number") return direct;
  if (Array.isArray(item?.values)) {
    const total = item.values.reduce((sum: number, point: any) => sum + (typeof point?.value === "number" ? point.value : 0), 0);
    return total;
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor", "viewer"]);
    const accountRef = workspaceRef.collection("socialAccounts").doc("instagram-meta");
    const snapshot = await accountRef.get();
    if (!snapshot.exists) return Response.json({ ok: false, connected: false, error: "Connect an Instagram professional account to view insights." }, { status: 409, headers: { "Cache-Control": "no-store" } });
    const account = snapshot.data() || {};
    // A previously confirmed destination is authoritative. Older callback code
    // could leave status=pending even though confirmedAccount was already saved.
    // Repair that stale status instead of asking the user to reconnect.
    if (!account.confirmedAccount?.id || !account.token?.ciphertext) {
      return Response.json({ ok: false, connected: false, error: "Confirm your Instagram account in Social Accounts before loading insights." }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    if (account.status !== "connected") {
      await accountRef.set({ status: "connected", updatedAt: new Date() }, { merge: true });
    }

    const config = metaConfig();
    const token = decryptSocialToken(account.token);
    const igId = String(account.confirmedAccount.id);
    const base = `https://graph.facebook.com/${config.version}`;
    const metricNames = ["reach", "views", "accounts_engaged", "total_interactions", "profile_views"];
    const until = Math.floor(Date.now() / 1000);
    const since = until - 28 * 24 * 60 * 60;
    const metrics: Record<string, number | null> = {};
    const metricErrors: string[] = [];

    await Promise.all(metricNames.map(async name => {
      const metricUrl = new URL(`${base}/${encodeURIComponent(igId)}/insights`);
      metricUrl.searchParams.set("metric", name);
      // Account-level aggregate metrics require metric_type=total_value.
      // Use daily aggregation across an explicit 28-day window so Meta returns
      // one total for each supported metric instead of rejecting the request.
      metricUrl.searchParams.set("period", "day");
      metricUrl.searchParams.set("metric_type", "total_value");
      metricUrl.searchParams.set("since", String(since));
      metricUrl.searchParams.set("until", String(until));
      try {
        const data = await graphGet(metricUrl, token);
        const row = Array.isArray(data.data) ? data.data.find((item: any) => item.name === name) : null;
        metrics[name] = metricValue(row);
      } catch (error) {
        metrics[name] = null;
        metricErrors.push(error instanceof Error ? error.message : `Could not load ${name}.`);
      }
    }));

    let recentMedia: any[] = [];
    let mediaError: string | null = null;
    try {
      const mediaUrl = new URL(`${base}/${encodeURIComponent(igId)}/media`);
      mediaUrl.searchParams.set("fields", "id,caption,media_type,permalink,timestamp,like_count,comments_count");
      mediaUrl.searchParams.set("limit", "25");
      const mediaData = await graphGet(mediaUrl, token);
      recentMedia = Array.isArray(mediaData.data) ? mediaData.data.map((item: any) => ({
        id: String(item.id),
        caption: typeof item.caption === "string" ? item.caption : "",
        mediaType: typeof item.media_type === "string" ? item.media_type : "UNKNOWN",
        permalink: typeof item.permalink === "string" ? item.permalink : null,
        timestamp: typeof item.timestamp === "string" ? item.timestamp : null,
        likes: typeof item.like_count === "number" ? item.like_count : null,
        comments: typeof item.comments_count === "number" ? item.comments_count : null,
      })) : [];
    } catch (error) {
      mediaError = error instanceof Error ? error.message : "Recent Instagram posts could not be loaded.";
    }

    const hasMetrics = Object.values(metrics).some(value => value !== null);
    return Response.json({
      ok: true,
      connected: true,
      username: account.confirmedAccount.username || null,
      period: "Last 28 days",
      metrics,
      recentMedia,
      errors: metricErrors.length ? [...new Set(metricErrors)] : [],
      mediaError,
      hasMetrics,
      note: hasMetrics ? null : "Meta did not return insight metrics. Check that instagram_manage_insights is enabled for this Meta app and granted to the connected account.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
