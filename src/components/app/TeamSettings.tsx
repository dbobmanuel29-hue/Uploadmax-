"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, UsersRound } from "lucide-react";
import { onAuthStateChanged, updateProfile, type User } from "firebase/auth";
import { Avatar, EmptyState, PageHeading, SectionHeading } from "@/components/ui";
import { useToast } from "@/components/providers";
import { getFirebaseAuth } from "@/lib/firebase/client";

export function TeamPage() {
  return <div><PageHeading eyebrow="BETTER TOGETHER" title="Team & collaboration" description="Manage the people who share your workspace."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={UsersRound} title="Your team is just getting started" description="Team invitations, shared roles and approval workflows will appear here when workspace membership is enabled." /></div></div>;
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
