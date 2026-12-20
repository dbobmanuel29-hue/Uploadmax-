"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { Brand } from "@/components/ui";
import { useToast } from "@/components/providers";

const nav = [{ label: "Home", href: "/" }, { label: "Features", href: "/features" }, { label: "Pricing", href: "/pricing" }, { label: "About", href: "/about" }, { label: "Help", href: "/help" }];

export function SiteHeader({ active }: { active?: string }) {
  const [open, setOpen] = useState(false);
  return <header className="site-header"><div className="site-container site-header-inner">
    <Brand />
    <nav className="site-nav" aria-label="Main navigation">{nav.map(item => <Link key={item.href} href={item.href} className={active === item.href ? "active" : ""}>{item.label}</Link>)}</nav>
    <div className="site-header-actions"><Link href="/auth/sign-in" className="desktop-only text-[12px] font-bold text-heading hover:opacity-70">Log in</Link><Link href="/auth/sign-up" className="btn btn-primary !rounded-full !px-5">Get started <ArrowRight size={14} /></Link><button type="button" className="icon-btn !hidden max-[850px]:!inline-flex" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={19} /> : <Menu size={19} />}</button></div>
  </div>{open && <nav className="site-mobile-nav" aria-label="Mobile navigation">{nav.map(item => <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>)}<Link href="/contact" onClick={() => setOpen(false)}>Contact</Link><Link href="/auth/sign-in" onClick={() => setOpen(false)}>Log in</Link><Link href="/app" onClick={() => setOpen(false)}>Explore demo workspace</Link></nav>}</header>;
}

export function SiteFooter() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  function subscribe(event: FormEvent) { event.preventDefault(); if (!email.includes("@")) { toast("Enter a valid email address", undefined, "error"); return; } toast("Newsletter preview", "Your address was not submitted. Email collection is not connected yet.", "info"); setEmail(""); }
  return <footer className="site-footer"><div className="site-container">
    <div className="footer-grid">
      <div><Brand /><p className="mt-5 max-w-[270px] text-[12px] leading-[1.8] text-[#b4cec2]">A better way to bring your social presence together. Made for the ideas worth sharing.</p><form onSubmit={subscribe} className="mt-7 flex max-w-[280px] items-center border-b border-white/30 pb-2"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Your email address" aria-label="Newsletter email" className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#9cbcaf]" /><button type="submit" aria-label="Join newsletter preview" className="text-white"><ArrowRight size={17} /></button></form><p className="mt-2 text-[10px] text-[#85ad9b]">Newsletter preview · no emails are collected</p></div>
      <div><h4>Product</h4><Link href="/features">Features</Link><Link href="/pricing">Pricing</Link><Link href="/app">Explore demo</Link><Link href="/status">Status</Link></div>
      <div><h4>Company</h4><Link href="/about">About PostMax</Link><Link href="/contact">Contact</Link><Link href="/help">Help centre</Link><Link href="/faq">FAQ</Link></div>
      <div><h4>Legal</h4><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms of service</Link><Link href="/cookies">Cookie policy</Link><Link href="/auth/sign-up">Get started</Link></div>
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} PostMax. Crafted for what&apos;s next.</span><span>Product interface preview · integrations are not live</span><span className="flex gap-4"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link></span></div>
  </div></footer>;
}
