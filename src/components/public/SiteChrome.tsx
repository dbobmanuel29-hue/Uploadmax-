"use client";

import { useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { Brand } from "@/components/ui";

const nav = [{ label: "Home", href: "/" }, { label: "Features", href: "/features" }, { label: "Pricing", href: "/pricing" }, { label: "About", href: "/about" }, { label: "Help", href: "/help" }];

type SiteLink = { label:string; href:string; group?:string };
type SiteDesign = { logoText?: string; footerText?: string; brand?: string; brandHover?: string; background?: string; surface?: string; text?: string; muted?: string; navLinks?:SiteLink[]; footerLinks?:SiteLink[] };

function useSiteDesign() {
  const [design, setDesign] = useState<SiteDesign>({ logoText: "POSTMAX", footerText: "A better way to bring your social presence together. Made for the ideas worth sharing." });
  useEffect(() => {
    let active = true;
    fetch("/api/site-design", { cache: "no-store" })
      .then(response => response.ok ? response.json() : Promise.reject(new Error("Unable to load site design")))
      .then(data => {
        if (!active || !data.settings) return;
        const settings = data.settings as SiteDesign;
        setDesign(settings);
        const root = document.documentElement;
        const vars: Record<string, string> = { brand: "--brand", brandHover: "--brand-hover", background: "--bg", surface: "--surface", text: "--text", muted: "--muted" };
        for (const [key, name] of Object.entries(vars)) {
          const value = settings[key as keyof SiteDesign];
          if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)) root.style.setProperty(name, value);
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return design;
}

export function PublicAccountLink({ className = "btn btn-primary", children, signedInLabel = "Open workspace" }: { className?: string; children: ReactNode; signedInLabel?: string }) {
  const [signedIn, setSignedIn] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  useEffect(() => {
    try {
      return onAuthStateChanged(getFirebaseAuth(), user => {
        setSignedIn(Boolean(user));
        setAuthChecked(true);
      });
    } catch {
      setAuthChecked(true);
    }
  }, []);
  if (!authChecked) return <span className={className} aria-hidden="true">{children}</span>;
  return <Link href={signedIn ? "/app" : "/auth/sign-up"} className={className}>
    {signedIn ? <>{signedInLabel} <ArrowRight size={14}/></> : children}
  </Link>;
}

export function SiteHeader({ active }: { active?: string }) {
  const [open, setOpen] = useState(false);
  const design = useSiteDesign();
  const signOut = async () => { await getFirebaseAuth().signOut(); window.location.href = "/auth/sign-in"; };
  const [signedIn, setSignedIn] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);
  useEffect(() => {
    try {
      return onAuthStateChanged(getFirebaseAuth(), user => {
        setSignedIn(Boolean(user));
        setAuthChecked(true);
      });
    } catch {
      setAuthChecked(true);
    }
  }, []);
  const navLinks = design.navLinks?.length ? design.navLinks : nav;
  const renderNavLink = (item: SiteLink, mobile = false) => item.href.startsWith("/") ? <Link key={item.href+item.label} href={item.href} aria-current={active === item.href ? "page" : undefined} onClick={mobile ? ()=>setOpen(false) : undefined} className={!mobile && active === item.href ? "active" : ""}>{item.label}</Link> : <a key={item.href+item.label} href={item.href} target="_blank" rel="noreferrer">{item.label}</a>;
  return <header className="site-header"><div className="site-container site-header-inner">
    <Brand label={design.logoText || "POSTMAX"}/>
    <a className="skip-to-content" href="#main-content">Skip to content</a><nav className="site-nav" aria-label="Main navigation">{navLinks.map(item => renderNavLink(item))}</nav>
    <div className="site-header-actions">{authChecked && (signedIn ? <><Link href="/app" className="btn btn-primary !rounded-full !px-5">Open workspace <ArrowRight size={14}/></Link><button type="button" onClick={signOut} className="desktop-only text-[12px] font-bold text-heading hover:opacity-70">Log out</button></> : <><Link href="/auth/sign-in" className="desktop-only text-[12px] font-bold text-heading hover:opacity-70">Log in</Link><Link href="/auth/sign-up" className="btn btn-primary !rounded-full !px-5">Get started <ArrowRight size={14}/></Link></>)}<button type="button" className="icon-btn !hidden max-[850px]:!inline-flex" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="public-mobile-navigation" onClick={() => setOpen(!open)}>{open ? <X size={19}/> : <Menu size={19}/>}</button></div>
  </div>{open && <nav className="site-mobile-nav" id="public-mobile-navigation" aria-label="Mobile navigation">{navLinks.map(item=>renderNavLink(item,true))}{authChecked && (signedIn ? <><Link href="/app" onClick={()=>setOpen(false)}>Open workspace</Link><button type="button" onClick={async()=>{setOpen(false);await signOut();}} className="text-left">Log out</button></> : <Link href="/auth/sign-in" onClick={()=>setOpen(false)}>Log in</Link>)}</nav>}</header>;
}

export function SiteFooter() {
  const design = useSiteDesign();
  const brandLabel = design.logoText || "POSTMAX";
  const footerText = design.footerText || "A better way to bring your social presence together. Made for the ideas worth sharing.";
  return <footer className="site-footer"><div className="site-container">
    <div className="footer-grid">
      <div><Brand label={brandLabel}/><p className="mt-5 max-w-[270px] text-[12px] leading-[1.8] text-[#b4cec2]">{footerText}</p><PublicAccountLink className="mt-6 inline-flex items-center gap-2 text-[12px] font-bold text-white">Create your account <ArrowRight size={14}/></PublicAccountLink></div>
      {["Product","Company","Legal","More"].map(group => { const fallback:SiteLink[]=[{group:"Product",label:"Features",href:"/features"},{group:"Product",label:"Pricing",href:"/pricing"},{group:"Product",label:"Status",href:"/status"},{group:"Company",label:"About",href:"/about"},{group:"Company",label:"Help centre",href:"/help"},{group:"Company",label:"FAQ",href:"/faq"},{group:"Legal",label:"Privacy policy",href:"/privacy"},{group:"Legal",label:"Terms of service",href:"/terms"},{group:"Legal",label:"Cookie policy",href:"/cookies"}]; const links=(design.footerLinks?.length?design.footerLinks:fallback).filter(item=>item.group===group); return links.length?<div key={group}><h4>{group}</h4>{links.map(item=>item.href.startsWith("/")?<Link key={item.href+item.label} href={item.href}>{item.label==="About"?`About ${brandLabel}`:item.label}</Link>:<a key={item.href+item.label} href={item.href} target="_blank" rel="noreferrer">{item.label}</a>)}</div>:null; })}
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} {brandLabel}. Crafted for what&apos;s next.</span><span>Built for your social workflow.</span><span className="flex gap-4"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link></span></div>
  </div></footer>;
}
