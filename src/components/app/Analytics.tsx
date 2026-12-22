"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Eye, Heart, MessageCircle, MousePointerClick, Users, RefreshCw, ExternalLink } from "lucide-react";
import { EmptyState, PageHeading } from "@/components/ui";
import { getFirebaseAuth } from "@/lib/firebase/client";

type InsightData = {
  ok?: boolean;
  connected?: boolean;
  username?: string | null;
  period?: string;
  metrics?: Record<string, number | null>;
  recentMedia?: { id: string; caption: string; mediaType: string; permalink: string | null; timestamp: string | null; likes: number | null; comments: number | null }[];
  errors?: string[];
  mediaError?: string | null;
  note?: string | null;
  error?: string;
};

const number = (value: number | null | undefined) => value === null || value === undefined ? "—" : new Intl.NumberFormat().format(value);

export default function AnalyticsPage() {
  const [data, setData] = useState<InsightData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadInsights(showRefresh = false) {
    if (showRefresh) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again to load analytics.");
      const token = await user.getIdToken();
      const profileResponse = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const profile = await profileResponse.json().catch(() => ({}));
      if (!profileResponse.ok) throw new Error(profile.error || "Could not identify your active workspace.");
      const workspaceId = profile.profile?.defaultWorkspaceId;
      if (typeof workspaceId !== "string" || !workspaceId) throw new Error("No active workspace was found.");
      const response = await fetch(`/api/social/instagram/insights?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setData(result);
        if (response.status !== 409) throw new Error(result.error || "Instagram insights could not be loaded.");
      } else setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analytics could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadInsights();
    const refresh = () => { void loadInsights(true); };
    window.addEventListener("postmax:workspace-changed", refresh);
    return () => window.removeEventListener("postmax:workspace-changed", refresh);
  }, []);

  const cards = [
    { label: "Reach", key: "reach", icon: Users, description: "Unique accounts reached" },
    { label: "Views", key: "views", icon: Eye, description: "Content views" },
    { label: "Accounts engaged", key: "accounts_engaged", icon: Heart, description: "Accounts that interacted" },
    { label: "Total interactions", key: "total_interactions", icon: MousePointerClick, description: "Likes, comments, saves and shares" },
    { label: "Profile views", key: "profile_views", icon: BarChart3, description: "Visits to your profile" },
  ] as const;

  return <div>
    <PageHeading eyebrow="UNDERSTAND YOUR IMPACT" title="Insights" description="Live performance data from your connected Instagram professional account." action={<button type="button" className="btn btn-outline btn-sm" onClick={() => loadInsights(true)} disabled={loading || refreshing}><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/>{refreshing ? "Refreshing…" : "Refresh"}</button>}/>
    {error && <div role="alert" className="panel mt-4 border border-[#d8a36b]/40 p-4 text-[11px] text-muted">{error}</div>}
    {loading ? <div className="panel mt-5 p-8 text-center text-[12px] text-muted">Loading real Instagram insights…</div> : !data?.connected ? <div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={BarChart3} title="Connect Instagram to see insights" description={data?.error || "Connect and confirm an Instagram professional account. PostMax will retrieve available performance data directly from Meta."} action={<Link href="/app/accounts" className="btn btn-primary">Connect social accounts</Link>}/></div> : <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[12px] font-bold">{data.username ? "@" + data.username : "Instagram account"}</p><p className="mt-1 text-[10px] text-muted">{data.period || "Last 28 days"} · Live data from Meta</p></div><span className="rounded-full border border-border px-3 py-1 text-[10px] font-semibold text-muted">Instagram</span></div>
      {data.note && <div role="status" className="mt-4 rounded-xl border border-[#d8a36b]/40 bg-[#d8a36b]/10 p-4 text-[11px] leading-relaxed">{data.note} Add and grant the <b>instagram_manage_insights</b> permission in your Meta app, then reconnect Instagram to authorize it.</div>}
      {data.errors?.length ? <p className="mt-3 text-[10px] text-muted">Some metrics are unavailable: {data.errors[0]}</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(card => { const Icon = card.icon; const value = data.metrics?.[card.key] ?? null; return <section key={card.key} className="panel p-4"><div className="flex items-center justify-between"><span className="text-[11px] font-semibold text-muted">{card.label}</span><Icon size={16} className="text-brand"/></div><p className="mt-3 text-[25px] font-extrabold tracking-tight">{number(value)}</p><p className="mt-1 text-[10px] text-muted">{card.description}</p></section>; })}</div>
      <section className="panel mt-5 overflow-hidden"><div className="flex items-center justify-between border-b border-border p-4"><div><h2 className="text-[13px] font-extrabold">Recent Instagram posts</h2><p className="mt-1 text-[10px] text-muted">Latest content returned by Meta</p></div><span className="text-[10px] text-muted">{data.recentMedia?.length || 0} posts</span></div>
        {data.mediaError ? <p className="p-4 text-[11px] text-muted">{data.mediaError}</p> : data.recentMedia?.length ? <div className="divide-y divide-[var(--line)]">{data.recentMedia.map(post => <div key={post.id} className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="line-clamp-2 text-[11px] font-semibold">{post.caption || post.mediaType}</p><p className="mt-1 text-[10px] text-muted">{post.timestamp ? new Date(post.timestamp).toLocaleString() : "Date unavailable"} · {post.mediaType}</p></div><span className="flex items-center gap-1 text-[10px] text-muted"><Heart size={12}/>{number(post.likes)}</span><span className="flex items-center gap-1 text-[10px] text-muted"><MessageCircle size={12}/>{number(post.comments)}</span>{post.permalink && <a href={post.permalink} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm"><ExternalLink size={12}/> View</a>}</div>)}</div> : <p className="p-6 text-center text-[11px] text-muted">Meta has not returned any recent posts for this account.</p>}
      </section>
    </>}
  </div>;
}

export function ReportsPage() {
  return <div><PageHeading eyebrow="SHARE YOUR INSIGHTS" title="Reports" description="Create reports from your connected social performance data."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={BarChart3} title="No report data yet" description="Reports will become available after PostMax receives analytics data from your connected social accounts." action={<Link href="/app/analytics" className="btn btn-primary">Open insights</Link>}/></div></div>;
}
