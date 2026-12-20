"use client";

import { AtSign, Bookmark, Camera, Heart, MessageCircle, MoreHorizontal, Music2, Play, Search, Send, Share2, ThumbsUp, UserPlus, Video as VideoIcon } from "lucide-react";
import type { Platform } from "@/lib/types";

type PreviewMedia = { id: string; url: string; kind: "image" | "video" };
type Props = { platform: Platform; media: PreviewMedia[]; caption: string; title: string; firstComment: string };

const platformHandle: Record<Platform, string> = {
  Instagram: "@youraccount", TikTok: "@youraccount", Facebook: "Your Page",
  WhatsApp: "Your Status", YouTube: "@yourchannel", LinkedIn: "Your name",
  X: "@youraccount",
};

function Media({ media, className = "" }: { media: PreviewMedia[]; className?: string }) {
  const item = media[0];
  if (!item) return <div className={`grid h-full min-h-[190px] place-items-center bg-[#171717] text-white/60 ${className}`}><div className="text-center"><Play className="mx-auto" size={25}/><span className="mt-2 block text-[10px]">Your media preview</span></div></div>;
  return item.kind === "image"
    ? <img src={item.url} alt="Selected post media" className={`h-full w-full object-cover ${className}`}/>
    : <video src={item.url} controls playsInline className={`h-full w-full object-cover ${className}`}/>;
}

function VerticalVideo({ platform, media, caption, title }: Props) {
  const isShorts = platform === "YouTube";
  const isReels = platform === "Instagram";
  const isTikTok = platform === "TikTok";
  return <div className="relative mx-auto aspect-[9/19] w-full max-w-[290px] overflow-hidden rounded-[30px] border-[7px] border-[#343434] bg-black p-[5px] shadow-xl">
    <div className="relative h-full overflow-hidden rounded-[23px] bg-black text-white">
      <div className="absolute inset-x-0 top-0 z-20 flex h-[22%] items-start justify-between px-4 pt-8">
        {isTikTok ? <div className="mx-auto flex gap-5 text-[11px] font-extrabold"><span className="text-white/55">Following</span><span className="border-b-2 border-white pb-1">For You</span></div> : isShorts ? <><b className="text-[13px]">Shorts</b><div className="flex gap-4"><Search size={17}/><MoreHorizontal size={17}/></div></> : <><b className="text-[15px]">Reels</b><Camera size={17}/></>}
      </div>
      <div className="absolute inset-x-0 top-[27%] h-[49%] overflow-hidden bg-[#161616]"><Media media={media}/></div>
      <div className="absolute right-2 top-[48%] z-20 flex flex-col items-center gap-4 text-white drop-shadow">
        <div className="grid h-8 w-8 place-items-center rounded-full border border-white/60 bg-[#13243a] text-[8px] font-black">SCOT</div>
        {isShorts ? <><div className="text-center"><ThumbsUp size={23}/><b className="mt-1 block text-[9px]">40K</b></div><div className="text-center"><MessageCircle size={23}/><b className="mt-1 block text-[9px]">245</b></div><div className="text-center"><Share2 size={23}/><b className="mt-1 block text-[9px]">Share</b></div></> : <><div className="text-center"><Heart size={25}/><b className="mt-1 block text-[9px]">4.0K</b></div><div className="text-center"><MessageCircle size={25}/><b className="mt-1 block text-[9px]">188</b></div>{!isReels && <div className="text-center"><Bookmark size={24}/><b className="mt-1 block text-[9px]">24</b></div>}<div className="text-center"><Share2 size={24}/><b className="mt-1 block text-[9px]">62</b></div></>}
      </div>
      <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black via-black/85 to-transparent px-3 pb-4 pt-10">
        {isShorts ? <><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full border border-white/40 text-[8px]">SC</span><b className="text-[10px]">@scott</b><span className="rounded-full bg-white px-2 py-1 text-[8px] font-bold text-black">Subscribe</span></div><b className="mt-2 block line-clamp-2 text-[10px]">{title || "Your video title goes here..."}</b></> : <><b className="block text-[11px]">{platformHandle[platform]}</b><p className="mt-2 line-clamp-2 text-[10px] text-white/80">{caption || "Enter your main caption here..."}</p><p className="mt-2 flex items-center gap-1 text-[9px] font-semibold"><Music2 size={11}/> original sound - {platformHandle[platform].replace("@","")}</p></>}
      </div>
      {isTikTok && <div className="absolute bottom-2 right-3 z-30 grid h-8 w-8 place-items-center rounded-full border border-white/40 bg-[#17223c] text-[7px] font-black">SCOT</div>}
    </div>
  </div>;
}

function FeedPreview({ platform, media, caption, title, firstComment }: Props) {
  if (platform === "Facebook") return <div className="mx-auto w-full max-w-[330px] overflow-hidden rounded-[22px] border border-[#d7dce3] bg-white text-[#182230] shadow-lg">
    <div className="flex items-center gap-2 p-3"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#1877f2] text-xs font-black text-white">P</div><div className="min-w-0 flex-1"><b className="block text-[11px]">Your Page</b><span className="text-[9px] text-[#687386]">Sponsored · Just now · 🌐</span></div><MoreHorizontal size={17}/></div>
    <p className="whitespace-pre-wrap px-3 pb-3 text-[11px] leading-relaxed">{caption || "Your post caption will appear here."}</p>
    <div className="max-h-[360px] overflow-hidden bg-[#f0f2f5]"><Media media={media}/></div>
    <div className="flex items-center justify-between border-b border-[#e4e6eb] px-3 py-2 text-[9px] text-[#687386]"><span>👍 ❤️  1.2K</span><span>86 comments · 24 shares</span></div>
    <div className="grid grid-cols-3 py-2 text-center text-[10px] font-semibold text-[#596579]"><span>Like</span><span>Comment</span><span>Share</span></div>
  </div>;
  if (platform === "LinkedIn") return <div className="mx-auto w-full max-w-[330px] overflow-hidden rounded-[18px] border border-[#d9dee5] bg-white text-[#17212b] shadow-lg">
    <div className="flex items-center gap-2 p-3"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#d9e8f4] text-[11px] font-bold">YN</div><div className="min-w-0 flex-1"><b className="block text-[11px]">Your name</b><span className="block truncate text-[9px] text-[#687786]">Creator · 1st · 1m</span></div><UserPlus size={16} className="text-[#0a66c2]"/></div>
    <p className="whitespace-pre-wrap px-3 pb-3 text-[11px] leading-relaxed">{caption || "Share an update with your professional network..."}</p>
    <div className="max-h-[340px] overflow-hidden bg-[#edf2f7]"><Media media={media}/></div>
    <div className="flex items-center justify-between border-b border-[#e2e7ec] px-3 py-2 text-[9px] text-[#647484]">👍 84 · 12 comments</div>
    <div className="grid grid-cols-4 py-3 text-center text-[9px] font-semibold text-[#52606d]"><span>Like</span><span>Comment</span><span>Repost</span><span>Send</span></div>
  </div>;
  if (platform === "X") return <div className="mx-auto w-full max-w-[330px] rounded-[20px] border border-[#2f3336] bg-black p-4 text-white shadow-lg">
    <div className="flex items-center gap-2"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#152a43] text-[9px] font-black">SC</div><div className="min-w-0 flex-1"><b className="block text-[11px]">Your name</b><span className="text-[9px] text-[#71767b]">@youraccount · now</span></div><MoreHorizontal size={17}/></div>
    <p className="mt-3 whitespace-pre-wrap break-words text-[12px] leading-relaxed">{caption || "What's happening?"}</p>
    {media.length > 0 && <div className="mt-3 max-h-[330px] overflow-hidden rounded-2xl border border-[#2f3336]"><Media media={media}/></div>}
    <div className="mt-4 flex justify-between px-1 text-[#71767b]"><MessageCircle size={15}/><Share2 size={15}/><Heart size={15}/><Bookmark size={15}/></div>
    {firstComment && <p className="mt-3 border-t border-[#2f3336] pt-2 text-[9px] text-[#9aa1a8]">Reply: {firstComment}</p>}
  </div>;
  return <div className="mx-auto w-full max-w-[310px] overflow-hidden rounded-[28px] border-[7px] border-[#333] bg-[#f4f1eb] p-2 shadow-xl">
    <div className="rounded-[20px] bg-[#efe9df] p-3 text-[#26352d]">
      <div className="mb-3 flex items-center gap-2 border-b border-[#d9d1c6] pb-2"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#25d366] text-xs font-bold text-white">W</span><b className="text-[11px]">WhatsApp</b><span className="ml-auto text-[9px] text-[#68766e]">Status</span></div>
      <div className="relative aspect-[9/15] overflow-hidden rounded-xl bg-black"><Media media={media}/><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 text-[10px] text-white">{caption || "Your status caption..."}</div></div>
      <div className="mt-2 flex items-center justify-between text-[9px] text-[#66736a]"><span>Your status · just now</span><span>↗ Reply</span></div>
    </div>
  </div>;
}

export default function SocialPostPreview(props: Props) {
  const { platform } = props;
  return <div className="rounded-xl bg-[var(--surface-alt)] p-3 sm:p-5">
    <div className="mb-3 flex items-center justify-between"><span className="text-[10px] font-bold text-muted">LIVE {platform} PREVIEW</span><span className="text-[9px] text-muted">Illustrative UI · not an exact app screenshot</span></div>
    {["TikTok", "Instagram", "YouTube"].includes(platform) ? <VerticalVideo {...props}/> : <FeedPreview {...props}/>}
  </div>;
}
