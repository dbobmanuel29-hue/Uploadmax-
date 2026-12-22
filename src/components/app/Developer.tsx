"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BookOpen, Code2, Copy, ExternalLink, KeyRound, LockKeyhole, Plus, RefreshCw, Server, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import { PageHeading } from "@/components/ui";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { useToast } from "@/components/providers";

type ApiKey = { id: string; label: string; prefix: string; scopes: string[]; active: boolean; createdAt?: string | null; lastUsedAt?: string | null };
type DeveloperApp = { id: string; name: string; description?: string; redirectUris?: string[]; status: string; keys: ApiKey[] };
type OAuthGrant = { clientId: string; name: string; scopes: string[]; status: string; connectedAt?: string | null };
type Tab = "applications" | "mcp" | "oauth" | "api" | "analytics" | "webhooks";

async function authHeaders() {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Please sign in again.");
  return { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" };
}

export default function DeveloperPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("applications");
  const [apps, setApps] = useState<DeveloperApp[]>([]);
  const [grants, setGrants] = useState<OAuthGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [appName, setAppName] = useState("");
  const [appDescription, setAppDescription] = useState("");
  const [appRedirectUris, setAppRedirectUris] = useState("");
  const [newKeyFor, setNewKeyFor] = useState<string | null>(null);
  const [keyLabel, setKeyLabel] = useState("Development key");
  const [keyScopes, setKeyScopes] = useState<string[]>(["workspace:read", "media:read"]);
  const [revealedKey, setRevealedKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [keyTestBusy, setKeyTestBusy] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ valid: boolean; message: string; application?: string; scopes?: string[] } | null>(null);
  const [authorizeAppId, setAuthorizeAppId] = useState("");
  const [authorizeRedirectUri, setAuthorizeRedirectUri] = useState("");
  const [authorizeScopes, setAuthorizeScopes] = useState<string[]>(["workspace:read", "media:read"]);
  const [authorizeUrl, setAuthorizeUrl] = useState("");
  const [pkceVerifier, setPkceVerifier] = useState("");
  const [pkceBusy, setPkceBusy] = useState(false);
  const [analytics, setAnalytics] = useState<{totalRequests:number;successfulRequests:number;failedRequests:number;requests:Array<Record<string,unknown>>;audit:Array<Record<string,unknown>>} | null>(null);
  const [webhooks, setWebhooks] = useState<Array<{id:string;url:string;events:string[];active:boolean}>>([]);
  const [webhookDeliveries, setWebhookDeliveries] = useState<Array<Record<string,unknown>>>([]);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookEvents, setWebhookEvents] = useState<string[]>(["media.created"]);
  const [webhookSecret, setWebhookSecret] = useState("");

  const mcpUrl = typeof window !== "undefined" ? `${window.location.origin}/api/mcp` : "https://uploadmax.vercel.app/api/mcp";
  const activeApps = useMemo(() => apps.filter(app => app.status === "active"), [apps]);

  async function loadApps() {
    setLoading(true);
    try {
      const response = await fetch("/api/developer/applications", { headers: await authHeaders(), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load applications.");
      setApps(data.applications || []);
    } catch (error) {
      toast("Developer centre", error instanceof Error ? error.message : "Could not load applications.", "error");
    } finally { setLoading(false); }
  }

  async function loadGrants() {
    try {
      const response = await fetch("/api/oauth/grants", { headers: await authHeaders(), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load connected applications.");
      setGrants(data.grants || []);
    } catch (error) {
      toast("Connected applications", error instanceof Error ? error.message : "Could not load connected applications.", "error");
    }
  }

  async function disconnectGrant(clientId: string) {
    if (!window.confirm("Disconnect this application? Its existing OAuth access and refresh tokens will stop working.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/oauth/grants", { method: "DELETE", headers: await authHeaders(), body: JSON.stringify({ clientId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The application could not be disconnected.");
      await loadGrants();
      toast("Application disconnected", "All OAuth sessions for this application have been revoked.", "success");
    } catch (error) {
      toast("Could not disconnect application", error instanceof Error ? error.message : "Please try again.", "error");
    } finally { setBusy(false); }
  }

  useEffect(() => { void loadApps(); void loadGrants(); }, []);

  async function updateApplication(app: DeveloperApp) {
    const name = window.prompt("Application name", app.name);
    if (name === null) return;
    const description = window.prompt("Application description", app.description || "");
    if (description === null) return;
    const redirectUrisText = window.prompt("OAuth callback URLs (one per line)", (app.redirectUris || []).join(String.fromCharCode(10)));
    if (redirectUrisText === null) return;
    setBusy(true);
    try {
      const response = await fetch("/api/developer/applications", { method: "PATCH", headers: await authHeaders(), body: JSON.stringify({ action: "update-application", applicationId: app.id, name, description }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Application could not be updated.");
      const redirectResponse = await fetch("/api/developer/applications", { method: "POST", headers: await authHeaders(), body: JSON.stringify({ action: "update-redirect-uris", applicationId: app.id, redirectUris: redirectUrisText.split(/\r?\n/).map(value => value.trim()).filter(Boolean) }) });
      const redirectData = await redirectResponse.json();
      if (!redirectResponse.ok) throw new Error(redirectData.error || "Callback URLs could not be updated.");
      await loadApps();
      toast("Application updated", "Your application details have been saved.", "success");
    } catch (error) { toast("Update failed", error instanceof Error ? error.message : "Please try again.", "error"); }
    finally { setBusy(false); }
  }

  async function setApplicationStatus(app: DeveloperApp) {
    const status = app.status === "active" ? "paused" : "active";
    if (!window.confirm(status === "paused" ? "Pause this application? Its API keys and OAuth connections will stop authenticating." : "Reactivate this application? Previously revoked API keys will remain revoked.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/developer/applications", { method: "PATCH", headers: await authHeaders(), body: JSON.stringify({ action: "set-application-status", applicationId: app.id, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Application status could not be changed.");
      await loadApps();
      toast("Application status updated", `Application is now ${status}.`, "success");
    } catch (error) { toast("Status update failed", error instanceof Error ? error.message : "Please try again.", "error"); }
    finally { setBusy(false); }
  }

  async function loadAnalytics() {
    try {
      const response = await fetch("/api/developer/metrics", { headers: await authHeaders(), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load analytics.");
      setAnalytics(data);
    } catch (error) { toast("Developer analytics", error instanceof Error ? error.message : "Could not load analytics.", "error"); }
  }

  async function loadWebhooks() {
    try {
      const response = await fetch("/api/developer/webhooks", { headers: await authHeaders(), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load webhooks.");
      setWebhooks(data.webhooks || []);
      setWebhookDeliveries(data.deliveries || []);
    } catch (error) { toast("Webhooks", error instanceof Error ? error.message : "Could not load webhooks.", "error"); }
  }

  async function createWebhook(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/developer/webhooks", { method: "POST", headers: await authHeaders(), body: JSON.stringify({ url: webhookUrl, events: webhookEvents }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Webhook could not be created.");
      setWebhookSecret(data.secret || ""); setWebhookUrl(""); await loadWebhooks();
      toast("Webhook created", "Copy the signing secret now. It will not be shown again.", "success");
    } catch (error) { toast("Webhook creation failed", error instanceof Error ? error.message : "Please try again.", "error"); }
    finally { setBusy(false); }
  }

  async function disableWebhook(id: string) {
    if (!window.confirm("Disable this webhook?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/developer/webhooks", { method: "DELETE", headers: await authHeaders(), body: JSON.stringify({ id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Webhook could not be disabled.");
      await loadWebhooks();
    } catch (error) { toast("Webhook action failed", error instanceof Error ? error.message : "Please try again.", "error"); }
    finally { setBusy(false); }
  }

  async function createApplication(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/developer/applications", { method: "POST", headers: await authHeaders(), body: JSON.stringify({ action: "create-application", name: appName, description: appDescription, redirectUris: appRedirectUris.split(/\r?\n/).map(value => value.trim()).filter(Boolean) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Application could not be created.");
      setAppName(""); setAppDescription(""); setAppRedirectUris(""); setShowCreate(false);
      await loadApps();
      toast("Application created", "Your new application is ready for an API key.", "success");
    } catch (error) {
      toast("Could not create application", error instanceof Error ? error.message : "Please try again.", "error");
    } finally { setBusy(false); }
  }

  async function createKey(appId: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/developer/applications", { method: "POST", headers: await authHeaders(), body: JSON.stringify({ action: "create-key", applicationId: appId, label: keyLabel, scopes: keyScopes }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "API key could not be created.");
      setRevealedKey(data.key || ""); setKeyTestResult(null); setNewKeyFor(null); setKeyLabel("Development key");
      await loadApps();
    } catch (error) {
      toast("Could not create API key", error instanceof Error ? error.message : "Please try again.", "error");
    } finally { setBusy(false); }
  }

  async function testGeneratedKey() {
    if (!revealedKey) return;
    setKeyTestBusy(true);
    setKeyTestResult(null);
    try {
      const response = await fetch("/api/developer/test-key", {
        method: "POST",
        headers: { Authorization: `Bearer ${revealedKey}` },
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "API key verification failed.");
      setKeyTestResult({ valid: true, message: data.message, application: data.application, scopes: data.scopes || [] });
      toast("API key verified", "The generated key is active and accepted by PostMax.", "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "API key verification failed.";
      setKeyTestResult({ valid: false, message });
      toast("API key test failed", message, "error");
    } finally {
      setKeyTestBusy(false);
    }
  }

  async function updateRecord(action: "revoke-key" | "delete-application", id: string) {
    const prompt = action === "revoke-key" ? "Revoke this API key? Any integration using it will stop working." : "Delete this application and revoke all its API keys?";
    if (!window.confirm(prompt)) return;
    setBusy(true);
    try {
      const response = await fetch("/api/developer/applications", { method: "PATCH", headers: await authHeaders(), body: JSON.stringify(action === "revoke-key" ? { action, keyId: id } : { action, applicationId: id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The change could not be saved.");
      await loadApps();
      toast(action === "revoke-key" ? "API key revoked" : "Application deleted", "The change has been applied.", "success");
    } catch (error) {
      toast("Action failed", error instanceof Error ? error.message : "Please try again.", "error");
    } finally { setBusy(false); }
  }

  async function generateAuthorizationUrl() {
    const app = activeApps.find(item => item.id === authorizeAppId);
    if (!app) { toast("Choose an application", "Create or select an active application first.", "error"); return; }
    if (!authorizeRedirectUri || !(app.redirectUris || []).includes(authorizeRedirectUri)) {
      toast("Register a callback URL", "Choose one of this application's registered redirect URIs.", "error");
      return;
    }
    setPkceBusy(true);
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const verifier = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      const challengeBytes = Array.from(new Uint8Array(digest), value => String.fromCharCode(value)).join("");
      const challenge = btoa(challengeBytes).split("+").join("-").split("/").join("_").replace(/=+$/g, "");
      const state = Array.from(crypto.getRandomValues(new Uint8Array(24)), value => value.toString(16).padStart(2, "0")).join("");
      const url = new URL("/oauth/authorize", window.location.origin);
      url.searchParams.set("client_id", app.id);
      url.searchParams.set("redirect_uri", authorizeRedirectUri);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("code_challenge", challenge);
      url.searchParams.set("code_challenge_method", "S256");
      url.searchParams.set("scope", authorizeScopes.join(" "));
      url.searchParams.set("state", state);
      setPkceVerifier(verifier);
      setAuthorizeUrl(url.toString());
    } catch {
      toast("Could not generate authorization URL", "This browser could not create a secure PKCE challenge.", "error");
    } finally { setPkceBusy(false); }
  }

  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }
    catch { toast("Copy unavailable", "Select and copy the value manually.", "error"); }
  }

  const tabs: { id: Tab; label: string; icon: typeof Code2 }[] = [
    { id: "applications", label: "Applications", icon: Code2 },
    { id: "mcp", label: "AI & MCP", icon: Sparkles },
    { id: "oauth", label: "OAuth 2.1", icon: ShieldCheck },
    { id: "api", label: "API reference", icon: BookOpen },
    { id: "analytics", label: "Usage analytics", icon: RefreshCw },
    { id: "webhooks", label: "Webhooks", icon: Server },
  ];

  return <div className="space-y-6">
    <PageHeading eyebrow="BUILD WITH POSTMAX" title="Developer centre" description="Create integrations, manage API credentials and connect compatible AI agents to your PostMax workspace." action={<span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-[10px] font-bold text-muted"><span className="h-2 w-2 rounded-full bg-emerald-500"/> Free developer preview</span>} />
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="panel p-4"><div className="flex items-center gap-2 text-muted"><Code2 size={16}/><span className="text-[10px] font-bold uppercase tracking-wider">Applications</span></div><p className="mt-3 text-2xl font-extrabold">{activeApps.length}</p><p className="mt-1 text-[11px] text-muted">Active integrations</p></div>
      <div className="panel p-4"><div className="flex items-center gap-2 text-muted"><KeyRound size={16}/><span className="text-[10px] font-bold uppercase tracking-wider">API keys</span></div><p className="mt-3 text-2xl font-extrabold">{apps.reduce((sum, app) => sum + app.keys.filter(key => key.active).length, 0)}</p><p className="mt-1 text-[11px] text-muted">Active credentials</p></div>
      <div className="panel p-4"><div className="flex items-center gap-2 text-muted"><Server size={16}/><span className="text-[10px] font-bold uppercase tracking-wider">MCP server</span></div><p className="mt-3 text-lg font-extrabold">Available</p><p className="mt-1 text-[11px] text-muted">Workspace and media tools</p></div>
    </div>

    <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
      {tabs.map(item => <button key={item.id} onClick={() => { setTab(item.id); if (item.id === "analytics") void loadAnalytics(); if (item.id === "webhooks") void loadWebhooks(); }} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-[11px] font-bold transition ${tab === item.id ? "bg-[var(--soft)] text-brand shadow-sm" : "text-muted hover:bg-[var(--surface-alt)]"}`}><item.icon size={15}/>{item.label}</button>)}
    </div>

    {tab === "applications" && <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-[15px] font-extrabold">Manage applications</h2><p className="mt-1 text-[11px] text-muted">Create an application for a website, tool or AI agent that needs PostMax access.</p></div><div className="flex gap-2"><button className="btn btn-secondary btn-sm" onClick={() => void loadApps()} disabled={loading}><RefreshCw size={13}/> Refresh</button><button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}><Plus size={14}/> Create application</button></div></div>
      {showCreate && <form onSubmit={createApplication} className="panel space-y-3 p-4 sm:p-5"><div className="flex items-center justify-between"><h3 className="text-[13px] font-extrabold">New application</h3><button type="button" className="icon-btn" onClick={() => setShowCreate(false)} aria-label="Close"><X size={15}/></button></div><label className="block text-[11px] font-bold">Application name<input className="input mt-1.5" required minLength={2} maxLength={70} value={appName} onChange={event => setAppName(event.target.value)} placeholder="e.g. My content assistant"/></label><label className="block text-[11px] font-bold">Description <span className="font-normal text-muted">(optional)</span><textarea className="input mt-1.5 min-h-20 py-2" maxLength={240} value={appDescription} onChange={event => setAppDescription(event.target.value)} placeholder="What will this integration do?"/></label><label className="block text-[11px] font-bold">OAuth redirect URI(s) <span className="font-normal text-muted">(one per line, optional)</span><textarea className="input mt-1.5 min-h-20 py-2 font-mono text-[10px]" value={appRedirectUris} onChange={event => setAppRedirectUris(event.target.value)} placeholder={"https://your-site.com/auth/postmax/callback\nhttp://localhost:3000/auth/postmax/callback"}/><span className="mt-1 block text-[10px] font-normal leading-relaxed text-muted">Use HTTPS for live websites. Localhost HTTP is allowed for development. Exact matches are required.</span></label><div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreate(false)}>Cancel</button><button className="btn btn-primary btn-sm" disabled={busy}>{busy ? "Creating…" : "Create application"}</button></div></form>}
      {revealedKey && <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-4 text-amber-950"><div className="flex items-start gap-2"><LockKeyhole size={17}/><div className="min-w-0 flex-1"><b className="text-[12px]">Copy your new API key now</b><p className="mt-1 text-[10px] leading-relaxed">This secret is shown only once. PostMax stores a one-way hash, so you cannot reveal it again later.</p><div className="mt-3 flex flex-wrap items-center gap-2"><code className="max-w-full break-all rounded-lg border border-amber-300 bg-white px-3 py-2 text-[11px]">{revealedKey}</code><button className="btn btn-secondary btn-sm" onClick={() => void copy(revealedKey)}><Copy size={13}/>{copied ? "Copied" : "Copy key"}</button><button className="btn btn-primary btn-sm" onClick={() => void testGeneratedKey()} disabled={keyTestBusy}><ShieldCheck size={13}/>{keyTestBusy ? "Testing…" : "Test API key"}</button><button className="icon-btn" onClick={() => { setRevealedKey(""); setKeyTestResult(null); }} aria-label="Dismiss"><X size={14}/></button></div>{keyTestResult && <div className={`mt-3 rounded-lg border p-3 text-[10px] ${keyTestResult.valid ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-red-300 bg-red-50 text-red-900"}`}><b>{keyTestResult.valid ? "API key test passed" : "API key test failed"}</b><p className="mt-1">{keyTestResult.message}</p>{keyTestResult.valid && <p className="mt-1">Application: {keyTestResult.application} · Permissions: {(keyTestResult.scopes || []).join(", ")}</p>}</div>}</div></div></div>}
      {loading ? <div className="panel p-8 text-center text-[12px] text-muted">Loading your applications…</div> : apps.length === 0 ? <div className="panel p-9 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-[var(--soft)] text-brand"><Code2 size={22}/></div><h3 className="mt-3 text-[14px] font-extrabold">No applications yet</h3><p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-muted">Create your first application to generate a private API key and connect your own tools to PostMax.</p><button className="btn btn-primary btn-sm mt-4" onClick={() => setShowCreate(true)}><Plus size={14}/> Create application</button></div> : <div className="space-y-3">{apps.map(app => <article key={app.id} className="panel p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--soft)] text-brand"><Code2 size={18}/></div><div className="min-w-0"><h3 className="text-[13px] font-extrabold">{app.name}</h3><p className="mt-1 text-[10px] text-muted">{app.description || "No description added."}</p><p className="mt-1 text-[9px] text-muted">Client ID: <code>{app.id}</code></p>{(app.redirectUris || []).length > 0 && <div className="mt-2 space-y-1"><span className="text-[9px] font-bold uppercase tracking-wider text-muted">Registered redirect URIs</span>{app.redirectUris?.map(uri => <code key={uri} className="block break-all text-[9px] text-muted">{uri}</code>)}</div>}</div></div><div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${app.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{app.status}</span><button className="btn btn-secondary btn-sm" onClick={() => void updateApplication(app)} disabled={busy}>Edit</button><button className="btn btn-secondary btn-sm" onClick={() => void setApplicationStatus(app)} disabled={busy}>{app.status === "active" ? "Pause" : "Resume"}</button><button className="icon-btn text-red-500" title="Delete application" onClick={() => void updateRecord("delete-application", app.id)} disabled={busy}><Trash2 size={15}/></button></div></div><div className="mt-4 border-t border-border pt-3"><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-[10px] font-bold">API credentials</b><button className="btn btn-secondary btn-sm" onClick={() => setNewKeyFor(newKeyFor === app.id ? null : app.id)}><Plus size={12}/> Create API key</button></div>{newKeyFor === app.id && <div className="mt-3 flex flex-wrap gap-2"><input className="input min-w-[170px] flex-1" value={keyLabel} onChange={event => setKeyLabel(event.target.value)} maxLength={60} placeholder="Key label"/><div className="flex w-full flex-wrap gap-3 text-[10px]"><label className="flex items-center gap-1.5"><input type="checkbox" checked={keyScopes.includes("workspace:read")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"workspace:read"] : old.filter(value => value !== "workspace:read"))}/> Workspace read</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={keyScopes.includes("media:read")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"media:read"] : old.filter(value => value !== "media:read"))}/> Media read</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={keyScopes.includes("media:write")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"media:write"] : old.filter(value => value !== "media:write"))}/> Edit media details</label><label className="flex items-center gap-1.5 text-red-600"><input type="checkbox" checked={keyScopes.includes("media:delete")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"media:delete"] : old.filter(value => value !== "media:delete"))}/> Delete media</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={keyScopes.includes("media:upload")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"media:upload"] : old.filter(value => value !== "media:upload"))}/> Upload media</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={keyScopes.includes("content:read")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"content:read"] : old.filter(value => value !== "content:read"))}/> Read content</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={keyScopes.includes("content:write")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"content:write"] : old.filter(value => value !== "content:write"))}/> Create and schedule content</label><label className="flex items-center gap-1.5 text-red-600"><input type="checkbox" checked={keyScopes.includes("content:delete")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"content:delete"] : old.filter(value => value !== "content:delete"))}/> Delete content</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={keyScopes.includes("social:publish")} onChange={event => setKeyScopes(old => event.target.checked ? [...old,"social:publish"] : old.filter(value => value !== "social:publish"))}/> Publish to Instagram</label></div><button className="btn btn-primary btn-sm" disabled={busy || !keyScopes.length} onClick={() => void createKey(app.id)}>Generate key</button><button className="btn btn-secondary btn-sm" onClick={() => setNewKeyFor(null)}>Cancel</button></div>}{app.keys.length === 0 ? <p className="mt-3 text-[10px] text-muted">No keys created for this application.</p> : <div className="mt-2 space-y-2">{app.keys.map(key => <div key={key.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2"><div className="min-w-0"><p className="text-[10px] font-bold">{key.label} <span className={key.active ? "text-emerald-700" : "text-muted"}>· {key.active ? "Active" : "Revoked"}</span></p><code className="text-[10px] text-muted">{key.prefix}••••••••</code><p className="mt-0.5 text-[9px] text-muted">Scopes: {key.scopes.join(", ")} · Last used: {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : "Never"}</p></div>{key.active && <button className="btn btn-secondary btn-sm !text-red-600" onClick={() => void updateRecord("revoke-key", key.id)} disabled={busy}>Revoke</button>}</div>)}</div>}</div></article>)}</div>}
    </section>}

    {tab === "mcp" && <section className="space-y-4">
      <div className="panel p-5 sm:p-6"><div className="flex items-start gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--soft)] text-brand"><Sparkles size={21}/></div><div><h2 className="text-[15px] font-extrabold">Connect an AI assistant via MCP</h2><p className="mt-1 text-[11px] leading-relaxed text-muted">The PostMax MCP server exposes scoped read and write tools to compatible AI clients. Connect with a PostMax API key or OAuth 2.1 access token.</p></div></div><div className="mt-5"><label className="text-[10px] font-bold uppercase tracking-wider text-muted">MCP server URL</label><div className="mt-1.5 flex flex-wrap gap-2"><code className="min-w-0 flex-1 break-all rounded-lg border border-border bg-[var(--surface-alt)] px-3 py-3 text-[11px]">{mcpUrl}</code><button className="btn btn-secondary btn-sm" onClick={() => void copy(mcpUrl)}><Copy size={13}/> Copy URL</button></div></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-border p-3"><b className="text-[11px]">Available tools</b><ul className="mt-2 space-y-2 text-[10px] leading-relaxed text-muted"><li><code>postmax_list_media</code> — read recent media library items.</li><li><code>postmax_workspace_summary</code> — get a media count and workspace summary.</li><li><code>postmax_search_media</code> / <code>postmax_get_media</code> — find and inspect individual files.</li><li><code>postmax_prepare_media_upload</code> — prepare a signed image/video upload (media:upload).</li><li><code>postmax_update_media</code> — rename or organize files (media:write).</li><li><code>postmax_delete_media</code> — permanently delete one file (media:delete + confirmation).</li></ul></div><div className="rounded-xl border border-border p-3"><b className="text-[11px]">Authentication</b><p className="mt-2 text-[10px] leading-relaxed text-muted">Use either a PostMax API key or an OAuth access token as a Bearer token. API keys can be revoked; OAuth grants can be revoked through the token revocation endpoint.</p></div></div></div>
      <div className="panel p-5"><h3 className="text-[13px] font-extrabold">Connect a custom MCP client</h3><ol className="mt-3 list-decimal space-y-2 pl-5 text-[11px] leading-relaxed text-muted"><li>Create an application in the Applications tab.</li><li>Generate an API key with only the scopes required. Add <code>media:upload</code> for signed uploads, <code>media:write</code> for edits or <code>media:delete</code> for permanent deletion.</li><li>In your MCP client, add a custom HTTP connector using the server URL above.</li><li>Authenticate with a PostMax API key, or use the OAuth authorization server metadata for an OAuth 2.1 + PKCE connection.</li><li>Ask your agent to list recent PostMax media or summarize your workspace.</li></ol><div className="mt-4 rounded-lg bg-[var(--surface-alt)] p-3"><b className="text-[10px]">Example prompt</b><p className="mt-1 text-[11px] text-muted">“Use PostMax to organize the file named brand-logo.png into the Brand Assets folder.”</p></div><p className="mt-3 text-[10px] leading-relaxed text-muted">Client compatibility varies. Some clients, including ChatGPT custom connectors, may require OAuth discovery and authorization rather than a manually supplied Bearer key. OAuth 2.1 with PKCE is supported. Request only the scopes your integration needs; users must approve the connection.</p></div>
    </section>}

    {tab === "oauth" && <section className="panel p-5 sm:p-6"><div className="flex items-start gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--soft)] text-brand"><ShieldCheck size={21}/></div><div><h2 className="text-[15px] font-extrabold">OAuth 2.1 authorization</h2><p className="mt-1 text-[11px] leading-relaxed text-muted">PostMax now supports the Authorization Code flow with PKCE (S256), scoped consent, token refresh and revocation for registered public clients.</p></div></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-border p-3"><span className="text-[9px] font-bold uppercase tracking-wider text-muted">Authorization endpoint</span><code className="mt-2 block break-all text-[10px]">/oauth/authorize</code></div><div className="rounded-xl border border-border p-3"><span className="text-[9px] font-bold uppercase tracking-wider text-muted">Token endpoint</span><code className="mt-2 block break-all text-[10px]">/api/oauth/token</code></div><div className="rounded-xl border border-border p-3"><span className="text-[9px] font-bold uppercase tracking-wider text-muted">Revocation endpoint</span><code className="mt-2 block break-all text-[10px]">/api/oauth/revoke</code></div><div className="rounded-xl border border-border p-3"><span className="text-[9px] font-bold uppercase tracking-wider text-muted">Authorization metadata</span><code className="mt-2 block break-all text-[10px]">/.well-known/oauth-authorization-server</code></div></div><div className="mt-4 rounded-xl bg-[var(--surface-alt)] p-4"><h3 className="text-[11px] font-extrabold">Supported permissions</h3><ul className="mt-2 space-y-2 text-[10px] text-muted"><li><code>workspace:read</code> — read basic workspace summary.</li><li><code>media:read</code> — read and search the connected user&apos;s media library.</li><li><code>media:upload</code> — prepare a short-lived signed Cloudinary upload for images or videos.</li><li><code>media:write</code> — rename media and change its folder or collection.</li><li><code>media:delete</code> — permanently delete media files from Cloudinary and PostMax.</li><li><code>social:publish</code> — publish images, carousels and Reels to a connected Instagram account.</li></ul><p className="mt-3 text-[10px] leading-relaxed text-muted">Public clients must use PKCE S256. Access tokens expire after 1 hour; rotating refresh tokens expire after 30 days. Tokens can be revoked. No client secret is issued or stored for browser/mobile public clients.</p></div><div className="mt-4 flex flex-wrap gap-2"><a className="btn btn-secondary btn-sm" href="/.well-known/oauth-authorization-server" target="_blank" rel="noreferrer">View OAuth metadata <ExternalLink size={13}/></a><a className="btn btn-secondary btn-sm" href="/.well-known/oauth-protected-resource" target="_blank" rel="noreferrer">View MCP resource metadata <ExternalLink size={13}/></a></div><p className="mt-4 text-[10px] leading-relaxed text-muted">To use OAuth, create an application and register its exact HTTPS callback URL in the Applications tab. For local testing, HTTP is accepted only on localhost. Ask the integration to use response_type=code, grant_type=authorization_code, code_challenge_method=S256 and the permissions above. This preview uses manually registered public clients; dynamic client registration and confidential client secrets are not enabled yet, so some AI connectors may need a supported manual client setup.</p><div className="mt-5 border-t border-border pt-5"><h3 className="text-[12px] font-extrabold">Authorization URL generator</h3><p className="mt-1 text-[10px] leading-relaxed text-muted">Generate a test authorization URL and PKCE verifier for one of your registered applications.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="block text-[10px] font-bold">Application<select className="input mt-1.5" value={authorizeAppId} onChange={event => { setAuthorizeAppId(event.target.value); setAuthorizeRedirectUri(activeApps.find(app => app.id === event.target.value)?.redirectUris?.[0] || ""); setAuthorizeUrl(""); setPkceVerifier(""); }}><option value="">Choose application</option>{activeApps.map(app => <option key={app.id} value={app.id}>{app.name}</option>)}</select></label><label className="block text-[10px] font-bold">Registered callback<select className="input mt-1.5" value={authorizeRedirectUri} onChange={event => { setAuthorizeRedirectUri(event.target.value); setAuthorizeUrl(""); setPkceVerifier(""); }}><option value="">Choose callback URL</option>{(activeApps.find(app => app.id === authorizeAppId)?.redirectUris || []).map(uri => <option key={uri} value={uri}>{uri}</option>)}</select></label></div><div className="mt-3 rounded-lg border border-border p-3"><b className="text-[10px]">Permissions to request</b><div className="mt-2 flex flex-wrap gap-3 text-[10px]"><label className="flex items-center gap-1.5"><input type="checkbox" checked={authorizeScopes.includes("workspace:read")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"workspace:read"] : old.filter(value => value !== "workspace:read"))}/> Workspace read</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={authorizeScopes.includes("media:read")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"media:read"] : old.filter(value => value !== "media:read"))}/> Media read</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={authorizeScopes.includes("media:write")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"media:write"] : old.filter(value => value !== "media:write"))}/> Edit media</label><label className="flex items-center gap-1.5 text-red-600"><input type="checkbox" checked={authorizeScopes.includes("media:delete")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"media:delete"] : old.filter(value => value !== "media:delete"))}/> Delete media</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={authorizeScopes.includes("media:upload")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"media:upload"] : old.filter(value => value !== "media:upload"))}/> Upload media</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={authorizeScopes.includes("content:read")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"content:read"] : old.filter(value => value !== "content:read"))}/> Read content</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={authorizeScopes.includes("content:write")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"content:write"] : old.filter(value => value !== "content:write"))}/> Create and schedule content</label><label className="flex items-center gap-1.5 text-red-600"><input type="checkbox" checked={authorizeScopes.includes("content:delete")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"content:delete"] : old.filter(value => value !== "content:delete"))}/> Delete content</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={authorizeScopes.includes("social:publish")} onChange={event => setAuthorizeScopes(old => event.target.checked ? [...old,"social:publish"] : old.filter(value => value !== "social:publish"))}/> Publish to Instagram</label></div><p className="mt-2 text-[9px] text-muted">Request only the access your integration actually needs. Users will see and approve the requested permissions.</p></div><button className="btn btn-primary btn-sm mt-3" onClick={() => void generateAuthorizationUrl()} disabled={pkceBusy || !authorizeAppId || !authorizeRedirectUri || !authorizeScopes.length}>{pkceBusy ? "Generating…" : "Generate authorization URL"}</button>{authorizeUrl && <div className="mt-3 space-y-3 rounded-xl border border-border p-3"><div><div className="flex items-center justify-between gap-2"><b className="text-[10px]">Authorization URL</b><button className="btn btn-secondary btn-sm" onClick={() => void copy(authorizeUrl)}><Copy size={12}/> Copy URL</button></div><code className="mt-2 block break-all text-[9px] leading-relaxed text-muted">{authorizeUrl}</code></div><div><b className="text-[10px]">PKCE code verifier</b><code className="mt-2 block break-all rounded-lg bg-[var(--surface-alt)] p-2 text-[10px]">{pkceVerifier}</code><p className="mt-1 text-[9px] leading-relaxed text-muted">Keep this verifier private and exchange it with the returned authorization code. Do not put it in a public URL or share it with another user.</p><button className="btn btn-secondary btn-sm mt-2" onClick={() => void copy(pkceVerifier)}><Copy size={12}/> Copy verifier</button></div></div>}</div><div className="mt-5 border-t border-border pt-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-[12px] font-extrabold">Connected applications</h3><p className="mt-1 text-[10px] text-muted">Applications that have been granted access to your PostMax account.</p></div><button className="btn btn-secondary btn-sm" onClick={() => void loadGrants()}>Refresh</button></div>{grants.length === 0 ? <p className="mt-3 rounded-lg bg-[var(--surface-alt)] p-3 text-[10px] text-muted">No external applications currently have access to your account.</p> : <div className="mt-3 space-y-2">{grants.map(grant => <div key={grant.clientId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"><div className="min-w-0"><b className="block text-[11px]">{grant.name}</b><p className="mt-1 text-[9px] text-muted">Permissions: {grant.scopes.join(", ")}</p><code className="mt-1 block break-all text-[9px] text-muted">{grant.clientId}</code></div><button className="btn btn-secondary btn-sm !text-red-600" disabled={busy} onClick={() => void disconnectGrant(grant.clientId)}>Disconnect</button></div>)}</div>}</div></section>}

    {tab === "api" && <section className="space-y-4">
      <div className="panel p-5 sm:p-6"><div className="flex items-start gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--soft)] text-brand"><BookOpen size={21}/></div><div><h2 className="text-[15px] font-extrabold">API reference</h2><p className="mt-1 text-[11px] leading-relaxed text-muted">Machine-readable OpenAPI descriptions and a quick start for the current MCP endpoint.</p></div></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><a className="subtle-card flex items-center justify-between p-4 hover:border-brand" href="/api/developer/openapi.json" target="_blank" rel="noreferrer"><span><b className="block text-[11px]">OpenAPI JSON</b><span className="mt-1 block text-[10px] text-muted">Download / inspect JSON schema</span></span><ExternalLink size={15}/></a><a className="subtle-card flex items-center justify-between p-4 hover:border-brand" href="/api/developer/openapi.yaml" target="_blank" rel="noreferrer"><span><b className="block text-[11px]">OpenAPI YAML</b><span className="mt-1 block text-[10px] text-muted">Download / inspect YAML schema</span></span><ExternalLink size={15}/></a></div></div>
      <div className="panel p-5"><h3 className="text-[13px] font-extrabold">Quick start</h3><p className="mt-1 text-[10px] text-muted">Send a JSON-RPC request to the MCP endpoint with your API key.</p><pre className="mt-3 overflow-x-auto rounded-xl bg-[#14231e] p-4 text-[10px] leading-relaxed text-[#d8eadc]"><code>{`curl -X POST "${mcpUrl}" \\
  -H "Authorization: Bearer YOUR_POSTMAX_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`}</code></pre><div className="mt-4 rounded-xl border border-border p-4"><h4 className="text-[11px] font-extrabold">REST API quick start</h4><p className="mt-1 text-[10px] text-muted">Read the active workspace or list/search media using the same bearer key.</p><pre className="mt-3 overflow-x-auto rounded-lg bg-[#14231e] p-3 text-[9px] leading-relaxed text-[#d8eadc]"><code>{`curl "${mcpUrl.replace("/mcp", "/developer/v1/media")}?type=image&limit=20" \\\n  -H "Authorization: Bearer YOUR_POSTMAX_API_KEY"`}</code></pre><p className="mt-2 text-[10px] text-muted">Workspace summary: <code>/api/developer/v1/workspace</code>. Media lookup: add <code>?id=MEDIA_ID</code>. Filename search: add <code>?q=logo</code>.</p><p className="mt-2 text-[10px] leading-relaxed text-muted">Upload: request <code>POST /api/developer/v1/media/upload</code> with <code>{"{ resourceType: \"image\" | \"video\" }"}</code> and <code>media:upload</code>, then upload directly to the returned Cloudinary URL within five minutes. Publish to Instagram: send <code>POST /api/developer/v1/publish</code> with <code>{"{ mediaType, mediaUrls, caption }"}</code> and the <code>social:publish</code> scope. Media must already be uploaded to your PostMax Cloudinary workspace. You can also pass postId from GET /api/developer/v1/content to publish a saved draft or scheduled calendar item; it will move into Published history. Scheduled items are not auto-published at their scheduled time. Write actions: send <code>PATCH /api/developer/v1/media</code> with JSON <code>{"{ id, name, folder, collection }"}</code> and the <code>media:write</code> scope. Permanent deletion uses <code>DELETE /api/developer/v1/media?id=MEDIA_ID</code>, the <code>media:delete</code> scope and header <code>X-PostMax-Confirm: DELETE</code>.</p></div><div className="mt-4"><h4 className="text-[11px] font-bold">Current scope and permissions</h4><p className="mt-1 text-[10px] leading-relaxed text-muted">The MCP API supports workspace summaries, media discovery, signed media upload preparation, media metadata updates and media deletion. Use media:upload to prepare a five-minute Cloudinary upload signature, media:write to rename or organize files, and media:delete for permanent deletion. Write tools are only exposed when the credential has the exact permission. Results and mutations are restricted to the authenticated user&apos;s active workspace. Rate limit: 120 requests per minute per application. REST API publishing is available for Instagram with social:publish; automatic scheduled publishing is not enabled yet.</p></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-border p-4"><h4 className="text-[11px] font-extrabold">MCP integration guide</h4><ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[10px] leading-relaxed text-muted"><li>Create an application and generate a key.</li><li>Grant only the required scopes: workspace:read, media:read, media:upload, media:write or media:delete.</li><li>Configure the client URL as shown in AI & MCP.</li><li>Send a JSON-RPC initialize request, then call tools/list and tools/call.</li><li>Revoke the key immediately if it is exposed.</li></ol></div><div className="rounded-xl border border-border p-4"><h4 className="text-[11px] font-extrabold">OAuth 2.1 guide</h4><ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[10px] leading-relaxed text-muted"><li>Register exact HTTPS callback URLs.</li><li>Use Authorization Code with PKCE S256.</li><li>Validate the returned state value.</li><li>Exchange the code with the token endpoint.</li><li>Store refresh tokens securely and revoke grants when no longer needed.</li></ol><p className="mt-2 text-[10px] text-muted">Discovery: <code>/.well-known/oauth-authorization-server</code></p></div></div>
      <div className="mt-4 rounded-xl border border-border p-4"><h4 className="text-[11px] font-extrabold">Webhook signature verification</h4><p className="mt-2 text-[10px] leading-relaxed text-muted">Compute HMAC-SHA256 over the exact raw request body using the webhook secret, then compare it with the hexadecimal value after sha256= in X-PostMax-Signature. Use a constant-time comparison. Do not parse and re-serialize the JSON before verifying.</p></div></div>
    </section>}
    {tab === "analytics" && <section className="space-y-4">
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-[15px] font-extrabold">API usage analytics</h2><p className="mt-1 text-[11px] text-muted">Request activity recorded by the PostMax developer API.</p></div><button className="btn btn-secondary btn-sm" onClick={() => void loadAnalytics()}>Refresh</button></div>
      <div className="grid gap-3 sm:grid-cols-3"><div className="panel p-4"><p className="text-[10px] text-muted">Recorded requests</p><p className="mt-2 text-2xl font-extrabold">{analytics?.totalRequests ?? "—"}</p><p className="text-[9px] text-muted">Last 30 days</p></div><div className="panel p-4"><p className="text-[10px] text-muted">Successful</p><p className="mt-2 text-2xl font-extrabold text-emerald-600">{analytics?.successfulRequests ?? "—"}</p></div><div className="panel p-4"><p className="text-[10px] text-muted">Failed</p><p className="mt-2 text-2xl font-extrabold text-red-600">{analytics?.failedRequests ?? "—"}</p></div></div>
      <div className="panel p-4"><h3 className="text-[12px] font-extrabold">Recent API activity</h3>{!analytics?.requests?.length ? <p className="mt-3 text-[10px] text-muted">No API activity has been recorded yet. MCP requests will appear here.</p> : <div className="mt-3 space-y-2">{analytics.requests.map(row => <div key={String(row.id)} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[var(--surface-alt)] p-3 text-[10px]"><span>{String(row.method || row.endpoint || "API request")} · {String(row.appId || "")}</span><span className={row.outcome === "success" ? "text-emerald-700" : "text-red-600"}>{String(row.outcome || "unknown")} · {String(row.durationMs || 0)}ms</span>{Boolean(row.detail) && <p className="w-full text-[9px] text-muted">{String(row.detail)}</p>}</div>)}</div>}</div>
      <div className="panel p-4"><h3 className="text-[12px] font-extrabold">Security audit log</h3>{!analytics?.audit?.length ? <p className="mt-3 text-[10px] text-muted">No developer account changes recorded yet.</p> : <div className="mt-3 space-y-2">{analytics.audit.map(row => <div key={String(row.id)} className="rounded-lg bg-[var(--surface-alt)] p-3 text-[10px]">{String(row.action)} · {String(row.targetId || "")}</div>)}</div>}</div>
    </section>}
    {tab === "webhooks" && <section className="space-y-4">
      <div><h2 className="text-[15px] font-extrabold">Webhooks</h2><p className="mt-1 text-[11px] text-muted">Send signed HTTPS event notifications to your own application.</p></div>
      {webhookSecret && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"><b className="text-[11px]">Copy your webhook signing secret now</b><code className="mt-2 block break-all rounded bg-white p-2 text-[10px]">{webhookSecret}</code><button className="btn btn-secondary btn-sm mt-2" onClick={() => void copy(webhookSecret)}>Copy secret</button><button className="btn btn-secondary btn-sm ml-2 mt-2" onClick={() => setWebhookSecret("")}>Dismiss</button></div>}
      <form onSubmit={createWebhook} className="panel space-y-3 p-4"><label className="block text-[10px] font-bold">HTTPS endpoint<input className="input mt-1.5" type="url" required value={webhookUrl} onChange={event => setWebhookUrl(event.target.value)} placeholder="https://your-app.com/postmax/webhook"/></label><div className="space-y-2 text-[10px]"><b>Events</b>{[{id:"media.created",label:"Media uploaded"},{id:"application.created",label:"Application created"},{id:"application.updated",label:"Application updated"},{id:"application.paused",label:"Application paused"},{id:"application.activated",label:"Application activated"},{id:"application.deleted",label:"Application deleted"},{id:"api_key.created",label:"API key created"},{id:"api_key.revoked",label:"API key revoked"},{id:"oauth.connected",label:"OAuth application connected"}].map(item => <label key={item.id} className="flex items-center gap-2"><input type="checkbox" checked={webhookEvents.includes(item.id)} onChange={event => setWebhookEvents(old => event.target.checked ? [...old,item.id] : old.filter(value => value !== item.id))}/>{item.label}</label>)}</div><button className="btn btn-primary btn-sm" disabled={busy || !webhookEvents.length}>Create webhook</button></form>
      <div className="panel p-4"><h3 className="text-[12px] font-extrabold">Registered endpoints</h3>{!webhooks.length ? <p className="mt-3 text-[10px] text-muted">No webhook endpoints configured.</p> : <div className="mt-3 space-y-2">{webhooks.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] p-3"><div className="min-w-0"><code className="break-all text-[10px]">{item.url}</code><p className="mt-1 text-[9px] text-muted">{item.events.join(", ")} · {item.active ? "Active" : "Disabled"}</p></div>{item.active && <button className="btn btn-secondary btn-sm !text-red-600" onClick={() => void disableWebhook(item.id)} disabled={busy}>Disable</button>}</div>)}</div>}</div>
      <div className="panel p-4"><h3 className="text-[12px] font-extrabold">Recent delivery attempts</h3>{!webhookDeliveries.length ? <p className="mt-3 text-[10px] text-muted">No webhook deliveries have been recorded yet.</p> : <div className="mt-3 space-y-2">{webhookDeliveries.map(item => <div key={String(item.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-alt)] p-3 text-[10px]"><span>{String(item.event)} · HTTP {String(item.status || 0)}</span><span className={item.outcome === "delivered" ? "text-emerald-700" : "text-red-600"}>{String(item.outcome)}</span></div>)}</div>}</div>
      <p className="text-[10px] leading-relaxed text-muted">Webhook requests include X-PostMax-Event, X-PostMax-Delivery and X-PostMax-Signature headers. Verify the HMAC-SHA256 signature using the secret shown once. Delivery attempts are logged; automatic retries and replay are not yet enabled.</p>
    </section>}
  </div>;
}
