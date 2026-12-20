"use client";

import { useEffect, useRef, useState } from "react";
import { Download, LoaderCircle, ShieldCheck, Video, WandSparkles, X } from "lucide-react";

type CompressBaseApi = {
  patchVideo: (file: File, options: { postingDevice: "editing-news" | "zilem"; assetsBaseURL: string; onStatus: (message: string) => void }) => Promise<Blob>;
  downscaleVideo: (file: File, options: { signal: AbortSignal; onStatus: (message: string) => void; onProgress: (fraction: number) => void }) => Promise<Blob>;
};
type BridgeWindow = Window & { PostMaxCompressBase?: CompressBaseApi };

export default function VideoPreparationTools() {
  const [mode, setMode] = useState<"quality" | "downscale">("quality");
  const [method, setMethod] = useState<"editing-news" | "zilem">("editing-news");
  const [file, setFile] = useState<File | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("");
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let script = document.querySelector<HTMLScriptElement>('script[data-postmax-compressbase="true"]');
    const onLoad = () => setReady(Boolean((window as BridgeWindow).PostMaxCompressBase));
    const onError = () => setError("CompressBase tools could not load. Check your connection and try again.");
    if ((window as BridgeWindow).PostMaxCompressBase) setReady(true);
    else {
      if (!script) {
        script = document.createElement("script");
        script.type = "module";
        script.src = "/compressbase-bridge.js";
        script.dataset.postmaxCompressbase = "true";
        document.body.appendChild(script);
      }
      script.addEventListener("load", onLoad);
      script.addEventListener("error", onError);
      return () => { script?.removeEventListener("load", onLoad); script?.removeEventListener("error", onError); };
    }
  }, []);

  useEffect(() => () => {
    controller.current?.abort();
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  function chooseFile(next: File | undefined) {
    if (!next) return;
    if (!next.type.startsWith("video/")) { setError("Choose a video file."); return; }
    if (mode === "quality" && next.type !== "video/mp4") { setError("Quality + FPS patch currently accepts MP4 videos only."); return; }
    setFile(next); setError(""); setStatus(""); setProgress(0);
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setDownloadUrl(""); setDownloadName("");
  }

  async function processVideo() {
    if (!file) { setError("Choose a video first."); return; }
    const api = (window as BridgeWindow).PostMaxCompressBase;
    if (!api) { setError("The video tools are still loading. Refresh the page or try again shortly."); return; }
    setBusy(true); setError(""); setStatus("Preparing your video…"); setProgress(0);
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setDownloadUrl(""); setDownloadName("");
    try {
      let output: Blob;
      if (mode === "quality") {
        output = await api.patchVideo(file, {
          postingDevice: method,
          assetsBaseURL: `${window.location.origin}/compressbase-assets`,
          onStatus: setStatus,
        });
      } else {
        const aborter = new AbortController();
        controller.current = aborter;
        output = await api.downscaleVideo(file, {
          signal: aborter.signal,
          onStatus: setStatus,
          onProgress: fraction => setProgress(Math.max(0, Math.min(95, fraction * 95))),
        });
        aborter.signal.throwIfAborted();
        setProgress(100);
      }
      const url = URL.createObjectURL(output);
      const stem = file.name.replace(/\.[^.]+$/, "");
      setDownloadName(mode === "quality" ? `${stem}_quality_fps.mp4` : `${stem}_1080p.mp4`);
      setDownloadUrl(url);
      setStatus("Ready. Download and review the processed copy.");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Video processing failed.";
      setError(message);
      setStatus(message);
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }

  function cancel() {
    controller.current?.abort();
    setStatus("Cancellation requested…");
  }

  return <section className="panel p-5 sm:p-6" aria-labelledby="video-prep-title">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--soft)] text-brand"><WandSparkles size={18}/></span><div><h2 id="video-prep-title" className="text-[15px] font-extrabold">Video preparation tools</h2><p className="mt-1 text-[11px] text-muted">Prepare a separate copy before uploading to your social platforms.</p></div></div></div>
      <span className="rounded-full bg-[var(--soft)] px-2.5 py-1 text-[10px] font-bold text-brand">On-device processing</span>
    </div>
    <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
      <button type="button" disabled={busy} onClick={() => { setMode("quality"); setFile(null); setStatus(""); setError(""); setDownloadUrl(""); }} className={`rounded-xl border p-3 text-left transition-colors ${mode === "quality" ? "border-[#7ca98a] bg-[var(--soft)]" : "border-border hover:bg-[var(--surface-alt)]"}`}>
        <span className="block text-[12px] font-extrabold">Quality + FPS method</span><span className="mt-1 block text-[10px] leading-relaxed text-muted">Apply the Editing News or Nova MP4 method.</span>
      </button>
      <button type="button" disabled={busy} onClick={() => { setMode("downscale"); setFile(null); setStatus(""); setError(""); setDownloadUrl(""); }} className={`rounded-xl border p-3 text-left transition-colors ${mode === "downscale" ? "border-[#7ca98a] bg-[var(--soft)]" : "border-border hover:bg-[var(--surface-alt)]"}`}>
        <span className="block text-[12px] font-extrabold">Downscale to 1080p</span><span className="mt-1 block text-[10px] leading-relaxed text-muted">Create a smaller MP4 copy from higher-resolution footage.</span>
      </button>
    </div>
    {mode === "quality" && <div className="field mt-4"><label htmlFor="postmax-video-method">Quality + FPS method</label><select id="postmax-video-method" className="select" value={method} onChange={e => setMethod(e.target.value as typeof method)} disabled={busy}><option value="editing-news">Editing News — Better (OBX)</option><option value="zilem">Nova — Beta (Patchbox)</option></select><p className="text-[10px] leading-relaxed text-muted">MP4 only. The Nova method is marked beta by CompressBase.</p></div>}
    <div className="mt-4 rounded-xl border border-dashed border-border bg-[var(--surface-alt)] p-4">
      <input ref={input} type="file" accept={mode === "quality" ? "video/mp4,.mp4" : "video/*"} className="hidden" onChange={e => chooseFile(e.target.files?.[0])}/>
      <div className="flex flex-wrap items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-surface text-brand"><Video size={20}/></span><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-bold">{file?.name || "No video selected"}</p><p className="text-[10px] text-muted">{file ? `${(file.size / 1048576).toFixed(1)} MB · Original file remains unchanged` : mode === "quality" ? "Choose an MP4 video" : "Choose a video up to 4K and 10 minutes"}</p></div><button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => input.current?.click()}>Choose video</button></div>
    </div>
    {mode === "downscale" && <div className="mt-3"><div className="h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]"><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress}%` }}/></div><p className="mt-1 text-right text-[10px] tabular-nums text-muted">{Math.round(progress)}%</p></div>}
    <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn btn-primary" onClick={processVideo} disabled={!file || busy || !ready}>{busy ? <><LoaderCircle size={15} className="animate-spin"/> Processing…</> : "Process video"}</button>{mode === "downscale" && <button type="button" className="btn btn-outline" onClick={cancel} disabled={!busy}><X size={14}/> Cancel</button>}{downloadUrl && <a className="btn btn-outline" href={downloadUrl} download={downloadName}><Download size={15}/> Download processed copy</a>}</div>
    <p className="mt-3 text-[11px] leading-relaxed text-muted" role="status">{error || status || (ready ? "Ready when you are. Processing runs in your browser; the video is not uploaded to CompressBase." : "Loading the CompressBase processing modules…")}</p>
    <div className="mt-4 flex items-start gap-2 rounded-lg border border-border p-3 text-[10px] leading-relaxed text-muted"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand"/><span><strong className="text-heading">Your original is never overwritten.</strong> These tools create a new downloadable copy. Downscaling re-encodes footage and can reduce visual quality; it is optional. Device memory, browser support and processing time vary. Keep your original master file.</span></div>
    <p className="mt-3 text-[10px] text-muted">Processing technology by <a className="font-bold text-brand underline" href="https://compressbase.com/" target="_blank" rel="noreferrer">CompressBase</a>. See its <a className="font-bold text-brand underline" href="https://compressbase.com/method-api" target="_blank" rel="noreferrer">Method API notes</a>.</p>
  </section>;
}
