import { adminUsers, campaigns, conversations, initialNotifications, mediaAssets, plans, posts, socialAccounts, teamMembers, tickets } from "./demo-data";
import type { AdminUser, Campaign, Conversation, MediaAsset, NotificationItem, Plan, Post, SocialAccount, TeamMember, Ticket } from "./types";

/** Read-only demonstration adapters. No method in this module authenticates, publishes, uploads, charges, or persists remotely. */
export interface AuthService {
  readonly provider: "demo" | "firebase";
  signIn(email: string, password: string): Promise<ServiceResult>;
  signUp(name: string, email: string, password: string): Promise<ServiceResult>;
}
export interface UserService { getCurrentUser(): Promise<{ name: string; email: string; demo: boolean }> }
export interface WorkspaceService { getMembers(): Promise<TeamMember[]> }
export interface SocialAccountService { list(): Promise<SocialAccount[]>; connect(platform: string): Promise<ServiceResult> }
export interface PostService { list(): Promise<Post[]>; publish(post: Partial<Post>): Promise<ServiceResult> }
export interface MediaService { list(): Promise<MediaAsset[]>; archive(file: File): Promise<ServiceResult> }
export interface SchedulingService { schedule(post: Partial<Post>, date: string): Promise<ServiceResult> }
export interface AnalyticsService { getOverview(): Promise<{ reach: number; engagement: number; sample: boolean }> }
export interface NotificationService { list(): Promise<NotificationItem[]> }
export interface BillingService { listPlans(): Promise<Plan[]>; checkout(plan: string): Promise<ServiceResult> }
export interface AdministrationService { listUsers(): Promise<AdminUser[]>; listTickets(): Promise<Ticket[]> }
export interface InboxService { list(): Promise<Conversation[]> }
export interface CampaignService { list(): Promise<Campaign[]> }
export interface AIService { generate(prompt: string): Promise<ServiceResult> }

export type ServiceResult = { ok: boolean; message: string };
const unavailable = (feature: string): ServiceResult => ({ ok: false, message: `${feature} needs a production integration. Nothing was sent or saved.` });

export const demoServices: {
  auth: AuthService; users: UserService; workspaces: WorkspaceService; socialAccounts: SocialAccountService;
  posts: PostService; media: MediaService; scheduling: SchedulingService; analytics: AnalyticsService;
  notifications: NotificationService; billing: BillingService; administration: AdministrationService;
  inbox: InboxService; campaigns: CampaignService; ai: AIService;
} = {
  auth: { provider: "demo", signIn: async () => unavailable("Authentication"), signUp: async () => unavailable("Registration") },
  users: { getCurrentUser: async () => ({ name: "Maya Chen", email: "maya@studionorth.demo", demo: true }) },
  workspaces: { getMembers: async () => [...teamMembers] },
  socialAccounts: { list: async () => [...socialAccounts], connect: async () => unavailable("Social OAuth") },
  posts: { list: async () => [...posts], publish: async () => unavailable("Live publishing") },
  media: { list: async () => [...mediaAssets], archive: async () => unavailable("Original-file storage") },
  scheduling: { schedule: async () => unavailable("Live scheduling") },
  analytics: { getOverview: async () => ({ reach: 842400, engagement: 6.8, sample: true }) },
  notifications: { list: async () => [...initialNotifications] },
  billing: { listPlans: async () => [...plans], checkout: async () => unavailable("Payments") },
  administration: { listUsers: async () => [...adminUsers], listTickets: async () => [...tickets] },
  inbox: { list: async () => [...conversations] },
  campaigns: { list: async () => [...campaigns] },
  ai: { generate: async () => unavailable("AI generation") },
};
