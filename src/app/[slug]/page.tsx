import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PublicPage, { CustomPublicPage } from "@/components/public/PublicPages";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

const slugs = ["about", "features", "pricing", "help", "faq", "privacy", "terms", "cookies", "status"] as const;
const seo: Record<(typeof slugs)[number], { title: string; description: string }> = {
  about: { title: "About PostMax", description: "Learn about PostMax, our approach to thoughtful social media planning, content workflows and creator tools." },
  features: { title: "Social Media Management Features", description: "Explore PostMax tools for content planning, media organization, publishing workflows and social media management." },
  pricing: { title: "PostMax Plans and Pricing", description: "Explore the PostMax plan structure. Pricing and subscription details will be published when plans are finalized." },
  help: { title: "PostMax Help Centre", description: "Find PostMax help guides for account setup, media uploads, social connections, publishing and troubleshooting." },
  faq: { title: "PostMax Frequently Asked Questions", description: "Answers to common questions about PostMax accounts, features, social platform connections and pricing." },
  privacy: { title: "PostMax Privacy Policy", description: "Read the PostMax privacy policy and learn how account information, workspace content and personal data are handled." },
  terms: { title: "PostMax Terms of Service", description: "Review the PostMax terms of service, account responsibilities, content rights and acceptable-use rules." },
  cookies: { title: "PostMax Cookie Policy", description: "Learn how PostMax may use cookies and browser storage for authentication, preferences and essential site functionality." },
  status: { title: "PostMax Service Status", description: "Find service availability information and future PostMax incident updates." },
};
export const dynamicParams = true;
const isCustomSlug = (slug:string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 48 && !slugs.includes(slug as (typeof slugs)[number]);
export function generateStaticParams() { return slugs.map(slug => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!slugs.some(item => item === slug) && !isCustomSlug(slug)) return { title: "Page not found" };
  let saved: Record<string,unknown> = {};
  if (isFirebaseAdminConfigured()) {
    try { const snap = await getAdminDb().collection("sitePages").doc(slug).get(); if (!snap.exists || (isCustomSlug(slug) && snap.data()?.isCustom !== true)) return { title:"Page not found" }; saved = snap.data() || {}; }
    catch { saved = {}; }
  } else if (isCustomSlug(slug)) return { title:"Page not found" };
  const fallback = slugs.includes(slug as (typeof slugs)[number]) ? seo[slug as (typeof slugs)[number]] : {title: typeof saved.title === "string" ? saved.title : "PostMax",description: typeof saved.description === "string" ? saved.description : ""};
  const title = typeof saved.seoTitle === "string" && saved.seoTitle.trim() ? saved.seoTitle : fallback.title;
  const description = typeof saved.seoDescription === "string" && saved.seoDescription.trim() ? saved.seoDescription : fallback.description;
  return { title, description, alternates: { canonical: `/${slug}` }, openGraph: { title, description, type: "website" } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slugs.some(item => item === slug)) return <PublicPage slug={slug as (typeof slugs)[number]} />;
  if (!isCustomSlug(slug) || !isFirebaseAdminConfigured()) notFound();
  const snap = await getAdminDb().collection("sitePages").doc(slug).get();
  if (!snap.exists || snap.data()?.isCustom !== true) notFound();
  return <CustomPublicPage slug={slug} />;
}
