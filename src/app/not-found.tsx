import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/public/SiteChrome";

export default function NotFound() {
  return <div className="marketing"><SiteHeader/><main id="main-content" tabIndex={-1} className="site-container grid min-h-[65vh] place-items-center py-20 text-center"><div><div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[var(--soft)] text-brand"><Compass size={29}/></div><div className="mt-7 text-[11px] font-extrabold tracking-[.15em] text-brand">404 / A LITTLE OFF THE MAP</div><h1 className="mt-3 font-display text-[38px] font-extrabold tracking-[-.07em] sm:text-[53px]">This page wandered off.</h1><p className="mx-auto mt-3 max-w-[420px] text-[13px] leading-relaxed text-muted">The good news? There&apos;s plenty more to explore. Let&apos;s get you back to the right place.</p><div className="mt-7 flex flex-wrap justify-center gap-2"><Link href="/" className="btn btn-primary">Back to home <ArrowRight size={14}/></Link><Link href="/app" className="btn btn-outline">Explore demo</Link><Link href="/help" className="btn btn-outline">Help centre</Link></div></div></main><SiteFooter/></div>;
}
