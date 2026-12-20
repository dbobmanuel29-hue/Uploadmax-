import type { Metadata } from "next";
import AppShell from "@/components/app/AppShell";

export const metadata: Metadata = { title: "Workspace overview" };
export const dynamic = "force-dynamic";
export default function Page() { return <AppShell section="overview" />; }
