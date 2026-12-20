"use client";

import { useRef, useState } from "react";
import { ArrowRight, Bot, Loader2, MessageCircle, Plus, Send, Sparkles, UserRound } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { PageHeading } from "@/components/ui";

type Message = { role: "user" | "model"; text: string };

const suggestions = [
  "Give me 5 content ideas for my brand this week.",
  "Write an engaging Instagram caption for a product launch.",
  "Create a 7-day content plan for a small business.",
  "Help me adapt one post for TikTok, Instagram and LinkedIn.",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  async function sendMessage(value = input) {
    const message = value.trim();
    if (!message || loading) return;
    const user = getFirebaseAuth().currentUser;
    if (!user) {
      setError("Your session has expired. Please sign in again.");
      return;
    }

    const previous = messages;
    const next = [...previous, { role: "user" as const, text: message }];
    setMessages(next);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ message, history: previous.slice(-10) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The assistant could not reply. Please try again.");
      setMessages(current => [...current, { role: "model", text: data.reply }]);
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
    } catch (err) {
      setMessages(previous);
      setInput(message);
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function resetChat() {
    if (loading) return;
    setMessages([]);
    setInput("");
    setError("");
  }

  return <div>
    <PageHeading eyebrow="YOUR CREATIVE CO-PILOT" title="AI assistant" description="Get help shaping ideas, captions and content plans." />
    <section className="panel mt-5 flex min-h-[590px] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface-alt)] text-brand"><Sparkles size={19}/></span>
          <div><h2 className="text-[13px] font-bold text-strong">PostMax AI</h2><p className="text-[10px] text-muted">Your content and social strategy partner</p></div>
        </div>
        <button type="button" onClick={resetChat} disabled={!messages.length || loading} className="btn btn-outline btn-sm"><Plus size={13}/> New chat</button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-8">
        {!messages.length ? <div className="mx-auto flex min-h-[390px] max-w-[680px] flex-col items-center justify-center text-center">
          <span className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--surface-alt)] text-brand"><Sparkles size={27}/></span>
          <h3 className="text-xl font-bold tracking-tight text-strong">What are we creating today?</h3>
          <p className="mt-2 max-w-md text-[13px] leading-6 text-muted">Ask for content ideas, stronger captions, campaign concepts or a practical posting plan. Let’s make something worth sharing.</p>
          <div className="mt-7 grid w-full gap-2 sm:grid-cols-2">
            {suggestions.map(item => <button key={item} type="button" onClick={() => sendMessage(item)} disabled={loading} className="rounded-xl border border-border bg-surface px-4 py-3 text-left text-[11px] font-medium leading-5 text-muted transition hover:border-brand/40 hover:bg-[var(--surface-alt)] hover:text-strong">{item}<ArrowRight size={13} className="mt-1 block text-brand"/></button>)}
          </div>
        </div> : messages.map((item, index) => <div key={index} className={`flex gap-3 ${item.role === "user" ? "justify-end" : "justify-start"}`}>
          {item.role === "model" && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--surface-alt)] text-brand"><Bot size={16}/></span>}
          <div className={`max-w-[ min(88%, 680px)] rounded-2xl px-4 py-3 text-[13px] leading-6 ${item.role === "user" ? "bg-brand text-white" : "border border-border bg-surface-alt text-strong"}`} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.text}</div>
          {item.role === "user" && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-surface text-muted"><UserRound size={15}/></span>}
        </div>)}
        {loading && <div className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--surface-alt)] text-brand"><Bot size={16}/></span><div className="rounded-2xl border border-border bg-surface-alt px-4 py-3 text-[12px] text-muted"><Loader2 size={14} className="mr-2 inline animate-spin"/>Thinking through that…</div></div>}
        <div ref={bottomRef}/>
      </div>

      <div className="border-t border-border bg-surface px-4 py-4 sm:px-6">
        {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">{error}</p>}
        <form onSubmit={event => { event.preventDefault(); void sendMessage(); }} className="mx-auto flex max-w-[900px] items-end gap-2 rounded-xl border border-border bg-[var(--surface-alt)] p-2 focus-within:border-brand/50">
          <textarea value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} rows={1} maxLength={4000} placeholder="Ask PostMax AI anything about your content…" className="max-h-32 min-h-[42px] flex-1 resize-y bg-transparent px-2 py-2 text-[12px] leading-5 text-strong outline-none placeholder:text-muted" />
          <button type="submit" disabled={!input.trim() || loading} aria-label="Send message" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">{loading ? <Loader2 size={16} className="animate-spin"/> : <Send size={16}/>}</button>
        </form>
        <p className="mt-2 text-center text-[9px] text-muted">AI can make mistakes. Review suggestions before publishing. Enter to send · Shift + Enter for a new line.</p>
      </div>
    </section>
  </div>;
}
