import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/manrope/800.css";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://uploadmax.vercel.app"),
  title: { default: "PostMax — Make every post a better move", template: "%s | PostMax" },
  description: "The thoughtful workspace for planning, creating, and growing your social presence. Explore the PostMax frontend preview.",
  applicationName: "PostMax",
  openGraph: { type: "website", siteName: "PostMax", title: "PostMax — Make every post a better move", description: "Plan content, organize original media and manage your social workflow from one thoughtful workspace.", url: "https://uploadmax.vercel.app" },
  twitter: { card: "summary_large_image", title: "PostMax — Make every post a better move", description: "Plan content, organize original media and manage your social workflow from one thoughtful workspace." },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#153f37" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><body><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([{ "@context": "https://schema.org", "@type": "Organization", name: "PostMax", url: "https://uploadmax.vercel.app", email: "dbobmanuel29@gmail.com", description: "A workspace for planning content, organizing media and managing social workflows." }, { "@context": "https://schema.org", "@type": "WebSite", name: "PostMax", url: "https://uploadmax.vercel.app", description: "Plan content, organize original media and manage your social workflow from one thoughtful workspace." }]) }} /><Providers>{children}</Providers></body></html>;
}
