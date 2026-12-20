"use client";

import Link from "next/link";
import { Bell, CreditCard, LifeBuoy } from "lucide-react";
import { EmptyState, PageHeading } from "@/components/ui";
import { useNotificationCenter } from "@/components/providers";

export function BillingPage() {
  return <div><PageHeading eyebrow="YOUR PLAN" title="Billing & subscription" description="Manage your PostMax plan and payment details."/><div className="panel mt-5 p-6 sm:p-8"><EmptyState icon={CreditCard} title="Billing is not available yet" description="Plans, subscriptions and checkout will appear here after payment processing is configured. No subscription or payment method has been created." action={<Link href="/pricing" className="btn btn-outline">View pricing updates</Link>}/></div></div>;
}

export function SupportPage() {
  return <div><PageHeading eyebrow="HERE TO HELP" title="Help & support" description="Find guidance for your PostMax account."/><div className="mt-5 grid gap-4 md:grid-cols-2">
    <section className="panel p-6"><LifeBuoy size={22} className="text-brand"/><h2 className="mt-4 text-[15px] font-extrabold">Help centre</h2><p className="mt-2 text-[11px] leading-relaxed text-muted">Read account setup guidance and learn how the PostMax workspace is organized.</p><Link href="/help" className="mt-4 inline-flex text-[11px] font-bold text-brand">Browse help articles →</Link></section>
    <section className="panel p-6"><EmptyState icon={LifeBuoy} title="Support tickets are not enabled yet" description="Ticket submission and replies will be available when the support backend is connected." action={<Link href="/contact" className="btn btn-outline">Contact information</Link>}/></section>
  </div></div>;
}

export function NotificationsPage() {
  const { notifications, markRead, markAllRead } = useNotificationCenter();
  const unread = notifications.filter(item => !item.read).length;
  return <div><PageHeading eyebrow="STAY IN THE LOOP" title="Notifications" description="Important updates from your PostMax workspace." action={notifications.length > 0 ? <button type="button" className="btn btn-outline" disabled={!unread} onClick={markAllRead}>Mark all as read</button> : undefined}/>
    <div className="panel mt-5 p-5 sm:p-7">{notifications.length === 0 ? <EmptyState icon={Bell} title="You're all caught up" description="New account, publishing and workspace notifications will appear here."/> : <div className="divide-y divide-[var(--line)]">{notifications.map(item=><button key={item.id} type="button" onClick={()=>markRead(item.id)} className="flex w-full items-start gap-3 py-4 text-left"><span className={`mt-1.5 h-2 w-2 rounded-full ${item.read ? "bg-[var(--line)]" : "bg-[#4b9569]"}`}/><span className="min-w-0 flex-1"><b className="block text-[12px]">{item.title}</b><span className="mt-1 block text-[11px] text-muted">{item.detail}</span></span><span className="text-[10px] text-muted">{item.time}</span></button>)}</div>}</div>
  </div>;
}
