"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getFirebaseAuth } from "@/lib/firebase/client";
import Link from "next/link";
import { AlertCircle, ArrowRight, CalendarClock, Check, ChevronDown, Copy, Ellipsis, ExternalLink, FilePenLine, FolderOpen, Hash, Link2, Plus, Search, ShieldCheck, Trash2, UsersRound } from "lucide-react";
import { Badge, ConfirmDialog, EmptyState, Modal, PageHeading, PlatformIcon, PlatformStack, SectionHeading, statusTone } from "@/components/ui";
import { useToast } from "@/components/providers";
import type { Platform, Post } from "@/lib/types";

export function ContentListPage({ type }: { type: "scheduled" | "drafts" | "published" }) {
  const { toast } = useToast();
  const [items, setItems] = useState<Post[]>([]);
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("All platforms");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState("");
  const title = type === "scheduled" ? "Scheduled posts" : type === "drafts" ? "Drafts" : "Published posts";

  async function loadItems() {
    setLoading(true); setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again to load your workspace content.");
      const token = await user.getIdToken();
      const profileResponse = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const profile = await profileResponse.json().catch(() => ({}));
      if (!profileResponse.ok) throw new Error(profile.error || "Could not identify your active workspace.");
      const workspaceId = profile.profile?.defaultWorkspaceId;
      if (typeof workspaceId !== "string" || !workspaceId) throw new Error("No active workspace was found.");
      const endpoint = type === "published"
        ? `/api/social/instagram/published?workspaceId=${encodeURIComponent(workspaceId)}`
        : `/api/content?workspaceId=${encodeURIComponent(workspaceId)}&status=${type === "drafts" ? "draft" : "scheduled"}`;
      const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not load your content.");
      setItems((result.posts || []).map((item: any) => {
        const date = new Date(item.publishedAt || item.scheduledAt || item.updatedAt || item.createdAt || Date.now());
        const platforms = (Array.isArray(item.platforms) && item.platforms.length ? item.platforms : item.platform === "Instagram" ? ["Instagram"] : []) as Platform[];
        return {
          id: item.id,
          title: item.title || item.caption?.trim()?.slice(0, 72) || (type === "published" ? "Instagram post" : "Untitled post"),
          caption: item.caption || "",
          platforms,
          status: (type === "published" ? "Published" : type === "drafts" ? "Draft" : "Scheduled") as Post["status"],
          date: type === "scheduled" ? date.toISOString().slice(0, 10) : date.toLocaleDateString(),
          time: date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          image: item.mediaUrls?.[0] || "",
          author: "You",
        };
      }));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Workspace content could not be loaded.";
      setError(message); toast("Content unavailable", message, "error");
    } finally { setLoading(false); }
  }

  async function deleteItem(postId: string) {
    try {
      setDeleting(postId);
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again to manage workspace content.");
      const token = await user.getIdToken();
      const profileResponse = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const profile = await profileResponse.json().catch(() => ({}));
      const workspaceId = profile.profile?.defaultWorkspaceId;
      if (!profileResponse.ok || typeof workspaceId !== "string") throw new Error(profile.error || "Could not identify your workspace.");
      const response = await fetch(`/api/content?workspaceId=${encodeURIComponent(workspaceId)}&postId=${encodeURIComponent(postId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Post could not be deleted.");
      setItems(current => current.filter(item => item.id !== postId));
      toast("Post deleted", "The item was removed from this workspace.", "success");
    } catch (cause) {
      toast("Could not delete post", cause instanceof Error ? cause.message : "Please try again.", "error");
    } finally { setDeleting(""); }
  }

  useEffect(() => {
    void loadItems();
    const refresh = () => { void loadItems(); };
    window.addEventListener("postmax:workspace-changed", refresh);
    return () => window.removeEventListener("postmax:workspace-changed", refresh);
  }, [type]);

  const visible = items.filter(post => (platform === "All platforms" || post.platforms.includes(platform as Platform)) && `${post.title} ${post.caption}`.toLowerCase().includes(query.toLowerCase()));
  return <div>
    <PageHeading eyebrow="YOUR CONTENT" title={title} description={type === "published" ? "A record of posts successfully published through PostMax." : type === "scheduled" ? "Posts saved to your scheduled queue. Automatic publishing depends on an enabled delivery worker." : "Drafts saved to this workspace so you can return to them later."} action={<Link href="/app/create" className="btn btn-primary"><Plus size={15}/> Create post</Link>}/>
    <div className="panel mt-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2"><div className="input-icon-wrap min-w-[190px] flex-1"><Search size={15}/><input className="input" placeholder="Search posts..." aria-label="Search posts" value={query} onChange={e => setQuery(e.target.value)}/></div><select className="select !w-auto" aria-label="Filter posts by platform" value={platform} onChange={e => setPlatform(e.target.value)}><option>All platforms</option>{(["Instagram", "YouTube", "LinkedIn"] as Platform[]).map(p => <option key={p}>{p}</option>)}</select></div>
      <div className="mt-4 border-t border-border pt-4 text-[11px] font-semibold text-muted">{loading ? "Loading…" : `${visible.length} ${visible.length === 1 ? "post" : "posts"}`}</div>
      {error && <div role="alert" className="mt-3 rounded-lg border border-[#d8a36b]/40 bg-[#d8a36b]/10 p-3 text-[11px]">{error}<button type="button" className="ml-2 font-bold text-brand" onClick={() => loadItems()}>Try again</button></div>}
      {loading ? <p className="py-12 text-center text-[11px] text-muted">Loading your workspace content…</p> : visible.length ? <div className="mt-2 divide-y divide-[var(--line)]">{visible.map(post => <div key={post.id} className="flex flex-wrap items-center gap-3 py-3"><div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--surface-alt)]">{post.image ? <img src={post.image} alt="" className="h-full w-full object-cover"/> : null}</div><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-extrabold">{post.title}</p><p className="mt-1 line-clamp-1 text-[10px] text-muted">{post.caption}</p><p className="mt-1 text-[10px] text-muted">{post.date} · {post.time}</p></div><PlatformStack platforms={post.platforms}/><Badge tone={post.status === "Published" ? "green" : post.status === "Scheduled" ? "blue" : "neutral"}>{post.status}</Badge>{type !== "published" && <button type="button" className="btn btn-outline btn-sm" disabled={deleting === post.id} onClick={() => deleteItem(post.id)}><Trash2 size={12}/>{deleting === post.id ? "Deleting…" : "Delete"}</button>}</div>)}</div> : <EmptyState icon={FilePenLine} title={type === "published" ? "No PostMax publications yet" : type === "scheduled" ? "No scheduled posts yet" : "No saved drafts yet"} description={type === "published" ? "Posts published through a connected PostMax channel will appear here. Posts published directly in Instagram before connecting PostMax are imported when Meta makes them available." : "Save a draft or schedule a post from Composer. It will be stored in this workspace."} action={<Link href="/app/create" className="btn btn-primary">Create post</Link>}/>}
    </div>
  </div>;
}

export function AccountsPage() {
  const { toast } = useToast();
  const [workspaceId, setWorkspaceId] = useState("");
  const [accounts, setAccounts] = useState<{ id: string; provider: string; status: string; connectedAt: string | null; availableAccounts?: { id: string; username: string | null }[]; assetDiscoveryStatus?: string; confirmedAccount?: { id: string; username: string | null } | null }[]>([]);
  const [youtubeAccount, setYoutubeAccount] = useState<{ id: string; status: string; connectedAt: string | null; channel: { id: string; title: string; thumbnail: string | null } | null } | null>(null);
  const [connectingYouTube, setConnectingYouTube] = useState(false);
  const [disconnectingYouTube, setDisconnectingYouTube] = useState(false);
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
    const youtubeResponse = await fetch(`/api/social/youtube?workspaceId=${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const youtubeData = await youtubeResponse.json().catch(() => ({}));
    if (!youtubeResponse.ok) throw new Error(youtubeData.error || "Could not load YouTube connection.");
    setYoutubeAccount(youtubeData.account || null);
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

  async function connectYouTube() {
    if (!workspaceId || connectingYouTube) return;
    setConnectingYouTube(true); setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Please sign in again.");
      const response = await fetch("/api/social/youtube/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ workspaceId }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.authorizationUrl) throw new Error(data.error || "YouTube connection is not configured yet.");
      window.location.assign(data.authorizationUrl);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "YouTube connection failed.";
      setError(message); toast("YouTube isn't ready yet", message, "error"); setConnectingYouTube(false);
    }
  }
  async function disconnectYouTube() {
    if (!workspaceId || disconnectingYouTube) return;
    if (!window.confirm("Disconnect YouTube from this workspace? Existing videos on your channel will not be deleted.")) return;
    setDisconnectingYouTube(true); setError("");
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Please sign in again.");
      const response = await fetch("/api/social/youtube", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ workspaceId }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not disconnect YouTube.");
      await loadAccounts();
      toast("YouTube disconnected", "You can reconnect the channel whenever you want.", "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "YouTube disconnection failed.";
      setError(message); toast("Disconnection failed", message, "error");
    } finally { setDisconnectingYouTube(false); }
  }

  const instagram = accounts.find(account => account.provider === "instagram");
  return <div>
    <PageHeading eyebrow="YOUR CHANNELS" title="Social accounts" description="Connect your channels through their official authorization flows."/>
    {error && <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[#d8a36b]/40 bg-[#d8a36b]/10 p-3 text-[11px]"><AlertCircle size={16} className="shrink-0"/><span>{error}</span></div>}
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {(["Instagram", "YouTube", "LinkedIn"] as Platform[]).map(platform => {
        const isInstagram = platform === "Instagram";
        const isYouTube = platform === "YouTube";
        const connected = (isInstagram && !!instagram) || (isYouTube && !!youtubeAccount);
        return <section key={platform} className="panel p-5">
          <div className="flex items-center justify-between">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--surface-alt)]"><PlatformIcon platform={platform} size={22} color/></span>
            <Badge tone={connected ? "green" : "neutral"}>{loading ? "Checking…" : connected ? (isInstagram ? (instagram.confirmedAccount?.id ? "Connected" : instagram.status === "authorized_pending_asset_selection" ? "Authorized · setup needed" : instagram.status) : youtubeAccount?.status === "connected" ? "Connected" : "Authorized · setup needed") : "Not connected"}</Badge>
          </div>
          <h2 className="mt-5 text-[15px] font-extrabold">{platform}</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">{isInstagram ? connected ? (instagram.confirmedAccount ? "Instagram account selected for this workspace." : instagram.availableAccounts?.length ? "Meta authorization is saved. Select the Instagram account PostMax should use." : "Meta authorization is saved, but no Instagram asset has been confirmed yet. Check the Meta configuration assigned Instagram assets.") : "Connect an Instagram professional account through Meta." : isYouTube ? connected ? (youtubeAccount?.channel?.title ? `Connected channel: ${youtubeAccount.channel.title}` : "YouTube authorization is saved. Channel details are being checked.") : "Connect your YouTube channel with Google. PostMax requests permission to view your channel and upload videos." : "Connect through the official provider authorization flow."}</p>
          {isInstagram && connected && !instagram.confirmedAccount && instagram.availableAccounts?.length ? <div className="mt-4 space-y-2">{instagram.availableAccounts.map(account => <div key={account.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3"><span className="truncate text-[11px] font-bold">{account.username ? "@" + account.username : account.id}</span><button type="button" disabled={confirmingAccount} onClick={() => confirmInstagramAccount(account.id)} className="btn btn-primary btn-sm shrink-0">{confirmingAccount ? "Saving…" : "Use account"}</button></div>)}</div> : null}
          {isInstagram ? connected ? <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" disabled={loading || connecting || disconnecting} onClick={connectInstagram} className="btn btn-outline btn-sm disabled:opacity-60">{connecting ? "Redirecting…" : "Reconnect"}</button><button type="button" disabled={loading || disconnecting} onClick={disconnectInstagram} className="btn btn-danger btn-sm disabled:opacity-60">{disconnecting ? "Disconnecting…" : "Disconnect"}</button></div> : <button type="button" disabled={loading || connecting || !workspaceId} onClick={connectInstagram} className="btn btn-outline btn-sm mt-5 w-full disabled:opacity-60">{connecting ? "Redirecting to Meta…" : "Connect Instagram"}</button> : isYouTube ? connected ? <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" disabled={loading || connectingYouTube || disconnectingYouTube} onClick={connectYouTube} className="btn btn-outline btn-sm disabled:opacity-60">{connectingYouTube ? "Redirecting…" : "Reconnect"}</button><button type="button" disabled={loading || disconnectingYouTube} onClick={disconnectYouTube} className="btn btn-danger btn-sm disabled:opacity-60">{disconnectingYouTube ? "Disconnecting…" : "Disconnect"}</button></div> : <button type="button" disabled={loading || connectingYouTube || !workspaceId} onClick={connectYouTube} className="btn btn-outline btn-sm mt-5 w-full disabled:opacity-60">{connectingYouTube ? "Redirecting to Google…" : "Connect YouTube"}</button> : <button type="button" disabled className="btn btn-outline btn-sm mt-5 w-full opacity-60">Coming next</button>}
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
