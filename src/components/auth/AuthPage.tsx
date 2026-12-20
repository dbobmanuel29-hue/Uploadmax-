"use client";

import { useEffect, useState, type FormEvent } from "react";
import { onAuthStateChanged, browserLocalPersistence, browserSessionPersistence, createUserWithEmailAndPassword, reload, sendEmailVerification, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { getFirebaseAuth, getGoogleProvider, isFirebaseClientConfigured } from "@/lib/firebase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BarChart3, CalendarDays, Check, CheckCircle2, CloudUpload, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { Brand } from "@/components/ui";
import { Reveal } from "@/components/motion";
import { useToast } from "@/components/providers";
import Onboarding from "./Onboarding";

export const authSteps = ["sign-in", "sign-up", "forgot-password", "reset-password", "verify-email", "verified", "resend-verification", "two-factor", "account-recovery", "accept-invite", "onboarding"] as const;
export type AuthStep = (typeof authSteps)[number];
const content: Record<Exclude<AuthStep, "onboarding">, { title: string; intro: string; button: string }> = {
  "sign-in": { title: "Welcome back.", intro: "Good to have you here. Pick up right where your ideas left off.", button: "Sign in" },
  "sign-up": { title: "A better way to show up.", intro: "Create your space and make room for what’s next.", button: "Create account" },
  "forgot-password": { title: "Let’s get you back in.", intro: "Enter your email to send a secure password reset link.", button: "Send reset link" },
  "reset-password": { title: "A fresh start.", intro: "Choose a strong new password for the reset-flow preview.", button: "Preview password reset" },
  "verify-email": { title: "Check your inbox.", intro: "We sent a verification link to your email address.", button: "I’ve verified my email" },
  "verified": { title: "Email verified preview.", intro: "This is an example success screen. No email address has actually been verified.", button: "Explore demo workspace" },
  "resend-verification": { title: "Need another link?", intro: "We’ll send a fresh verification link to the email address on your signed-in account.", button: "Resend verification email" },
  "two-factor": { title: "One more step.", intro: "Enter a six-digit code to preview the two-factor sign-in screen.", button: "Preview verification" },
  "account-recovery": { title: "Account recovery.", intro: "Let’s find a way back to your account. This is a frontend-only preview.", button: "Preview recovery request" },
  "accept-invite": { title: "Better together.", intro: "You’ve been invited to join a team. Preview how accepting an invitation will work.", button: "Preview invitation acceptance" },
};

function PasswordField({ id, label, value, onChange, placeholder = "Enter your password", autoComplete = "current-password" }: { id: string; label: string; value: string; onChange: (value: string) => void; placeholder?: string; autoComplete?: string }) {
  const [visible, setVisible] = useState(false);
  return <div className="field"><label htmlFor={id}>{label}</label><div className="relative"><input id={id} className="input !pr-11" type={visible ? "text" : "password"} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} required minLength={id === "password" && autoComplete === "current-password" ? 1 : 8}/><button type="button" onClick={() => setVisible(v => !v)} className="icon-btn absolute right-1 top-1/2 -translate-y-1/2" aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></div>;
}

function GoogleButton({ onGoogle, disabled }: { onGoogle: () => void; disabled: boolean }) { return <button type="button" disabled={disabled} className="btn btn-outline !min-h-[44px] w-full" onClick={onGoogle}><span className="font-display text-[17px] font-extrabold text-[#4285f4]">G</span> Continue with Google</button>; }

function AcceptWorkspaceInvitePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = useState<import("firebase/auth").User | null>(null);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") || "");
    return onAuthStateChanged(getFirebaseAuth(), current => {
      setUser(current);
      setLoading(false);
    });
  }, []);

  async function accept() {
    if (!user || !token) return;
    setBusy(true); setError("");
    try {
      await user.reload();
      if (!user.emailVerified) {
        throw new Error("Verify your email first. Open the verification email, then return to this invitation link.");
      }
      const response = await fetch("/api/workspace-invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken(true)}` },
        body: JSON.stringify({ token }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "This invitation could not be accepted.");
      toast("You're on the team", "Your workspace access is now active.", "success");
      router.replace("/app");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not accept this invitation.");
    } finally { setBusy(false); }
  }

  async function resendVerification() {
    if (!user) return;
    setBusy(true); setError("");
    try {
      await sendEmailVerification(user);
      toast("Verification email sent", "Verify your email, then return to this invitation link.", "success");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send a verification email.");
    } finally { setBusy(false); }
  }

  const redirect = `/auth/accept-invite?token=${encodeURIComponent(token)}`;
  return <div className="auth-layout"><aside className="auth-art"><Brand/><div className="auth-art-content"><span className="text-[11px] font-extrabold tracking-[.14em] text-[#b9d7bd]">POSTMAX WORKSPACES</span><h2 className="mt-5">Better work happens together.</h2><p>Join your team and keep your content workflow connected.</p></div></aside><main className="auth-form-side"><div className="auth-form-card"><div className="eyebrow">TEAM INVITATION</div><h1 className="mt-4">You’re invited.</h1><p className="auth-intro">Accept your secure PostMax workspace invitation.</p>
    {loading ? <p className="mt-8 text-[12px] text-muted">Checking your sign-in…</p> : !token ? <p role="alert" className="auth-error mt-6">This invitation link is missing its secure token. Ask the workspace owner for a new invitation.</p> : !user ? <div className="mt-8"><p className="rounded-xl border border-border bg-[var(--surface-alt)] p-4 text-[12px] leading-relaxed text-muted">Sign in using the exact email address this invitation was sent to. If you do not have an account yet, create one first, verify your email, and then reopen this link.</p><Link className="btn btn-primary mt-5 w-full" href={`/auth/sign-in?redirect=${encodeURIComponent(redirect)}`}>Sign in to accept <ArrowRight size={15}/></Link><Link className="btn btn-outline mt-3 w-full" href={`/auth/sign-up?redirect=${encodeURIComponent(redirect)}`}>Create an account</Link></div> : <div className="mt-8"><div className="rounded-xl border border-border bg-[var(--surface-alt)] p-4"><b className="block text-[12px]">{user.email}</b><p className="mt-1 text-[10px] text-muted">{user.emailVerified ? "Email verified" : "Email verification required"}</p></div>{user.emailVerified ? <button type="button" className="btn btn-primary mt-5 w-full" disabled={busy} onClick={accept}>{busy ? "Accepting…" : "Accept invitation"} <ArrowRight size={15}/></button> : <button type="button" className="btn btn-primary mt-5 w-full" disabled={busy} onClick={resendVerification}>{busy ? "Sending…" : "Send verification email"} <Mail size={15}/></button>}</div>}
    {error && <p role="alert" className="auth-error mt-4">{error}</p>}<div className="mt-8 border-t border-border pt-6 text-center"><Link href="/app" className="text-[11px] font-bold text-muted hover:text-brand">Return to PostMax</Link></div></div></main></div>;
}

export default function AuthPage({ step }: { step: AuthStep }) {
  const router = useRouter(); const { toast } = useToast();
  const [postAuthDestination, setPostAuthDestination] = useState("/app");
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("redirect") || "";
    if ((requested.startsWith("/oauth/authorize?") || requested.startsWith("/auth/accept-invite?")) && !requested.startsWith("//")) setPostAuthDestination(requested);
  }, []);
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [code, setCode] = useState("");
  const [terms, setTerms] = useState(false); const [remember, setRemember] = useState(true); const [loading, setLoading] = useState(false); const [success, setSuccess] = useState(false); const [error, setError] = useState("");
  if (step === "onboarding") return <Onboarding/>;\n  if (step === "accept-invite") return <AcceptWorkspaceInvitePage/>;
  const info = content[step];
  const isSignup = step === "sign-up" || step === "accept-invite";
  const isPasswordFlow = step === "sign-in" || step === "sign-up" || step === "reset-password" || step === "accept-invite";
  const needsEmail = ["sign-in", "sign-up", "forgot-password", "resend-verification", "account-recovery", "accept-invite"].includes(step);
  const strength = password.length === 0 ? 0 : [password.length >= 8, /[A-Z]/.test(password), /[0-9]/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
  async function saveProfile(user: import("firebase/auth").User, displayName?: string) {
    const token = await user.getIdToken();
    const response = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ displayName }) });
    if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || "Your account was created, but your profile could not be saved. Please sign in again."); }
  }
  function friendlyError(reason: unknown) {
    const code = typeof reason === "object" && reason && "code" in reason ? String(reason.code) : "";
    if (code.includes("email-already-in-use")) return "An account already exists with this email. Try signing in.";
    if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "Email or password is incorrect.";
    if (code.includes("weak-password")) return "Choose a stronger password with at least 8 characters.";
    if (code.includes("popup-closed-by-user")) return "Google sign-in was closed before completion.";
    if (code.includes("too-many-requests")) return "Too many attempts. Please wait a little and try again.";
    return reason instanceof Error ? reason.message : "Something went wrong. Please try again.";
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!isFirebaseClientConfigured()) { setError("Firebase isn't configured yet. Create your Firebase project and add its web-app settings to the Vercel environment variables."); return; }
    if (isSignup && name.trim().length < 2) { setError("Please enter your full name."); return; }
    if (isSignup && !terms) { setError("Please agree to the terms to continue."); return; }
    if (isSignup && (strength < 2 || password.length < 8)) { setError("Use at least 8 characters with a number or uppercase letter."); return; }
    if (isSignup && password !== confirm) { setError("Passwords do not match."); return; }
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      // Keep the signed-in session across browser restarts when Remember me is enabled.
      // Session-only persistence is available when the user leaves it unchecked.
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      if (step === "sign-up") {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: name.trim() });
        await saveProfile(credential.user, name.trim());
        await sendEmailVerification(credential.user);
        toast("Account created", "Check your inbox for the verification link.", "success");
        router.push(`/auth/verify-email?redirect=${encodeURIComponent(postAuthDestination)}`);
      } else if (step === "sign-in") {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        await saveProfile(credential.user, credential.user.displayName || "");
        router.push(credential.user.emailVerified ? postAuthDestination : `/auth/verify-email?redirect=${encodeURIComponent(postAuthDestination)}`);
      } else if (step === "forgot-password") {
        await sendPasswordResetEmail(auth, email.trim());
        setSuccess(true);
        toast("Password reset email sent", "If an account exists for that address, Firebase will send a reset link.", "success");
      } else if (step === "resend-verification") {
        if (!auth.currentUser) throw new Error("Sign in first to request another verification email.");
        await sendEmailVerification(auth.currentUser);
        setSuccess(true);
        toast("Verification email sent", "Check your inbox and spam folder.", "success");
      } else {
        throw new Error("This account flow is not enabled yet. Email/password sign-in, registration and password reset are the first connected flows.");
      }
    } catch (reason) { setError(friendlyError(reason)); }
    finally { setLoading(false); }
  }
  async function checkEmailVerification() {
    setError("");
    setLoading(true);
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in with the account you just registered, then check verification again.");
      await reload(user);
      if (!user.emailVerified) throw new Error("Your email is not verified yet. Open the verification link in your inbox, then try again.");
      await saveProfile(user, user.displayName || "");
      router.push(postAuthDestination);
    } catch (reason) { setError(friendlyError(reason)); }
    finally { setLoading(false); }
  }
  async function handleGoogleSignIn() {
    setError("");
    if (!isFirebaseClientConfigured()) { setError("Firebase isn't configured yet. Add your Firebase web-app settings first."); return; }
    setLoading(true);
    try {
      // Complete Google authentication in this page so the user receives
      // an immediate, visible result instead of relying on redirect restoration.
      const auth = getFirebaseAuth();
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      const credential = await signInWithPopup(auth, getGoogleProvider());
      await saveProfile(credential.user, credential.user.displayName || "");
      router.replace(postAuthDestination);
      router.refresh();
    } catch (reason) {
      console.error("PostMax Google sign-in failed:", reason);
      setError(friendlyError(reason));
    } finally {
      setLoading(false);
    }
  }
  return <div className="auth-layout"><aside className="auth-art"><Brand/><div className="auth-art-deco"/><div className="auth-art-content"><span className="text-[11px] font-extrabold tracking-[.14em] text-[#b9d7bd]">THOUGHTFULLY BUILT FOR WHAT&apos;S NEXT</span><h2 className="mt-5">Your ideas deserve a place to grow.</h2><p>One calm, connected workspace to create, plan, and make every post count.</p><div className="relative"><img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=78" className="auth-art-photo" alt="Creators working together"/><div className="absolute bottom-[-3px] right-2 z-10 rounded-lg border border-white/20 bg-white px-3 py-2 text-[#173e32] shadow-xl"><div className="flex items-center gap-2"><CheckCircle2 size={15} className="text-[#468f5e]"/><span className="text-[10px] font-bold">Good ideas, in motion.</span></div></div></div></div><p className="relative z-10 text-[10px] text-[#9ebfab]">© {new Date().getFullYear()} PostMax · Your workspace starts here</p></aside><main className="auth-form-side"><div className="auth-form-card"><div className="mb-10 flex items-center justify-between lg:justify-end"><Link href="/" className="inline-flex items-center gap-1.5 text-[12px] font-bold text-muted hover:text-heading lg:hidden"><ArrowLeft size={14}/> Home</Link></div><div className="eyebrow">POSTMAX ACCOUNT</div><h1 className="mt-4">{success && !["sign-up", "verified"].includes(step) ? "Preview complete." : info.title}</h1><p className="auth-intro">{success && step !== "sign-up" ? "This interface is ready for backend integration. No live account action took place." : info.intro}</p>
  {step === "accept-invite" && <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-[var(--surface-alt)] p-4"><span className="workspace-logo">S</span><div><b className="text-[12px]">Studio North</b><p className="text-[11px] text-muted">Example invitation · Editor role</p></div></div>}
  {step === "verify-email" || step === "verified" ? <div className="mt-8"><span className="grid h-14 w-14 place-items-center rounded-xl bg-[var(--soft)] text-brand">{step === "verified" ? <CheckCircle2 size={27}/> : <Mail size={27}/>}</span><div className="mt-6 rounded-xl border border-border bg-[var(--surface-alt)] p-4 text-[12px] leading-[1.7] text-muted">{step === "verified" ? "Your email verification is complete. Continue to your workspace." : "A verification link has been sent to your registration email. Open it, return here, and confirm your email address."}</div>{step === "verify-email" ? <button type="button" disabled={loading} onClick={checkEmailVerification} className="btn btn-primary mt-6 w-full">{loading ? "Checking..." : "I've verified my email"} <ArrowRight size={15}/></button> : <Link href="/app" className="btn btn-primary mt-6 w-full">Continue to PostMax <ArrowRight size={15}/></Link>}{error && <p className="auth-error mt-3" role="alert">{error}</p>}{step === "verify-email" && <Link href="/auth/resend-verification" className="mt-5 block text-center text-[12px] font-bold text-brand">Resend verification email</Link>}</div> : success ? <div className="mt-8 rounded-xl bg-[var(--soft)] p-6"><CheckCircle2 size={27} className="text-[#45935e]"/><p className="mt-3 text-[13px] font-bold">{step === "forgot-password" ? "Check your inbox for a password reset link." : step === "resend-verification" ? "A fresh verification email has been sent." : step === "sign-in" ? "Explore the workspace without signing in." : "This account flow is not connected yet."}</p><p className="mt-2 text-[12px] leading-relaxed text-muted">{step === "forgot-password" || step === "resend-verification" ? "If you don't see the email shortly, check your spam folder. For security, the response does not reveal whether an account exists." : "Your account security is handled by Firebase Authentication."}</p><Link href={step === "forgot-password" || step === "resend-verification" ? "/auth/sign-in" : step === "accept-invite" ? "/auth/onboarding" : "/app"} className="btn btn-primary mt-5">{step === "forgot-password" || step === "resend-verification" ? "Back to sign in" : step === "accept-invite" ? "Continue onboarding" : "Open PostMax"} <ArrowRight size={15}/></Link></div> : <>
    {(step === "sign-up" || step === "sign-in") && <div className="mt-7"><GoogleButton onGoogle={handleGoogleSignIn} disabled={loading}/><div className="auth-divider my-5">or continue with email</div></div>}
    <form onSubmit={submit} className={step === "sign-up" || step === "sign-in" ? "!mt-0" : ""}>
      {isSignup && <div className="field"><label htmlFor="auth-name">Full name</label><input id="auth-name" className="input" placeholder="Your full name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" required minLength={2}/></div>}
      {needsEmail && <div className="field"><label htmlFor="auth-email">Email address</label><input id="auth-email" type="email" className="input" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required/></div>}
      {isPasswordFlow && <><PasswordField id="password" label={step === "reset-password" ? "New password" : "Password"} value={password} onChange={setPassword} autoComplete={step === "sign-in" ? "current-password" : "new-password"}/>{(isSignup || step === "reset-password") && <><div className="-mt-1"><div className="flex gap-1">{[1,2,3,4].map(i => <span key={i} className={`h-[4px] flex-1 rounded-full ${strength >= i ? strength < 3 ? "bg-[#d59d52]" : "bg-[#4b9c63]" : "bg-[var(--soft)]"}`}/>)}</div><p className="mt-1.5 text-[10px] text-muted">{password ? strength < 2 ? "Add a number or uppercase letter" : strength < 4 ? "Good start — make it stronger" : "Strong password" : "Use 8+ characters, a number, and a capital letter"}</p></div><PasswordField id="confirm-password" label="Confirm password" value={confirm} onChange={setConfirm} placeholder="Confirm your password" autoComplete="new-password"/></>}</>}
      {step === "two-factor" && <div className="field"><label htmlFor="auth-code">Authentication code</label><input id="auth-code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} className="input !min-h-[50px] text-center text-[21px] font-bold tracking-[.35em]" placeholder="000000" required/><p className="text-[11px] text-muted">Authenticator codes will be verified by the backend when connected.</p></div>}
      {step === "sign-in" && <div className="-mt-1 flex items-center justify-between"><label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-muted"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="accent-[#31724e]"/> Remember me</label><Link href="/auth/forgot-password" className="text-[11px] font-bold text-brand hover:underline">Forgot password?</Link></div>}
      {isSignup && <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-[1.6] text-muted"><input type="checkbox" className="mt-[3px] accent-[#31724e]" checked={terms} onChange={e => setTerms(e.target.checked)}/><span>I agree to the <Link href="/terms" className="font-bold text-brand hover:underline">Terms of Service</Link> and <Link href="/privacy" className="font-bold text-brand hover:underline">Privacy Policy</Link>.</span></label>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary !min-h-[46px] w-full" disabled={loading}>{loading ? <><LoaderCircle size={16} className="animate-spin"/> Connecting...</> : <>{info.button} <ArrowRight size={15}/></>}</button>
    </form>
    <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">Secure account access powered by Firebase Authentication.</p>
  </>}
  <div className="mt-8 border-t border-border pt-6 text-center text-[12px] text-muted">{step === "sign-in" ? <>New to PostMax? <Link href="/auth/sign-up" className="font-bold text-brand hover:underline">Create an account</Link></> : step === "sign-up" ? <>Already have an account? <Link href="/auth/sign-in" className="font-bold text-brand hover:underline">Sign in</Link></> : <Link href="/auth/sign-in" className="inline-flex items-center gap-1 font-bold text-brand hover:underline"><ArrowLeft size={13}/> Back to sign in</Link>}</div><Reveal delay={120}><section className="mt-9 border-t border-border pt-7" aria-label="What PostMax brings together"><div className="eyebrow justify-center">ONE WORKSPACE, MANY MOVES</div><div className="mt-5 grid grid-cols-3 gap-2">{[{ icon: CalendarDays, title: "Plan", text: "See the week ahead" }, { icon: CloudUpload, title: "Preserve", text: "Keep originals intact" }, { icon: BarChart3, title: "Learn", text: "Spot what resonated" }].map(item => <div key={item.title} className="rounded-xl border border-border bg-[var(--surface-alt)] px-3 py-4 text-center transition-transform duration-300 hover:-translate-y-1"><item.icon size={19} className="mx-auto text-brand" /><b className="mt-2 block text-[11px]">{item.title}</b><span className="mt-1 block text-[9px] leading-relaxed text-muted">{item.text}</span></div>)}</div><p className="mt-4 flex items-center justify-center gap-2 text-center text-[10px] text-muted"><UsersRound size={13} className="text-brand" /> Built for creators, brands, agencies, and the teams behind them.</p></section></Reveal><div className="mt-8 text-center"><Link href="/app" className="text-[11px] font-bold text-muted underline-offset-4 hover:text-brand hover:underline">Or explore the sample workspace without an account →</Link></div></div></main></div>;
}
