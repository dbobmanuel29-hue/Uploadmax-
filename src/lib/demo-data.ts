import type { AdminUser, Campaign, Conversation, MediaAsset, NotificationItem, Plan, Post, SocialAccount, TeamMember, Ticket } from "./types";

export const demoDate = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
};

// No seeded customer, post, account, media, message, campaign, or admin records.
// These collections stay empty until real account data is loaded from Firebase.
export const socialAccounts: SocialAccount[] = [];
export const posts: Post[] = [];
export const mediaAssets: MediaAsset[] = [];
export const conversations: Conversation[] = [];
export const campaigns: Campaign[] = [];
export const teamMembers: TeamMember[] = [];
export const initialNotifications: NotificationItem[] = [];
export const plans: Plan[] = [];
export const adminUsers: AdminUser[] = [];
export const tickets: Ticket[] = [];
export const growthData: { label: string; reach: number; engagement: number; followers: number }[] = [];
export const platformData: { name: string; value: number; fill: string }[] = [];

export const helpArticles = [
  { title: "Get started with your workspace", category: "Getting started", time: "4 min read", body: "Create a workspace, choose your preferred time zone, and invite teammates when team access is enabled." },
  { title: "Connect a social account", category: "Social accounts", time: "5 min read", body: "Connect a social account using the official authorization flow when that platform integration is available in your account." },
  { title: "Create and schedule a post", category: "Publishing", time: "6 min read", body: "Choose your platforms, write a caption, attach your original media, review platform requirements, and schedule when publishing is enabled for the selected platform." },
  { title: "Understand your analytics", category: "Analytics", time: "3 min read", body: "Reach, engagement, and audience trends become available after an eligible social account is connected and provides analytics data." },
  { title: "Keep your original media safe", category: "Media library", time: "5 min read", body: "PostMax is designed to preserve unchanged original files and keep any optional compatible copies separate." },
  { title: "Set up content approvals", category: "Team", time: "4 min read", body: "Team approvals will be available when workspace membership and role permissions are enabled." },
];
