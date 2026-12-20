import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PublicPage from "@/components/public/PublicPages";

const slugs = ["about", "features", "pricing", "contact", "help", "faq", "privacy", "terms", "cookies", "status"] as const;
const seo: Record<(typeof slugs)[number], { title: string; description: string }> = {
  about: { title: "About PostMax", description: "Learn about PostMax, our approach to thoughtful social media planning, content workflows and creator tools." },
  features: { title: "Social Media Management Features", description: "Explore PostMax tools for content planning, media organization, publishing workflows and social media management." },
  pricing: { title: "PostMax Plans and Pricing", description: "Explore the PostMax plan structure. Pricing and subscription details will be published when plans are finalized." },
  contact: { title: "Contact PostMax", description: "Get in touch with PostMax for product questions, feedback, support and partnership enquiries." },
  help: { title: "PostMax Help Centre", description: "Find PostMax help guides for account setup, media uploads, social connections, publishing and troubleshooting." },
  faq: { title: "PostMax Frequently Asked Questions", description: "Answers to common questions about PostMax accounts, features, social platform connections and pricing." },
  privacy: { title: "PostMax Privacy Policy", description: "Read the PostMax privacy policy and learn how account information, workspace content and personal data are handled." },
  terms: { title: "PostMax Terms of Service", description: "Review the PostMax terms of service, account responsibilities, content rights and acceptable-use rules." },
  cookies: { title: "PostMax Cookie Policy", description: "Learn how PostMax may use cookies and browser storage for authentication, preferences and essential site functionality." },
  status: { title: "PostMax Service Status", description: "Find service availability information and future PostMax incident updates." },
};
export function generateStaticParams() { return slugs.map(slug => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!slugs.some(item => item === slug)) return { title: "Page not found" };
  const item = seo[slug as (typeof slugs)[number]];
  return { title: item.title, description: item.description, alternates: { canonical: `/${slug}` }, openGraph: { title: item.title, description: item.description, type: "website" } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!slugs.some(item => item === slug)) notFound();
  return <PublicPage slug={slug as (typeof slugs)[number]} />;
}
