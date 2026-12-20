"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, CalendarDays, CloudUpload, Plus, UsersRound } from "lucide-react";
import { PageHeading, EmptyState } from "@/components/ui";

export default function OverviewPage() {
  return <div>
    <PageHeading eyebrow="YOUR WORKSPACE" title="Your PostMax workspace" description="Your content and connected channels will appear here as you start using PostMax." action={<Link href="/app/create" className="btn btn-primary"><Plus size={16}/> Create a post</Link>}/>
    <section className="mt-5 rounded-[18px] bg-[#153f37] p-6 text-white sm:p-8">
      <span className="text-[9px] font-extrabold uppercase tracking-[.18em] text-[#b8d5bd]">WELCOME TO POSTMAX</span>
      <h2 className="mt-3 max-w-[520px] font-display text-[26px] font-extrabold leading-tight tracking-[-.05em] sm:text-[34px]">Your social workflow starts here.</h2>
      <p className="mt-3 max-w-[560px] text-[12px] leading-[1.8] text-[#d0e0d4]">Connect your social channels, prepare your first post and build a publishing rhythm that works for you.</p>
      <div className="mt-5 flex flex-wrap gap-2"><Link href="/app/accounts" className="btn btn-sm bg-[#e8f0e5] !text-[#173e33]">Connect social accounts <ArrowRight size={13}/></Link><Link href="/app/create" className="btn btn-sm border border-white/25 bg-white/10 !text-white">Create a post</Link></div>
    </section>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{icon:UsersRound,title:"Social accounts",text:"Connect the channels you manage.",href:"/app/accounts"},{icon:Plus,title:"Create content",text:"Prepare a post for your channels.",href:"/app/create"},{icon:CalendarDays,title:"Content calendar",text:"Plan when your posts should go out.",href:"/app/calendar"},{icon:CloudUpload,title:"Media library",text:"Organize your original files.",href:"/app/library"}].map(item=><Link key={item.title} href={item.href} className="panel p-5 transition hover:-translate-y-0.5"><span className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--soft)] text-brand"><item.icon size={19}/></span><h3 className="mt-4 text-[13px] font-extrabold">{item.title}</h3><p className="mt-2 text-[11px] leading-relaxed text-muted">{item.text}</p><span className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-brand">Open <ArrowRight size={13}/></span></Link>)}
    </div>
    <div className="mt-5 grid gap-4 xl:grid-cols-2">
      <section className="panel p-5"><div className="flex items-center gap-2"><BarChart3 size={17} className="text-brand"/><h2 className="text-[14px] font-extrabold">Performance insights</h2></div><p className="mt-2 text-[11px] leading-relaxed text-muted">Analytics will appear here after you connect a supported social account and the platform makes performance data available.</p><Link href="/app/analytics" className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-brand">View insights <ArrowRight size={13}/></Link></section>
      <section className="panel p-5"><EmptyState icon={CalendarDays} title="Nothing scheduled yet" description="Your scheduled posts will appear here after you create and schedule them." action={<Link href="/app/create" className="btn btn-primary btn-sm">Create your first post</Link>}/></section>
    </div>
  </div>;
}
