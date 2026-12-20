"use client";

import Link from "next/link";
import { BarChart3, FileBarChart2 } from "lucide-react";
import { EmptyState, PageHeading } from "@/components/ui";

export default function AnalyticsPage() {
  return <div><PageHeading eyebrow="UNDERSTAND YOUR IMPACT" title="Analytics" description="Your social performance will appear here when supported accounts are connected and provide reporting data."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={BarChart3} title="No analytics available yet" description="Connect a supported social account first. PostMax will show real reach, engagement and audience metrics when the platform makes that data available." action={<Link href="/app/accounts" className="btn btn-primary">Connect social accounts</Link>}/></div></div>;
}

export function ReportsPage() {
  return <div><PageHeading eyebrow="SHARE YOUR INSIGHTS" title="Reports" description="Create reports from your connected social performance data."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={FileBarChart2} title="No report data yet" description="Reports will become available after PostMax receives analytics data from your connected social accounts." action={<Link href="/app/accounts" className="btn btn-primary">Connect social accounts</Link>}/></div></div>;
}
