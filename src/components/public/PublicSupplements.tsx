"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, CloudUpload, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";
import { Reveal } from "@/components/motion";

const cardClass = "h-full rounded-[14px] border border-border bg-surface p-6 shadow-[var(--shadow)] transition-transform duration-300 hover:-translate-y-1";

const initialReviews = [
  { name: "Maya Chen", role: "Example creator · sample review", rating: 5, text: "The idea of bringing planning, media, and team feedback into one space is exactly what my workflow needs.", image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&h=160&q=80" },
  { name: "Jordan Lee", role: "Example business · sample review", rating: 5, text: "I like the clean direction and the focus on keeping original media safe. Looking forward to seeing the full product.", image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&h=160&q=80" },
  { name: "Amara Okafor", role: "Example creator · sample review", rating: 4, text: "A promising concept with a thoughtful layout. The calendar and collaboration ideas stand out to me.", image: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&h=160&q=80" },
];

export function CommunityReviewsSection() {
  const [reviews, setReviews] = useState(initialReviews);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [notice, setNotice] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2 || review.trim().length < 12) { setNotice("Please add your name and a little more detail."); return; }
    setReviews(current => [{ name: name.trim(), role: role.trim() || "Community member", rating, text: review.trim(), image: "" }, ...current]);
    setName(""); setRole(""); setRating(5); setReview("");
    setNotice("Thanks for sharing your review! It is visible in this browser preview only; connect the backend to publish it for everyone.");
  }
  return <section className="marketing-section bg-[var(--surface-alt)]"><div className="site-container"><Reveal><div className="marketing-section-top"><div><div className="eyebrow">FROM THE COMMUNITY</div><h2 className="marketing-title">A space for honest feedback.</h2></div><p className="marketing-muted max-w-[390px] text-[13px]">Have explored PostMax? Share what you think and help shape what comes next. The displayed starter cards are illustrative examples, not verified customer endorsements.</p></div></Reveal><div className="grid gap-4 lg:grid-cols-[1.1fr_.9fr]"><div className="grid gap-3 sm:grid-cols-2">{reviews.map((item, index) => <Reveal key={item.name + index}><article className={cardClass + " h-full"}><div className="flex items-center gap-3"><img src={item.image || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=160&h=160&q=80"} alt="" className="h-11 w-11 rounded-full object-cover" loading="lazy"/><div><h3 className="text-[12px] font-extrabold">{item.name}</h3><p className="text-[10px] text-muted">{item.role}</p></div></div><div className="mt-4 tracking-[.12em] text-[#c58b3c]" aria-label={item.rating + " out of 5 stars"}>{"★".repeat(item.rating)}{"☆".repeat(5-item.rating)}</div><p className="mt-3 text-[12px] leading-[1.8] text-muted">“{item.text}”</p></article></Reveal>)}</div><form onSubmit={submit} className={cardClass + " h-fit"}><h3 className="text-[18px] font-extrabold">Leave a review</h3><p className="mt-1 text-[11px] text-muted">Your feedback helps us improve PostMax.</p><div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="field"><span>Your name</span><input className="input" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required minLength={2}/></label><label className="field"><span>Role (optional)</span><input className="input" value={role} onChange={e=>setRole(e.target.value)} placeholder="Creator, business owner..."/></label></div><div className="mt-4"><span className="text-[11px] font-bold">Your rating</span><div className="mt-2 flex gap-1">{[1,2,3,4,5].map(value=><button key={value} type="button" onClick={()=>setRating(value)} className="p-1 text-[25px] leading-none" aria-label={`Rate ${value} stars`} aria-pressed={rating===value} style={{color:value<=rating?"#c58b3c":"#aab3ad"}}>★</button>)}</div></div><label className="field mt-3"><span>Your review</span><textarea className="textarea" value={review} onChange={e=>setReview(e.target.value)} placeholder="Tell us what you think..." required minLength={12}/></label><button type="submit" className="btn btn-primary mt-4 w-full">Submit review <ArrowRight size={14}/></button>{notice && <p role="status" className="mt-3 text-[11px] leading-relaxed text-muted">{notice}</p>}<p className="mt-3 text-[10px] leading-relaxed text-muted">Reviews submitted here are currently visible only in this browser session.</p></form></div></div></section>;
}

export function PublicSupplement({ slug }: { slug: string }) {
  const links = [
    { icon: Sparkles, title: "Create content", text: "Prepare content for the channels you manage.", href: "/auth/sign-up" },
    { icon: CalendarDays, title: "Plan ahead", text: "Organize your publishing workflow.", href: "/auth/sign-up" },
    { icon: CloudUpload, title: "Organize media", text: "Keep your original assets together.", href: "/auth/sign-up" },
    { icon: ShieldCheck, title: "Your account", text: "Set up your own PostMax workspace.", href: "/auth/sign-up" },
  ];
  return <section className="marketing-section"><div className="site-container"><div className="marketing-section-top"><div><div className="eyebrow">KEEP EXPLORING POSTMAX</div><h2 className="marketing-title">A workspace for your next move.</h2></div><p className="marketing-muted max-w-[360px] text-[13px]">Choose where you would like to begin.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{links.map(item=><Link href={item.href} key={item.title} className={cardClass}><item.icon size={20} className="text-brand"/><h3 className="mt-4 text-[14px] font-extrabold">{item.title}</h3><p className="mt-2 text-[11px] leading-relaxed text-muted">{item.text}</p><span className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-brand">Get started <ArrowUpRight size={13}/></span></Link>)}</div></div></section>;
}

export function ExploreMoreSection() {
  return <section className="marketing-section pt-0"><div className="site-container"><div className="rounded-[16px] border border-border bg-[var(--surface-alt)] p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-4"><div><div className="eyebrow">NEED A HAND?</div><h2 className="mt-2 font-display text-[22px] font-extrabold tracking-[-.04em]">Find the information you need.</h2><p className="mt-2 text-[12px] text-muted">Browse product information or get started with your own account.</p></div><div className="flex flex-wrap gap-2"><Link href="/help" className="btn btn-outline">Help centre <BookOpen size={14}/></Link><Link href="/contact" className="btn btn-outline">Contact <MessageCircle size={14}/></Link><Link href="/auth/sign-up" className="btn btn-primary">Get started <ArrowRight size={14}/></Link></div></div></div></div></section>;
}
