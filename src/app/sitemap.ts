import type { MetadataRoute } from "next";

const siteUrl = "https://uploadmax.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/features",
    "/pricing",
    "/about",
    "/help",
    "/faq",
    "/privacy",
    "/terms",
    "/cookies",
    "/status",
  ];
  return routes.map(route => ({
    url: `${siteUrl}${route}`,
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/pricing" || route === "/features" ? 0.8 : 0.6,
  }));
}
