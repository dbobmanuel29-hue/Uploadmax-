"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/ui";

const nav = [{ label: "Home", href: "/" }, { label: "Features", href: "/features" }, { label: "Pricing", href: "/pricing" }, { label: "About", href: "/about" }, { label: "Help", href: "/help" }];

export function SiteHeader({ active }: { active?: string }) {
  return <header className="site-header"><div className="site-container site-header-inner">
    <Brand />
    <nav className="site-nav" aria-label="Main navigation">{nav.map(item => <Link key={item.href} href={item.href} className={active === item.href ? "active" : ""}>{item.label}</Link>)}</nav>
    <div className="site-header-actions"><Link href="/auth/sign-in" className="desktop-only text-[12px] font-bold text-heading hover:opacity-70">Log in</Link><Link href="/auth/sign-up" className="btn btn-primary !rounded-full !px-5">Get started <ArrowRight size={14}/></Link></div>
  </div></header>;
}

export function SiteFooter() {
  return <footer className="site-footer"><div className="site-container">
    <div className="footer-grid">
      <div><Brand/><p className="mt-5 max-w-[270px] text-[12px] leading-[1.8] text-[#b4cec2]">A better way to bring your social presence together. Made for the ideas worth sharing.</p><Link href="/auth/sign-up" className="mt-6 inline-flex items-center gap-2 text-[12px] font-bold text-white">Create your account <ArrowRight size={14}/></Link></div>
      <div><h4>Product</h4><Link href="/features">Features</Link><Link href="/pricing">Pricing</Link><Link href="/status">Status</Link></div>
      <div><h4>Company</h4><Link href="/about">About PostMax</Link><Link href="/contact">Contact</Link><Link href="/help">Help centre</Link><Link href="/faq">FAQ</Link></div>
      <div><h4>Legal</h4><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms of service</Link><Link href="/cookies">Cookie policy</Link></div>
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} PostMax. Crafted for what&apos;s next.</span><span>Built for your social workflow.</span><span className="flex gap-4"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link></span></div>
  </div></footer>;
}
