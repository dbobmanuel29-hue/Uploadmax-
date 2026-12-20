import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PublicPage from "@/components/public/PublicPages";

const slugs = ["about", "features", "pricing", "contact", "help", "faq", "privacy", "terms", "cookies", "status"] as const;
export function generateStaticParams() { return slugs.map(slug => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: `${slug.charAt(0).toUpperCase()}${slug.slice(1).replaceAll("-", " ")}` };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!slugs.some(item => item === slug)) notFound();
  return <PublicPage slug={slug as (typeof slugs)[number]} />;
}
