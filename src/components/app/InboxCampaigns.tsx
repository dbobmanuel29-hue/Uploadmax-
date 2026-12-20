"use client";

import Link from "next/link";
import { Inbox, Sparkles } from "lucide-react";
import { EmptyState, PageHeading } from "@/components/ui";

export function InboxPage() {
  return <div><PageHeading eyebrow="STAY CLOSE TO YOUR COMMUNITY" title="Social inbox" description="Messages from your connected social channels will appear here."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={Inbox} title="No conversations yet" description="Connect a supported social account to see real messages, comments and mentions here." action={<Link href="/app/accounts" className="btn btn-primary">Connect social accounts</Link>}/></div></div>;
}

export function CampaignsPage() {
  return <div><PageHeading eyebrow="YOUR BIGGER PICTURE" title="Campaigns" description="Organize related posts and measure campaign outcomes."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={Sparkles} title="Campaigns are not enabled yet" description="Campaign creation and reporting will be available after campaign data is connected to your PostMax workspace."/></div></div>;
}
