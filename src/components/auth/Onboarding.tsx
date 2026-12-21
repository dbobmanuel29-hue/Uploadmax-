"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, LoaderCircle, Sparkles } from "lucide-react";
import { Brand } from "@/components/ui";
import { getFirebaseAuth } from "@/lib/firebase/client";

const roles = ["Creator", "Business", "Agency", "Social media manager"];
const goals = ["Plan & schedule content", "Grow my audience", "Organize my media", "Understand performance", "Manage conversations", "Collaborate with a team"];
const platforms = ["Instagram", "TikTok", "Facebook", "YouTube", "LinkedIn", "X"];

export default function Onboarding() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [workspaceName, setWorkspaceName] = useState("");
  const [role, setRole] = useState("Creator");
  const [selectedGoals, setSelectedGoals] = useState<string[]>(["Plan & schedule content"]);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return onAuthStateChanged(getFirebaseAuth(), current => {
      setUser(current);
      setWorkspaceName(current ? (current.displayName ? current.displayName + "'s workspace" : "My workspace") : "");
      setChecking(false);
      if (!current) router.replace("/auth/sign-in");
    });
  }, [router]);

  function toggle(value: string, values: string[], setter: (next: string[]) => void) {
    setter(values.includes(value) ? values.filter(item => item !== value) : [...values, value]);
  }

  async function finish() {
    if (!user) return;
    if (workspaceName.trim().length < 2) { setError("Enter a workspace name with at least 2 characters."); return; }
    setSaving(true); setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/profile/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ workspaceName, role, goals: selectedGoals, platforms: selectedPlatforms }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "We couldn't save your setup. Please try again.");
      router.replace("/app");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally { setSaving(false); }
  }

  if (checking) return <div className="grid min-h-screen place-items-center bg-canvas"><LoaderCircle className="animate-spin text-brand"/></div>;

  return <main className="min-h-screen bg-canvas px-5 py-8">
    <div className="mx-auto max-w-[760px]">
      <header className="flex items-center justify-between"><Brand/><span className="text-[11px] font-semibold text-muted">Personal workspace setup</span></header>
      <section className="panel mt-10 p-6 sm:p-10">
        <div className="eyebrow"><Sparkles size={13}/> LET&apos;S MAKE POSTMAX YOURS</div>
        <h1 className="mt-4 font-display text-[30px] font-extrabold tracking-[-.05em] sm:text-[38px]">Welcome{user?.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}.</h1>
        <p className="mt-3 max-w-[560px] text-[13px] leading-relaxed text-muted">A few quick details will set up your own workspace. You can change these choices later.</p>
        <div className="mt-8 space-y-7">
          <div className="field"><label htmlFor="workspace-name">What should we call your workspace?</label><input id="workspace-name" className="input" maxLength={60} value={workspaceName} onChange={e => setWorkspaceName(e.target.value)} placeholder="e.g. Scott Creative Studio"/><p className="text-[11px] text-muted">This is your private home for posts, media and social channels.</p></div>
          <div><label className="mb-3 block text-[12px] font-bold">What best describes you?</label><div className="grid gap-2 sm:grid-cols-2">{roles.map(item => <button type="button" key={item} onClick={() => setRole(item)} className={`rounded-xl border p-4 text-left text-[12px] font-bold ${role === item ? "border-[#4b9565] bg-[var(--soft)]" : "border-border hover:border-[#a9c9af]"}`}><span className="flex items-center justify-between">{item}{role === item && <Check size={15} className="text-brand"/>}</span></button>)}</div></div>
          <div><label className="mb-3 block text-[12px] font-bold">What would you like to do with PostMax?</label><div className="grid gap-2 sm:grid-cols-2">{goals.map(item => <button type="button" key={item} onClick={() => toggle(item, selectedGoals, setSelectedGoals)} className={`flex items-center gap-2 rounded-lg border px-3 py-3 text-left text-[11px] font-semibold ${selectedGoals.includes(item) ? "border-[#4b9565] bg-[var(--soft)]" : "border-border"}`}><span className={`grid h-4 w-4 place-items-center rounded border ${selectedGoals.includes(item) ? "border-brand bg-brand text-white" : "border-border"}`}>{selectedGoals.includes(item) && <Check size={11}/>}</span>{item}</button>)}</div></div>
          <div><label className="mb-3 block text-[12px] font-bold">Which platforms do you use? <span className="font-normal text-muted">(optional)</span></label><div className="flex flex-wrap gap-2">{platforms.map(item => <button type="button" key={item} onClick={() => toggle(item, selectedPlatforms, setSelectedPlatforms)} className={`rounded-full border px-4 py-2 text-[11px] font-semibold ${selectedPlatforms.includes(item) ? "border-[#4b9565] bg-[var(--soft)] text-brand" : "border-border text-muted"}`}>{item}</button>)}</div></div>
        </div>
        {error && <p role="alert" className="auth-error mt-6">{error}</p>}
        <div className="mt-8 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border pt-6 sm:flex-row sm:items-center"><p className="text-[11px] text-muted">Signed in as {user?.email}</p><button type="button" onClick={finish} disabled={saving || !user} className="btn btn-primary">{saving ? <><LoaderCircle size={15} className="animate-spin"/> Saving your workspace...</> : <>Create my workspace <ArrowRight size={15}/></>}</button></div>
      </section>
    </div>
  </main>;
}
