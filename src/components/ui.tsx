"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowRight, BriefcaseBusiness, Camera, MessageCircle, Music2, Play, Sparkles, UsersRound, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { Platform } from "@/lib/types";

export function Brand({ href = "/", compact = false, label = "POSTMAX" }: { href?: string; compact?: boolean; label?: string }) {
  return <Link href={href} className="brand" aria-label="PostMax home"><span className="brand-symbol" aria-hidden="true"><i /><i /><i /><i /></span>{!compact && <span>{label.toUpperCase()}<span className="brand-period">.</span></span>}</Link>;
}

const platformIcons: Partial<Record<Platform, LucideIcon>> = { Instagram: Camera, Facebook: UsersRound, WhatsApp: MessageCircle, YouTube: Play, LinkedIn: BriefcaseBusiness, TikTok: Music2 };
const platformColors: Record<Platform, string> = { Instagram: "#CA6D81", TikTok: "#1C3531", Facebook: "#557FB8", WhatsApp: "#25A568", YouTube: "#D66158", LinkedIn: "#4C8DAC", X: "#283935" };
export function PlatformIcon({ platform, size = 17, color, className = "" }: { platform: Platform; size?: number; color?: boolean; className?: string }) {
  const Icon = platformIcons[platform];
  return <span className={`platform-icon ${className}`} style={color ? { color: platformColors[platform] } : undefined} aria-label={platform} title={platform}>{Icon ? <Icon size={size} strokeWidth={2} /> : <span style={{ fontWeight: 800, fontSize: size * .84, lineHeight: 1 }}>𝕏</span>}</span>;
}

export function PlatformStack({ platforms }: { platforms: Platform[] }) {
  return <span className="platform-stack">{platforms.map(platform => <span key={platform} className="platform-stack-item"><PlatformIcon platform={platform} size={13} color /></span>)}</span>;
}

export function Badge({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" | "blue"; className?: string }) {
  return <span className={`badge badge-${tone} ${className}`}>{children}</span>;
}

export function statusTone(status: string): "neutral" | "green" | "amber" | "red" | "blue" {
  if (["Active", "Connected", "Published", "Resolved", "Healthy", "Original"].includes(status)) return "green";
  if (["Scheduled", "In progress", "Planned"].includes(status)) return "blue";
  if (["Needs attention", "Needs approval", "Pending", "Open", "Invited", "Suspended"].includes(status)) return "amber";
  if (["Failed", "Disabled", "Cancelled", "Critical"].includes(status)) return "red";
  return "neutral";
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-heading"><div className="min-w-0">{eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}<h1 className="page-title">{title}</h1>{description && <p className="page-description">{description}</p>}</div>{action && <div className="page-heading-actions">{action}</div>}</div>;
}

export function MetricCard({ label, value, change, icon: Icon, color = "green", footer }: { label: string; value: string; change?: string; icon?: LucideIcon; color?: "green" | "orange" | "blue" | "purple"; footer?: ReactNode }) {
  return <div className="metric-card"><div className="flex items-start justify-between gap-3"><span className="text-sm text-muted">{label}</span>{Icon && <span className={`metric-icon metric-icon-${color}`}><Icon size={18} /></span>}</div><div className="mt-3 flex flex-wrap items-end gap-2.5"><strong className="text-[29px] font-bold tracking-[-0.055em] leading-none text-heading">{value}</strong>{change && <span className="metric-change">{change}</span>}</div>{footer && <div className="mt-4">{footer}</div>}</div>;
}

export function SectionHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}

export function EmptyState({ icon: Icon = Sparkles, title, description, action }: { icon?: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={25} strokeWidth={1.7} /></span><h3>{title}</h3><p>{description}</p>{action && <div className="mt-5">{action}</div>}</div>;
}

export function DemoBanner({ compact = false, children }: { compact?: boolean; children?: ReactNode }) {
  return <div className={`demo-banner ${compact ? "demo-banner-compact" : ""}`}><Sparkles size={16} className="shrink-0" /><span>{children || <>You&apos;re exploring a <strong>sample workspace.</strong> Data and activity are illustrative; live integrations are not connected.</>}</span></div>;
}

export function Modal({ open, onClose, title, description, children, wide = false }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  const modalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusable = () => modalRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    focusable()?.[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const elements = focusable(); if (!elements?.length) return;
        const first = elements[0], last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = old; previousFocus?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="modal-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><div ref={modalRef} className={`modal-card ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
    <div className="modal-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
    <div className="modal-body">{children}</div>
  </div></div>;
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmText = "Confirm", destructive = false }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; description: string; confirmText?: string; destructive?: boolean }) {
  return <Modal open={open} onClose={onClose} title={title} description={description}><div className="flex justify-end gap-2 pt-3"><button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button><button type="button" className={`btn ${destructive ? "btn-danger" : "btn-primary"}`} onClick={() => { onConfirm(); onClose(); }}>{confirmText}</button></div></Modal>;
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="text-link">{children}<ArrowRight size={16} /></Link>;
}

export function Avatar({ initials, color, size = "md", image }: { initials: string; color?: string; size?: "sm" | "md" | "lg"; image?: string }) {
  return <span className={`avatar avatar-${size}`} style={{ backgroundColor: color || "#dce9df" }}>{image ? <img src={image} alt="" /> : initials}</span>;
}
