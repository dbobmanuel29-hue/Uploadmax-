"use client";

"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, BarChart3, BookOpen, CalendarDays, CloudUpload, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { PublicAccountLink } from "./SiteChrome";

const cardClass = "h-full rounded-[14px] border border-border bg-surface p-6 shadow-[var(--shadow)] transition-transform duration-300 hover:-translate-y-1";

export function CommunityReviewsSection() {
  const audiences = [
    { icon: Sparkles, title: "Creators", text: "Keep ideas, drafts and original media organized while building a consistent publishing routine." },
    { icon: CalendarDays, title: "Businesses", text: "Bring campaigns, content planning and day-to-day social tasks into a clearer workflow." },
    { icon: UsersRound, title: "Teams", text: "Build toward shared responsibilities, review steps and collaboration as team capabilities become available." },
  ];
  return <section className="marketing-section bg-[var(--surface-alt)]"><div className="site-container"><div className="marketing-section-top"><div><div className="eyebrow">MADE FOR YOUR WORKFLOW</div><h2 className="marketing-title">One workspace. Different ways to create.</h2></div><p className="marketing-muted max-w-[390px] text-[13px]">Whether you work alone or with a team, PostMax is being shaped around the practical work behind a strong social presence.</p></div><div className="grid gap-4 md:grid-cols-3">{audiences.map(item=><article className={cardClass} key={item.title}><span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--soft)] text-brand"><item.icon size={21}/></span><h3 className="mt-5 text-[16px] font-extrabold">{item.title}</h3><p className="mt-2 text-[12px] leading-[1.8] text-muted">{item.text}</p></article>)}</div></div></section>;
}

export function PublicSupplement({ slug }: { slug: string }) {
  const links = [
    { icon: Sparkles, title: "Create content", text: "Prepare content for the channels you manage." },
    { icon: CalendarDays, title: "Plan ahead", text: "Organize your publishing workflow." },
    { icon: CloudUpload, title: "Organize media", text: "Keep your original assets together." },
    { icon: ShieldCheck, title: "Your account", text: "Set up your own PostMax workspace." },
  ];
  return <section className="marketing-section"><div className="site-container"><div className="marketing-section-top"><div><div className="eyebrow">KEEP EXPLORING POSTMAX</div><h2 className="marketing-title">A workspace for your next move.</h2></div><p className="marketing-muted max-w-[360px] text-[13px]">Choose where you would like to begin.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{links.map(item=><PublicAccountLink key={item.title} className={cardClass}><item.icon size={20} className="text-brand"/><h3 className="mt-4 text-[14px] font-extrabold">{item.title}</h3><p className="mt-2 text-[11px] leading-relaxed text-muted">{item.text}</p><span className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-brand">Continue <ArrowUpRight size={13}/></span></PublicAccountLink>)}</div></div></section>;
}

export function ExploreMoreSection() {
  return <section className="marketing-section pt-0"><div className="site-container"><div className="rounded-[16px] border border-border bg-[var(--surface-alt)] p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-4"><div><div className="eyebrow">NEED A HAND?</div><h2 className="mt-2 font-display text-[22px] font-extrabold tracking-[-.04em]">Find the information you need.</h2><p className="mt-2 text-[12px] text-muted">Browse product information or get started with your own account.</p></div><div className="flex flex-wrap gap-2"><Link href="/help" className="btn btn-outline">Help centre <BookOpen size={14}/></Link><PublicAccountLink className="btn btn-primary">Get started <ArrowRight size={14}/></PublicAccountLink></div></div></div></div></section>;
}
