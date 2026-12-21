"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { AlertTriangle, Check, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useToast } from "@/components/providers";
import { getFirebaseAuth } from "@/lib/firebase/client";

type Workspace = { id: string; name: string; role: string; status: string; ownerId?: string | null };

export function WorkspaceManagement() {
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function request(path: string, token: string, init: RequestInit = {}) {
    const response = await fetch(path, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The workspace request failed.");
    return data;
  }

  async function load(current: User, preferred?: string) {
    const data = await request("/api/workspaces", await current.getIdToken());
    const active = (data.workspaces || []).filter((item: Workspace) => item.status === "active");
    setItems(active);
    const next = active.find((item: Workspace) => item.id === (preferred || selectedId)) || active[0];
    setSelectedId(next?.id || "");
    setName(next?.name || "");
  }

  useEffect(() => onAuthStateChanged(getFirebaseAuth(), async current => {
    setUser(current);
    if (!current) { setLoading(false); return; }
    try { await load(current); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load workspaces."); }
    finally { setLoading(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []), []);

  const selected = items.find(item => item.id === selectedId);
  const canManage = selected?.role === "owner";

  async function saveName() {
    if (!user || !selectedId || name.trim().length < 2) return;
    setBusy(true); setError("");
    try {
      await request("/api/workspace-settings", await user.getIdToken(), { method: "PATCH", body: JSON.stringify({ workspaceId: selectedId, name: name.trim() }) });
      await load(user, selectedId);
      toast("Workspace renamed", "The new name is saved for this workspace.", "success");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not rename workspace."); }
    finally { setBusy(false); }
  }

  async function deleteWorkspace() {
    if (!user || !selected || !canManage) return;
    const typed = window.prompt(`This permanently deletes "${selected.name}" and removes its members' access. Type the exact workspace name to continue:`);
    if (typed === null) return;
    if (typed.trim() !== selected.name) { setError("The workspace name did not match. Nothing was deleted."); return; }
    if (!window.confirm(`Permanently delete "${selected.name}"? This cannot be undone.`)) return;
    setBusy(true); setError("");
    try {
      await request("/api/workspace-settings", await user.getIdToken(), { method: "DELETE", body: JSON.stringify({ workspaceId: selected.id, confirmName: typed.trim() }) });
      const data = await request("/api/workspaces", await user.getIdToken());
      const active = (data.workspaces || []).filter((item: Workspace) => item.status === "active");
      setItems(active);
      const next = active.find((item: Workspace) => item.role === "owner") || active[0];
      setSelectedId(next?.id || "");
      setName(next?.name || "");
      toast("Workspace deleted", "Its workspace access and workspace media have been removed.", "success");
      window.location.reload();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete workspace."); }
    finally { setBusy(false); }
  }

  return <section className="panel p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-[13px] font-extrabold">Workspace management</h2><p className="mt-1 text-[10px] text-muted">Rename or permanently delete workspaces you own. Your PostMax account remains separate.</p></div>
      <button type="button" className="btn btn-outline btn-sm" disabled={loading || busy || !user} onClick={() => user && load(user)}><RefreshCw size={13}/> Refresh</button>
    </div>
    {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">{error}</p>}
    {loading ? <p className="mt-4 text-[11px] text-muted">Loading your workspaces…</p> : !items.length ? <p className="mt-4 text-[11px] text-muted">No active workspaces found.</p> : <>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="field"><label htmlFor="workspace-to-manage">Choose workspace</label><select id="workspace-to-manage" className="input" value={selectedId} onChange={event => { const next = items.find(item => item.id === event.target.value); setSelectedId(event.target.value); setName(next?.name || ""); setError(""); }} disabled={busy}>{items.map(item => <option key={item.id} value={item.id}>{item.name} · {item.role}</option>)}</select></div>
        <div className="field"><label htmlFor="workspace-name-edit">Workspace name</label><div className="flex gap-2"><input id="workspace-name-edit" className="input min-w-0 flex-1" value={name} onChange={event => setName(event.target.value)} maxLength={60} minLength={2} disabled={!canManage || busy}/><button type="button" className="btn btn-outline" onClick={saveName} disabled={!canManage || busy || name.trim().length < 2 || name.trim() === selected?.name} title="Save workspace name"><Check size={14}/></button></div></div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-alt)] p-4">
        <div className="flex min-w-0 items-start gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600"/><div><b className="block text-[11px]">Delete this workspace</b><p className="mt-1 text-[10px] leading-relaxed text-muted">{canManage ? "Only owners can delete. You must own at least one other active workspace. This removes workspace membership, invitations and its stored media." : "Only the workspace owner can rename or delete this workspace."}</p></div></div>
        <button type="button" className="btn btn-outline btn-sm !border-red-200 !text-red-700" disabled={!canManage || busy || items.filter(item => item.role === "owner").length < 2} onClick={deleteWorkspace}><Trash2 size={13}/> Delete workspace</button>
      </div>
      {items.filter(item => item.role === "owner").length < 2 && canManage && <p className="mt-2 text-[10px] text-muted">You cannot delete your last owned workspace. Create or become owner of another workspace first.</p>}
    </>}
  </section>;
}
