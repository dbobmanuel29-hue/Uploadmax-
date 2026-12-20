"use client";

import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/ui";

export default function AdminApp({ section }: { section: string }) {\n  void section;
  return <main className="grid min-h-screen place-items-center bg-canvas px-5 py-12">
    <section className="panel w-full max-w-[520px] p-7 sm:p-9">
      <Brand/>
      <span className="mt-9 grid h-12 w-12 place-items-center rounded-xl bg-[var(--soft)] text-brand"><ShieldCheck size={23}/></span>
      <h1 className="mt-5 font-display text-[25px] font-extrabold tracking-[-.05em]">Administration is restricted</h1>
      <p className="mt-3 text-[12px] leading-relaxed text-muted">The PostMax admin console is being secured. Administrative access will be enabled only for verified staff accounts with server-side permissions.</p>
      <Link href="/app" className="btn btn-primary mt-6"><ArrowLeft size={14}/> Return to workspace</Link>
    </section>
  </main>;
}
