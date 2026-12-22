"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CalendarClock, Check, ChevronDown, Clock3, CloudUpload, FileImage, Hash, ImagePlus, Info, MessageCircle, MoreHorizontal, Music2, Paperclip, Plus, Send, ShieldCheck, Smile, Trash2, Video, WandSparkles, X } from "lucide-react";
import { Avatar, Badge, ConfirmDialog, Modal, PageHeading, PlatformIcon } from "@/components/ui";
import { useToast } from "@/components/providers";
import type { Platform } from "@/lib/types";
import VideoPreparationTools from "@/components/app/VideoPreparationTools";
import SocialPostPreview from "@/components/app/SocialPostPreview";
import { getFirebaseAuth } from "@/lib/firebase/client";

type LocalMedia = { id: string; file: File | null; name: string; url: string; kind: "image" | "video" };
type LibraryAsset = { id: string; name: string; secureUrl: string; resourceType: "image" | "video"; bytes: number; format?: string };
const platforms: Platform[] = ["Instagram", "TikTok", "Facebook", "WhatsApp", "YouTube", "LinkedIn", "X"];
const platformRules: Record<Platform, { limit: number; note: string }> = {
  Instagram: { limit: 2200, note: "Photo or video required. Square and portrait images work best." },
  TikTok: { limit: 2200, note: "A video is required for TikTok posts." },
  Facebook: { limit: 63206, note: "Images and videos are optional; format limits vary by destination." },
  WhatsApp: { limit: 1024, note: "Preview supports WhatsApp Status and chat-sharing layouts. Publishing depends on WhatsApp Business API permissions." },
  YouTube: { limit: 5000, note: "A video and a title are required for YouTube." },
  LinkedIn: { limit: 3000, note: "Supports text, images, and video; professional tone recommended." },
  X: { limit: 280, note: "Keep copy within 280 characters. Media limits vary by account." },
};

export default function ComposerPage() {
  const { toast } = useToast(); const inputRef = useRef<HTMLInputElement>(null); const urls = useRef<string[]>([]);
  const [postType, setPostType] = useState<"text" | "image" | "video">("text");
  const [videoCover, setVideoCover] = useState<string>(""); const [coverTime, setCoverTime] = useState(0);
  const [aiPrompt, setAiPrompt] = useState(""); const [aiTone, setAiTone] = useState("Engaging"); const [aiBusy, setAiBusy] = useState(false);
  const [caption, setCaption] = useState(""); const [title, setTitle] = useState(""); const [firstComment, setFirstComment] = useState("");
  const [captionMode, setCaptionMode] = useState<"general" | "individual">("general"); const [platformCaptions, setPlatformCaptions] = useState<Partial<Record<Platform, string>>>({});
  const [customHashtag, setCustomHashtag] = useState(""); const [hashtagCategory, setHashtagCategory] = useState("Auto");
  const [selected, setSelected] = useState<Platform[]>([]); const [preview, setPreview] = useState<Platform>("Instagram");
  const [media, setMedia] = useState<LocalMedia[]>([]); const [libraryOpen, setLibraryOpen] = useState(false); const [libraryAssets, setLibraryAssets] = useState<LibraryAsset[]>([]); const [libraryLoading, setLibraryLoading] = useState(false); const [librarySearch, setLibrarySearch] = useState(""); const [dragging, setDragging] = useState(false); const [scheduleOpen, setScheduleOpen] = useState(false); const [publishOpen, setPublishOpen] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(""); const [scheduledTime, setScheduledTime] = useState("09:00"); const [localStatus, setLocalStatus] = useState(""); const [showEmoji, setShowEmoji] = useState(false); const [publishBusy, setPublishBusy] = useState(false); const [publishProgress, setPublishProgress] = useState(0); const [publishStep, setPublishStep] = useState(""); const [publishNotice, setPublishNotice] = useState<"success" | "error" | null>(null); const [publishMessage, setPublishMessage] = useState("");
  useEffect(() => () => { urls.current.forEach(URL.revokeObjectURL); }, []);
  useEffect(() => { const seed = window.sessionStorage.getItem("postmax-composer-seed"); if (seed) { setCaption(seed); window.sessionStorage.removeItem("postmax-composer-seed"); } }, []);
  function addFiles(files: FileList | File[]) { const incoming = Array.from(files); const accepted = incoming.filter(f => postType === "image" ? f.type.startsWith("image/") : postType === "video" ? f.type.startsWith("video/") : false); if (accepted.length !== incoming.length) toast("Unsupported file skipped", "Choose images for an image post or one video for a video post.", "error"); if (!accepted.length) return; if (postType === "video" && (media.length > 0 || accepted.length > 1)) { toast("One video per post", "A video post can contain exactly one video file.", "error"); return; } const remaining = Math.max(0, 10 - media.length); const added = accepted.slice(0, postType === "video" ? 1 : remaining).map(file => { const url = URL.createObjectURL(file); urls.current.push(url); return { id: `${Date.now()}-${Math.random()}`, file, name: file.name, url, kind: file.type.startsWith("video/") ? "video" as const : "image" as const }; }); if (accepted.length > added.length) toast("Image limit reached", "You can attach up to 10 images to one post.", "info"); if (!added.length) return; setMedia(current => [...current, ...added]); toast("Media ready for preview", `${added.length} file${added.length === 1 ? "" : "s"} selected.`, "success"); }
  async function openLibrary() {
    setLibraryOpen(true); setLibraryLoading(true);
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again to access your media library.");
      const response = await fetch("/api/media", { headers: { Authorization: "Bearer " + await user.getIdToken() }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load your media library.");
      setLibraryAssets(data.assets || []);
    } catch (error) { toast("Media library unavailable", error instanceof Error ? error.message : "Please try again.", "error"); }
    finally { setLibraryLoading(false); }
  }
  function addLibraryAsset(asset: LibraryAsset) {
    if (media.some(item => item.id === asset.id)) { toast("Already attached", "This file is already attached to the post.", "info"); return; }
    if ((postType === "image" && asset.resourceType !== "image") || (postType === "video" && asset.resourceType !== "video")) { toast("Wrong media type", "Choose a file matching your selected post type.", "error"); return; }
    if (postType === "video" && media.length >= 1) { toast("One video per post", "Remove the current video before choosing another.", "error"); return; } if (postType === "image" && media.length >= 10) { toast("Image limit reached", "You can attach up to 10 images to one post.", "error"); return; }
    setMedia(current => [...current, { id: asset.id, file: null, name: asset.name, url: asset.secureUrl, kind: asset.resourceType }]);
    setLibraryOpen(false);
    toast("Media attached", "Your existing Cloudinary file was reused; it was not uploaded again.", "success");
  }
  function removeMedia(id: string) { const item = media.find(m => m.id === id); if (item) { URL.revokeObjectURL(item.url); urls.current = urls.current.filter(u => u !== item.url); } setMedia(current => current.filter(m => m.id !== id)); }
  function togglePlatform(platform: Platform) { setSelected(current => { const next = current.includes(platform) ? current.filter(p => p !== platform) : [...current, platform]; if (!next.length) toast("Select at least one platform", "You can continue writing, but choose a destination before scheduling.", "info"); if (preview === platform && !next.includes(platform) && next.length) setPreview(next[0]); return next; }); }
  async function writeWithAI(action: "generate" | "improve" | "shorten") {
    const source = activeCaption(preview).trim();
    if (action !== "generate" && !source) { toast("Add a caption first", "Write a draft before asking AI to improve it.", "info"); return; }
    setAiBusy(true);
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again to use the AI writing agent.");
      const token = await user.getIdToken();
      const response = await fetch("/api/ai/write", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, caption: source, prompt: aiPrompt, tone: aiTone, platform: preview, postType }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI writing is not configured yet.");
      updateActiveCaption(preview, data.caption);
      toast("Caption ready", "Review the AI suggestion before using it.", "success");
    } catch (error) { toast("AI writer unavailable", error instanceof Error ? error.message : "Please try again.", "error"); }
    finally { setAiBusy(false); }
  }
  function captureVideoCover(video: HTMLVideoElement) {
    if (!video.videoWidth || !video.videoHeight) { toast("Video is still loading", "Wait until the video preview is ready.", "info"); return; }
    const canvas = document.createElement("canvas"); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const context = canvas.getContext("2d"); if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    setVideoCover(canvas.toDataURL("image/jpeg", 0.92)); setCoverTime(video.currentTime);
    toast("Video cover selected", "This frame is now the preview thumbnail. The original video is unchanged.", "success");
  }
  const activeCaption = (platform: Platform) => captionMode === "general" ? caption : (platformCaptions[platform] ?? "");
  function updateActiveCaption(platform: Platform, value: string) { if (captionMode === "general") setCaption(value); else setPlatformCaptions(current => ({ ...current, [platform]: value })); }
  function addHashtag(tag: string, platform = preview) { const clean = tag.startsWith("#") ? tag : `#${tag}`; updateActiveCaption(platform, `${activeCaption(platform)}${activeCaption(platform) && !activeCaption(platform).endsWith(" ") ? " " : ""}${clean}`); }
  const hashtagSuggestions = (() => { const text = `${caption} ${title}`.toLowerCase(); return text.includes("anime") ? ["#Anime", "#AnimeEdit", "#AnimeCommunity", "#Otaku"] : text.includes("game") || text.includes("gaming") ? ["#Gaming", "#Gamer", "#Gameplay", "#GamingCommunity"] : text.includes("fashion") || text.includes("style") ? ["#Fashion", "#StyleInspo", "#OOTD", "#TrendingStyle"] : text.includes("business") || text.includes("brand") ? ["#SmallBusiness", "#Entrepreneur", "#BrandBuilding", "#BusinessTips"] : ["#FYP", "#ForYouPage", "#Viral", "#GoViral", "#Trending", "#ExplorePage"]; })();
  const warnings = selected.flatMap(platform => { const list: string[] = []; if (activeCaption(platform).length > platformRules[platform].limit) list.push(`${platform}: caption exceeds ${platformRules[platform].limit.toLocaleString()} characters.`); if (platform === "Instagram" && media.length === 0) list.push("Instagram: add an image or video."); if (["TikTok", "YouTube"].includes(platform) && !media.some(m => m.kind === "video")) list.push(`${platform}: a video is required.`); if (platform === "YouTube" && !title.trim()) list.push("YouTube: add a video title."); return list; });
  async function persistMediaForPost(token: string) {
    const authHeaders = { Authorization: `Bearer ${token}` };
    const mediaResponse = await fetch("/api/media", { headers: authHeaders, cache: "no-store" });
    const mediaData = await mediaResponse.json().catch(() => ({}));
    if (!mediaResponse.ok || typeof mediaData.workspaceId !== "string") throw new Error(mediaData.error || "Could not identify your active workspace.");
    const workspaceId = mediaData.workspaceId as string;
    const mediaUrls: string[] = [];
    for (const item of media) {
      if (!item.file) { mediaUrls.push(item.url); continue; }
      let uploadFile = item.file;
      if (selected.includes("Instagram") && item.kind === "image") uploadFile = await prepareInstagramJpeg(item.file);
      if (selected.includes("Instagram") && item.kind === "video" && item.file.type !== "video/mp4") throw new Error("Instagram scheduled videos must be MP4 files.");
      const signatureResponse = await fetch("/api/media/composer-upload", {
        method: "POST", headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, resourceType: item.kind }),
      });
      const signature = await signatureResponse.json().catch(() => ({}));
      if (!signatureResponse.ok) throw new Error(signature.error || "Cloudinary upload could not be prepared.");
      const form = new FormData();
      for (const [key, value] of Object.entries(signature.params || {})) form.append(key, String(value));
      form.append("file", uploadFile);
      const uploadResponse = await fetch(signature.uploadUrl, { method: "POST", body: form });
      const uploaded = await uploadResponse.json().catch(() => ({}));
      if (!uploadResponse.ok || typeof uploaded.secure_url !== "string") throw new Error(uploaded.error?.message || `Upload failed for ${item.name}.`);
      const saveResponse = await fetch("/api/media", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: item.name, secureUrl: uploaded.secure_url, publicId: uploaded.public_id,
          resourceType: uploaded.resource_type, bytes: uploaded.bytes, format: uploaded.format,
          mime: uploadFile.type, width: uploaded.width, height: uploaded.height,
          duration: uploaded.duration, version: uploaded.version, signature: uploaded.signature,
        }),
      });
      const saved = await saveResponse.json().catch(() => ({}));
      if (!saveResponse.ok) throw new Error(saved.error || "Your upload succeeded but could not be saved to the Media Library.");
      mediaUrls.push(uploaded.secure_url);
    }
    return { workspaceId, mediaUrls };
  }

  async function saveDraft() {
    if (!(captionMode === "general" ? caption.trim() : selected.some(platform => (platformCaptions[platform] ?? "").trim())) && !media.length) {
      toast("Nothing to save yet", "Add a caption or media to prepare a draft.", "error"); return;
    }
    try {
      setLocalStatus("Saving your draft…");
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again before saving a draft.");
      const { workspaceId, mediaUrls } = await persistMediaForPost(await user.getIdToken());
      const response = await fetch("/api/content", {
        method: "POST",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId, status: "draft", title, caption, platformCaptions, firstComment,
          platforms: selected, mediaUrls, mediaType: postType,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Draft could not be saved.");
      setLocalStatus("Draft saved to this workspace.");
      toast("Draft saved", "Your draft is now stored in this workspace.", "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Draft could not be saved.";
      setLocalStatus(message); toast("Draft save failed", message, "error");
    }
  }
  async function prepareInstagramJpeg(file: File): Promise<File> {
    if (file.type === "image/jpeg") return file;
    if (!file.type.startsWith("image/")) throw new Error("Choose a supported image file.");
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Your browser could not prepare this image.");
      // JPEG has no transparency; use white behind transparent PNG/WebP pixels.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(value => value ? resolve(value) : reject(new Error("Image conversion failed. Try another image.")), "image/jpeg", 0.92);
      });
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg", lastModified: file.lastModified });
    } catch (error) {
      if (error instanceof Error && error.message) throw error;
      throw new Error("PostMax could not convert this image to JPEG. Try exporting it as JPEG and upload again.");
    } finally {
      bitmap?.close();
    }
  }

  async function publishInstagram() {
    if (publishBusy) return;
    if (selected.length !== 1 || selected[0] !== "Instagram") {
      toast("Instagram-only publishing for now", "Select Instagram as your only destination. Other platform integrations are not enabled yet.", "error");
      return;
    }
    if (!media.length || media.length > 10 || (media.some(item => item.kind !== "image") && media.length !== 1)) {
      toast("Check your media selection", "Choose 1–10 images, or exactly one video. Do not mix images and video in one post.", "error");
      return;
    }
    const itemKind = media[0].kind;
    if (media.some(item => item.kind !== itemKind)) {
      toast("Do not mix media types", "An image post can contain up to 10 images. A video post must contain one video.", "error");
      return;
    }
    if (itemKind === "video" && media[0].file && media[0].file.type !== "video/mp4") {
      toast("MP4 required", "For this first publishing release, upload an MP4 video.", "error");
      return;
    }
    if (warnings.length) {
      toast("Review destination checks", warnings.join(" "), "error");
      return;
    }
    setPublishNotice(null);
    setPublishMessage("");
    setPublishProgress(2);
    setPublishStep("Preparing your post…");
    setPublishBusy(true);
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again before publishing.");
      const authHeaders = { Authorization: `Bearer ${await user.getIdToken()}` };
      setPublishProgress(5);
      setPublishStep("Connecting to your PostMax workspace…");
      const mediaResponse = await fetch("/api/media", { headers: authHeaders, cache: "no-store" });
      const mediaData = await mediaResponse.json().catch(() => ({}));
      if (!mediaResponse.ok || typeof mediaData.workspaceId !== "string") throw new Error(mediaData.error || "Could not identify your active workspace.");
      const workspaceId = mediaData.workspaceId;
      const mediaUrls: string[] = [];
      for (let mediaIndex = 0; mediaIndex < media.length; mediaIndex++) {
        const item = media[mediaIndex];
        setPublishStep(item.kind === "image" ? `Preparing image ${mediaIndex + 1} of ${media.length}…` : "Preparing your video…");
        setPublishProgress(8 + Math.round((mediaIndex / media.length) * 52));
        let mediaUrl = item.kind === "image" && !item.file ? item.url.replace("/upload/", "/upload/f_jpg,q_90/") : item.url;
        if (item.file) {
          const uploadFile = item.kind === "image" ? await prepareInstagramJpeg(item.file) : item.file;
          if (item.kind === "image" && uploadFile.size > 8 * 1024 * 1024) throw new Error(`${item.name}: Instagram feed images must be 8 MB or smaller after JPEG conversion.`);
          if (item.kind === "image") {
            const imageBitmap = await createImageBitmap(uploadFile);
            const ratio = imageBitmap.width / imageBitmap.height;
            imageBitmap.close();
            if (ratio < 0.8 || ratio > 1.91) throw new Error(`${item.name}: Instagram feed images must have an aspect ratio between 4:5 and 1.91:1.`);
          }
          setPublishStep(`Uploading ${item.name}…`);
          const signatureResponse = await fetch("/api/media/composer-upload", {
            method: "POST", headers: { ...authHeaders, "Content-Type": "application/json" },
            body: JSON.stringify({ workspaceId, resourceType: item.kind }),
          });
          const signature = await signatureResponse.json().catch(() => ({}));
          if (!signatureResponse.ok) throw new Error(signature.error || "Cloudinary upload could not be prepared.");
          const form = new FormData();
          for (const [key, value] of Object.entries(signature.params || {})) form.append(key, String(value));
          form.append("file", uploadFile);
          const uploadResponse = await fetch(signature.uploadUrl, { method: "POST", body: form });
          const uploaded = await uploadResponse.json().catch(() => ({}));
          if (!uploadResponse.ok || typeof uploaded.secure_url !== "string") throw new Error(uploaded.error?.message || `Upload failed for ${item.name}.`);
          mediaUrl = uploaded.secure_url;
          // Index Composer uploads in the same private workspace library used by the Library page.
          try {
            const savedResponse = await fetch("/api/media", {
              method: "POST",
              headers: { ...authHeaders, "Content-Type": "application/json" },
              body: JSON.stringify({
                name: item.name,
                secureUrl: uploaded.secure_url,
                publicId: uploaded.public_id,
                resourceType: uploaded.resource_type,
                bytes: uploaded.bytes,
                format: uploaded.format,
                mime: uploadFile.type,
                width: uploaded.width,
                height: uploaded.height,
                duration: uploaded.duration,
                version: uploaded.version,
                signature: uploaded.signature,
              }),
            });
            const saved = await savedResponse.json().catch(() => ({}));
            if (!savedResponse.ok) console.warn("Composer upload was published but could not be indexed in Media Library:", saved.error || savedResponse.status);
          } catch (libraryError) {
            console.warn("Composer upload was published but Media Library indexing failed:", libraryError);
          }
        }
        mediaUrls.push(mediaUrl);
        setPublishProgress(8 + Math.round(((mediaIndex + 1) / media.length) * 52));
      }
      setPublishProgress(65);
      setPublishStep(media.length > 1 ? "Building your Instagram carousel…" : "Sending your post to Instagram…");
      const publishResponse = await fetch("/api/social/instagram/publish", {
        method: "POST", headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, caption: activeCaption("Instagram"), mediaUrls, mediaType: itemKind }),
      });
      setPublishProgress(82);
      setPublishStep("Instagram is processing your media and publishing your post…");
      const result = await publishResponse.json().catch(() => ({}));
      if (!publishResponse.ok) throw new Error(result.error || "Instagram could not publish this post.");
      setPublishProgress(100);
      setPublishStep("Published successfully");
      setPublishNotice("success");
      setPublishMessage(result.username ? `Your post is now live on @${result.username}.` : "Instagram confirmed that your post is live.");
      setPublishOpen(false);
      setLocalStatus("Published to Instagram successfully.");
      toast("Published to Instagram", result.username ? `Your post is live on @${result.username}.` : "Instagram confirmed your post is live.", "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Instagram publishing failed.";
      setPublishNotice("error");
      setPublishStep("Publishing failed");
      setPublishMessage(message);
      toast("Publishing failed", message, "error");
    } finally {
      setPublishBusy(false);
    }
  }
  async function schedule(event: FormEvent) {
    event.preventDefault();
    if (!selected.length || !selected.some(platform => activeCaption(platform).trim()) || warnings.length) {
      toast("Review your post first", "Add a caption and resolve platform warnings before scheduling.", "error"); return;
    }
    const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`);
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt <= new Date()) {
      toast("Choose a future time", "Scheduled posts need a date and time in the future.", "error"); return;
    }
    try {
      setLocalStatus("Saving your scheduled post…");
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error("Sign in again before scheduling.");
      const token = await user.getIdToken();
      const { workspaceId, mediaUrls } = await persistMediaForPost(token);
      const response = await fetch("/api/content", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId, status: "scheduled", scheduledAt: scheduledAt.toISOString(),
          title, caption, platformCaptions, firstComment, platforms: selected, mediaUrls, mediaType: postType,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Post could not be added to the schedule.");
      setScheduleOpen(false);
      setLocalStatus("Post saved to the scheduled queue.");
      toast("Post scheduled", "The post is saved in your workspace queue. Automatic publishing is being connected; this is not a live auto-publish confirmation.", "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Post could not be scheduled.";
      setLocalStatus(message); toast("Scheduling failed", message, "error");
    }
  }
  return <div><PageHeading eyebrow="PUBLISHING STUDIO" title="Create a post" description="A little space to make something worth sharing."/><div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.38fr)_minmax(320px,.8fr)]"><div className="space-y-4"><div className="panel p-5 sm:p-6"><h2 className="text-[15px] font-extrabold">Choose your post type</h2><p className="mt-1 text-[11px] text-muted">Start with the format you want to publish.</p><div className="mt-4 grid grid-cols-3 gap-2">{([{id:"text",label:"Text post",detail:"Text and hashtags",icon:MessageCircle},{id:"image",label:"Image post",detail:"Photos and graphics",icon:FileImage},{id:"video",label:"Video post",detail:"Video and cover",icon:Video}] as const).map(item => <button type="button" key={item.id} onClick={() => { setPostType(item.id); setMedia([]); setVideoCover(""); }} className={`rounded-xl border p-3 text-left ${postType === item.id ? "border-[#73a57d] bg-[var(--soft)]" : "border-border hover:bg-[var(--surface-alt)]"}`}><item.icon size={18} className={postType === item.id ? "text-brand" : "text-muted"}/><b className="mt-2 block text-[11px]">{item.label}</b><span className="mt-1 block text-[9px] text-muted">{item.detail}</span></button>)}</div></div>
    <div className="panel p-5 sm:p-6"><div className="flex items-center justify-between"><h2 className="text-[15px] font-extrabold">Where are we posting?</h2><span className="text-[11px] text-muted">Select destinations</span></div><div className="mt-4 flex flex-wrap gap-2">{platforms.map(platform => <button type="button" key={platform} onClick={() => togglePlatform(platform)} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px] font-bold transition-colors ${selected.includes(platform) ? "border-[#73a57d] bg-[var(--soft)] text-heading" : "border-border text-muted hover:border-[#aac7ad]"}`}><PlatformIcon platform={platform} size={15} color/>{platform}{selected.includes(platform) && <Check size={12} className="text-[#418455]"/>}</button>)}</div></div>
    <div className="panel p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><h2 className="text-[15px] font-extrabold">The story</h2><p className="mt-1 text-[11px] text-muted">Use one caption everywhere or tailor the copy for each destination.</p></div><span className="text-[11px] text-muted">{activeCaption(preview).length} characters</span></div><div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" onClick={() => setCaptionMode("general")} className={`rounded-lg border px-3 py-2 text-[11px] font-bold ${captionMode === "general" ? "border-[#73a57d] bg-[var(--soft)] text-brand" : "border-border text-muted"}`}>One caption for all</button><button type="button" onClick={() => setCaptionMode("individual")} className={`rounded-lg border px-3 py-2 text-[11px] font-bold ${captionMode === "individual" ? "border-[#73a57d] bg-[var(--soft)] text-brand" : "border-border text-muted"}`}>Customize per platform</button>{captionMode === "individual" && <button type="button" className="ml-auto text-[10px] font-bold text-brand" onClick={() => setPlatformCaptions(current => Object.fromEntries(platforms.map(p => [p, current[p] ?? caption])) as Partial<Record<Platform,string>>)}>Copy general caption to all</button>}</div>{captionMode === "individual" && <div className="mt-3 flex flex-wrap gap-2">{(selected.length ? selected : platforms).map(platform => <button type="button" key={platform} onClick={() => setPreview(platform)} className={`rounded-md px-2.5 py-1.5 text-[10px] font-bold ${preview === platform ? "bg-[var(--soft)] text-brand" : "bg-[var(--surface-alt)] text-muted"}`}>{platform}</button>)}</div>}{selected.includes("YouTube") && <div className="field mt-5"><label htmlFor="video-title">Video title <span className="text-muted">(YouTube)</span></label><input id="video-title" className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Give your video a clear, compelling title" maxLength={100}/></div>}<div className="mt-4 rounded-xl border border-[#8bb69a]/50 bg-[var(--surface-alt)] p-3"><div className="flex items-center gap-2"><WandSparkles size={16} className="text-brand"/><b className="text-[12px]">AI writing agent</b><span className="ml-auto rounded-full bg-[var(--soft)] px-2 py-1 text-[9px] font-bold text-brand">Caption assistant</span></div><p className="mt-1 text-[10px] text-muted">Generate, improve or shorten platform-aware captions. Always review before posting.</p><div className="mt-3 grid gap-2 sm:grid-cols-[1fr_130px]"><input className="input !min-h-[36px] text-[11px]" value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} placeholder="Describe the post, audience or key message"/><select className="select !min-h-[36px] text-[11px]" value={aiTone} onChange={e => setAiTone(e.target.value)}><option>Engaging</option><option>Professional</option><option>Funny</option><option>Friendly</option><option>Persuasive</option><option>Educational</option></select></div><div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={aiBusy} onClick={() => writeWithAI("generate")} className="btn btn-primary btn-sm">{aiBusy ? "Writing…" : "Generate caption"}</button><button type="button" disabled={aiBusy || !activeCaption(preview).trim()} onClick={() => writeWithAI("improve")} className="btn btn-outline btn-sm">Improve</button><button type="button" disabled={aiBusy || !activeCaption(preview).trim()} onClick={() => writeWithAI("shorten")} className="btn btn-outline btn-sm">Shorten</button></div></div><div className="mt-5 overflow-hidden rounded-xl border border-border"><textarea aria-label="Post caption" className="min-h-[190px] w-full resize-y bg-surface p-4 text-[13px] leading-[1.75] text-heading outline-none placeholder:text-[var(--faint)]" placeholder="What would you like to share? Start with the idea that matters..." value={activeCaption(preview)} onChange={e => updateActiveCaption(preview, e.target.value)}/><div className="flex flex-wrap items-center gap-1 border-t border-border px-2 py-2"><button type="button" className="icon-btn" aria-label="Add hashtag" title="Add hashtag" onClick={() => updateActiveCaption(preview, activeCaption(preview) + (activeCaption(preview) && !activeCaption(preview).endsWith(" ") ? " " : "") + "#") }><Hash size={17}/></button><button type="button" className="icon-btn" aria-label="Add mention" title="Add mention" onClick={() => updateActiveCaption(preview, activeCaption(preview) + (activeCaption(preview) && !activeCaption(preview).endsWith(" ") ? " " : "") + "@") }><span className="text-[18px] font-bold">@</span></button><div className="relative"><button type="button" className="icon-btn" aria-label="Add emoji" title="Add emoji" onClick={() => setShowEmoji(!showEmoji)}><Smile size={17}/></button>{showEmoji && <div className="absolute bottom-full left-0 z-10 mb-1 flex gap-1 rounded-lg border border-border bg-surface p-2 shadow-lg">{["✨", "🌿", "💚", "🔥", "🙌", "📸"].map(emoji => <button type="button" key={emoji} onClick={() => { setCaption(c => c + emoji); setShowEmoji(false); }} className="rounded p-1 hover:bg-[var(--surface-alt)]">{emoji}</button>)}</div>}</div><button type="button" className="icon-btn" aria-label="Attach media" title="Attach media" onClick={() => inputRef.current?.click()}><Paperclip size={16}/></button><span className="ml-auto text-[10px] text-muted">Tip: add a hook in your first line</span></div></div><div className="mt-4 rounded-xl border border-border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-[12px] font-extrabold">Hashtag studio</h3><p className="mt-1 text-[10px] text-muted">Suggested tags are based on your caption. Choose tags that genuinely fit your post.</p></div><select className="input !min-h-[32px] !w-auto !py-1 text-[10px]" value={hashtagCategory} onChange={e => setHashtagCategory(e.target.value)}><option>Auto</option><option>Anime</option><option>Gaming</option><option>Fashion</option><option>Business</option><option>Creator</option></select></div><div className="mt-3 flex flex-wrap gap-1.5">{(hashtagCategory === "Anime" ? ["#Anime", "#AnimeEdit", "#AnimeCommunity", "#AMV", "#Otaku"] : hashtagCategory === "Gaming" ? ["#Gaming", "#Gamer", "#Gameplay", "#Esports", "#GamingCommunity"] : hashtagCategory === "Fashion" ? ["#Fashion", "#StyleInspo", "#OOTD", "#Streetwear"] : hashtagCategory === "Business" ? ["#SmallBusiness", "#Entrepreneur", "#BusinessTips", "#BrandBuilding"] : hashtagCategory === "Creator" ? ["#ContentCreator", "#CreatorCommunity", "#NewPost", "#SupportCreators"] : hashtagSuggestions).map(tag => <button type="button" key={tag} onClick={() => addHashtag(tag)} className="rounded-full bg-[var(--surface-alt)] px-2.5 py-1.5 text-[10px] font-semibold text-brand hover:bg-[var(--soft)]">{tag} <Plus size={10} className="inline"/></button>)}</div><form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); if (customHashtag.trim()) { addHashtag(customHashtag.trim().replace(/^#+/, "")); setCustomHashtag(""); } }}><input className="input !min-h-[36px] text-[11px]" value={customHashtag} onChange={e => setCustomHashtag(e.target.value)} placeholder="Add your own hashtag"/><button className="btn btn-outline btn-sm" type="submit" disabled={!customHashtag.trim()}>Add</button></form></div></div>
    <div className="panel p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-[15px] font-extrabold">Media attachments</h2><p className="mt-1 text-[11px] text-muted">Upload new files or reuse originals already stored in your library.</p></div><div className="flex flex-wrap items-center gap-3"><button type="button" onClick={openLibrary} className="btn btn-outline btn-sm"><ImagePlus size={14}/> Choose from Media Library</button><Link href="/app/library" className="text-link">View library <ArrowRight size={14}/></Link></div></div><input ref={inputRef} type="file" accept={postType === "image" ? "image/*" : postType === "video" ? "video/*" : "image/*,video/*"} multiple={postType !== "video"} className="hidden" aria-label="Choose image or video files" onChange={(e: ChangeEvent<HTMLInputElement>) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}/><div className={`dropzone mt-4 ${dragging ? "dragging" : ""}`} role="button" tabIndex={0} onClick={() => inputRef.current?.click()} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") inputRef.current?.click(); }} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e: DragEvent) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}><span className="grid h-9 w-9 place-items-center rounded-lg bg-surface text-brand"><CloudUpload size={20}/></span><b className="text-[12px]">Drop files here, or browse</b><span className="text-[10px] text-muted">{postType === "image" ? "Images only" : postType === "video" ? "Video only · choose a cover frame below" : "Text-only post"}</span></div>{media.length > 0 && <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">{media.map(item => <div key={item.id} className="group relative overflow-hidden rounded-lg border border-border"><div className="h-[95px] bg-[var(--surface-alt)]">{item.kind === "image" ? <img src={item.url} alt={item.name} className="h-full w-full object-cover"/> : <video src={item.url} poster={videoCover || undefined} className="h-full w-full object-cover" muted/>}</div><div className="truncate px-2 py-1.5 text-[9px] text-muted">{item.name}</div><button type="button" aria-label={`Remove ${item.name}`} onClick={() => removeMedia(item.id)} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-md bg-[#153e35]/80 text-white"><X size={13}/></button></div>)}</div>}{postType === "video" && media.some(item => item.kind === "video") && <div className="mt-4 rounded-xl border border-border p-3"><div className="flex items-center justify-between gap-2"><div><h3 className="text-[12px] font-extrabold">Video cover / thumbnail</h3><p className="mt-1 text-[10px] text-muted">Choose the frame viewers see before playback.</p></div>{videoCover && <span className="text-[10px] font-bold text-brand">Selected</span>}</div><video key={media.find(item => item.kind === "video")?.id} src={media.find(item => item.kind === "video")?.url} controls playsInline className="mt-3 max-h-[260px] w-full rounded-lg bg-black" onSeeked={event => setCoverTime(event.currentTarget.currentTime)} onLoadedMetadata={event => { event.currentTarget.currentTime = 0; }}/><div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[10px] text-muted">Frame {coverTime.toFixed(1)}s</span><button type="button" className="btn btn-primary btn-sm" onClick={event => { const video = event.currentTarget.parentElement?.parentElement?.querySelector("video"); if (video) captureVideoCover(video); }}>Use this frame as cover</button><button type="button" className="btn btn-outline btn-sm" onClick={() => setVideoCover("")}>Reset cover</button></div>{videoCover && <img src={videoCover} alt="Selected video cover" className="mt-3 max-h-[180px] w-auto rounded-lg border border-border object-contain"/>}<p className="mt-2 text-[9px] leading-relaxed text-muted">This is a local cover preview. It must be uploaded as a separate image for platforms that require a thumbnail file.</p></div>}<div className="mt-4 flex items-start gap-2 rounded-lg bg-[var(--surface-alt)] px-3 py-2.5 text-[10px] leading-relaxed text-muted"><Info size={14} className="mt-0.5 shrink-0 text-brand"/><span><strong className="text-heading">Existing library files are reused directly.</strong> Choosing a stored file does not create another Cloudinary upload or duplicate.</span></div></div>
    <Modal open={libraryOpen} onClose={() => setLibraryOpen(false)} title="Choose from Media Library" description="Attach an existing original without uploading another copy." wide><div className="space-y-3"><input className="input" value={librarySearch} onChange={e => setLibrarySearch(e.target.value)} placeholder="Search your saved images and videos…"/>{libraryLoading ? <p className="py-8 text-center text-[11px] text-muted">Loading your media…</p> : libraryAssets.filter(asset => (postType === "image" ? asset.resourceType === "image" : postType === "video" ? asset.resourceType === "video" : true) && asset.name.toLowerCase().includes(librarySearch.toLowerCase())).length ? <div className="grid max-h-[55vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3">{libraryAssets.filter(asset => (postType === "image" ? asset.resourceType === "image" : postType === "video" ? asset.resourceType === "video" : true) && asset.name.toLowerCase().includes(librarySearch.toLowerCase())).map(asset => <button key={asset.id} type="button" onClick={() => addLibraryAsset(asset)} className="overflow-hidden rounded-lg border border-border text-left hover:border-brand"><div className="h-28 bg-[var(--surface-alt)]">{asset.resourceType === "video" ? <video src={asset.secureUrl} muted playsInline preload="metadata" className="h-full w-full object-cover"/> : <img src={asset.secureUrl.replace("/upload/","/upload/f_auto,q_auto,w_400,c_limit/")} alt={asset.name} className="h-full w-full object-cover"/>}</div><div className="p-2"><p className="truncate text-[10px] font-bold">{asset.name}</p><p className="text-[9px] text-muted">{asset.resourceType} · {(asset.bytes/1048576).toFixed(1)} MB</p></div></button>)}</div> : <p className="py-8 text-center text-[11px] text-muted">No matching files found. Upload media to your library first.</p>}<div className="flex justify-end"><button type="button" className="btn btn-outline btn-sm" onClick={() => setLibraryOpen(false)}>Close</button></div></div></Modal>
  <VideoPreparationTools/>
    <div className="panel p-5 sm:p-6"><h2 className="text-[15px] font-extrabold">First comment <span className="text-[11px] font-normal text-muted">(optional)</span></h2><p className="mt-1 text-[11px] text-muted">Keep extra context or hashtags separate from your caption where supported.</p><textarea className="textarea mt-4" value={firstComment} onChange={e => setFirstComment(e.target.value)} placeholder="Add a little extra context for the comments..." aria-label="First comment"/><p className="mt-2 text-[10px] text-muted">Availability varies by platform and official API permissions.</p></div>
    <div className="panel p-5"><h2 className="text-[13px] font-extrabold">Destination checks</h2>{warnings.length ? <div className="mt-3 space-y-2">{warnings.map(w => <div key={w} className="flex items-start gap-2 rounded-lg bg-[#fcf3e6] p-2.5 text-[11px] text-[#9a642d]"><AlertCircle size={14} className="shrink-0"/>{w}</div>)}</div> : <div className="mt-3 flex items-center gap-2 rounded-lg bg-[var(--soft)] p-3 text-[11px] text-brand"><Check size={15}/> No format warnings for your current selection.</div>}<p className="mt-3 text-[10px] leading-relaxed text-muted">Format, duration, aspect ratio, size, resolution, and codec restrictions vary by platform and can change. Always review official requirements before live publishing.</p></div>
  </div><aside className="space-y-4 xl:sticky xl:top-[94px]"><div className="panel overflow-hidden"><div className="border-b border-border p-5"><div className="flex items-center justify-between"><h2 className="text-[14px] font-extrabold">Post preview</h2></div><p className="mt-1 text-[11px] text-muted">Platform-specific framing, caption and media preview.</p><div className="mt-4 flex gap-2 overflow-x-auto pb-1">{(selected.length ? selected : platforms).map(platform => <button type="button" key={platform} onClick={() => setPreview(platform)} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-[10px] font-bold ${preview === platform ? "bg-[var(--soft)] text-brand" : "text-muted hover:bg-[var(--surface-alt)]"}`}><PlatformIcon platform={platform} size={13}/>{platform}</button>)}</div></div><SocialPostPreview platform={preview} media={media} caption={activeCaption(preview)} title={title} firstComment={firstComment} /></div><div className="panel p-5"><h2 className="text-[13px] font-extrabold">Platform notes</h2><p className="mt-2 text-[11px] leading-relaxed text-muted">{platformRules[preview].note}</p><div className="mt-3 flex justify-between border-t border-border pt-3 text-[10px] text-muted"><span>Caption length</span><span className={activeCaption(preview).length > platformRules[preview].limit ? "font-bold text-red-500" : "font-bold text-heading"}>{activeCaption(preview).length} / {platformRules[preview].limit.toLocaleString()}</span></div></div><div className="panel p-5"><div className="flex items-center gap-2 text-[12px] font-bold"><ShieldCheck size={17} className="text-brand"/>Your work, your original</div><p className="mt-2 text-[11px] leading-relaxed text-muted">This preview keeps your files untouched in the browser. Live platforms may re-encode content after publishing.</p></div></aside></div>
  <div className="sticky bottom-0 z-20 -mx-[31px] mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-[var(--surface)] px-[31px] py-3 shadow-[0_-5px_18px_rgba(0,0,0,.03)] max-[1100px]:-mx-[23px] max-[1100px]:px-[23px] max-[640px]:-mx-[15px] max-[640px]:px-[15px]"><p className="text-[10px] text-muted">{localStatus || "Changes stay on this page until you leave."}</p><div className="flex flex-wrap gap-2"><button type="button" onClick={saveDraft} className="btn btn-outline btn-sm">Save draft</button><button type="button" className="btn btn-outline btn-sm" onClick={() => setScheduleOpen(true)}><CalendarClock size={14}/> Schedule</button><button type="button" className="btn btn-primary btn-sm" onClick={() => setPublishOpen(true)}><Send size={14}/> Publish now</button></div></div>
  <Modal open={scheduleOpen} onClose={() => setScheduleOpen(false)} title="Schedule your post" description="Choose a future date and time for your post."><form onSubmit={schedule} className="space-y-4"><div className="grid grid-cols-2 gap-3"><div className="field"><label htmlFor="schedule-date">Date</label><input id="schedule-date" type="date" className="input" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} min={new Date().toISOString().slice(0,10)} required/></div><div className="field"><label htmlFor="schedule-time">Time</label><input id="schedule-time" type="time" className="input" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)} required/></div></div><div className="rounded-lg border border-border bg-[var(--surface-alt)] p-3 text-[10px] leading-relaxed text-muted">This saves the post and its delivery time to your workspace queue. Automatic publishing still requires the background publishing service to be enabled.</div><div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => setScheduleOpen(false)}>Cancel</button><button type="submit" className="btn btn-primary">Preview schedule</button></div></form></Modal>
  <ConfirmDialog open={publishOpen} onClose={() => { if (!publishBusy) setPublishOpen(false); }} title="Publish to Instagram?" description="PostMax will upload your selected media and publish it to your confirmed Instagram account. For now, publish up to 10 JPEG images as a carousel, or one MP4 video, to Instagram only." confirmText={publishBusy ? "Publishing…" : "Publish now"} onConfirm={publishInstagram}/>
  {(publishBusy || publishNotice) && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-live="polite" aria-label="Publishing status"><div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl"><div className="flex items-start gap-3"><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${publishNotice === "success" ? "bg-[var(--soft)] text-brand" : publishNotice === "error" ? "bg-red-50 text-red-600" : "bg-[var(--soft)] text-brand"}`}>{publishNotice === "success" ? <Check size={22}/> : publishNotice === "error" ? <AlertCircle size={22}/> : <CloudUpload size={22}/>}</span><div className="min-w-0 flex-1"><h2 className="text-[16px] font-extrabold">{publishNotice === "success" ? "Your post is live!" : publishNotice === "error" ? "Post could not be published" : "Publishing your post…"}</h2><p className="mt-1 text-[12px] leading-relaxed text-muted">{publishNotice ? publishMessage : publishStep || "Please keep this page open while PostMax uploads and publishes your content."}</p></div></div>{publishBusy && <div className="mt-6"><div className="mb-2 flex items-center justify-between text-[10px] font-semibold"><span className="text-muted">{publishStep}</span><span className="tabular-nums text-heading">{publishProgress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]"><div className="h-full rounded-full bg-brand transition-all duration-500" style={{width:`${publishProgress}%`}}/></div><p className="mt-3 text-[10px] text-muted">This can take a little while while Instagram processes your media. Please don&apos;t close or refresh this page.</p></div>}{!publishBusy && <div className="mt-6 flex justify-end"><button type="button" className="btn btn-primary" onClick={() => { setPublishNotice(null); setPublishMessage(""); setPublishProgress(0); setPublishStep(""); }}> {publishNotice === "success" ? "Done" : "Close"} </button></div>}</div></div>}
  </div>;
}
function HeartIcon() { return <span aria-hidden="true" className="text-[18px] leading-none">♡</span>; }
