import type { Metadata } from "next";
import AdminApp from "@/components/admin/AdminApp";

export const metadata: Metadata = { title: "Administration preview", robots: { index: false, follow: false } };
export default function Page() { return <AdminApp section="overview" />; }
