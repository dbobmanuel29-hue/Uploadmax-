import { Suspense } from "react";
import OAuthAuthorizePage from "@/components/auth/OAuthAuthorizePage";

export const dynamic = "force-dynamic";
export default function Page() {
  return <Suspense fallback={<main className="min-h-screen grid place-items-center text-sm text-muted">Loading secure authorization…</main>}><OAuthAuthorizePage/></Suspense>;
}
