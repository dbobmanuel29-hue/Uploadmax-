"use client";

import { Bookmark, Camera, Heart, MessageCircle, MoreHorizontal, Music2, Play, Search, Share2, ThumbsUp } from "lucide-react";
import type { Platform } from "@/lib/types";

type PreviewMedia = { id: string; url: string; kind: "image" | "video" };
type Props = { platform: Platform; media: PreviewMedia[]; caption: string; title: string; firstComment: string };

const platformHandle: Record<Platform, string> = {
  Instagram: "@youraccount",
  TikTok: "@youraccount",
  YouTube: "@yourchannel",
};

function Media({ media }: { media: PreviewMedia[] }) {
  const item = media[0];
  if (!item) return <div className="grid h-full min-h-[190px] place-items-center bg-[#171717] text-white/60"><div className="text-center"><Play className="mx-auto" size={25}/><span className="mt-2 block text-[10px]">Your media preview</span></div></div>;
  return item.kind === "image"
    ? <img src={item.url} alt="Selected post media" className="h-full w-full object-cover"/>
    : <video src={item.url} controls playsInline className="h-full w-full object-cover"/>;
}

export default function SocialPostPreview({ platform, media, caption, title }: Props) {
  const isShorts = platform === "YouTube";
  const isReels = platform === "Instagram";
  const isTikTok = platform === "TikTok";
  return <div className="rounded-xl bg-[var(--surface-alt)] p-3 sm:p-5">
    <div className="mb-3 flex items-center justify-between"><span className="text-[10px] font-bold text-muted">LIVE {platform} PREVIEW</span><span className="text-[9px] text-muted">Illustrative UI · not an exact app screenshot</span></div>
    <div className="relative mx-auto aspect-[9/19] w-full max-w-[290px] overflow-hidden rounded-[30px] border-[7px] border-[#343434] bg-black p-[5px] shadow-xl">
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
    </div>
  </div>;
}
