"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, CloudUpload, MessageCircle, ShieldCheck, Sparkles, UsersRound, BarChart3 } from "lucide-react";
import { CommunityReviewsSection } from "./ReviewSection";
import { PublicAccountLink, SiteFooter, SiteHeader } from "./SiteChrome";

const features = [
  { icon: Sparkles, title: "Create with clarity", text: "Bring your captions, original media and platform-specific content into one focused composer." },
  { icon: CalendarDays, title: "Plan your publishing", text: "Organize drafts and planned posts around a calendar that makes your next steps clear." },
  { icon: CloudUpload, title: "Keep your originals", text: "Build a media library around your source files. Original uploads should remain unchanged." },
  { icon: BarChart3, title: "Understand performance", text: "See meaningful results when your social channels are connected and share their analytics." },
  { icon: MessageCircle, title: "Manage conversations", text: "Bring community messages and comments together as supported platform integrations become available." },
  { icon: UsersRound, title: "Work together", text: "Give your team a shared process for content reviews, responsibilities and approvals." },
];

type PlatformName = "Instagram" | "TikTok" | "Facebook" | "YouTube" | "LinkedIn" | "X";

function PlatformMark({ name }: { name: PlatformName }) {
  const common = { width: 25, height: 25, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true as const };
  if (name === "Instagram") return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="2"/><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2"/><circle cx="17.5" cy="6.8" r="1.2" fill="currentColor"/></svg>;
  if (name === "TikTok") return <svg {...common}><path d="M14 3v11.2a4.2 4.2 0 1 1-3.4-4.1" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 3c.5 3.1 2.3 5 5 5.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/></svg>;
  if (name === "Facebook") return <svg {...common}><path fill="currentColor" d="M13.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2H7.3V13h2.8v8h3.4Z"/></svg>;
  if (name === "YouTube") return <svg {...common}><path d="M21 7.2a2.5 2.5 0 0 0-1.8-1.8C17.6 5 12 5 12 5s-5.6 0-7.2.4A2.5 2.5 0 0 0 3 7.2 26 26 0 0 0 2.6 12c0 1.6.1 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C6.4 19 12 19 12 19s5.6 0 7.2-.4a2.5 2.5 0 0 0 1.8-1.8c.3-1.6.4-3.2.4-4.8s-.1-3.2-.4-4.8Z" fill="currentColor"/><path d="m10 15.3 5.2-3.3L10 8.7v6.6Z" fill="var(--surface)"/></svg>;
  if (name === "LinkedIn") return <svg {...common}><path fill="currentColor" d="M5.2 8.4a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6ZM3.6 10h3.2v10H3.6zM9 10h3.1v1.4h.1a3.4 3.4 0 0 1 3-1.7c3.2 0 3.8 2.1 3.8 4.8V20h-3.2v-4.9c0-1.2 0-2.7-1.7-2.7s-1.9 1.3-1.9 2.6V20H9z"/></svg>;
  return <svg {...common}><path d="M5 4 19 20M19 4 5 20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/></svg>;
}

export default function HomePage() {
  const [siteContent, setSiteContent] = useState<Record<string, string>>({});
  const [homePage, setHomePage] = useState<{eyebrow?:string;title?:string;description?:string;sections?:Array<{id:string;type:"text"|"feature"|"image"|"cta";title:string;body:string;imageUrl:string;buttonLabel:string;buttonUrl:string}>}>({});
  useEffect(() => { fetch("/api/site-content", { cache: "no-store" }).then(response => response.json()).then(data => setSiteContent(data.content || {})).catch(() => undefined); }, []);
  useEffect(() => { fetch("/api/site-pages", { cache: "no-store" }).then(response => response.json()).then(data => setHomePage(data.pages?.home || {})).catch(() => undefined); }, []);
  return <div className="marketing">
    <SiteHeader active="/" />
    <main id="main-content" tabIndex={-1}>
      <section className="landing-hero">
        <div className="site-container landing-hero-inner">
          <div className="hero-copy">
            <div className="eyebrow">{homePage.eyebrow || siteContent.heroEyebrow || "YOUR SOCIAL WORKSPACE"}</div>
            <h1>{homePage.title || <>Make every post a <em>{siteContent.heroTitle || "better move."}</em></>}</h1>
            <p>{homePage.description || siteContent.heroDescription || "Plan content, organize original media and manage your social workflow from one thoughtful workspace."}</p>
            <div className="hero-cta">
              <PublicAccountLink className="btn btn-primary btn-lg">{siteContent.ctaLabel || "Create your account"} <ArrowRight size={16}/></PublicAccountLink>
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
      <section className="platform-strip"><div className="site-container platform-strip-inner"><p className="platform-strip-label">Designed for the channels you use.</p><div className="platform-logos">{(["Instagram","TikTok","Facebook","YouTube","LinkedIn","X"] as PlatformName[]).map(name=><span className={`platform-logo platform-logo-${name.toLowerCase()}`} key={name}><span className="platform-logo-mark"><PlatformMark name={name}/></span><span>{name}</span></span>)}</div></div></section>
      <section id="features" className="marketing-section pt-[75px]"><div className="site-container"><div className="marketing-section-top"><div><div className="eyebrow">A MORE CONNECTED WORKFLOW</div><h2 className="marketing-title">Everything in its right place.</h2><p className="marketing-muted mt-3 max-w-[560px] text-[13px]">A practical set of tools for the work behind a consistent social presence.</p></div></div><div className="feature-grid">{features.map(({icon:Icon,title,text})=><article key={title} className="feature-card !cursor-default"><div className="feature-card-content"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--soft)] text-brand"><Icon size={19}/></span><h3 className="mt-4">{title}</h3><p>{text}</p></div></article>)}</div></div></section>
      <section className="marketing-section bg-[var(--surface-alt)]"><div className="site-container split-section"><div><div className="eyebrow">HOW POSTMAX WORKS</div><h2 className="marketing-title sm">A simpler rhythm for your social work.</h2><div className="workflow-list"><div className="workflow-row"><div className="workflow-num">01.</div><h3>Set up your workspace</h3><p>Create your account, name your workspace and choose the channels you use.</p></div><div className="workflow-row"><div className="workflow-num">02.</div><h3>Prepare your content</h3><p>Write posts, select your media and organize your publishing plan.</p></div><div className="workflow-row"><div className="workflow-num">03.</div><h3>Connect and manage</h3><p>Connect supported social accounts as integrations become available, then manage your workflow in one place.</p></div></div><PublicAccountLink className="btn btn-primary mt-7">Get started <ArrowRight size={15}/></PublicAccountLink></div><div className="split-visual"><img className="split-arch first" src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=78" alt="Content creator at work"/><img className="split-arch second" src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=78" alt="Creative team planning"/></div></div></section>
      <section className="marketing-section"><div className="site-container split-section"><div><div className="eyebrow">ORIGINAL MEDIA FIRST</div><h2 className="marketing-title sm">Your original files stay yours.</h2><p className="marketing-muted mt-5 text-[14px]">PostMax is being built to preserve uploaded source files without automatic compression or quality reduction. Any optional converted copy should remain separate from your original.</p><div className="mt-6 grid gap-3 text-[12px]"><div className="flex items-center gap-3"><CloudUpload size={17} className="text-brand"/> Keep source files unchanged</div><div className="flex items-center gap-3"><ShieldCheck size={17} className="text-brand"/> Protect original media</div><div className="flex items-center gap-3"><Sparkles size={17} className="text-brand"/> Choose when to prepare another version</div></div></div><div className="overflow-hidden rounded-[15px]"><img src="https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=78" alt="Creative media workstation" className="h-[390px] w-full object-cover"/></div></div></section>
      <section className="marketing-section bg-[var(--surface-alt)]"><div className="site-container"><div className="mx-auto max-w-[720px] text-center"><div className="eyebrow justify-center">OUR COMMUNITY & PARTNERS</div><h2 className="marketing-title sm">Growing better ideas, together.</h2><p className="marketing-muted mt-4 text-[13px] leading-[1.9]">Meet the platforms and people in the PostMax ecosystem. Explore the projects and communities connected to our journey.</p></div><div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{name:"SchoolyHub",url:"https://schoolyhub.online",desc:"Learning and student community"},{name:"CGPAPlus",url:"https://cgpaplus.name.ng",desc:"Academic performance tools"},{name:"Bobmanuel",url:"https://bobmanuel.name.ng",desc:"Personal portfolio and projects"},{name:"Lucomi",url:"https://lucomi.name.ng",desc:"Digital products and services"}].map(item=><a key={item.name} href={item.url} target="_blank" rel="noreferrer" className="group rounded-[15px] border border-[var(--border)] bg-[var(--surface)] p-6 transition-all hover:-translate-y-1 hover:shadow-lg"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--soft)] text-brand text-[13px] font-extrabold">{item.name.slice(0,2).toUpperCase()}</span><h3 className="mt-4 text-[15px] font-extrabold">{item.name}</h3><p className="mt-2 text-[11px] leading-relaxed text-muted">{item.desc}</p><span className="mt-4 inline-flex text-[10px] font-bold text-brand">Explore website ↗</span></a>)}</div></div></section>
      <section className="marketing-section"><div className="site-container"><div className="marketing-section-top"><div><div className="eyebrow">EXPLORE POSTMAX</div><h2 className="marketing-title">More than a homepage.</h2><p className="marketing-muted mt-3 max-w-[560px] text-[13px]">Find the information you need, from product capabilities and plans to company information and support.</p></div></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[{title:"About PostMax",text:"Learn why we are building a more thoughtful social workspace.",href:"/about"},{title:"Features",text:"Explore the tools and workflow PostMax is bringing together.",href:"/features"},{title:"Plans & pricing",text:"Understand the plan direction and what is being prepared.",href:"/pricing"},{title:"Help centre",text:"Find practical guidance for accounts, media and workspaces.",href:"/help"},{title:"Frequently asked questions",text:"Get clear answers about PostMax and its capabilities.",href:"/faq"},{title:"Service status",text:"See the current status of service monitoring.",href:"/status"}].map(item=><Link href={item.href} key={item.href} className="feature-card !cursor-pointer"><div className="feature-card-content"><h3>{item.title}</h3><p>{item.text}</p><span className="mt-4 inline-flex items-center gap-2 text-[11px] font-bold text-brand">Learn more <ArrowRight size={13}/></span></div></Link>)}</div></div></section>
      {homePage.sections?.length ? <section className="site-container space-y-5 py-16">{homePage.sections.map(section => <article key={section.id} className="overflow-hidden rounded-[18px] border border-border bg-[var(--surface)] p-6 shadow-sm sm:p-9">
        {section.type === "image" && section.imageUrl && <img src={section.imageUrl} alt={section.title || "Homepage image"} loading="lazy" className="mb-6 max-h-[420px] w-full rounded-xl object-cover"/>}
        {section.type === "feature" && <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[.16em] text-brand">POSTMAX FEATURE</div>}
        <h2 className="font-display text-[22px] font-extrabold tracking-tight text-heading sm:text-[28px]">{section.title}</h2>
        <p className="mt-3 max-w-[850px] whitespace-pre-line text-[13px] leading-[1.9] text-muted">{section.body}</p>
        {section.type === "cta" && section.buttonLabel && section.buttonUrl && <a href={section.buttonUrl} className="btn btn-primary mt-5 inline-flex">{section.buttonLabel}<ArrowRight size={14}/></a>}
      </article>)}</section> : null}
      <CommunityReviewsSection />
      <section className="marketing-section"><div className="site-container"><div className="rounded-[18px] bg-[#153f39] px-7 py-14 text-center text-white sm:px-12 sm:py-20"><div className="eyebrow justify-center !text-[#b5d4bd]">YOUR NEXT CHAPTER STARTS HERE</div><h2 className="marketing-title !mx-auto !mt-4 !max-w-[650px] !text-white">{siteContent.bannerTitle || "Bring your social workflow together."}</h2><p className="mx-auto mt-4 max-w-[500px] text-[13px] leading-relaxed text-[#d0e0d4]">{siteContent.bannerDescription || "Create your PostMax account and set up a workspace that fits the way you work."}</p><PublicAccountLink className="btn btn-lg mt-7 bg-[#e8f0e5] !text-[#173e33]">Create your account <ArrowRight size={15}/></PublicAccountLink></div></div></section>
    </main>
    <SiteFooter/>
  </div>;
}
