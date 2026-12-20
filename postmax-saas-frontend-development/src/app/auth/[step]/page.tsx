import { notFound } from "next/navigation";
import type { Metadata } from "next";
import AuthPage, { type AuthStep } from "@/components/auth/AuthPage";

const steps = ["sign-in", "sign-up", "forgot-password", "reset-password", "verify-email", "verified", "resend-verification", "two-factor", "account-recovery", "accept-invite", "onboarding"] as const;
export function generateStaticParams() { return steps.map(step => ({ step })); }
export async function generateMetadata({ params }: { params: Promise<{ step: string }> }): Promise<Metadata> { const { step } = await params; return { title: step.replaceAll("-", " ").replace(/^./, s => s.toUpperCase()) }; }
export default async function Page({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!steps.some(item => item === step)) notFound();
  return <AuthPage step={step as AuthStep} />;
}
