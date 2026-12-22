"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getFirebaseAuth } from "@/lib/firebase/client";
import Link from "next/link";
import { AlertCircle, ArrowRight, CalendarClock, Check, ChevronDown, Copy, Ellipsis, ExternalLink, FilePenLine, FolderOpen, Hash, Link2, Plus, Search, ShieldCheck, Trash2, UsersRound } from "lucide-react";
import { Badge, ConfirmDialog, EmptyState, Modal, PageHeading, PlatformIcon, PlatformStack, SectionHeading, statusTone } from "@/components/ui";
import { useToast } from "@/components/providers";
import { posts as initialPosts } from "@/lib/demo-data";
import type { Platform, Post } from "@/lib/types";

export function ContentListPage({ type }: { type: "scheduled" | "drafts" | "published" }) {
  const { toast } = useToast(); const [items, setItems] = useState<Post[]>(initialPosts); const [query, setQuery] = useState(""); const [platform, setPlatform] = useState("All platforms"); const [detail, setDetail] = useState<Post | null>(null); const [deleteId, setDeleteId] = useState<string | null>(null); const [view, setView] = useState("List");
  const title = type === "scheduled" ? "Scheduled posts" : type === "drafts" ? "Drafts" : "Published posts";
  const status = type === "scheduled" ? "Scheduled" : type === "drafts" ? "Draft" : "Published";
  const visible = items.filter(p => p.status === status && (platform === "All platforms" || p.platforms.includes(platform as Platform)) && `${p.title} ${p.caption}`.toLowerCase().includes(query.toLowerCase()));
  return <div><PageHeading eyebrow="YOUR CONTENT" title={title} description={type === "scheduled" ? "Everything lined up for what’s next." : type === "drafts" ? "Good ideas are worth coming back to." : "The stories you’ve already put out into the world."} action={<Link href="/app/create" className="btn btn-primary"><Plus size={15}/> Create post</Link>}/><div className="panel mt-5 p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2"><div className="input-icon-wrap min-w-[190px]"><Search size={15}/><input className="input" placeholder="Search posts..." aria-label="Search posts" value={query} onChange={e => setQuery(e.target.value)}/></div><select className="select !w-auto" aria-label="Filter posts by platform" value={platform} onChange={e => setPlatform(e.target.value)}><option>All platforms</option>{(["Instagram", "TikTok", "Facebook", "YouTube", "LinkedIn", "X"] as Platform[]).map(p => <option key={p}>{p}</option>)}</select></div><div className="segmented"><button type="button" className={view === "List" ? "active" : ""} onClick={() => setView("List")}>List</button><button type="button" className={view === "Grid" ? "active" : ""} onClick={() => setView("Grid")}>Grid</button></div></div><div className="mt-4 border-t border-border pt-4 text-[11px] font-semibold text-muted">{visible.length} {visible.length === 1 ? "post" : "posts"}</div>{visible.length === 0 ? <EmptyState icon={FilePenLine} title="No posts found" description="Try another filter or start creating something new." action={<Link href="/app/create" className="btn btn-primary">Create post</Link>}/> : view === "Grid" ? <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visible.map(post => <button type="button" key={post.id} onClick={() => setDetail(post)} className="overflow-hidden rounded-xl border border-border text-left transition hover:shadow-md"><img src={post.image} alt="" className="h-[175px] w-full object-cover"/><div className="p-4"><div className="flex items-center justify-between"><Badge tone={statusTone(post.status)}>{post.status}</Badge><PlatformStack platforms={post.platforms}/></div><h3 className="mt-3 truncate text-[13px] font-bold">{post.title}</h3><p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-muted">{post.caption}</p><p className="mt-3 text-[10px] text-muted">{post.date} · {post.time}</p></div></button>)}</div> : <div className="mt-2 space-y-0">{visible.map(post => <div key={post.id} className="list-row gap-3"><img src={post.image} alt="" className="h-[55px] w-[55px] shrink-0 rounded-lg object-cover"/><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-extrabold">{post.title}</p><p className="mt-1 truncate text-[10px] text-muted">{post.caption}</p><div className="mt-1.5 flex items-center gap-2 text-[10px] text-muted"><PlatformStack platforms={post.platforms}/><span>{post.date} · {post.time}</span></div></div><Badge tone={statusTone(post.status)}>{post.status}</Badge>{post.engagement && <span className="hidden text-[11px] font-bold text-[#4a875e] md:block">{post.engagement} eng.</span>}<button type="button" className="btn btn-outline btn-sm" onClick={() => setDetail(post)}>View</button><button type="button" className="icon-btn !h-8 !w-8" aria-label={`Remove ${post.title} from preview`} onClick={() => setDeleteId(post.id)}><Trash2 size={15}/></button></div>)}</div>}</div><Modal open={!!detail} onClose={() => setDetail(null)} title="Post details" description="Illustrative content preview.">{detail && <><img src={detail.image} alt="" className="h-[185px] w-full rounded-lg object-cover"/><div className="mt-4 flex items-center justify-between"><Badge tone={statusTone(detail.status)}>{detail.status}</Badge><PlatformStack platforms={detail.platforms}/></div><h3 className="mt-3 text-[17px] font-extrabold">{detail.title}</h3><p className="mt-2 text-[12px] leading-relaxed text-muted">{detail.caption}</p><div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-[var(--surface-alt)] p-3 text-[11px]"><span><b className="block">Date &amp; time</b><span className="text-muted">{detail.date} · {detail.time}</span></span><span><b className="block">Created by</b><span className="text-muted">{detail.author}</span></span></div><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => { setDeleteId(detail.id); setDetail(null); }}>Remove from view</button><Link href={type === "scheduled" ? "/app/calendar" : "/app/create"} className="btn btn-primary">{type === "scheduled" ? "See calendar" : "Create similar post"} <ArrowRight size={14}/></Link></div></>}</Modal><ConfirmDialog open={!!deleteId} onClose={() => setDeleteId(null)} title="Remove sample post?" description="This only removes the post from your current browser view. Nothing is deleted remotely." confirmText="Remove from view" destructive onConfirm={() => { setItems(current => current.filter(p => p.id !== deleteId)); toast("Removed from preview", "No remote content was changed.", "info"); setDeleteId(null); }}/></div>;
}

export function AccountsPage() {
  const { toast } = useToast();
  const [workspaceId, setWorkspaceId] = useState("");
  const [accounts, setAccounts] = useState<{ id: string; provider: string; status: string; connectedAt: string | null; availableAccounts?: { id: string; username: string | null }[]; assetDiscoveryStatus?: string; confirmedAccount?: { id: string; username: string | null } | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [confirmingAccount, setConfirmingAccount] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState("");

  async function loadAccounts() {
    const user = getFirebaseAuth().currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    const profileResponse = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const profileData = await profileResponse.json().catch(() => ({}));
    const id = profileData.profile?.defaultWorkspaceId || "";
    if (!id) { setError("No active workspace was found. Refresh your workspace or sign in again."); setLoading(false); return; }
    setWorkspaceId(id);
    const response = await fetch(`/api/social/instagram?workspaceId=${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load connected accounts.");
    setAccounts(data.accounts || []);
    setLoading(false);
  }

  useEffect(() => {
    loadAccounts().catch(cause => { setError(cause instanceof Error ? cause.message : "Could not load accounts."); setLoading(false); });
  }, []);

  async function confirmInstagramAccount(accountId: string) {
    if (!workspaceId || confirmingAccount) return;
    setConfirmingAccount(true); setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Please sign in again.");
      const response = await fetch("/api/social/instagram", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ workspaceId, accountId }), cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not confirm this Instagram account.");
      await loadAccounts();
      toast("Instagram account confirmed", "Your Instagram destination is now selected.", "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not confirm Instagram account.";
      setError(message); toast("Account confirmation failed", message, "error");
    } finally { setConfirmingAccount(false); }
  }
  async function disconnectInstagram() {
    if (!workspaceId || disconnecting) return;
    if (!window.confirm("Disconnect Instagram from this workspace? You can reconnect whenever you want. Posts already published on Instagram will not be deleted.")) return;
    setDisconnecting(true); setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Please sign in again.");
      const response = await fetch("/api/social/instagram", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ workspaceId }), cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not disconnect Instagram.");
      await loadAccounts();
      toast("Instagram disconnected", "You can reconnect the account at any time.", "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not disconnect Instagram.";
      setError(message); toast("Disconnection failed", message, "error");
    } finally { setDisconnecting(false); }
  }
  async function connectInstagram() {
    if (!workspaceId || connecting) return;
    setConnecting(true); setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Please sign in again.");
      const response = await fetch("/api/social/instagram/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ workspaceId }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.authorizationUrl) throw new Error(data.error || "Instagram connection is not configured yet.");
      window.location.assign(data.authorizationUrl);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Instagram connection failed.";
      setError(message); toast("Instagram isn't ready yet", message, "error"); setConnecting(false);
    }
  }

  const instagram = accounts.find(account => account.provider === "instagram");
  return <div>
    <PageHeading eyebrow="YOUR CHANNELS" title="Social accounts" description="Connect your channels through their official authorization flows."/>
    {error && <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[#d8a36b]/40 bg-[#d8a36b]/10 p-3 text-[11px]"><AlertCircle size={16} className="shrink-0"/><span>{error}</span></div>}
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {(["Instagram", "TikTok", "Facebook", "LinkedIn", "X"] as Platform[]).map(platform => {
        const isInstagram = platform === "Instagram";
        const connected = isInstagram && !!instagram;
        return <section key={platform} className="panel p-5">
          <div className="flex items-center justify-between">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--surface-alt)]"><PlatformIcon platform={platform} size={22} color/></span>
            <Badge tone={connected ? "green" : "neutral"}>{loading && isInstagram ? "Checking…" : connected ? (instagram.status === "authorized_pending_asset_selection" ? "Authorized · setup needed" : instagram.status) : "Not connected"}</Badge>
          </div>
          <h2 className="mt-5 text-[15px] font-extrabold">{platform}</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">{isInstagram ? connected ? (instagram.confirmedAccount ? "Instagram account selected for this workspace." : instagram.availableAccounts?.length ? "Meta authorization is saved. Select the Instagram account PostMax should use." : "Meta authorization is saved, but no Instagram asset has been confirmed yet. Check the Meta configuration assigned Instagram assets.") : "Connect an Instagram professional account through Meta." : `Official ${platform} authorization will be added after the Instagram integration is verified.`}</p>
          {isInstagram && connected && !instagram.confirmedAccount && instagram.availableAccounts?.length ? <div className="mt-4 space-y-2">{instagram.availableAccounts.map(account => <div key={account.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3"><span className="truncate text-[11px] font-bold">{account.username ? "@" + account.username : account.id}</span><button type="button" disabled={confirmingAccount} onClick={() => confirmInstagramAccount(account.id)} className="btn btn-primary btn-sm shrink-0">{confirmingAccount ? "Saving…" : "Use account"}</button></div>)}</div> : null}
          {isInstagram ? connected ? <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" disabled={loading || connecting || disconnecting} onClick={connectInstagram} className="btn btn-outline btn-sm disabled:opacity-60">{connecting ? "Redirecting…" : "Reconnect"}</button><button type="button" disabled={loading || disconnecting} onClick={disconnectInstagram} className="btn btn-danger btn-sm disabled:opacity-60">{disconnecting ? "Disconnecting…" : "Log out"}</button></div> : <button type="button" disabled={loading || connecting || !workspaceId} onClick={connectInstagram} className="btn btn-outline btn-sm mt-5 w-full disabled:opacity-60">{connecting ? "Redirecting to Meta…" : "Connect Instagram"}</button> : <button type="button" disabled className="btn btn-outline btn-sm mt-5 w-full opacity-60">Coming next</button>}
        </section>;
      })}
    </div>
    <div className="mt-5 flex items-start gap-3 rounded-xl border border-border bg-surface p-5"><ShieldCheck size={20} className="shrink-0 text-brand"/><div><b className="text-[12px]">Secure account connections</b><p className="mt-1 text-[11px] leading-relaxed text-muted">PostMax uses official authorization and encrypts provider tokens on the server. Your social passwords are never requested by PostMax.</p></div></div>
  </div>;
}

type HashtagGroup = { id: number; name: string; tags: string[]; color: string };
const startingGroups: HashtagGroup[] = [];
export function HashtagsPage() {
  const { toast } = useToast(); const [groups, setGroups] = useState<HashtagGroup[]>(startingGroups); const [query, setQuery] = useState(""); const [modal, setModal] = useState(false); const [name, setName] = useState(""); const [tags, setTags] = useState(""); const [removeId, setRemoveId] = useState<number | null>(null);
  const visible = groups.filter(group => `${group.name} ${group.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  function add(event: FormEvent) { event.preventDefault(); const parsed = tags.split(/[\s,]+/).filter(Boolean).map(t => t.startsWith("#") ? t : `#${t}`); if (!parsed.length) { toast("Add at least one hashtag", undefined, "error"); return; } setGroups(current => [{ id: Date.now(), name: name.trim(), tags: parsed, color: "#e6f1e4" }, ...current]); setModal(false); setName(""); setTags(""); toast("Group added locally", "This group is currently stored in this page only.", "info"); }
  async function copy(group: HashtagGroup) { try { await navigator.clipboard.writeText(group.tags.join(" ")); toast("Hashtags copied", "Paste them into your next caption.", "success"); } catch { toast("Couldn’t access clipboard", "Select the hashtags and copy them manually.", "error"); } }
  return <div><PageHeading eyebrow="YOUR CREATIVE SHORTCUTS" title="Hashtag manager" description="Keep the little things that connect your content close at hand." action={<button type="button" className="btn btn-primary" onClick={() => setModal(true)}><Plus size={15}/> New group</button>}/><div className="mt-5 input-icon-wrap max-w-[420px]"><Search size={16}/><input className="input" placeholder="Search hashtags and groups..." value={query} onChange={e => setQuery(e.target.value)} aria-label="Search hashtag groups"/></div>{visible.length ? <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visible.map(group => <div key={group.id} className="panel p-5"><div className="flex items-start justify-between"><span className="grid h-10 w-10 place-items-center rounded-lg text-brand" style={{ background: group.color }}><Hash size={20}/></span><button type="button" className="icon-btn !h-8 !w-8" onClick={() => setRemoveId(group.id)} aria-label={`Remove ${group.name}`}><Trash2 size={15}/></button></div><h2 className="mt-4 text-[15px] font-extrabold">{group.name}</h2><span className="mt-1 block text-[10px] text-muted">{group.tags.length} hashtags</span><div className="mt-4 flex min-h-[82px] flex-wrap content-start gap-1.5">{group.tags.map(tag => <span key={tag} className="rounded-md bg-[var(--surface-alt)] px-2 py-1 text-[10px] font-semibold text-brand">{tag}</span>)}</div><button type="button" className="btn btn-outline btn-sm mt-5 w-full" onClick={() => copy(group)}><Copy size={13}/> Copy group</button></div>)}</div> : <div className="panel mt-5"><EmptyState icon={Hash} title="No matching groups" description="Try another search or create a new collection of hashtags." action={<button type="button" className="btn btn-primary" onClick={() => setModal(true)}>New group</button>}/></div>}<div className="panel mt-5 flex flex-wrap items-center justify-between gap-3 p-5"><div><h3 className="text-[13px] font-extrabold">Need a few new ideas?</h3><p className="mt-1 text-[11px] text-muted">Hashtag suggestions will be available when the AI assistant is connected.</p></div><Link href="/app/ai" className="btn btn-outline">Explore suggestions <ArrowRight size={14}/></Link></div><Modal open={modal} onClose={() => setModal(false)} title="Create a hashtag group" description="Keep related tags together for your next post."><form onSubmit={add} className="space-y-4"><div className="field"><label htmlFor="tag-group-name">Group name</label><input id="tag-group-name" className="input" required minLength={2} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Summer collection"/></div><div className="field"><label htmlFor="tag-group-tags">Hashtags</label><textarea id="tag-group-tags" className="textarea" required value={tags} onChange={e => setTags(e.target.value)} placeholder="#SummerStories, #MadeWithCare, #YourBrand"/><span className="text-[10px] text-muted">Separate tags with commas or spaces.</span></div><div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button><button type="submit" className="btn btn-primary">Create group</button></div></form></Modal><ConfirmDialog open={removeId !== null} onClose={() => setRemoveId(null)} title="Remove hashtag group?" description="This removes the group from this page." destructive confirmText="Remove group" onConfirm={() => { setGroups(g => g.filter(item => item.id !== removeId)); setRemoveId(null); toast("Group removed", undefined, "info"); }}/></div>;
}
