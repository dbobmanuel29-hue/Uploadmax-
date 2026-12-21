"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { PageHeading } from "@/components/ui";

const tiers = [
  { id: "free", name: "Free", workspaces: 2, members: 2, channels: 2, posts: 20, ai: 20, storage: "1 GB", analytics: "7 days", campaigns: 1, extras: "Core composer, drafts and media library" },
  { id: "starter", name: "Starter", workspaces: 3, members: 5, channels: 5, posts: 100, ai: 100, storage: "5 GB", analytics: "30 days", campaigns: 5, extras: "Everything in Free, plus reports and longer analytics history" },
  { id: "pro", name: "Pro", workspaces: 4, members: 15, channels: 15, posts: 500, ai: 500, storage: "25 GB", analytics: "90 days", campaigns: 25, extras: "Everything in Starter, plus approvals and inbox access" },
  { id: "business", name: "Business", workspaces: 5, members: 50, channels: 50, posts: 2000, ai: 2000, storage: "100 GB", analytics: "1 year", campaigns: 100, extras: "Everything in Pro, with higher team and workflow limits" },
];

export function PlanComparison() {
  const [currentPlan, setCurrentPlan] = useState("free");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => onAuthStateChanged(getFirebaseAuth(), async user => {
    if (!user) { setLoading(false); return; }
    try {
      const response = await fetch("/api/plan", { headers: { Authorization: "Bearer " + await user.getIdToken() }, cache: "no-store" });
      const data = await response.json();
      if (response.ok && typeof data.plan === "string") { setCurrentPlan(data.plan); setIsAdmin(data.isAdmin === true); }
    } catch { /* Keep the safe Free fallback if the plan cannot be loaded. */ }
    finally { setLoading(false); }
  }), []);
  return <div>
    <PageHeading eyebrow="YOUR PLAN" title="Plans & subscription" description="PostMax packages cover your complete workflow, not just workspace count." />
    <div className="panel mt-5 flex flex-wrap items-center justify-between gap-3 p-4">
      <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted">Subscription status</p><p className="mt-1 text-[13px] font-extrabold capitalize">{loading ? "Checking plan…" : isAdmin ? "Platform Admin · Unlimited access" : currentPlan + " plan"}</p></div>
      <span className="rounded-full border border-border px-3 py-2 text-[10px] font-bold text-muted">{isAdmin ? "All features unlocked" : "Checkout not enabled"}</span>
    </div>
    <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {tiers.map(tier => <section key={tier.id} className="panel flex flex-col p-4">
        <div className="flex items-center justify-between gap-2"><h2 className="text-[15px] font-extrabold">{tier.name}</h2>{currentPlan === tier.id && <span className="rounded-full bg-[var(--soft)] px-2 py-1 text-[9px] font-bold text-brand">Current</span>}</div>
        <p className="mt-1 min-h-8 text-[10px] leading-relaxed text-muted">{tier.extras}</p>
        <div className="mt-4 space-y-2 border-t border-border pt-4 text-[10px]">
          <p className="flex justify-between"><span className="text-muted">Workspaces</span><b>{tier.workspaces}</b></p>
          <p className="flex justify-between"><span className="text-muted">Team members / workspace</span><b>{tier.members}</b></p>
          <p className="flex justify-between"><span className="text-muted">Social channels / workspace</span><b>{tier.channels}</b></p>
          <p className="flex justify-between"><span className="text-muted">Posts / month</span><b>{tier.posts.toLocaleString()}</b></p>
          <p className="flex justify-between"><span className="text-muted">AI credits / month</span><b>{tier.ai.toLocaleString()}</b></p>
          <p className="flex justify-between"><span className="text-muted">Media storage</span><b>{tier.storage}</b></p>
          <p className="flex justify-between"><span className="text-muted">Analytics history</span><b>{tier.analytics}</b></p>
          <p className="flex justify-between"><span className="text-muted">Campaigns</span><b>{tier.campaigns}</b></p>
        </div>
        <p className="mt-4 border-t border-border pt-4 text-[10px] leading-relaxed text-muted">Package features: {tier.extras}</p>
        <button type="button" disabled className="btn btn-outline mt-4 w-full opacity-60">{currentPlan === tier.id ? "Your current plan" : "Upgrade coming soon"}</button>
      </section>)}
    </div>
    <p className="mt-4 text-[10px] leading-relaxed text-muted">{isAdmin ? "Your platform-owner account has unlimited access to every PostMax feature and is exempt from all package limits." : "Workspace and team invitation limits are enforced by the backend. Storage, publishing, AI, social-channel and analytics allowances will be enforced as those services are connected to their real backend data. Prices, checkout, renewals and payment notifications are not enabled yet; this page will not charge you."}</p>
  </div>;
}
