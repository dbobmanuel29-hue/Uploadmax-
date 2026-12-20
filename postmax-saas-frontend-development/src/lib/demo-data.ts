import type { AdminUser, Campaign, Conversation, MediaAsset, NotificationItem, Plan, Post, SocialAccount, TeamMember, Ticket } from "./types";

export const demoDate = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
};

export const socialAccounts: SocialAccount[] = [
  { id: "acc-1", platform: "Instagram", handle: "@studio.north", followers: "48.2K", status: "Connected", color: "#DDA1A8" },
  { id: "acc-2", platform: "TikTok", handle: "@studionorth", followers: "32.8K", status: "Connected", color: "#1F3532" },
  { id: "acc-3", platform: "Facebook", handle: "Studio North", followers: "19.4K", status: "Connected", color: "#7B9DBF" },
  { id: "acc-4", platform: "LinkedIn", handle: "Studio North", followers: "16.6K", status: "Connected", color: "#83A8BE" },
  { id: "acc-5", platform: "YouTube", handle: "@StudioNorth", followers: "11.4K", status: "Needs attention", color: "#DC8E82" },
  { id: "acc-6", platform: "X", handle: "@studio_north", followers: "—", status: "Not connected", color: "#BAC5C0" },
];

export const posts: Post[] = [
  { id: "p1", title: "A little color goes a long way", caption: "A little color goes a long way. Here’s to finding beauty in the everyday. 🍊 #StudioNorth #MadeWithCare", platforms: ["Instagram", "Facebook"], status: "Scheduled", date: demoDate(1), time: "09:30 AM", image: "/images/post-citrus.jpg", author: "Maya Chen" },
  { id: "p2", title: "Behind the scenes: spring collection", caption: "Come behind the scenes with us as we create something new. A closer look at our process, from idea to impact.", platforms: ["TikTok", "Instagram"], status: "Scheduled", date: demoDate(3), time: "12:15 PM", image: "/images/team-studio.jpg", author: "Jordan Lee" },
  { id: "p3", title: "Small moments, big ideas", caption: "The little things make the story. Our latest studio notes are here.", platforms: ["LinkedIn", "Facebook"], status: "Scheduled", date: demoDate(5), time: "10:00 AM", image: "/images/post-coffee.jpg", author: "Maya Chen" },
  { id: "p4", title: "Weekend inspiration", caption: "A fresh perspective for your weekend. ✨", platforms: ["Instagram"], status: "Draft", date: demoDate(7), time: "02:00 PM", image: "/images/post-flower.jpg", author: "Alex Rivera" },
  { id: "p5", title: "The story behind our new look", caption: "A thoughtful refresh for a new chapter. Read our latest story.", platforms: ["LinkedIn", "X"], status: "Needs approval", date: demoDate(4), time: "11:45 AM", image: "/images/media-workspace.jpg", author: "Jordan Lee" },
  { id: "p6", title: "A brighter kind of Monday", caption: "Starting the week with a little sunshine and a lot of ideas. ☀️", platforms: ["Instagram", "TikTok"], status: "Published", date: demoDate(-2), time: "09:00 AM", image: "/images/post-fruit.jpg", author: "Maya Chen", engagement: "8.4%" },
  { id: "p7", title: "Inside Studio North", caption: "Meet the people and ideas behind the work.", platforms: ["LinkedIn", "Facebook"], status: "Published", date: demoDate(-5), time: "11:30 AM", image: "/images/team-studio.jpg", author: "Jordan Lee", engagement: "7.2%" },
  { id: "p8", title: "Coffee, creativity & a fresh start", caption: "Good things take time. Even better things start with coffee.", platforms: ["Instagram"], status: "Published", date: demoDate(-7), time: "08:45 AM", image: "/images/post-coffee.jpg", author: "Maya Chen", engagement: "6.9%" },
];

export const mediaAssets: MediaAsset[] = [
  { id: "m1", name: "citrus-campaign-original.jpg", kind: "image", url: "/images/post-citrus.jpg", size: "8.4 MB", bytes: 8808038, format: "JPEG", mime: "image/jpeg", dimensions: "4000 × 6000", folder: "Campaigns", collection: "Spring launch", added: "Today", status: "Original" },
  { id: "m2", name: "studio-bts-original.mp4", kind: "video", url: "/images/team-studio.jpg", poster: "/images/team-studio.jpg", size: "184.2 MB", bytes: 193147699, format: "MP4", mime: "video/mp4", dimensions: "3840 × 2160", duration: "00:42", fps: "30 fps", codec: "H.264 / AAC", folder: "Videos", collection: "Behind the scenes", added: "Yesterday", status: "Original" },
  { id: "m3", name: "still-life-flower.jpg", kind: "image", url: "/images/post-flower.jpg", size: "5.2 MB", bytes: 5452595, format: "JPEG", mime: "image/jpeg", dimensions: "4032 × 4032", folder: "Brand assets", collection: "Spring launch", added: "Yesterday", status: "Original" },
  { id: "m4", name: "slow-morning-coffee.jpg", kind: "image", url: "/images/post-coffee.jpg", size: "6.1 MB", bytes: 6396314, format: "JPEG", mime: "image/jpeg", dimensions: "4000 × 4000", folder: "Campaigns", collection: "Everyday stories", added: "3 days ago", status: "Original" },
  { id: "m5", name: "team-at-work-original.jpg", kind: "image", url: "/images/team-studio.jpg", size: "12.8 MB", bytes: 13421773, format: "JPEG", mime: "image/jpeg", dimensions: "6000 × 4000", folder: "Brand assets", collection: "Behind the scenes", added: "4 days ago", status: "Original" },
  { id: "m6", name: "fresh-citrus-still-life.jpg", kind: "image", url: "/images/post-fruit.jpg", size: "4.7 MB", bytes: 4928307, format: "JPEG", mime: "image/jpeg", dimensions: "4000 × 6000", folder: "Campaigns", collection: "Spring launch", added: "5 days ago", status: "Original" },
  { id: "m7", name: "workspace-flatlay.jpg", kind: "image", url: "/images/media-workspace.jpg", size: "7.3 MB", bytes: 7654605, format: "JPEG", mime: "image/jpeg", dimensions: "4016 × 6016", folder: "Brand assets", collection: "Everyday stories", added: "1 week ago", status: "Original" },
  { id: "m8", name: "creator-session.mov", kind: "video", url: "/images/hero-creator.jpg", poster: "/images/hero-creator.jpg", size: "320.5 MB", bytes: 336068608, format: "MOV", mime: "video/quicktime", dimensions: "1920 × 1080", duration: "01:18", fps: "25 fps", codec: "ProRes / PCM", folder: "Videos", collection: "Behind the scenes", added: "1 week ago", status: "Original" },
];

export const conversations: Conversation[] = [
  { id: "c1", name: "Sophie Williams", handle: "@sophiewilliams", platform: "Instagram", kind: "Message", preview: "I absolutely love the new collection! When is it available?", time: "2m", unread: true, priority: true, status: "Open", assigned: "Maya Chen", initials: "SW", color: "#EACDC1" },
  { id: "c2", name: "Marcus Lee", handle: "@marcuscreates", platform: "TikTok", kind: "Comment", preview: "This behind-the-scenes video is so good 🔥", time: "18m", unread: true, priority: false, status: "Open", assigned: "Unassigned", initials: "ML", color: "#D3E0D2" },
  { id: "c3", name: "Olivia Parker", handle: "@oliviaparker", platform: "Facebook", kind: "Message", preview: "Thanks for getting back to me so quickly!", time: "1h", unread: false, priority: false, status: "Pending", assigned: "Jordan Lee", initials: "OP", color: "#D9D8EE" },
  { id: "c4", name: "Daniel Kim", handle: "@danielkim", platform: "LinkedIn", kind: "Mention", preview: "Shoutout to Studio North for the amazing collaboration.", time: "3h", unread: false, priority: true, status: "Open", assigned: "Maya Chen", initials: "DK", color: "#D7E6EA" },
  { id: "c5", name: "Ava Robinson", handle: "@ava.designs", platform: "Instagram", kind: "Comment", preview: "Where can I find more information?", time: "1d", unread: false, priority: false, status: "Resolved", assigned: "Alex Rivera", initials: "AR", color: "#E9DED0" },
];

export const campaigns: Campaign[] = [
  { id: "cam1", name: "Spring, in full color", objective: "Brand awareness", status: "Active", start: demoDate(-8), end: demoDate(25), platforms: ["Instagram", "TikTok", "Facebook"], posts: 12, reach: "248.6K", budget: "$2,500" },
  { id: "cam2", name: "Behind the brand", objective: "Engagement", status: "Active", start: demoDate(-15), end: demoDate(12), platforms: ["Instagram", "LinkedIn"], posts: 8, reach: "92.4K", budget: "$1,200" },
  { id: "cam3", name: "Summer stories", objective: "Website traffic", status: "Planned", start: demoDate(32), end: demoDate(60), platforms: ["Instagram", "TikTok", "YouTube"], posts: 0, reach: "—", budget: "$3,000" },
  { id: "cam4", name: "The everyday edit", objective: "Conversions", status: "Completed", start: demoDate(-75), end: demoDate(-32), platforms: ["Facebook", "Instagram"], posts: 16, reach: "410.2K", budget: "$1,800" },
];

export const teamMembers: TeamMember[] = [
  { id: "t1", name: "Maya Chen", email: "maya@studionorth.demo", role: "Owner", status: "Active", initials: "MC", color: "#E8C3AC" },
  { id: "t2", name: "Jordan Lee", email: "jordan@studionorth.demo", role: "Manager", status: "Active", initials: "JL", color: "#C3D8CB" },
  { id: "t3", name: "Alex Rivera", email: "alex@studionorth.demo", role: "Editor", status: "Active", initials: "AR", color: "#CFD6E8" },
  { id: "t4", name: "Priya Shah", email: "priya@studionorth.demo", role: "Viewer", status: "Active", initials: "PS", color: "#E5D2D7" },
  { id: "t5", name: "Noah Brooks", email: "noah@studionorth.demo", role: "Editor", status: "Invited", initials: "NB", color: "#DDE2CA" },
];

export const initialNotifications: NotificationItem[] = [
  { id: "n1", title: "Your post is ready to go", detail: "“A little color goes a long way” is scheduled for tomorrow.", category: "Publishing", time: "12 min ago", read: false },
  { id: "n2", title: "Jordan submitted a post for review", detail: "“The story behind our new look” needs your approval.", category: "Team", time: "1 hour ago", read: false },
  { id: "n3", title: "YouTube connection needs attention", detail: "Reconnect your account to continue using connected features.", category: "Account", time: "3 hours ago", read: false },
  { id: "n4", title: "Weekly recap is ready", detail: "Take a look at your sample performance report.", category: "System", time: "Yesterday", read: true },
  { id: "n5", title: "Alex joined your workspace", detail: "Your team is growing. Say hello to Alex!", category: "Team", time: "2 days ago", read: true },
];

export const plans: Plan[] = [
  { name: "Free", monthly: 0, yearly: 0, description: "Get your ideas in motion.", accounts: "2 accounts", members: "1 member", storage: "1 GB", features: ["Basic publishing workspace", "Content calendar", "Media library"] },
  { name: "Starter", monthly: 19, yearly: 15, description: "For creators finding their rhythm.", accounts: "5 accounts", members: "2 members", storage: "10 GB", features: ["Everything in Free", "Scheduling tools", "Basic analytics", "Social inbox preview"] },
  { name: "Pro", monthly: 49, yearly: 39, description: "For ambitious brands in motion.", accounts: "15 accounts", members: "5 members", storage: "100 GB", features: ["Everything in Starter", "Advanced analytics", "Approvals & collaboration", "Custom reports"], popular: true },
  { name: "Agency", monthly: 129, yearly: 99, description: "For teams doing it all, together.", accounts: "40 accounts", members: "15 members", storage: "500 GB", features: ["Everything in Pro", "Multiple workspaces", "Priority support", "Campaign management"] },
  { name: "Enterprise", monthly: null, yearly: null, description: "A tailored home for big ideas.", accounts: "Custom accounts", members: "Custom members", storage: "Custom storage", features: ["Everything in Agency", "Custom onboarding", "Dedicated support", "Advanced controls"] },
];

export const adminUsers: AdminUser[] = [
  { id: "u1", name: "Maya Chen", email: "maya@studionorth.demo", plan: "Pro", workspaces: 1, joined: "Jan 12, 2026", status: "Active", initials: "MC", color: "#E8C3AC" },
  { id: "u2", name: "Benjamin Carter", email: "ben@formandfield.demo", plan: "Agency", workspaces: 3, joined: "Jan 18, 2026", status: "Active", initials: "BC", color: "#C5D9CA" },
  { id: "u3", name: "Isabella Moore", email: "isabella@offhours.demo", plan: "Starter", workspaces: 1, joined: "Feb 02, 2026", status: "Active", initials: "IM", color: "#E2D3CF" },
  { id: "u4", name: "Ethan Brooks", email: "ethan@kindred.demo", plan: "Free", workspaces: 1, joined: "Feb 09, 2026", status: "Suspended", initials: "EB", color: "#D4D9E7" },
  { id: "u5", name: "Amara Okafor", email: "amara@motionhouse.demo", plan: "Pro", workspaces: 2, joined: "Feb 18, 2026", status: "Active", initials: "AO", color: "#D9C9B3" },
  { id: "u6", name: "Liam Wilson", email: "liam@brightday.demo", plan: "Starter", workspaces: 1, joined: "Mar 03, 2026", status: "Disabled", initials: "LW", color: "#C9DCD8" },
];

export const tickets: Ticket[] = [
  { id: "PM-1042", subject: "Help reconnecting Instagram account", requester: "Maya Chen", category: "Integrations", priority: "High", status: "Open", updated: "12 min ago", assignee: "Sam Rivera" },
  { id: "PM-1041", subject: "Billing invoice question", requester: "Benjamin Carter", category: "Billing", priority: "Medium", status: "In progress", updated: "1 hour ago", assignee: "Tara Singh" },
  { id: "PM-1040", subject: "How do team approvals work?", requester: "Isabella Moore", category: "Workspace", priority: "Low", status: "Resolved", updated: "Yesterday", assignee: "Sam Rivera" },
  { id: "PM-1039", subject: "Media upload format clarification", requester: "Amara Okafor", category: "Media", priority: "Medium", status: "Open", updated: "Yesterday", assignee: "Unassigned" },
];

export const growthData = [
  { label: "Mon", reach: 28000, engagement: 15000, followers: 1800 }, { label: "Tue", reach: 35000, engagement: 20000, followers: 2100 },
  { label: "Wed", reach: 31000, engagement: 18000, followers: 1950 }, { label: "Thu", reach: 47000, engagement: 27000, followers: 2600 },
  { label: "Fri", reach: 42000, engagement: 24000, followers: 2400 }, { label: "Sat", reach: 57000, engagement: 34000, followers: 3100 },
  { label: "Sun", reach: 53000, engagement: 30000, followers: 2850 }, { label: "Mon ", reach: 66000, engagement: 39000, followers: 3500 },
  { label: "Tue ", reach: 62000, engagement: 36000, followers: 3300 }, { label: "Wed ", reach: 74000, engagement: 46000, followers: 3900 },
  { label: "Thu ", reach: 69000, engagement: 43000, followers: 3700 }, { label: "Fri ", reach: 83000, engagement: 52000, followers: 4600 },
];

export const platformData = [
  { name: "Instagram", value: 42, fill: "#29574D" }, { name: "TikTok", value: 28, fill: "#8EB7A2" },
  { name: "Facebook", value: 16, fill: "#CAD9C4" }, { name: "LinkedIn", value: 14, fill: "#E8EEE5" },
];

export const helpArticles = [
  { title: "Get started with your workspace", category: "Getting started", time: "4 min read", body: "Create a workspace, choose your preferred time zone, and invite teammates. Your workspace brings content, media, and conversations together in one place." },
  { title: "Connect a social account", category: "Social accounts", time: "5 min read", body: "Connected social accounts will use each platform’s official authorization flow. In this frontend preview, connections are examples only and do not access your accounts." },
  { title: "Create and schedule a post", category: "Publishing", time: "6 min read", body: "Choose your platforms, write a caption, attach your original media, review platform requirements, and pick a date. Live scheduling requires publishing API integration." },
  { title: "Understand your analytics", category: "Analytics", time: "3 min read", body: "Compare reach, engagement, and audience trends over time. All figures in this preview are illustrative until a real account is connected." },
  { title: "Keep your original media safe", category: "Media library", time: "5 min read", body: "PostMax is designed to archive unchanged original files and store any compatible copies separately. This demo only previews files locally; archival storage is not connected." },
  { title: "Set up content approvals", category: "Team", time: "4 min read", body: "Editors submit posts to managers or owners for review. Reviewers can approve, request changes, or leave comments before publishing." },
];
