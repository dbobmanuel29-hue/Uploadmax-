import { notFound } from "next/navigation";
import type { Metadata } from "next";
import AppShell from "@/components/app/AppShell";

const sections = ["overview", "create", "library", "calendar", "scheduled", "drafts", "published", "accounts", "analytics", "inbox", "campaigns", "hashtags", "ai", "team", "reports", "billing", "settings", "developer", "support", "notifications"];
export const dynamicParams = false;
export function generateStaticParams() { return sections.map(section => ({ section })); }
export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> { const { section } = await params; return { title: section.charAt(0).toUpperCase() + section.slice(1) }; }
export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section)) notFound();
  return <AppShell section={section} />;
}
