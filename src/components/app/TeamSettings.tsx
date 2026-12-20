"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Copy, ShieldCheck, UsersRound } from "lucide-react";
import { onAuthStateChanged, updateProfile, type User } from "firebase/auth";
import { Avatar, EmptyState, PageHeading, SectionHeading } from "@/components/ui";
import { useToast } from "@/components/providers";
import { getFirebaseAuth } from "@/lib/firebase/client";

type WorkspaceRole = "owner" | "admin" | "manager" | "editor" | "viewer";
type WorkspaceItem = { id: string; name: string; role: WorkspaceRole; status: string };
type TeamMember = { uid: string; displayName: string; email: string; photoURL: string | null; role: WorkspaceRole; status: string; joinedAt: string | null };
type TeamInvite = { tokenHash: string; email: string; role: WorkspaceRole; inviteUrl: string | null; expiresAt: string | null; createdAt: string | null };

export function TeamPage() {
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invitations, setInvitations] = useState<TeamInvite[]>([]);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, "owner">>("editor");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const selectedWorkspace = workspaces.find(item => item.id === workspaceId);
  const canManage = selectedWorkspace?.role === "owner" || selectedWorkspace?.role === "admin";
  const isOwner = selectedWorkspace?.role === "owner";

  async function requestJson(path: string, token: string, init: RequestInit = {}) {
    const response = await fetch(path, {
      ...init,
      headers: { ...(init.headers || {}), Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  async function loadTeam(currentUser: User, preferredId?: string) {
    const token = await currentUser.getIdToken();
    const data = await requestJson("/api/workspaces", token);
    const profileData = await requestJson("/api/profile", token);
    const active = (data.workspaces || []).filter((item: WorkspaceItem) => item.status === "active");
    setWorkspaces(active);
    const defaultId = typeof profileData.profile?.defaultWorkspaceId === "string" ? profileData.profile.defaultWorkspaceId : "";
    const preferred = preferredId || defaultId;
    const nextId = preferred && active.some((item: WorkspaceItem) => item.id === preferred)
      ? preferred : workspaceId && active.some((item: WorkspaceItem) => item.id === workspaceId)
        ? workspaceId : active[0]?.id || "";
    setWorkspaceId(nextId);
    if (!nextId) { setMembers([]); setInvitations([]); return; }
    const memberData = await requestJson(`/api/workspace-members?workspaceId=${encodeURIComponent(nextId)}`, token);
    setMembers(memberData.members || []);
    const selected = active.find((item: WorkspaceItem) => item.id === nextId);
    if (selected?.role === "owner" || selected?.role === "admin") {
      const inviteData = await requestJson(`/api/workspace-invitations?workspaceId=${encodeURIComponent(nextId)}`, token);
      setInvitations(inviteData.invitations || []);
    } else setInvitations([]);
  }

  useEffect(() => {
    return onAuthStateChanged(getFirebaseAuth(), async current => {
      setUser(current);
      if (!current) { setLoading(false); return; }
      try {
        await loadTeam(current);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not load your workspace team.");
      } finally { setLoading(false); }
    });
  // loadTeam intentionally runs on initial auth and explicit refreshes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createWorkspace(event: FormEvent) {
    event.preventDefault();
    if (!user || newWorkspaceName.trim().length < 2) return;
    setCreatingWorkspace(true); setError("");
    try {
      const token = await user.getIdToken();
      const data = await requestJson("/api/workspaces", token, {
        method: "POST", body: JSON.stringify({ name: newWorkspaceName.trim() }),
      });
      const workspace = data.workspace as WorkspaceItem | undefined;
      if (!workspace?.id) throw new Error("The workspace was created but its ID was not returned.");
      await requestJson("/api/workspaces", token, {
        method: "PATCH", body: JSON.stringify({ workspaceId: workspace.id }),
      });
      toast("Workspace created", "Your new workspace is ready.", "success");
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create this workspace.");
    } finally { setCreatingWorkspace(false); }
  }

  async function refresh(preferredId?: string) {
    if (!user) return;
    await loadTeam(user, preferredId);
  }

  async function invite(event: FormEvent) {
    event.preventDefault();
    if (!user || !workspaceId || !email.trim()) return;
    setBusy(true); setError(""); setInviteUrl("");
    try {
      const data = await requestJson("/api/workspace-invitations", await user.getIdToken(), {
        method: "POST", body: JSON.stringify({ workspaceId, email: email.trim(), role: inviteRole }),
      });
      setInviteUrl(data.inviteUrl || "");
      setEmail("");
      await refresh(workspaceId);
      toast("Invitation created", "Copy the private link and send it to the invited person.", "success");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the invitation.");
    } finally { setBusy(false); }
  }

  async function changeRole(member: TeamMember, role: WorkspaceRole) {
    if (!user || !workspaceId || role === member.role) return;
    setBusy(true); setError("");
    try {
      await requestJson("/api/workspace-members", await user.getIdToken(), {
        method: "PATCH", body: JSON.stringify({ workspaceId, uid: member.uid, role }),
      });
      await refresh(workspaceId);
      toast("Member role updated", `${member.email || member.displayName} now has the ${role} role.`, "success");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this member.");
      await refresh(workspaceId).catch(() => {});
    } finally { setBusy(false); }
  }

  async function removeMember(member: TeamMember) {
    if (!user || !workspaceId || !window.confirm(`Remove ${member.email || member.displayName || "this member"} from this workspace?`)) return;
    setBusy(true); setError("");
    try {
      await requestJson("/api/workspace-members", await user.getIdToken(), {
        method: "DELETE", body: JSON.stringify({ workspaceId, uid: member.uid }),
      });
      await refresh(workspaceId);
      toast("Member removed", "Workspace access has been revoked.", "success");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove this member.");
    } finally { setBusy(false); }
  }

  async function revokeInvitation(invitation: TeamInvite) {
    if (!user || !workspaceId || !window.confirm(`Revoke the invitation for ${invitation.email}?`)) return;
    setBusy(true); setError("");
    try {
      await requestJson("/api/workspace-invitations", await user.getIdToken(), {
        method: "DELETE", body: JSON.stringify({ workspaceId, tokenHash: invitation.tokenHash }),
      });
      await refresh(workspaceId);
      toast("Invitation revoked", "That invitation link can no longer be used.", "success");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not revoke this invitation.");
    } finally { setBusy(false); }
  }

  async function copyInvitationUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied", "Share it with the invited person.", "success");
    } catch {
      setError("Could not copy automatically. Open the invitation link field and copy it manually.");
    }
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    await copyInvitationUrl(inviteUrl);
  }

  return <div>
    <PageHeading eyebrow="BETTER TOGETHER" title="Team & collaboration" description="Manage workspace members, access levels and invitations."/>
    <div className="mt-5 space-y-4">
      <section className="panel flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-[13px] font-extrabold">Workspace</h2><p className="mt-1 text-[10px] text-muted">Choose which team you want to manage.</p></div>
        <select className="input min-w-[220px] sm:max-w-[300px]" value={workspaceId} disabled={loading || !workspaces.length} onChange={async event => { const id = event.target.value; setWorkspaceId(id); setError(""); setBusy(true); try { await refresh(id); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load this workspace."); } finally { setBusy(false); } }}>
          {workspaces.length ? workspaces.map(item => <option key={item.id} value={item.id}>{item.name} · {item.role}</option>) : <option value="">No workspace found</option>}
        </select>
      </section>
      <form onSubmit={createWorkspace} className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1"><label htmlFor="new-workspace-name" className="text-[11px] font-bold">Create another workspace</label><p className="mt-1 text-[10px] text-muted">Separate teams can have their own members and access roles.</p></div>
        <input id="new-workspace-name" className="input sm:max-w-[240px]" value={newWorkspaceName} onChange={event => setNewWorkspaceName(event.target.value)} placeholder="e.g. Brand Studio" maxLength={60} minLength={2}/>
        <button type="submit" className="btn btn-outline" disabled={creatingWorkspace || newWorkspaceName.trim().length < 2}>{creatingWorkspace ? "Creating…" : "Create workspace"}</button>
      </form>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[11px] text-red-700">{error}</p>}
      {loading ? <div className="panel p-6 text-[12px] text-muted">Loading workspace members…</div> : !workspaceId ? <div className="panel p-6"><EmptyState icon={UsersRound} title="No workspace available" description="Complete account setup or accept a workspace invitation to see your team here."/></div> : <>
        <section className="panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-[13px] font-extrabold">Members <span className="text-muted">({members.length})</span></h2><p className="mt-1 text-[10px] text-muted">People with access to this workspace.</p></div><span className="rounded-full bg-[var(--surface-alt)] px-3 py-1 text-[10px] font-bold capitalize">{selectedWorkspace?.role || "member"}</span></div>
          <div className="mt-4 divide-y divide-[var(--line)]">
            {members.map(member => <div key={member.uid} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar initials={(member.displayName || member.email || "U").split(/[\s@.]/).filter(Boolean).map(part => part[0]).join("").slice(0,2).toUpperCase()} image={member.photoURL || undefined}/>
              <div className="min-w-[130px] flex-1"><b className="block text-[11px]">{member.displayName || member.email || "Workspace member"} {member.uid === user?.uid && <span className="font-normal text-muted">(you)</span>}</b><span className="text-[10px] text-muted">{member.email}</span></div>
              {canManage && member.role !== "owner" ? <div className="flex items-center gap-2"><select aria-label={`Role for ${member.email}`} className="input !h-8 !w-[112px] !py-1 text-[10px]" value={member.role} disabled={busy || (!isOwner && member.role === "admin")} onChange={event => changeRole(member, event.target.value as WorkspaceRole)}>{(["admin","manager","editor","viewer"] as WorkspaceRole[]).filter(role => isOwner || role !== "admin").map(role => <option key={role} value={role}>{role}</option>)}</select><button type="button" className="btn btn-outline btn-sm !px-2" disabled={busy || (!isOwner && member.role === "admin")} onClick={() => removeMember(member)}>Remove</button></div> : <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1 text-[10px] font-semibold capitalize">{member.role}</span>}
            </div>)}
            {!members.length && <p className="py-5 text-[11px] text-muted">No members were returned for this workspace.</p>}
          </div>
        </section>
        {canManage && <section className="panel p-5 sm:p-6">
          <h2 className="text-[13px] font-extrabold">Invite a teammate</h2><p className="mt-1 text-[10px] text-muted">Create a secure, single-use invitation link valid for seven days.</p>
          <form onSubmit={invite} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px_auto]">
            <input className="input" type="email" placeholder="teammate@example.com" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254}/>
            <select className="input" value={inviteRole} onChange={event => setInviteRole(event.target.value as Exclude<WorkspaceRole,"owner">)}><option value="editor">Editor</option><option value="manager">Manager</option><option value="viewer">Viewer</option>{isOwner && <option value="admin">Admin</option>}</select>
            <button type="submit" className="btn btn-primary" disabled={busy || !email.trim()}>{busy ? "Please wait…" : "Create invite"}</button>
          </form>
          {inviteUrl && <div className="mt-4 rounded-lg border border-[var(--line)] bg-[var(--surface-alt)] p-3"><p className="mb-2 text-[10px] font-semibold">Private invitation link — share only with the invited person</p><div className="flex flex-col gap-2 sm:flex-row"><input className="input min-w-0 flex-1 text-[10px]" readOnly value={inviteUrl}/><button type="button" className="btn btn-outline btn-sm" onClick={copyInvite}>Copy link</button></div><p className="mt-2 text-[10px] text-muted">PostMax does not send invitation emails yet. The invited person must sign in with the invited email and verify it.</p></div>}
        </section>}
        {canManage && <section className="panel p-5 sm:p-6">
          <h2 className="text-[13px] font-extrabold">Pending invitations <span className="text-muted">({invitations.length})</span></h2>
          {invitations.length ? <div className="mt-3 divide-y divide-[var(--line)]">{invitations.map(item => <div key={item.tokenHash} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-[140px] flex-1"><b className="block text-[11px]">{item.email}</b><span className="text-[10px] capitalize text-muted">{item.role} · expires {item.expiresAt ? new Date(item.expiresAt).toLocaleDateString() : "in 7 days"}</span></div><div className="flex items-center gap-2"><button type="button" className="btn btn-outline btn-sm" disabled={busy || !item.inviteUrl} title={item.inviteUrl ? "Copy this invitation link again" : "This older invitation cannot be copied again; create a new invitation"} onClick={() => item.inviteUrl && copyInvitationUrl(item.inviteUrl)}><Copy size={13}/> Copy link</button><button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => revokeInvitation(item)}>Revoke</button></div></div>)}</div> : <p className="mt-3 text-[11px] text-muted">There are no pending invitations.</p>}
        </section>}
      </>}
    </div>
  </div>;
}

export function SettingsPage() {
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return onAuthStateChanged(getFirebaseAuth(), async current => {
      setUser(current);
      if (!current) { setLoading(false); return; }
      setName(current.displayName || "");
      try {
        const token = await current.getIdToken();
        const response = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const data = await response.json();
        if (response.ok) setWorkspace(data.profile?.workspaceName || "");
      } catch (reason) {
        console.error("Could not load workspace settings", reason);
      } finally { setLoading(false); }
    });
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true); setError("");
    try {
      await updateProfile(user, { displayName: name.trim() });
      const token = await user.getIdToken(true);
      const response = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ displayName: name.trim() }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Your profile could not be saved.");
      toast("Profile updated", "Your account details have been saved.", "success");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Your profile could not be saved.";
      setError(message);
    } finally { setSaving(false); }
  }

  return <div><PageHeading eyebrow="YOUR SPACE, YOUR WAY" title="Settings" description="Manage your PostMax account and workspace details."/>
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.65fr)]">
      <form onSubmit={save} className="panel max-w-[680px] space-y-5 p-5 sm:p-7">
        <SectionHeading title="Profile information" description="These details come from your signed-in account."/>
        <div className="flex items-center gap-4"><Avatar initials={(name || user?.email || "U").split(" ").map(part => part[0]).join("").slice(0,2).toUpperCase()} image={user?.photoURL || undefined} size="lg"/><div><b className="text-[12px]">{name || "Your account"}</b><p className="mt-1 text-[10px] text-muted">Google or email account profile</p></div></div>
        <div className="field"><label htmlFor="profile-name">Display name</label><input id="profile-name" className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={80}/></div>
        <div className="field"><label htmlFor="profile-email">Email address</label><input id="profile-email" className="input" value={user?.email || ""} readOnly/><p className="text-[10px] text-muted">Your sign-in email is managed by Firebase Authentication.</p></div>
        {error && <p role="alert" className="text-[11px] text-red-600">{error}</p>}
        <button type="submit" className="btn btn-primary" disabled={saving || loading || !user}>{saving ? "Saving..." : "Save profile"}</button>
      </form>
      <div className="space-y-4">
        <section className="panel p-5"><SectionHeading title="Workspace" description="Your personal PostMax workspace."/><div className="mt-4 rounded-lg bg-[var(--surface-alt)] p-4"><b className="text-[13px]">{workspace || "Workspace not set"}</b><p className="mt-1 text-[10px] text-muted">Workspace details are created during account setup.</p></div></section>
        <section className="panel p-5"><div className="flex items-center gap-2"><ShieldCheck size={17} className="text-brand"/><h2 className="text-[13px] font-extrabold">Account security</h2></div><p className="mt-2 text-[11px] leading-relaxed text-muted">Your sign-in and password security are managed by Firebase Authentication.</p></section>
        <section className="panel p-5"><h2 className="text-[13px] font-extrabold">Social accounts</h2><p className="mt-2 text-[11px] leading-relaxed text-muted">Manage your official social connections from the accounts page.</p><Link href="/app/accounts" className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-brand">Manage connections <ArrowRight size={13}/></Link></section>
      </div>
    </div>
  </div>;
}
