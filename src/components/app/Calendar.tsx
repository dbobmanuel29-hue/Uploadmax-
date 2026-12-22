"use client";

import { useEffect, useState, type DragEvent } from "react";
import Link from "next/link";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { AlertTriangle, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, List, Plus, RotateCcw } from "lucide-react";
import { Badge, EmptyState, Modal, PageHeading, PlatformIcon, PlatformStack, statusTone } from "@/components/ui";
import { useToast } from "@/components/providers";
import type { Platform, Post } from "@/lib/types";

const daysShort = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const keyFor = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const addDays = (date: Date, amount: number) => { const d = new Date(date); d.setDate(d.getDate() + amount); return d; };
const weekStart = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));
const dateText = (date: Date, opts: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-US", opts);

export default function CalendarPage() {
  const { toast } = useToast(); const [date, setDate] = useState(new Date()); const [view, setView] = useState<"Month" | "Week" | "Day" | "List">("Month"); const [platform, setPlatform] = useState("All platforms"); const [items, setItems] = useState<Post[]>([]); const [selectedPost, setSelectedPost] = useState<Post | null>(null); const [conflict, setConflict] = useState("");
  useEffect(() => {
    async function loadCalendar() {
      try {
        const user = getFirebaseAuth().currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const profileResponse = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const profile = await profileResponse.json().catch(() => ({}));
        const workspaceId = profile.profile?.defaultWorkspaceId;
        if (!profileResponse.ok || typeof workspaceId !== "string") throw new Error(profile.error || "Could not identify your workspace.");
        const [contentResponse, publishedResponse] = await Promise.all([
          fetch(`/api/content?workspaceId=${encodeURIComponent(workspaceId)}&status=scheduled`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
          fetch(`/api/social/instagram/published?workspaceId=${encodeURIComponent(workspaceId)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
        ]);
        const [contentData, publishedData] = await Promise.all([contentResponse.json().catch(() => ({})), publishedResponse.json().catch(() => ({}))]);
        if (!contentResponse.ok) throw new Error(contentData.error || "Could not load scheduled posts.");
        const scheduled: Post[] = (contentData.posts || []).map((item: any) => {
          const at = new Date(item.scheduledAt);
          return { id: item.id, title: item.title || item.caption?.slice(0, 50) || "Scheduled post", caption: item.caption || "", platforms: item.platforms || [], status: "Scheduled", date: at.toISOString().slice(0,10), time: at.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hour12:false}), image: item.mediaUrls?.[0] || "", author: "You" };
        });
        const published: Post[] = publishedResponse.ok ? (publishedData.posts || []).map((item: any) => {
          const at = new Date(item.publishedAt || Date.now());
          return { id: item.id, title: item.caption?.slice(0,50) || "Instagram post", caption: item.caption || "", platforms: ["Instagram"], status: "Published", date: at.toISOString().slice(0,10), time: at.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hour12:false}), image: item.mediaUrls?.[0] || "", author: "You" };
        }) : [];
        setItems([...scheduled, ...published]);
      } catch (error) {
        toast("Calendar unavailable", error instanceof Error ? error.message : "Could not load your calendar.", "error");
      }
    }
    void loadCalendar();
    const refresh = () => { void loadCalendar(); };
    window.addEventListener("postmax:workspace-changed", refresh);
    return () => window.removeEventListener("postmax:workspace-changed", refresh);
  }, []);

  const filtered = items.filter(post => platform === "All platforms" || post.platforms.includes(platform as Platform));
  const first = new Date(date.getFullYear(), date.getMonth(), 1); const monthStart = weekStart(first); const last = new Date(date.getFullYear(), date.getMonth() + 1, 0); const weeks = Math.ceil((last.getDate() + ((first.getDay() + 6) % 7)) / 7); const monthCells = Array.from({ length: weeks * 7 }, (_, i) => addDays(monthStart, i));
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));
  const title = view === "Month" ? dateText(date, { month: "long", year: "numeric" }) : view === "Week" ? `${dateText(weekDays[0], { month: "short", day: "numeric" })} – ${dateText(weekDays[6], { month: "short", day: "numeric", year: "numeric" })}` : view === "Day" ? dateText(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : "All content";
  function navigate(direction: number) { setDate(current => view === "Month" ? new Date(current.getFullYear(), current.getMonth() + direction, Math.min(current.getDate(), 28)) : addDays(current, direction * (view === "Week" ? 7 : 1))); }
  async function movePost(event: DragEvent, target: string) {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    const moving = items.find(p => p.id === id);
    if (!moving) return;
    if (moving.status !== "Scheduled") { toast("Only scheduled posts can be moved", "Published posts cannot be moved from the calendar.", "error"); return; }
    if (items.some(p => p.id !== id && p.status === "Scheduled" && p.date === target && p.platforms.some(x => moving.platforms.includes(x)))) {
      setConflict(`Scheduling overlap on ${dateText(new Date(`${target}T12:00:00`), { month: "short", day: "numeric" })}: another post shares a destination. Review your plan.`);
      toast("Scheduling overlap spotted", "Check the posts going to the same channel on that day.", "info"); return;
    }
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again to reschedule this post.");
      const token = await user.getIdToken();
      const profileResponse = await fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const profile = await profileResponse.json().catch(() => ({}));
      const workspaceId = profile.profile?.defaultWorkspaceId;
      if (!profileResponse.ok || typeof workspaceId !== "string") throw new Error(profile.error || "Could not identify your workspace.");
      const [hour = "09", minute = "00"] = moving.time.split(":");
      const scheduledAt = new Date(`${target}T${hour.padStart(2,"0")}:${minute.padStart(2,"0")}`);
      if (scheduledAt <= new Date()) throw new Error("Choose a future date and time.");
      const response = await fetch("/api/content", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, postId: moving.id, status: "scheduled", scheduledAt: scheduledAt.toISOString() }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Post could not be rescheduled.");
      setConflict("");
      setItems(current => current.map(p => p.id === id ? { ...p, date: target, time: scheduledAt.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hour12:false}) } : p));
      toast("Post rescheduled", "The new delivery time is saved to your workspace.", "success");
    } catch (error) {
      toast("Could not reschedule post", error instanceof Error ? error.message : "Please try again.", "error");
    }
  }
  function postButton(post: Post) { return <button type="button" key={post.id} draggable={post.status === "Scheduled"} onDragStart={e => e.dataTransfer.setData("text/plain", post.id)} onClick={() => setSelectedPost(post)} className={`calendar-post ${post.status === "Draft" ? "draft" : post.status === "Published" ? "published" : ""}`} title={`${post.title} · ${post.time}`}><PlatformIcon platform={post.platforms[0]} size={11}/><span>{post.title}</span></button>; }
  return <div><PageHeading eyebrow="PLAN WITH PURPOSE" title="Content calendar" description="Everything in motion, all in one view." action={<Link href="/app/create" className="btn btn-primary"><Plus size={16}/> Create post</Link>}/><div className="panel mt-5 overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5"><div className="flex items-center gap-3"><div className="flex items-center"><button type="button" className="icon-btn" aria-label="Previous date" onClick={() => navigate(-1)}><ChevronLeft size={17}/></button><button type="button" className="icon-btn" aria-label="Next date" onClick={() => navigate(1)}><ChevronRight size={17}/></button></div><h2 className="font-display text-[17px] font-extrabold tracking-[-.04em] sm:text-[19px]">{title}</h2><button type="button" className="btn btn-outline btn-sm" onClick={() => setDate(new Date())}>Today</button></div><div className="flex flex-wrap items-center gap-2"><select value={platform} onChange={e => setPlatform(e.target.value)} className="select !w-auto !min-h-[35px] !text-[11px]" aria-label="Filter calendar platform"><option>All platforms</option>{(["Instagram", "TikTok", "Facebook", "YouTube", "LinkedIn", "X"] as Platform[]).map(p => <option key={p}>{p}</option>)}</select><div className="segmented">{(["Month", "Week", "Day", "List"] as const).map(v => <button type="button" key={v} className={view === v ? "active" : ""} onClick={() => setView(v)}>{v}</button>)}</div></div></div>{conflict && <div className="mx-4 mt-4 flex items-center justify-between gap-2 rounded-lg bg-[#fcf1df] px-3 py-2 text-[11px] text-[#966a30]"><span className="flex items-center gap-2"><AlertTriangle size={15}/>{conflict}</span><button type="button" onClick={() => setConflict("")} className="font-bold underline">Dismiss</button></div>}
    {view === "Month" && <div className="overflow-hidden p-3 sm:p-5"><div className="grid grid-cols-7 border-b border-border text-center text-[10px] font-bold text-muted">{daysShort.map(day => <span className="pb-3" key={day}>{day}</span>)}</div><div className="calendar-grid">{monthCells.map(day => { const key = keyFor(day); const dayPosts = filtered.filter(p => p.date === key); return <div key={key} className={`calendar-cell group ${day.getMonth() !== date.getMonth() ? "muted-cell" : ""}`} onDragOver={e => e.preventDefault()} onDrop={e => movePost(e, key)}><div className="flex items-center justify-between"><span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${key === keyFor(new Date()) ? "bg-[#245d43] text-white" : ""}`}>{day.getDate()}</span><Link href="/app/create" className="text-muted opacity-0 hover:text-brand focus:opacity-100 group-hover:opacity-100" aria-label={`Create post for ${key}`}><Plus size={12}/></Link></div>{dayPosts.slice(0, 3).map(postButton)}{dayPosts.length > 3 && <span className="mt-1 block text-[9px] text-muted">+{dayPosts.length - 3} more</span>}</div>; })}</div></div>}
    {view === "Week" && <div className="grid grid-cols-1 gap-0 p-4 sm:grid-cols-7 sm:p-5">{weekDays.map(day => { const key = keyFor(day); const dayPosts = filtered.filter(p => p.date === key); return <div key={key} className="min-h-[270px] border-b border-border p-3 sm:border-b-0 sm:border-r last:border-r-0" onDragOver={e => e.preventDefault()} onDrop={e => movePost(e, key)}><div className="mb-3 text-[11px] font-bold"><span className="text-muted">{dateText(day,{weekday:"short"})}</span><span className={`ml-2 inline-grid h-6 w-6 place-items-center rounded-full ${key === keyFor(new Date()) ? "bg-[#245d43] text-white" : ""}`}>{day.getDate()}</span></div>{dayPosts.length ? dayPosts.map(post => <div key={post.id} className="mb-2">{postButton(post)}<span className="mt-1 block text-[9px] text-muted">{post.time}</span></div>) : <span className="text-[10px] text-muted">Nothing planned</span>}</div>; })}</div>}
    {view === "Day" && <div className="p-4 sm:p-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-2"><span className="text-[12px] text-muted">{filtered.filter(p => p.date === keyFor(date)).length} posts on this day</span><Link href="/app/create" className="btn btn-outline btn-sm"><Plus size={13}/> Quick create</Link></div>{["08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM"].map(time => <div key={time} className="flex min-h-[67px] gap-4 border-t border-border py-2"><span className="w-18 shrink-0 pt-1 text-[10px] text-muted">{time}</span><div className="flex-1" onDragOver={e => e.preventDefault()} onDrop={e => movePost(e, keyFor(date))}>{filtered.filter(p => p.date === keyFor(date) && (p.time.startsWith(time.slice(0, 2)) || time === "09:00 AM" && p.time === "09:30 AM")).map(postButton)}</div></div>)}{filtered.filter(p => p.date === keyFor(date)).length === 0 && <div className="py-3 text-center text-[11px] text-muted">A clear day. Drag a post here in week or month view, or create something new.</div>}</div>}
    {view === "List" && <div className="p-4 sm:p-5">{filtered.length ? <div className="space-y-2">{[...filtered].sort((a,b) => a.date.localeCompare(b.date)).map(post => <button type="button" key={post.id} onClick={() => setSelectedPost(post)} className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-[var(--surface-alt)]"><img src={post.image} alt="" className="h-11 w-11 rounded-md object-cover"/><div className="min-w-0 flex-1"><b className="block truncate text-[12px]">{post.title}</b><span className="mt-1 block text-[10px] text-muted">{dateText(new Date(`${post.date}T12:00:00`), { month: "short", day: "numeric", year: "numeric" })} · {post.time}</span></div><PlatformStack platforms={post.platforms}/><Badge tone={statusTone(post.status)}>{post.status}</Badge></button>)}</div> : <EmptyState icon={CalendarDays} title="No posts in this view" description="Try another platform filter or create something new." action={<Link href="/app/create" className="btn btn-primary">Create post</Link>}/>}</div>}
    <div className="flex flex-wrap items-center gap-4 border-t border-border px-5 py-3 text-[10px] text-muted"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#61a875]"/> Scheduled</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#cbbca9]"/> Draft</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#8caac4]"/> Published</span><span className="ml-auto">Drag a scheduled post to save a new delivery date</span></div></div>
    <Modal open={!!selectedPost} onClose={() => setSelectedPost(null)} title="Post preview" description="A closer look at your post.">{selectedPost && <div><div className="flex gap-4"><img src={selectedPost.image} alt="" className="h-[120px] w-[120px] rounded-lg object-cover"/><div className="min-w-0"><Badge tone={statusTone(selectedPost.status)}>{selectedPost.status}</Badge><h3 className="mt-2 text-[16px] font-extrabold">{selectedPost.title}</h3><p className="mt-2 text-[11px] text-muted">{selectedPost.date} · {selectedPost.time}</p><div className="mt-2"><PlatformStack platforms={selectedPost.platforms}/></div></div></div><p className="mt-5 text-[12px] leading-relaxed text-muted">{selectedPost.caption}</p><div className="mt-5 flex justify-end gap-2 border-t border-border pt-4"><button type="button" className="btn btn-outline" onClick={() => setSelectedPost(null)}>Close</button><Link href="/app/create" className="btn btn-primary">Create something similar <ArrowRight size={14}/></Link></div></div>}</Modal>
  </div>;
}
