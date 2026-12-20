"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { MessageSquareQuote, Send, Star, LoaderCircle, PencilLine } from "lucide-react";

type Review = { id: string; displayName: string; rating: number; message: string; createdAt: string | null };

function Stars({ rating, large = false }: { rating: number; large?: boolean }) {
  return <span className={`inline-flex items-center gap-0.5 ${large ? "text-[18px]" : "text-[13px]"} text-[#d99a32]`} aria-label={`${rating} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, index) => <Star key={index} size={large ? 18 : 13} fill={index < rating ? "currentColor" : "none"} strokeWidth={1.8}/>)}
  </span>;
}

export function CommunityReviewsSection() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [average, setAverage] = useState(0);
  const [count, setCount] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [ownReview, setOwnReview] = useState<{ rating: number; message: string } | null>(null);
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadReviews = useCallback(async (activeUser: User | null = null) => {
    try {
      const token = activeUser ? await activeUser.getIdToken() : "";
      const response = await fetch("/api/reviews", { cache: "no-store", headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load reviews.");
      setReviews(data.reviews || []);
      setAverage(data.average || 0);
      setCount(data.count || 0);
      setOwnReview(data.ownReview || null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load reviews.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviews(null);
    if (!isFirebaseClientConfigured()) return;
    try {
      return onAuthStateChanged(getFirebaseAuth(), activeUser => {
        setUser(activeUser);
        void loadReviews(activeUser);
      });
    } catch {
      setUser(null);
    }
  }, [loadReviews]);

  useEffect(() => {
    if (ownReview) {
      setRating(ownReview.rating);
      setMessage(ownReview.message);
    }
  }, [ownReview]);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!user) {
      setError("Please sign in to leave a review.");
      return;
    }
    setSending(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ rating, message }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your review could not be saved.");
      setNotice(data.message || "Your review has been saved.");
      await loadReviews(user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your review could not be saved.");
    } finally {
      setSending(false);
    }
  }

  return <section id="customer-reviews" className="marketing-section bg-[var(--surface-alt)]">
    <div className="site-container">
      <div className="marketing-section-top">
        <div><div className="eyebrow">THE POSTMAX COMMUNITY</div><h2 className="marketing-title">Real experiences. Shared by customers.</h2></div>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
          <div><div className="flex items-center gap-2"><span className="font-display text-[25px] font-extrabold">{count ? average.toFixed(1) : "—"}</span><Stars rating={Math.round(average)}/></div><p className="text-[11px] text-muted">{count} {count === 1 ? "published review" : "published reviews"}</p></div>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <div className="rounded-[15px] border border-border bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--soft)] text-brand"><MessageSquareQuote size={19}/></span><div><h3 className="text-[16px] font-extrabold">{ownReview ? "Update your review" : "Share your experience"}</h3><p className="mt-1 text-[11px] text-muted">Your feedback helps others make an informed choice.</p></div></div>
          <form onSubmit={submitReview} className="mt-6 space-y-4">
            <div><label className="mb-2 block text-[12px] font-bold">Your rating</label><div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating">{[1,2,3,4,5].map(value=><button key={value} type="button" onClick={()=>setRating(value)} aria-label={`${value} star`} aria-pressed={rating===value} className="rounded-md p-1.5 transition hover:bg-[var(--surface-alt)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"><Star size={25} fill={value<=rating ? "currentColor" : "none"} className={value<=rating ? "text-[#d99a32]" : "text-muted"}/></button>)}</div></div>
            <div><label htmlFor="postmax-review" className="mb-2 block text-[12px] font-bold">Your review</label><textarea id="postmax-review" value={message} onChange={event=>setMessage(event.target.value)} minLength={12} maxLength={1000} rows={5} required placeholder="Tell others what using PostMax has been like..." className="input min-h-[125px] w-full resize-y !py-3"/></div>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-[12px] text-red-600">{error}</p>}
            {notice && <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700">{notice}</p>}
            {user ? <button type="submit" disabled={sending || message.trim().length<12} className="btn btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60">{sending ? <LoaderCircle size={15} className="animate-spin"/> : ownReview ? <PencilLine size={15}/> : <Send size={15}/>} {sending ? "Saving review..." : ownReview ? "Update review" : "Publish review"}</button> : <div className="rounded-xl border border-border bg-[var(--surface-alt)] p-4"><p className="text-[12px] leading-relaxed text-muted">Sign in to your PostMax account to share a review. One review per account keeps the feedback fair.</p><Link href="/auth/sign-in?redirect=%2F%23customer-reviews" className="btn btn-primary mt-3 w-full">Sign in to review</Link></div>}
            <p className="text-[10px] leading-relaxed text-muted">Reviews are linked to your account. You can update your review at any time.</p>
          </form>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between"><h3 className="text-[15px] font-extrabold">What customers are saying</h3><span className="text-[11px] text-muted">Latest reviews</span></div>
          {loading ? <div className="rounded-xl border border-border bg-surface p-8 text-center text-[12px] text-muted"><LoaderCircle size={18} className="mx-auto mb-2 animate-spin"/>Loading customer reviews...</div> : reviews.length ? reviews.map((review,index)=><article key={`${review.displayName}-${index}`} className="rounded-[13px] border border-border bg-surface p-5 shadow-[var(--shadow)]"><div className="flex items-start justify-between gap-3"><div><h4 className="text-[13px] font-extrabold">{review.displayName}</h4><p className="mt-1 text-[10px] text-muted">{review.createdAt ? new Date(review.createdAt).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}) : "PostMax customer"}</p></div><Stars rating={review.rating}/></div><p className="mt-3 whitespace-pre-wrap text-[12px] leading-[1.8] text-muted">{review.message}</p></article>) : <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center"><MessageSquareQuote size={24} className="mx-auto text-muted"/><h4 className="mt-3 text-[13px] font-extrabold">Be the first to leave a review</h4><p className="mt-2 text-[11px] text-muted">Once customers share their experiences, their published reviews will appear here.</p></div>}
          {!loading && count > reviews.length && <p className="text-center text-[11px] text-muted">Showing the latest {reviews.length} reviews.</p>}
        </div>
      </div>
    </div>
  </section>;
}
