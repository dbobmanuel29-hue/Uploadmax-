"use client";

import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { getFirebaseAuth } from "@/lib/firebase/client";

type ClientInfo = { clientId: string; name: string; scopes: string[]; redirectUri: string };
const descriptions: Record<string, string> = {
  "workspace:read": "View basic information about your PostMax workspace.",
  "media:read": "View items and details in your PostMax media library.",
  "media:write": "Rename media and organize it into folders and collections.",
  "media:delete": "Permanently delete selected media files from PostMax and Cloudinary.",
};

function ConsentContent() {
  const search = useSearchParams();
  const query = useMemo(() => search.toString(), [search]);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [client, setClient] = useState<ClientInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const auth = getFirebaseAuth();
    return onAuthStateChanged(auth, current => { setUser(current); setAuthReady(true); });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/oauth/authorize?${query}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "This authorization request is invalid.");
        if (!cancelled) setClient(data);
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not validate this request.");
      } finally { if (!cancelled) setLoading(false); }
    }
    if (query) void load();
    else { setLoading(false); setError("The authorization request is missing required details."); }
    return () => { cancelled = true; };
  }, [query]);

  async function decide(approved: boolean) {
    if (!user || !client) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/oauth/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ ...Object.fromEntries(new URLSearchParams(query)), approved }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Authorization could not be completed.");
      window.location.assign(data.redirectUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Authorization could not be completed.");
      setBusy(false);
    }
  }

  const signInUrl = `/auth/sign-in?redirect=${encodeURIComponent(`/oauth/authorize?${query}`)}`;

  return <main className="min-h-screen bg-[var(--background)] px-4 py-12 text-[var(--foreground)]">
    <div className="mx-auto max-w-lg">
      <Link href="/" className="inline-flex items-center gap-2 text-[12px] font-semibold text-muted"><ArrowLeft size={14}/> Back to PostMax</Link>
      <section className="panel mt-8 overflow-hidden p-6 sm:p-8">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--soft)] text-brand"><ShieldCheck size={27}/></div>
        <p className="mt-5 text-center text-[10px] font-extrabold uppercase tracking-[.16em] text-muted">Secure authorization</p>
        <h1 className="mt-2 text-center font-display text-2xl font-extrabold">Connect with PostMax</h1>
        {loading || !authReady ? <p className="mt-6 text-center text-[12px] text-muted">Checking this connection request…</p> : error && !client ? <div className="mt-6 rounded-xl border border-red-300/50 bg-red-50 p-4 text-[12px] text-red-800">{error}</div> : client ? <>
          <div className="mt-6 rounded-xl border border-border bg-[var(--surface-alt)] p-4 text-center">
            <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface)] text-brand"><LockKeyhole size={19}/></div>
            <p className="mt-3 text-[13px] font-extrabold">{client.name}</p>
            <p className="mt-1 text-[10px] text-muted">wants permission to access your PostMax account</p>
          </div>
          <div className="mt-6"><h2 className="text-[11px] font-extrabold">This application will be able to:</h2><ul className="mt-3 space-y-3">{client.scopes.map(scope => <li key={scope} className="flex items-start gap-2.5"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600"/><span className="text-[11px] leading-relaxed">{descriptions[scope] || scope}</span></li>)}</ul></div>
          <p className="mt-5 text-[10px] leading-relaxed text-muted">Your PostMax password will never be shared with this application. You can revoke its access later. Only the permissions listed above will be granted.</p>
          {!user ? <div className="mt-6"><Link href={signInUrl} className="btn btn-primary w-full">Sign in to review connection</Link><p className="mt-3 text-center text-[10px] text-muted">Sign in first, then review and approve this request.</p></div> : <div className="mt-6 grid grid-cols-2 gap-2"><button className="btn btn-secondary" disabled={busy} onClick={() => void decide(false)}>Deny</button><button className="btn btn-primary" disabled={busy} onClick={() => void decide(true)}>{busy ? "Connecting…" : "Allow access"}</button></div>}
          {error && <p className="mt-3 text-[11px] text-red-600" role="alert">{error}</p>}
        </> : null}
      </section>
      <p className="mt-5 text-center text-[10px] text-muted">PostMax OAuth 2.1 · Authorization Code with PKCE (S256)</p>
    </div>
  </main>;
}

export default function OAuthAuthorizePage() { return <ConsentContent/>; }
