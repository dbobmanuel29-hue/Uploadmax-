import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { isPostMaxOwner } from "@/lib/firebase/admin";

export const PLAN_LIMITS = {
  free: { workspaces: 2, teamMembers: 2, socialAccounts: 2, monthlyPosts: 20, aiCredits: 20, storageBytes: 1024 ** 3, analyticsDays: 7, campaigns: 1, approvals: false, reports: false, inbox: false },
  starter: { workspaces: 3, teamMembers: 5, socialAccounts: 5, monthlyPosts: 100, aiCredits: 100, storageBytes: 5 * 1024 ** 3, analyticsDays: 30, campaigns: 5, approvals: false, reports: true, inbox: false },
  pro: { workspaces: 4, teamMembers: 15, socialAccounts: 15, monthlyPosts: 500, aiCredits: 500, storageBytes: 25 * 1024 ** 3, analyticsDays: 90, campaigns: 25, approvals: true, reports: true, inbox: true },
  business: { workspaces: 5, teamMembers: 50, socialAccounts: 50, monthlyPosts: 2000, aiCredits: 2000, storageBytes: 100 * 1024 ** 3, analyticsDays: 365, campaigns: 100, approvals: true, reports: true, inbox: true },
} as const;

export type PlanId = keyof typeof PLAN_LIMITS;
export const PLAN_DETAILS = [
  { id: "free", name: "Free", tagline: "Try the essential PostMax workflow", price: null },
  { id: "starter", name: "Starter", tagline: "For creators building a consistent presence", price: null },
  { id: "pro", name: "Pro", tagline: "For growing brands and active teams", price: null },
  { id: "business", name: "Business", tagline: "For agencies and larger operations", price: null },
] as const;

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PLAN_LIMITS, value);
}

export async function getEffectivePlan(db: Firestore, uid: string): Promise<PlanId> {
  if (await isPostMaxOwner(uid)) return "business";
  const profile = await db.collection("users").doc(uid).get();
  const data = profile.data() || {};
  const subscription = data.subscription && typeof data.subscription === "object" ? data.subscription as Record<string, unknown> : {};
  const requestedPlan = isPlanId(subscription.plan) ? subscription.plan : isPlanId(data.plan) ? data.plan : "free";
  if (requestedPlan === "free") return "free";
  const status = typeof subscription.status === "string" ? subscription.status : typeof data.subscriptionStatus === "string" ? data.subscriptionStatus : "inactive";
  const periodEndValue = subscription.currentPeriodEnd ?? data.currentPeriodEnd;
  const periodEnd = typeof periodEndValue === "string" ? Date.parse(periodEndValue) : periodEndValue && typeof periodEndValue === "object" && "toMillis" in periodEndValue && typeof periodEndValue.toMillis === "function" ? periodEndValue.toMillis() : typeof periodEndValue === "number" ? periodEndValue : 0;
  // Keep paid access through the paid-through date, even after cancellation.
  return (status === "active" || status === "trialing" || status === "canceling") && periodEnd > Date.now() ? requestedPlan : "free";
}

function timestampMillis(value: unknown) {
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") return value.toMillis();
  if (typeof value === "string") return Date.parse(value) || 0;
  return 0;
}

export async function getOwnedWorkspaceIds(db: Firestore, ownerId: string) {
  const mirror = await db.collection("users").doc(ownerId).collection("workspaceMemberships").where("role", "==", "owner").get();
  const ids = new Set(mirror.docs.filter(doc => doc.data()?.status === "active").map(doc => doc.id));
  const legacyRef = db.collection("workspaces").doc(ownerId);
  const legacyMember = await legacyRef.collection("members").doc(ownerId).get();
  if (legacyMember.exists && legacyMember.data()?.role === "owner" && legacyMember.data()?.status === "active") ids.add(ownerId);
  const refs = [...ids].map(id => db.collection("workspaces").doc(id));
  if (!refs.length) return [] as string[];
  const snapshots = await db.getAll(...refs);
  return snapshots.filter(s => s.exists && (s.data()?.ownerId === ownerId || s.id === ownerId))
    .sort((a, b) => {
      const diff = timestampMillis(a.data()?.createdAt) - timestampMillis(b.data()?.createdAt);
      return diff || a.id.localeCompare(b.id);
    }).map(s => s.id);
}

export async function getWorkspaceEntitlement(db: Firestore, workspaceId: string) {
  const workspaceRef = db.collection("workspaces").doc(workspaceId);
  const snapshot = await workspaceRef.get();
  if (!snapshot.exists) return { allowed: false, reason: "Workspace not found.", plan: "free" as PlanId, limit: 2, ownerId: "" };
  const ownerId = typeof snapshot.data()?.ownerId === "string" ? snapshot.data()!.ownerId : workspaceId;
  if (await isPostMaxOwner(ownerId)) return { allowed: true, reason: null, plan: "business" as PlanId, limit: Number.MAX_SAFE_INTEGER, ownerId, isAdmin: true };
  const plan = await getEffectivePlan(db, ownerId);
  const limit = PLAN_LIMITS[plan].workspaces;
  const ownedIds = await getOwnedWorkspaceIds(db, ownerId);
  const allowed = ownedIds.slice(0, limit).includes(workspaceId);
  return { allowed, reason: allowed ? null : "This workspace is locked because the owner's current plan allows fewer workspaces. Upgrade or renew the subscription to unlock it.", plan, limit, ownerId };
}

export async function getPlanSummary(db: Firestore, uid: string) {
  if (await isPostMaxOwner(uid)) {
    const ownedIds = await getOwnedWorkspaceIds(db, uid);
    return { plan: "admin" as const, isAdmin: true, limits: { workspaces: Number.MAX_SAFE_INTEGER, teamMembers: Number.MAX_SAFE_INTEGER, socialAccounts: Number.MAX_SAFE_INTEGER, monthlyPosts: Number.MAX_SAFE_INTEGER, aiCredits: Number.MAX_SAFE_INTEGER, storageBytes: Number.MAX_SAFE_INTEGER, analyticsDays: Number.MAX_SAFE_INTEGER, campaigns: Number.MAX_SAFE_INTEGER, approvals: true, reports: true, inbox: true }, ownedWorkspaceCount: ownedIds.length, accessibleWorkspaceIds: ownedIds, lockedWorkspaceIds: [] as string[] };
  }
  const plan = await getEffectivePlan(db, uid);
  const limits = PLAN_LIMITS[plan];
  const ownedIds = await getOwnedWorkspaceIds(db, uid);
  return { plan, limits, ownedWorkspaceCount: ownedIds.length, accessibleWorkspaceIds: ownedIds.slice(0, limits.workspaces), lockedWorkspaceIds: ownedIds.slice(limits.workspaces) };
}
