"use client";

import Link from "next/link";
import { ArrowLeft, RotateCcw, TriangleAlert } from "lucide-react";
import { Brand } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="grid min-h-screen place-items-center bg-canvas px-5"><div className="panel w-full max-w-[500px] p-8 text-center sm:p-12"><div className="flex justify-center"><Brand/></div><span className="mx-auto mt-9 grid h-14 w-14 place-items-center rounded-xl bg-[#fff0e5] text-[#b47a42]"><TriangleAlert size={25}/></span><h1 className="mt-5 font-display text-[26px] font-extrabold tracking-[-.05em]">Something didn&apos;t load.</h1><p className="mt-3 text-[12px] leading-relaxed text-muted">Let&apos;s try that again. If the issue keeps happening, you can return to the homepage or explore another section.</p><div className="mt-6 flex flex-wrap justify-center gap-2"><button type="button" onClick={reset} className="btn btn-primary"><RotateCcw size={14}/> Try again</button><Link href="/" className="btn btn-outline"><ArrowLeft size={14}/> Go home</Link></div></div></div>;
}
