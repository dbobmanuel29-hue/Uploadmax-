"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { EmptyState, PageHeading } from "@/components/ui";

export default function AssistantPage() {
  return <div><PageHeading eyebrow="YOUR CREATIVE CO-PILOT" title="AI assistant" description="Get help shaping ideas, captions and content plans."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={Sparkles} title="AI assistance is not connected yet" description="PostMax will offer writing and planning assistance after an AI service has been securely configured. No sample or automated text will be presented as AI-generated." action={<Link href="/app/create" className="btn btn-primary">Write a post instead <ArrowRight size={14}/></Link>}/></div></div>;
}
