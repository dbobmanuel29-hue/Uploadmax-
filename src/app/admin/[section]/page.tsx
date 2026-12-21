import { notFound } from "next/navigation";
import type { Metadata } from "next";
import AdminApp from "@/components/admin/AdminApp";

const sections = ["users", "subscriptions", "moderation", "content", "integrations", "support", "system", "admins", "audit", "security"];
export const dynamicParams = false;
export function generateStaticParams() { return sections.map(section => ({ section })); }
export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> { const { section } = await params; return { title: `Admin ${section.charAt(0).toUpperCase() + section.slice(1)}`, robots: { index: false, follow: false } }; }
export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section)) notFound();
  return <AdminApp section={section} />;
}
