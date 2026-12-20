export type Platform = "Instagram" | "TikTok" | "Facebook" | "WhatsApp" | "YouTube" | "LinkedIn" | "X";
export type PostStatus = "Scheduled" | "Draft" | "Published" | "Needs approval";
export type MediaKind = "image" | "video";
export type AdminRole = "Super Admin" | "Admin" | "Support Agent" | "Moderator";

export interface SocialAccount {
  id: string;
  platform: Platform;
  handle: string;
  followers: string;
  status: "Connected" | "Needs attention" | "Not connected";
  color: string;
}

export interface Post {
  id: string;
  title: string;
  caption: string;
  platforms: Platform[];
  status: PostStatus;
  date: string;
  time: string;
  image?: string;
  author: string;
  engagement?: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  url: string;
  poster?: string;
  size: string;
  bytes: number;
  format: string;
  mime: string;
  dimensions: string;
  duration?: string;
  fps?: string;
  codec?: string;
  folder: string;
  collection: string;
  added: string;
  status: "Original" | "Local preview" | "Failed";
  sourceFile?: File;
}

export interface Conversation {
  id: string;
  name: string;
  handle: string;
  platform: Platform;
  kind: "Message" | "Comment" | "Mention";
  preview: string;
  time: string;
  unread: boolean;
  priority: boolean;
  status: "Open" | "Pending" | "Resolved";
  assigned: string;
  initials: string;
  color: string;
}

export interface Campaign {
  id: string;
  name: string;
  objective: string;
  status: "Active" | "Planned" | "Completed" | "Paused";
  start: string;
  end: string;
  platforms: Platform[];
  posts: number;
  reach: string;
  budget: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "Owner" | "Admin" | "Manager" | "Editor" | "Viewer";
  status: "Active" | "Invited";
  initials: string;
  color: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  category: "Publishing" | "Team" | "Account" | "System";
  time: string;
  read: boolean;
}

export interface Plan {
  name: "Free" | "Starter" | "Pro" | "Agency" | "Enterprise";
  monthly: number | null;
  yearly: number | null;
  description: string;
  accounts: string;
  members: string;
  storage: string;
  features: string[];
  popular?: boolean;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  plan: string;
  workspaces: number;
  joined: string;
  status: "Active" | "Suspended" | "Disabled";
  initials: string;
  color: string;
}

export interface Ticket {
  id: string;
  subject: string;
  requester: string;
  category: string;
  priority: "Low" | "Medium" | "High";
  status: "Open" | "In progress" | "Resolved";
  updated: string;
  assignee: string;
}
