"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, CalendarDays, CheckCircle2, CloudUpload, HeartHandshake, LockKeyhole, MessageCircle, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { PublicSupplement } from "./PublicSupplements";
import { Reveal } from "@/components/motion";

type Slug = "about" | "features" | "pricing" | "contact" | "help" | "faq" | "privacy" | "terms" | "cookies" | "status";
const pageInfo: Record<Slug,{eyebrow:string;title:string;description:string}> = {
  about:{eyebrow:"OUR STORY",title:"Better social starts with a better space to create.",description:"PostMax is being built to make social media planning, content creation and collaboration feel more thoughtful and connected."},
  features:{eyebrow:"THE POSTMAX WORKSPACE",title:"The tools behind a more organized social presence.",description:"Explore the capabilities PostMax is bringing together for creators, businesses, agencies and social media managers."},
  pricing:{eyebrow:"PLANS & PRICING",title:"Clear pricing is coming soon.",description:"We are finalizing plan limits and payment setup before publishing prices. No subscription or payment is being offered on this page yet."},
  contact:{eyebrow:"SAY HELLO",title:"Good conversations start here.",description:"Have a question, an idea or feedback about PostMax? We would be glad to hear from you."},
  help:{eyebrow:"HELP CENTRE",title:"A little help goes a long way.",description:"Find straightforward guidance about setting up your workspace and understanding PostMax."},
  faq:{eyebrow:"FREQUENTLY ASKED QUESTIONS",title:"Answers to the important questions.",description:"Learn what PostMax is being built to do and which capabilities depend on external platform integrations."},
  privacy:{eyebrow:"PRIVACY",title:"Your information deserves care.",description:"Our production privacy documentation is being prepared alongside the services that will process account data."},
  terms:{eyebrow:"TERMS",title:"Clear terms matter.",description:"The production terms of service will be published before paid subscriptions and full platform services are launched."},
  cookies:{eyebrow:"COOKIES",title:"Your preferences should stay clear.",description:"Cookie and browser-storage details will be documented when the production services and analytics configuration are finalized."},
  status:{eyebrow:"SERVICE STATUS",title:"Service status and availability.",description:"Live uptime and incident reporting will be published here once production monitoring is connected."},
};

const features = [
  {icon:Sparkles,title:"Content creation",text:"Prepare captions, add media and tailor content for each destination."},
  {icon:CalendarDays,title:"Publishing calendar",text:"Organize drafts and planned posts in one clear schedule."},
  {icon:CloudUpload,title:"Original media library",text:"Keep your source files organized and separate from optional converted copies."},
  {icon:BarChart3,title:"Performance insights",text:"Review analytics when supported social accounts are connected and provide data."},
  {icon:MessageCircle,title:"Social inbox",text:"Manage messages and comments where official platform APIs permit access."},
  {icon:UsersRound,title:"Team collaboration",text:"Build a shared process for workspace members, reviews and approvals."},
];

const questions = [
  ["What is PostMax?","PostMax is a social media management workspace being built to help creators and teams plan content, organize media and manage supported social channels."],
  ["Can I create an account?","Yes. You can register and set up your own PostMax workspace."],
  ["Can I connect Instagram, TikTok or Facebook?","The platform connection experience is being developed. Each network requires its own official authorization, API access and permissions."],
  ["Can PostMax publish posts automatically?","Publishing will be enabled only for platforms and content types supported by their official APIs and approved permissions."],
  ["Will PostMax reduce my original video quality?","PostMax is designed to preserve original source files. Any optional converted copy should be separate and should never overwrite the original."],
  ["Are analytics available?","Real analytics require a supported social account connection and access to the platform's reporting data."],
  ["When will pricing be available?","Pricing will be announced after plan limits and payment processing have been finalized."],
];

function PageHero({slug}:{slug:Slug}) {
  const info=pageInfo[slug];
  return <section className="public-page-hero"><div className="site-container"><Reveal><div className="eyebrow">{info.eyebrow}</div><h1>{info.title}</h1><p>{info.description}</p></Reveal></div></section>;
}

function About() {
  return <section className="site-container pb-20"><div className="grid gap-5 md:grid-cols-[1.1fr_.9fr]"><img className="h-[390px] w-full rounded-[16px] object-cover" src="https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=78" alt="Creative workspace"/><div className="flex flex-col justify-between rounded-[16px] bg-[#e9f1e6] p-8 text-[#1a4335] sm:p-12"><span className="text-[11px] font-bold tracking-[.14em]">WHAT WE BELIEVE</span><h2 className="font-display text-[29px] font-extrabold leading-[1.25] tracking-[-.05em] sm:text-[37px]">The best ideas deserve room to grow.</h2><p className="text-[13px] leading-[1.8]">Social moves fast. Good work takes thought. PostMax is being developed around a more considered way to plan, create and learn.</p></div></div><div className="mt-10 grid gap-5 md:grid-cols-3">{[{icon:HeartHandshake,title:"People before platforms",text:"Tools should support real people and meaningful stories."},{icon:ShieldCheck,title:"Respect for your work",text:"Original media deserves to be treated as an original."},{icon:Sparkles,title:"Clarity over complexity",text:"Powerful capabilities should stay simple to use."}].map(item=><div className="panel p-7" key={item.title}><item.icon size={22} className="text-brand"/><h3 className="mt-5 text-[17px] font-extrabold">{item.title}</h3><p className="mt-2 text-[12px] text-muted">{item.text}</p></div>)}</div></section>;
}

function Features() {
  return <section className="site-container pb-20"><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{features.map(item=><article className="panel p-6" key={item.title}><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--soft)] text-brand"><item.icon size={20}/></span><h2 className="mt-5 text-[16px] font-extrabold">{item.title}</h2><p className="mt-2 text-[12px] leading-relaxed text-muted">{item.text}</p></article>)}</div><p className="mt-6 text-[11px] leading-relaxed text-muted">Availability depends on the connected services, platform permissions and account configuration.</p></section>;
}

function Pricing() {
  return <section className="site-container pb-24"><div className="mx-auto max-w-[680px] rounded-[18px] border border-border bg-[var(--surface-alt)] p-8 text-center sm:p-12"><LockKeyhole size={28} className="mx-auto text-brand"/><h2 className="mt-5 font-display text-[25px] font-extrabold">Pricing is not live yet</h2><p className="mt-3 text-[13px] leading-relaxed text-muted">We will publish confirmed plans, limits and billing options here when checkout is ready. No example prices or placeholder subscriptions are being shown.</p><Link href="/auth/sign-up" className="btn btn-primary mt-6">Create an account <ArrowRight size={14}/></Link></div></section>;
}

function Contact() {
  return <section className="site-container grid gap-8 pb-24 md:grid-cols-2"><div><h2 className="font-display text-[28px] font-extrabold tracking-[-.05em]">Let's talk about what you're building.</h2><p className="mt-4 max-w-[430px] text-[13px] leading-relaxed text-muted">For questions about PostMax, product feedback or partnership enquiries, use the contact channel provided by the project owner.</p></div><div className="panel p-7"><MessageCircle size={24} className="text-brand"/><h3 className="mt-4 text-[17px] font-extrabold">Product questions</h3><p className="mt-2 text-[12px] leading-relaxed text-muted">Account, product and integration information is available in the help centre and frequently asked questions.</p><Link href="/help" className="btn btn-outline mt-5">Visit help centre <ArrowRight size={14}/></Link></div></section>;
}

function Help() {
  return <section className="site-container pb-24"><div className="grid gap-4 md:grid-cols-2">{[{title:"Set up your account",text:"Create an account, verify your sign-in and complete your workspace setup."},{title:"Prepare your first post",text:"Choose destinations, write your caption and attach your media."},{title:"Organize your media",text:"Keep your source files together and create folders for your work."},{title:"Connect social channels",text:"Use the official authorization flow when the integration is available."}].map(item=><article key={item.title} className="panel p-6"><h2 className="text-[15px] font-extrabold">{item.title}</h2><p className="mt-2 text-[12px] leading-relaxed text-muted">{item.text}</p></article>)}</div></section>;
}

function FAQ() {
  return <section className="site-container pb-24"><div className="mx-auto max-w-[850px] space-y-3">{questions.map(([question,answer])=><details className="faq-item" key={question}><summary>{question}<ArrowRight size={16}/></summary><p>{answer}</p></details>)}</div></section>;
}

function Legal({slug}:{slug:"privacy"|"terms"|"cookies"}) {
  const titles={privacy:"Privacy documentation",terms:"Terms of service",cookies:"Cookie policy"};
  return <section className="site-container pb-24"><div className="article-body"><div className="panel p-6"><h2 className="text-[17px] font-extrabold">{titles[slug]} is being finalized</h2><p className="mt-3 text-[13px] leading-relaxed text-muted">The complete production policy will be published before the corresponding data processing, subscription or tracking services are launched. It will describe the actual providers, data collected, retention periods, user rights and contact details.</p></div></div></section>;
}

function Status() {
  return <section className="site-container pb-24"><div className="mx-auto max-w-[680px] rounded-[18px] border border-border bg-[var(--surface-alt)] p-8 text-center sm:p-12"><CheckCircle2 size={28} className="mx-auto text-brand"/><h2 className="mt-5 font-display text-[24px] font-extrabold">Live monitoring is not available yet</h2><p className="mt-3 text-[13px] leading-relaxed text-muted">This page will show verified service availability and incident updates after production monitoring has been configured. No uptime figures are displayed until they can be measured.</p></div></section>;
}

export default function PublicPage({slug}:{slug:Slug}) {
  return <div className="marketing"><SiteHeader active={`/${slug}`}/><main><PageHero slug={slug}/>{slug==="about"&&<About/>}{slug==="features"&&<Features/>}{slug==="pricing"&&<Pricing/>}{slug==="contact"&&<Contact/>}{slug==="help"&&<Help/>}{slug==="faq"&&<FAQ/>}{(slug==="privacy"||slug==="terms"||slug==="cookies")&&<Legal slug={slug}/ >}{slug==="status"&&<Status/>}<PublicSupplement slug={slug}/></main><SiteFooter/></div>;
}
