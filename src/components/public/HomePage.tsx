"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, CloudUpload, MessageCircle, ShieldCheck, Sparkles, UsersRound, BarChart3 } from "lucide-react";
import { CommunityReviewsSection } from "./PublicSupplements";
import { SiteFooter, SiteHeader } from "./SiteChrome";

const features = [
  { icon: Sparkles, title: "Create with clarity", text: "Bring your captions, original media and platform-specific content into one focused composer." },
  { icon: CalendarDays, title: "Plan your publishing", text: "Organize drafts and planned posts around a calendar that makes your next steps clear." },
  { icon: CloudUpload, title: "Keep your originals", text: "Build a media library around your source files. Original uploads should remain unchanged." },
  { icon: BarChart3, title: "Understand performance", text: "See meaningful results when your social channels are connected and share their analytics." },
  { icon: MessageCircle, title: "Manage conversations", text: "Bring community messages and comments together as supported platform integrations become available." },
  { icon: UsersRound, title: "Work together", text: "Give your team a shared process for content reviews, responsibilities and approvals." },
];

export default function HomePage() {
  return <div className="marketing">
    <SiteHeader active="/" />
    <main>
      <section className="landing-hero">
        <div className="site-container landing-hero-inner">
          <div className="hero-copy">
            <div className="eyebrow">YOUR SOCIAL WORKSPACE</div>
            <h1>Make every post a <em>better move.</em></h1>
            <p>Plan content, organize original media and manage your social workflow from one thoughtful workspace.</p>
            <div className="hero-cta">
              <Link href="/auth/sign-up" className="btn btn-primary btn-lg">Create your account <ArrowRight size={16}/></Link>
              <Link href="/features" className="btn btn-outline btn-lg">Explore features</Link>
            </div>
            <div className="hero-proof"><span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--soft)] text-brand"><ShieldCheck size={17}/></span><span>Built for creators, businesses, agencies and social media managers.</span></div>
          </div>
          <div className="hero-visual" aria-label="A modern creative workspace">
            <div className="hero-line one"/><div className="hero-line two"/>
            <div className="hero-arch hero-arch-one"><img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=78" alt="Creative team collaborating"/></div>
            <div className="hero-arch hero-arch-two"><img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=78" alt="Creator working on content"/></div>
            <div className="hero-arch hero-arch-three"><img src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=78" alt="Modern workspace"/></div>
            <div className="hero-floating"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#e8f1e6] text-[#3d8054]"><CheckCircle2 size={18}/></span><span className="text-[11px] leading-relaxed text-heading"><b className="block text-[13px]">One clear workflow</b>From idea to publishing plan</span></div></div>
          </div>
        </div>
      </section>
      <section className="platform-strip"><div className="site-container platform-strip-inner"><p className="platform-strip-label">Designed for the channels you use.</p><div className="platform-logos">{["Instagram","TikTok","Facebook","YouTube","LinkedIn","X"].map(name=><span className="platform-logo" key={name}>{name}</span>)}</div></div></section>
      <section id="features" className="marketing-section pt-[75px]"><div className="site-container"><div className="marketing-section-top"><div><div className="eyebrow">A MORE CONNECTED WORKFLOW</div><h2 className="marketing-title">Everything in its right place.</h2><p className="marketing-muted mt-3 max-w-[560px] text-[13px]">A practical set of tools for the work behind a consistent social presence.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,text})=><article key={title} className="feature-card !cursor-default"><div className="feature-card-content"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--soft)] text-brand"><Icon size={19}/></span><h3 className="mt-4">{title}</h3><p>{text}</p></div></article>)}</div></div></section>
      <section className="marketing-section bg-[var(--surface-alt)]"><div className="site-container split-section"><div><div className="eyebrow">HOW POSTMAX WORKS</div><h2 className="marketing-title sm">A simpler rhythm for your social work.</h2><div className="workflow-list"><div className="workflow-row"><div className="workflow-num">01.</div><h3>Set up your workspace</h3><p>Create your account, name your workspace and choose the channels you use.</p></div><div className="workflow-row"><div className="workflow-num">02.</div><h3>Prepare your content</h3><p>Write posts, select your media and organize your publishing plan.</p></div><div className="workflow-row"><div className="workflow-num">03.</div><h3>Connect and manage</h3><p>Connect supported social accounts as integrations become available, then manage your workflow in one place.</p></div></div><Link href="/auth/sign-up" className="btn btn-primary mt-7">Get started <ArrowRight size={15}/></Link></div><div className="split-visual"><img className="split-arch first" src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=78" alt="Content creator at work"/><img className="split-arch second" src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=78" alt="Creative team planning"/></div></div></section>
      <section className="marketing-section"><div className="site-container split-section"><div><div className="eyebrow">ORIGINAL MEDIA FIRST</div><h2 className="marketing-title sm">Your original files stay yours.</h2><p className="marketing-muted mt-5 text-[14px]">PostMax is being built to preserve uploaded source files without automatic compression or quality reduction. Any optional converted copy should remain separate from your original.</p><div className="mt-6 grid gap-3 text-[12px]"><div className="flex items-center gap-3"><CloudUpload size={17} className="text-brand"/> Keep source files unchanged</div><div className="flex items-center gap-3"><ShieldCheck size={17} className="text-brand"/> Protect original media</div><div className="flex items-center gap-3"><Sparkles size={17} className="text-brand"/> Choose when to prepare another version</div></div></div><div className="overflow-hidden rounded-[15px]"><img src="https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=78" alt="Creative media workstation" className="h-[390px] w-full object-cover"/></div></div></section>
      <CommunityReviewsSection />
      <section className="marketing-section"><div className="site-container"><div className="rounded-[18px] bg-[#153f39] px-7 py-14 text-center text-white sm:px-12 sm:py-20"><div className="eyebrow justify-center !text-[#b5d4bd]">YOUR NEXT CHAPTER STARTS HERE</div><h2 className="marketing-title !mx-auto !mt-4 !max-w-[650px] !text-white">Bring your social workflow together.</h2><p className="mx-auto mt-4 max-w-[500px] text-[13px] leading-relaxed text-[#d0e0d4]">Create your PostMax account and set up a workspace that fits the way you work.</p><Link href="/auth/sign-up" className="btn btn-lg mt-7 bg-[#e8f0e5] !text-[#173e33]">Create your account <ArrowRight size={15}/></Link></div></div></section>
    </main>
    <SiteFooter/>
  </div>;
}
