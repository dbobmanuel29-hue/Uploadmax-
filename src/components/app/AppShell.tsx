"use client";

import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { getFirebaseAuth } from "@/lib/firebase/client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ArrowLeft, ArrowRight, BarChart3, Bell, CalendarDays, Code2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Command, CreditCard, FileBarChart2, FileCheck2, FilePenLine, FolderOpen, Hash, Home, Inbox, LayoutDashboard, LogOut, Megaphone, Menu, MessageCircle, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings2, ShieldCheck, Sparkles, UsersRound, WandSparkles, X, type LucideIcon } from "lucide-react";
import { Avatar, Badge, Brand } from "@/components/ui";
import { useNotificationCenter } from "@/components/providers";
import dynamic from "next/dynamic";

const PageLoading = () => <div className="space-y-4"><div className="skeleton h-7 w-48"/><div className="skeleton h-4 w-72 max-w-full"/><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><div className="skeleton h-28"/><div className="skeleton h-28"/><div className="skeleton h-28"/></div><div className="skeleton h-64"/></div>;
const OverviewPage = dynamic(() => import("./Overview"), { loading: PageLoading });
const ComposerPage = dynamic(() => import("./Composer"), { loading: PageLoading });
const LibraryPage = dynamic(() => import("./Library"), { loading: PageLoading });
const CalendarPage = dynamic(() => import("./Calendar"), { loading: PageLoading });
const AnalyticsPage = dynamic(() => import("./Analytics"), { loading: PageLoading });
const ReportsPage = dynamic(() => import("./Analytics").then(module => module.ReportsPage), { loading: PageLoading });
const AccountsPage = dynamic(() => import("./Content").then(module => module.AccountsPage), { loading: PageLoading });
const ContentListPage = dynamic(() => import("./Content").then(module => module.ContentListPage), { loading: PageLoading });
const HashtagsPage = dynamic(() => import("./Content").then(module => module.HashtagsPage), { loading: PageLoading });
const CampaignsPage = dynamic(() => import("./InboxCampaigns").then(module => module.CampaignsPage), { loading: PageLoading });
const InboxPage = dynamic(() => import("./InboxCampaigns").then(module => module.InboxPage), { loading: PageLoading });
const AssistantPage = dynamic(() => import("./Assistant"), { loading: PageLoading });
const DeveloperPage = dynamic(() => import("./Developer"), { loading: PageLoading });
const SettingsPage = dynamic(() => import("./TeamSettings").then(module => module.SettingsPage), { loading: PageLoading });
const TeamPage = dynamic(() => import("./TeamSettings").then(module => module.TeamPage), { loading: PageLoading });
const BillingPage = dynamic(() => import("./BillingSupport").then(module => module.BillingPage), { loading: PageLoading });
const NotificationsPage = dynamic(() => import("./BillingSupport").then(module => module.NotificationsPage), { loading: PageLoading });
const SupportPage = dynamic(() => import("./BillingSupport").then(module => module.SupportPage), { loading: PageLoading });

type NavItem = { label: string; href: string; icon: LucideIcon };
const navGroups: { label: string; items: NavItem[] }[] = [
  { label: "START HERE", items: [{ label: "Home", href: "/app", icon: Home }, { label: "Create a post", href: "/app/create", icon: Plus }, { label: "My posts", href: "/app/library", icon: FolderOpen }, { label: "Calendar", href: "/app/calendar", icon: CalendarDays }] },
  { label: "CONNECT", items: [{ label: "Social accounts", href: "/app/accounts", icon: UsersRound }, { label: "Messages", href: "/app/inbox", icon: Inbox }, { label: "Insights", href: "/app/analytics", icon: BarChart3 }] },
];
const moreNavGroups: { label: string; items: NavItem[] }[] = [
  { label: "POST TOOLS", items: [{ label: "Scheduled posts", href: "/app/scheduled", icon: CalendarDays }, { label: "Drafts", href: "/app/drafts", icon: FilePenLine }, { label: "Published posts", href: "/app/published", icon: FileCheck2 }, { label: "Campaigns", href: "/app/campaigns", icon: Megaphone }, { label: "Hashtags", href: "/app/hashtags", icon: Hash }, { label: "AI assistant", href: "/app/ai", icon: WandSparkles }] },
  { label: "ACCOUNT", items: [{ label: "Team", href: "/app/team", icon: UsersRound }, { label: "Reports", href: "/app/reports", icon: FileBarChart2 }, { label: "Billing", href: "/app/billing", icon: CreditCard }, { label: "Settings", href: "/app/settings", icon: Settings2 }, { label: "Developer", href: "/app/developer", icon: Code2 }, { label: "Help & support", href: "/app/support", icon: CircleHelp }] },
];
export const appSections = ["create", "library", "calendar", "scheduled", "drafts", "published", "accounts", "analytics", "inbox", "campaigns", "hashtags", "ai", "team", "reports", "billing", "settings", "developer", "support", "notifications"];

function ActivePage({ section }: { section: string }) {
  switch (section) {
    case "create": return <ComposerPage/>; case "library": return <LibraryPage/>; case "calendar": return <CalendarPage/>;
    case "scheduled": return <ContentListPage type="scheduled"/>; case "drafts": return <ContentListPage type="drafts"/>; case "published": return <ContentListPage type="published"/>;
    case "accounts": return <AccountsPage/>; case "analytics": return <AnalyticsPage/>; case "inbox": return <InboxPage/>; case "campaigns": return <CampaignsPage/>;
    case "hashtags": return <HashtagsPage/>; case "ai": return <AssistantPage/>; case "developer": return <DeveloperPage/>; case "team": return <TeamPage/>; case "reports": return <ReportsPage/>;
    case "billing": return <BillingPage/>; case "settings": return <SettingsPage/>; case "support": return <SupportPage/>; case "notifications": return <NotificationsPage/>;
    default: return <OverviewPage/>;
  }
}

export default function AppShell({ section }: { section: string }) {
  const pathname = usePathname(); const router = useRouter(); const { notifications, markRead, markAllRead } = useNotificationCenter();
  const [collapsed, setCollapsed] = useState(false); const [moreOpen, setMoreOpen] = useState(false); const [mobileOpen, setMobileOpen] = useState(false); const [workspaceOpen, setWorkspaceOpen] = useState(false); const [workspace, setWorkspace] = useState("My workspace"); const [workspaceItems, setWorkspaceItems] = useState<{ id: string; name: string; role: string; status: string }[]>([]); const [currentWorkspaceId, setCurrentWorkspaceId] = useState(""); const [switchingWorkspace, setSwitchingWorkspace] = useState(false); const [switchingWorkspaceName, setSwitchingWorkspaceName] = useState(""); const [accountName, setAccountName] = useState("My account"); const [accountEmail, setAccountEmail] = useState(""); const [accountPhoto, setAccountPhoto] = useState<string | undefined>(undefined); const [accountReady, setAccountReady] = useState(false); const [bellOpen, setBellOpen] = useState(false); const [profileOpen, setProfileOpen] = useState(false); const [commandOpen, setCommandOpen] = useState(false); const [search, setSearch] = useState(""); const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const saved = localStorage.getItem("postmax-sidebar"); if (saved === "collapsed") setCollapsed(true); }, []);
  const authLoadRef = useRef(0);
  useEffect(() => {
    return onAuthStateChanged(getFirebaseAuth(), async user => {
      const loadId = ++authLoadRef.current;
      if (!user) {
        setAccountReady(false);
        router.replace("/auth/sign-in");
        return;
      }
      // Keep the shell on its loading state until the persisted workspace has
      // been resolved. This prevents the default label and profile workspace
      // from flashing before the active workspace is known.
      setAccountReady(false);
      setAccountName(user.displayName || "My account");
      setAccountEmail(user.email || "");
      setAccountPhoto(user.photoURL || undefined);
      setWorkspaceItems([]);
      setCurrentWorkspaceId("");
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        if (!response.ok) throw new Error("Profile service is temporarily unavailable.");
        const data = await response.json();
        const profile = data.profile;
        if (!profile?.onboardingComplete) {
          if (loadId === authLoadRef.current) router.replace("/auth/onboarding");
          return;
        }
        if (loadId !== authLoadRef.current) return;
        setAccountName(profile.displayName || user.displayName || "My account");
        setAccountEmail(user.email || "");
        setAccountPhoto(profile.photoURL || user.photoURL || undefined);

        const workspaceResponse = await fetch("/api/workspaces", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        if (!workspaceResponse.ok) throw new Error("Workspace list is temporarily unavailable.");
        const workspaceData = await workspaceResponse.json();
        const allWorkspaces = workspaceData.workspaces || [];
        const available = allWorkspaces.filter((item: { status?: string }) => item.status === "active");
        const selected = available.find((item: { id: string }) => item.id === profile.defaultWorkspaceId) || available[0];
        if (loadId !== authLoadRef.current) return;
        // Keep locked workspaces visible in the switcher so users understand plan restrictions.
        setWorkspaceItems(allWorkspaces);
        if (selected) {
          setCurrentWorkspaceId(selected.id);
          setWorkspace(selected.name || "My workspace");
          if (profile.defaultWorkspaceId !== selected.id) {
            await fetch("/api/workspaces", {
              method: "PATCH",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ workspaceId: selected.id }),
              cache: "no-store",
            });
          }
        } else {
          setWorkspace(profile.workspaceName || "My workspace");
        }
      } catch (error) {
        if (loadId === authLoadRef.current) {
          console.error("PostMax account/workspace loading failed; keeping the signed-in session:", error);
          setWorkspace("My workspace");
        }
      } finally {
        if (loadId === authLoadRef.current) setAccountReady(true);
      }
    });
  }, [router]);

  useEffect(() => { setMobileOpen(false); setBellOpen(false); setProfileOpen(false); setWorkspaceOpen(false); setCommandOpen(false); }, [pathname]);
  useEffect(() => { function key(event: KeyboardEvent) { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setCommandOpen(value => !value); } if (event.key === "Escape") { setCommandOpen(false); setBellOpen(false); setProfileOpen(false); setWorkspaceOpen(false); setMobileOpen(false); } } window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, []);
  useEffect(() => { if (commandOpen) setTimeout(() => searchRef.current?.focus(), 10); }, [commandOpen]);
  const unread = notifications.filter(n => !n.read).length; const allNav = [...navGroups, ...moreNavGroups].flatMap(g => g.items); const active = allNav.find(n => n.href === pathname); const results = allNav.filter(n => n.label.toLowerCase().includes(search.toLowerCase()));
  async function changeWorkspace(nextId: string) {
    if (!nextId || nextId === currentWorkspaceId || switchingWorkspace) { setWorkspaceOpen(false); return; }
    const user = getFirebaseAuth().currentUser;
    if (!user) { router.replace("/auth/sign-in"); return; }
    const selected = workspaceItems.find(item => item.id === nextId);
    setSwitchingWorkspaceName(selected?.name || "your workspace");
    setSwitchingWorkspace(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ workspaceId: nextId }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not switch workspace.");
      // A full reload is intentional: every page and data query must initialize
      // again against the newly persisted workspace, not retain previous state.
      window.location.reload();
    } catch (error) {
      console.error("PostMax workspace switch failed:", error);
      setSwitchingWorkspace(false);
      setSwitchingWorkspaceName("");
      window.alert(error instanceof Error ? error.message : "Could not switch workspace.");
    }
  }
  const toggleCollapsed = () => { setCollapsed(current => { localStorage.setItem("postmax-sidebar", current ? "expanded" : "collapsed"); return !current; }); };
  if (!accountReady) return <div className="grid min-h-screen place-items-center bg-canvas"><span className="text-[12px] font-semibold text-muted">Loading your PostMax workspace…</span></div>;
  return <div className="app-shell">{mobileOpen && <button type="button" className="mobile-sidebar-overlay" aria-label="Close navigation" onClick={() => setMobileOpen(false)}/>}<aside className={`app-sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`} aria-label="Workspace navigation"><div className="sidebar-brand"><Brand href="/app" compact={collapsed && !mobileOpen}/>{mobileOpen && <button type="button" className="icon-btn lg:hidden" aria-label="Close menu" onClick={() => setMobileOpen(false)}><X size={17}/></button>}</div><div className="relative"><button type="button" className="sidebar-workspace w-[calc(100%-22px)]" onClick={() => setWorkspaceOpen(!workspaceOpen)} title="Your personal workspace"><span className="workspace-logo">{workspace.charAt(0)}</span>{(!collapsed || mobileOpen) && <><span className="min-w-0 flex-1 text-left"><b className="block truncate text-[11px]">{workspace}</b><span className="block text-[9px] text-muted capitalize">Your role: {workspaceItems.find(item => item.id === currentWorkspaceId)?.role || "member"}</span></span><ChevronDown size={13} className="text-muted"/></>}</button>{workspaceOpen && <div className="header-dropdown !left-3 !right-auto !top-[57px] !w-[min(290px,calc(100vw-90px))] !min-w-0 !max-w-[calc(100vw-90px)]"><div className="border-b border-border px-3 py-2"><b className="text-[10px] uppercase tracking-wide text-muted">Your workspaces</b></div>{workspaceItems.length ? workspaceItems.map(item => <button type="button" key={item.id} disabled={switchingWorkspace || item.status === "locked"} onClick={() => changeWorkspace(item.id)} className="dropdown-item w-full"><span className="workspace-logo !h-7 !w-7 text-[10px]">{(item.name || "W").charAt(0).toUpperCase()}</span><span className="min-w-0 flex-1 text-left"><b className="block truncate text-[11px]">{item.name}</b><span className="block text-[9px] capitalize text-muted">{item.status === "locked" ? "Locked by plan · upgrade to unlock" : "Your role: " + item.role}</span></span>{currentWorkspaceId === item.id && <CheckIcon/>}</button>) : <div className="px-3 py-3 text-[11px] text-muted">No active workspaces were found for this account.</div>}{switchingWorkspace && <div className="px-3 py-2 text-[10px] text-muted">Switching workspace…</div>}</div>}</div><nav className="sidebar-scroll" aria-label="Primary application navigation">{navGroups.map(group => <div key={group.label}>{!collapsed && <div className="nav-group-label">{group.label}</div>}{collapsed && <div className="h-3"/>}{group.items.map(item => <Link key={item.href} href={item.href} title={collapsed ? item.label : undefined} className={`sidebar-nav-link ${pathname === item.href ? "active" : ""}`}><item.icon size={16} strokeWidth={1.85}/>{(!collapsed || mobileOpen) && <span>{item.label}</span>}</Link>)}</div>)}{accountEmail.toLowerCase() === "dbobmanuel29@gmail.com" && <div className="mt-2"><Link href="/admin" title={collapsed ? "Admin dashboard" : undefined} className={`sidebar-nav-link ${pathname.startsWith("/admin") ? "active" : ""}`}><ShieldCheck size={16} strokeWidth={1.85}/>{(!collapsed || mobileOpen) && <span>Admin dashboard</span>}</Link></div>}<div className="mt-3">{(!collapsed || mobileOpen) && <button type="button" className="nav-group-label flex w-full items-center justify-between text-left" onClick={() => setMoreOpen(v => !v)}>MORE TOOLS <ChevronDown size={12} className={`transition-transform ${moreOpen ? "rotate-180" : ""}`}/></button>}{moreOpen && moreNavGroups.map(group => <div key={group.label}>{!collapsed && <div className="nav-group-label !mt-2 !text-[9px]">{group.label}</div>}{group.items.map(item => <Link key={item.href} href={item.href} title={collapsed ? item.label : undefined} className={`sidebar-nav-link ${pathname === item.href ? "active" : ""}`}><item.icon size={16} strokeWidth={1.85}/>{(!collapsed || mobileOpen) && <span>{item.label}</span>}</Link>)}</div>)}</div></nav><div className="sidebar-bottom"><Link href="/" title="Return to the PostMax website" className={`sidebar-nav-link mb-2 ${collapsed && !mobileOpen ? "justify-center" : ""}`}><ArrowLeft size={16} strokeWidth={1.85}/>{(!collapsed || mobileOpen) && <span>Back to website</span>}</Link><Link href="/app/settings" className={`sidebar-profile ${collapsed && !mobileOpen ? "justify-center" : ""}`}><Avatar initials={accountName.split(" ").map(part => part[0]).join("").slice(0,2).toUpperCase()} image={accountPhoto} size="sm"/>{(!collapsed || mobileOpen) && <><span className="min-w-0 flex-1 text-left"><b className="block truncate text-[11px]">{accountName}</b><span className="block truncate text-[9px] text-muted">{accountEmail}</span></span><Settings2 size={14} className="text-muted"/></>}</Link></div></aside>
    <div className="app-main"><header className="app-topbar"><div className="flex min-w-0 items-center gap-3"><button type="button" className="icon-btn mobile-topbar-btn" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={19}/></button><button type="button" className="icon-btn hidden min-[851px]:inline-flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleCollapsed}>{collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button><div className="hidden h-5 w-px bg-[var(--line)] sm:block"/><div className="min-w-0 text-[11px]"><span className="hidden text-muted sm:inline">Workspace <ChevronRight size={12} className="mx-1 inline"/></span><b className="truncate">{active?.label || (section === "notifications" ? "Notifications" : "Overview")}</b></div></div><div className="topbar-actions"><Link href="/" className="btn btn-outline btn-sm hidden sm:inline-flex" aria-label="Return to PostMax website"><ArrowLeft size={14}/> Website</Link><button type="button" className="topbar-search input-icon-wrap hidden sm:block" onClick={() => setCommandOpen(true)} aria-label="Open page search"><Search size={15}/><span className="input flex items-center !pr-2 text-[11px] text-muted">Search pages... <kbd className="ml-auto rounded border border-border px-1 text-[9px]">⌘K</kbd></span></button><Link href="/app/create" className="btn btn-primary btn-sm topbar-create"><Plus size={14}/> Create</Link><div className="relative"><button type="button" className="icon-btn relative" aria-label="Open notifications" aria-expanded={bellOpen} onClick={() => { setBellOpen(!bellOpen); setProfileOpen(false); }}><Bell size={18}/>{unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full border border-surface bg-[#d77b6c]"/>}</button>{bellOpen && <div className="header-dropdown !w-[310px] !max-w-[calc(100vw-25px)]"><div className="flex items-center justify-between px-2 py-2"><b className="text-[12px]">Notifications <span className="text-muted">({unread})</span></b><button type="button" className="text-[10px] font-bold text-brand" onClick={() => { markAllRead();  }}>Mark all read</button></div><div className="max-h-[340px] overflow-y-auto">{notifications.slice(0,4).map(n => <button type="button" key={n.id} className="dropdown-item !items-start border-t border-border" onClick={() => markRead(n.id)}><span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read ? "bg-[var(--line)]" : "bg-[#549864]"}`}/><span><b className="block text-[11px]">{n.title}</b><span className="mt-0.5 block text-[10px] leading-relaxed text-muted">{n.detail}</span></span></button>)}</div><Link href="/app/notifications" className="!justify-center border-t border-border !text-brand">View all notifications <ArrowRight size={13}/></Link></div>}</div><div className="relative"><button type="button" className="flex items-center gap-2 rounded-full p-0.5 hover:bg-[var(--surface-alt)]" aria-label="Open profile menu" aria-expanded={profileOpen} onClick={() => { setProfileOpen(!profileOpen); setBellOpen(false); }}><Avatar initials={accountName.split(" ").map(part => part[0]).join("").slice(0,2).toUpperCase()} image={accountPhoto} size="sm"/><ChevronDown size={13} className="hidden text-muted sm:block"/></button>{profileOpen && <div className="header-dropdown !min-w-[200px]"><div className="border-b border-border px-3 py-2"><b className="text-[11px]">{accountName}</b><p className="text-[10px] text-muted">{accountEmail}</p></div><Link href="/app/settings"><Settings2 size={15}/> Settings</Link><Link href="/app/billing"><CreditCard size={15}/> Billing</Link><Link href="/app/support"><CircleHelp size={15}/> Help &amp; support</Link><button type="button" className="dropdown-item border-t border-border" onClick={async () => { await getFirebaseAuth().signOut(); router.replace("/auth/sign-in"); }}><LogOut size={15}/> Sign out</button></div>}</div></div></header><main className="app-content page-enter" key={pathname}><ActivePage section={section}/></main></div>
    {switchingWorkspace && <div className="fixed inset-0 z-[100] grid place-items-center bg-black/45 px-5 backdrop-blur-sm" role="status" aria-live="polite"><div className="w-full max-w-[300px] rounded-2xl border border-border bg-surface p-6 text-center shadow-2xl"><span className="mx-auto mb-4 block h-8 w-8 animate-spin rounded-full border-[3px] border-[var(--line)] border-t-[var(--brand)]"/><b className="block text-[13px]">Switching workspace</b><p className="mt-2 text-[11px] text-muted">Taking you to {switchingWorkspaceName} and refreshing your PostMax data…</p></div></div>}
    {commandOpen && <div className="modal-overlay !items-start pt-[12vh]" onMouseDown={e => { if (e.target === e.currentTarget) setCommandOpen(false); }}><div className="w-full max-w-[510px] overflow-hidden rounded-[14px] border border-border bg-surface shadow-2xl" role="dialog" aria-modal="true" aria-label="Search pages"><div className="flex items-center gap-3 border-b border-border px-4"><Search size={18} className="text-muted"/><input ref={searchRef} className="h-[55px] min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--faint)]" placeholder="Where would you like to go?" value={search} onChange={e => setSearch(e.target.value)}/><button type="button" onClick={() => setCommandOpen(false)} className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted">ESC</button></div><div className="max-h-[350px] overflow-y-auto p-2">{results.length ? results.map(item => <Link href={item.href} key={item.href} onClick={() => { setCommandOpen(false); setSearch(""); }} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[12px] font-semibold hover:bg-[var(--surface-alt)]"><item.icon size={16} className="text-brand"/>{item.label}<ArrowRight size={13} className="ml-auto text-muted"/></Link>) : <div className="px-3 py-8 text-center text-[12px] text-muted">No matching pages. Try another search.</div>}</div><div className="border-t border-border px-4 py-2 text-[10px] text-muted">Tip: press ⌘K or Ctrl+K anywhere to search.</div></div></div>}
  </div>;
}
function CheckIcon() { return <span className="ml-auto text-[12px] text-brand">✓</span>; }
