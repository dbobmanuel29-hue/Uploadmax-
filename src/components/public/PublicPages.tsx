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
  return <section className="site-container space-y-14 pb-24">
    <div className="grid gap-5 md:grid-cols-[1.1fr_.9fr]"><img className="h-[390px] w-full rounded-[16px] object-cover" src="https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=78" alt="Creative workspace"/><div className="flex flex-col justify-between rounded-[16px] bg-[#e9f1e6] p-8 text-[#1a4335] sm:p-12"><span className="text-[11px] font-bold tracking-[.14em]">WHAT WE BELIEVE</span><h2 className="font-display text-[29px] font-extrabold leading-[1.25] tracking-[-.05em] sm:text-[37px]">The best ideas deserve room to grow.</h2><p className="text-[13px] leading-[1.8]">Social moves fast. Good work takes thought. PostMax is being developed around a more considered way to plan, create and learn.</p></div></div>
    <div className="mx-auto max-w-[820px] text-center"><div className="eyebrow justify-center">WHY WE ARE BUILDING POSTMAX</div><h2 className="marketing-title sm">Less scattered work. More room for good ideas.</h2><p className="marketing-muted mt-5 text-[14px] leading-[1.9]">A social presence involves more than publishing. There are ideas to capture, files to organize, captions to refine, approvals to collect and results to understand. When those tasks are spread across too many tools, the work becomes harder than it needs to be. PostMax aims to bring that workflow into one calm, practical workspace.</p></div>
    <div className="grid gap-5 md:grid-cols-3">{[{icon:HeartHandshake,title:"People before platforms",text:"Tools should support real people, meaningful stories and the communities they build."},{icon:ShieldCheck,title:"Respect for your work",text:"Original media deserves careful handling, with source files kept distinct from optional prepared copies."},{icon:Sparkles,title:"Clarity over complexity",text:"Powerful capabilities should be understandable, with clear controls and honest status information."}].map(item=><div className="panel p-7" key={item.title}><item.icon size={22} className="text-brand"/><h3 className="mt-5 text-[17px] font-extrabold">{item.title}</h3><p className="mt-2 text-[12px] leading-relaxed text-muted">{item.text}</p></div>)}</div>
    <div className="grid gap-8 rounded-[18px] bg-[var(--surface-alt)] p-8 md:grid-cols-2 sm:p-12"><div><div className="eyebrow">OUR APPROACH</div><h2 className="marketing-title sm mt-3">Built thoughtfully, one capability at a time.</h2></div><div className="space-y-4 text-[13px] leading-[1.9] text-muted"><p>We are building PostMax in stages: a reliable workspace foundation, useful media and planning tools, then official connections to supported social platforms.</p><p>Social networks control their own APIs, permissions and review processes. We will make capabilities available when properly supported rather than promise integrations that are not ready.</p><p>Our aim is straightforward: give creators, businesses and teams a dependable place to do their social work.</p></div></div>
  </section>;
}

function Features() {
  return <section className="site-container pb-20"><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{features.map(item=><article className="panel p-6" key={item.title}><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--soft)] text-brand"><item.icon size={20}/></span><h2 className="mt-5 text-[16px] font-extrabold">{item.title}</h2><p className="mt-2 text-[12px] leading-relaxed text-muted">{item.text}</p></article>)}</div><p className="mt-6 text-[11px] leading-relaxed text-muted">Availability depends on the connected services, platform permissions and account configuration.</p></section>;
}

function Pricing() {
  const plans=[{name:"Starter",tag:"For getting organized",text:"A clear starting point for individuals learning the PostMax workflow.",items:["Personal workspace","Content planning and drafts","Media library basics","Core account settings"]},{name:"Creator",tag:"For a consistent content routine",text:"A future option for creators who manage several content streams.",items:["Expanded planning tools","More media organization options","Supported channel connections","Performance views where available"]},{name:"Team",tag:"For shared work",text:"A future option for businesses and teams that need shared responsibilities.",items:["Team workspace features","Review and approval workflow","Member roles and access controls","Shared content operations"]}];
  return <section className="site-container space-y-14 pb-24">
    <div className="mx-auto max-w-[760px] text-center"><div className="eyebrow justify-center">BUILT AROUND REAL WORKFLOWS</div><h2 className="marketing-title sm">Plans designed for the way you work.</h2><p className="marketing-muted mt-4 text-[13px] leading-[1.9]">We are preparing the plan structure and checking the real costs and limits behind each feature. The descriptions below show the kinds of needs we are designing for; they are not live offers, final plan names or confirmed entitlements. Prices will be added after the details are finalized.</p></div>
    <div className="grid gap-4 lg:grid-cols-3">{plans.map(plan=><article key={plan.name} className="panel flex flex-col p-7"><span className="text-[10px] font-bold uppercase tracking-[.13em] text-brand">{plan.tag}</span><h3 className="mt-3 font-display text-[25px] font-extrabold">{plan.name}</h3><p className="mt-3 min-h-[48px] text-[12px] leading-relaxed text-muted">{plan.text}</p><div className="my-6 h-px bg-[var(--border)]"/><p className="text-[11px] font-bold">Potential plan features</p><ul className="mt-4 flex-1 space-y-3">{plan.items.map(item=><li key={item} className="flex gap-2 text-[12px] text-muted"><CheckCircle2 size={15} className="shrink-0 text-brand"/>{item}</li>)}</ul><p className="mt-7 rounded-lg bg-[var(--surface-alt)] p-3 text-[11px] leading-relaxed text-muted">Plan details and availability are still being finalized.</p></article>)}</div>
    <div className="grid gap-5 md:grid-cols-2"><div className="panel p-7"><h3 className="text-[16px] font-extrabold">What will determine the price?</h3><p className="mt-3 text-[12px] leading-[1.9] text-muted">Plan limits, media usage, team seats, platform connection costs and the services needed to keep PostMax reliable will all be considered before prices are published.</p></div><div className="panel p-7"><h3 className="text-[16px] font-extrabold">No surprise checkout</h3><p className="mt-3 text-[12px] leading-[1.9] text-muted">There are no paid plans or subscriptions being sold on this page right now. We will show the price, billing period, limits and cancellation terms clearly before asking anyone to pay.</p></div></div>
    <div className="rounded-[16px] bg-[#153f39] p-8 text-center text-white sm:p-11"><h3 className="font-display text-[23px] font-extrabold">Want to explore PostMax while pricing is prepared?</h3><p className="mx-auto mt-3 max-w-[520px] text-[12px] leading-relaxed text-[#d0e0d4]">Create an account to explore the workspace. Creating an account does not mean you are purchasing a subscription.</p><Link href="/auth/sign-up" className="btn mt-6 bg-[#e8f0e5] !text-[#173e33]">Create an account <ArrowRight size={14}/></Link></div>
  </section>;
}

function Contact() {
  return <section className="site-container grid gap-8 pb-24 md:grid-cols-2"><div><h2 className="font-display text-[28px] font-extrabold tracking-[-.05em]">Let's talk about what you're building.</h2><p className="mt-4 max-w-[430px] text-[13px] leading-relaxed text-muted">For questions about PostMax, product feedback or partnership enquiries, use the contact channel provided by the project owner.</p></div><div className="panel p-7"><MessageCircle size={24} className="text-brand"/><h3 className="mt-4 text-[17px] font-extrabold">Product questions</h3><p className="mt-2 text-[12px] leading-relaxed text-muted">Account, product and integration information is available in the help centre and frequently asked questions.</p><Link href="/help" className="btn btn-outline mt-5">Visit help centre <ArrowRight size={14}/></Link></div></section>;
}

function Help() {
  const groups=[
    {title:"Getting started",items:[["Create an account","Choose sign up, enter your details and complete any verification requested. Use the same sign-in method next time so you return to the right account."],["Open your workspace","After signing in, choose Open workspace from the site navigation. If the page still shows a sign-up prompt, refresh once and check that you are signed into the same browser profile."],["Update your profile","Open your account or profile settings in the workspace to review the details and preferences currently available."]]},
    {title:"Content and media",items:[["Upload media","Open the media library, choose a file from your device and wait for the upload confirmation before leaving the page. Keep your own backup of important source files."],["Why does a preview look different?","A preview may use a smaller display rendition to load quickly. That does not necessarily mean the stored original has been changed. Compare the downloaded source file when checking quality."],["Upload problems","If an upload fails, check your connection, file type and file size, then retry. If it continues, note the file format, approximate size and exact error message."]]},
    {title:"Social accounts and publishing",items:[["Connect a social platform","Use only the official connection flow shown in PostMax when it becomes available. Some platforms require creator or business account types, permissions or an app review."],["Why can't I publish to a channel yet?","Publishing depends on each network's API, approved permissions, content rules and account eligibility. A channel appearing in the interface does not by itself mean publishing is enabled."],["Scheduling and time zones","Check the date, time and selected time zone carefully before scheduling. Publishing availability and status will be shown only for supported connections."]]},
    {title:"Account safety and troubleshooting",items:[["I cannot sign in","Check the email address and sign-in method you originally used. If you use Google sign-in, choose the same Google account. Try a fresh browser tab if the session appears stuck."],["I see an unexpected error","Refresh once, check your internet connection and retry. If the problem remains, send support the page name, what you were trying to do, the time it happened and the error text. Never send your password, API key or verification code."],["How do I protect my account?","Use a unique password, keep your email account secure, sign out on shared devices and never share passwords, access tokens, API keys or one-time codes."]]}
  ];
  return <section className="site-container space-y-12 pb-24">
    <div className="grid gap-4 md:grid-cols-3">{[{icon:BookOpen,title:"Quick guides",text:"Step-by-step help for accounts, media and workspace basics."},{icon:ShieldCheck,title:"Account safety",text:"Practical advice for protecting sign-in details and API credentials."},{icon:MessageCircle,title:"Talk to support",text:"Send the details of a problem so it can be investigated."}].map(item=><div className="panel p-6" key={item.title}><item.icon size={22} className="text-brand"/><h2 className="mt-4 text-[15px] font-extrabold">{item.title}</h2><p className="mt-2 text-[12px] leading-relaxed text-muted">{item.text}</p></div>)}</div>
    {groups.map(group=><div key={group.title} className="mx-auto max-w-[900px]"><h2 className="mb-4 font-display text-[21px] font-extrabold">{group.title}</h2><div className="space-y-3">{group.items.map(([q,a])=><details className="faq-item" key={q}><summary>{q}<ArrowRight size={16}/></summary><p>{a}</p></details>)}</div></div>)}
    <div className="mx-auto max-w-[900px] rounded-[16px] bg-[var(--surface-alt)] p-7 sm:p-9"><div className="eyebrow">CONTACT SUPPORT</div><h2 className="mt-3 font-display text-[24px] font-extrabold">Still need a hand?</h2><p className="mt-3 max-w-[650px] text-[13px] leading-[1.9] text-muted">Email <a className="font-bold text-brand underline" href="mailto:dbobmanuel29@gmail.com?subject=PostMax%20Support">dbobmanuel29@gmail.com</a>. Include the email on your PostMax account, the page or feature involved, what you expected to happen, what happened instead and a screenshot of the error if useful. Do not include passwords, API keys, access tokens, payment card details or verification codes.</p><a className="btn btn-primary mt-6" href="mailto:dbobmanuel29@gmail.com?subject=PostMax%20Support">Email PostMax support <ArrowRight size={14}/></a></div>
  </section>;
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
  return <div className="marketing"><SiteHeader active={`/${slug}`}/><main><PageHero slug={slug}/>{slug==="about"&&<About/>}{slug==="features"&&<Features/>}{slug==="pricing"&&<Pricing/>}{slug==="contact"&&<Contact/>}{slug==="help"&&<Help/>}{slug==="faq"&&<FAQ/>}{(slug==="privacy"||slug==="terms"||slug==="cookies")&&<Legal slug={slug} />}{slug==="status"&&<Status/>}<PublicSupplement slug={slug}/></main><SiteFooter/></div>;
}
