"use client";

import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { CloudUpload, FileImage, FileVideo, Grid2X2, HardDrive, List, Play, Search, ShieldCheck, Upload, Trash2 } from "lucide-react";
import { Badge, EmptyState, Modal, PageHeading } from "@/components/ui";
import { useToast } from "@/components/providers";
import { getFirebaseAuth } from "@/lib/firebase/client";
import type { MediaAsset } from "@/lib/types";

type StoredAsset = { id: string; name: string; secureUrl: string; resourceType: "image" | "video"; bytes: number; format?: string; mime?: string; width?: number | null; height?: number | null; duration?: number | null; folder?: string; collection?: string; createdAt?: string | null };
type PublishedAsset = { id: string; caption: string; mediaUrls: string[]; mediaType: string; permalink: string | null; publishedAt: string | null };
const sizeLabel = (n: number) => n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
function previewUrl(url: string) { return url.replace("/upload/", "/upload/f_auto,q_auto,w_640,c_limit/"); }
function videoPosterUrl(url: string) { return url.replace("/video/upload/", "/video/upload/so_0,f_jpg,q_auto,w_640,c_fill/").replace(/\.(mp4|mov|webm|m4v|avi|mkv)(\?.*)?$/i, ".jpg$2"); }
function mapAsset(item: StoredAsset): MediaAsset {
  return { id: item.id, name: item.name, kind: item.resourceType, url: item.secureUrl, bytes: item.bytes, size: sizeLabel(item.bytes), format: item.format || "Unknown", mime: item.mime || "Unknown", dimensions: item.width && item.height ? item.width + " × " + item.height : "Not available", duration: item.duration ? Math.floor(item.duration / 60).toString().padStart(2, "0") + ":" + Math.floor(item.duration % 60).toString().padStart(2, "0") : undefined, folder: item.folder || "Unsorted", collection: item.collection || "Unsorted", added: item.createdAt ? new Date(item.createdAt).toLocaleString() : "Recently", status: "Original" };
}

export default function LibraryPage() {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [history, setHistory] = useState<{ name: string; status: string; time: string }[]>([]);
  const [publishedPosts, setPublishedPosts] = useState<PublishedAsset[]>([]);
  const [publishedLoading, setPublishedLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("All media");
  const [tab, setTab] = useState("Files");
  const [view, setView] = useState("grid");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<MediaAsset | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function loadLibrary(user = getFirebaseAuth().currentUser) {
      if (!user) { setAssets([]); setLoading(false); return; }
      setLoading(true);
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/media", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load your media.");
        setAssets((result.assets || []).map((item: StoredAsset) => mapAsset(item)));
        setSelectedIds([]);
      } catch (error) {
        toast("Media library unavailable", error instanceof Error ? error.message : "Please try again.", "error");
      } finally { setLoading(false); }
    }
    const stop = onAuthStateChanged(getFirebaseAuth(), user => { void loadLibrary(user); });
    const onWorkspaceChanged = () => { void loadLibrary(); };
    window.addEventListener("postmax:workspace-changed", onWorkspaceChanged);
    return () => { stop(); window.removeEventListener("postmax:workspace-changed", onWorkspaceChanged); };
  }, [toast]);

  async function loadPublishedPosts() {
    const user = getFirebaseAuth().currentUser;
    if (!user) return;
    setPublishedLoading(true);
    try {
      const token = await user.getIdToken();
      const profileResponse = await fetch("/api/profile", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const profile = await profileResponse.json().catch(() => ({}));
      if (!profileResponse.ok) throw new Error(profile.error || "Could not identify your active workspace.");
      const workspaceId = profile.profile?.defaultWorkspaceId;
      if (typeof workspaceId !== "string" || !workspaceId) throw new Error("No active workspace was found.");
      const response = await fetch("/api/social/instagram/published?workspaceId=" + encodeURIComponent(workspaceId), { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not load published Instagram media.");
      setPublishedPosts(result.posts || []);
    } catch (error) {
      toast("Published media unavailable", error instanceof Error ? error.message : "Please try again.", "error");
    } finally { setPublishedLoading(false); }
  }

  function uploadFile(file: File, token: string): Promise<any> {
    return new Promise(async (resolve, reject) => {
      try {
        const resourceType = file.type.startsWith("video/") ? "video" : "image";
        const authResponse = await fetch("/api/media/signature", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ resourceType, bytes: file.size }) });
        const signed = await authResponse.json();
        if (!authResponse.ok) throw new Error(signed.error || "Upload authorization failed.");
        const data = new FormData();
        data.append("file", file);
        data.append("api_key", signed.apiKey);
        data.append("timestamp", String(signed.timestamp));
        data.append("public_id", signed.publicId);
        data.append("overwrite", "false");
        data.append("signature", signed.signature);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", signed.uploadUrl);
        xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100)); };
        xhr.onerror = () => reject(new Error("Network error while uploading to Cloudinary."));
        xhr.onload = () => {
          let result: any;
          try { result = JSON.parse(xhr.responseText); } catch { reject(new Error("Cloudinary returned an invalid response.")); return; }
          if (xhr.status < 200 || xhr.status >= 300) { reject(new Error(result.error?.message || "Cloudinary upload failed.")); return; }
          resolve(result);
        };
        xhr.send(data);
      } catch (error) { reject(error); }
    });
  }

  async function addFiles(fileList: FileList | File[]) {
    if (uploading) return;
    const files = Array.from(fileList).filter(file => file.type.startsWith("image/") || file.type.startsWith("video/"));
    if (files.length !== fileList.length) toast("Some files skipped", "Only image and video uploads are supported.", "error");
    if (!files.length) return;
    const user = getFirebaseAuth().currentUser;
    if (!user) { toast("Sign in required", "Please sign in again before uploading.", "error"); return; }
    setUploading(true);
    let count = 0;
    const failures: string[] = [];
    try {
      const token = await user.getIdToken();
      for (const file of files) {
        setProgress(0);
        try {
          const uploaded = await uploadFile(file, token);
          const response = await fetch("/api/media", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
            body: JSON.stringify({ name: file.name, secureUrl: uploaded.secure_url, publicId: uploaded.public_id, resourceType: uploaded.resource_type, bytes: uploaded.bytes, format: uploaded.format, mime: file.type, width: uploaded.width, height: uploaded.height, duration: uploaded.duration, version: uploaded.version, signature: uploaded.signature })
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not save the media record.");
          setAssets(current => [mapAsset(result.asset), ...current]);
          setHistory(current => [{ name: file.name, status: "Uploaded", time: "Just now" }, ...current]);
          count++;
        } catch (error) {
          failures.push(file.name + ": " + (error instanceof Error ? error.message : "Upload failed"));
          setHistory(current => [{ name: file.name, status: "Failed", time: "Just now" }, ...current]);
        }
      }
      setTab("Files");
      if (count) toast("Originals uploaded", count + " file(s) saved without browser-side compression.", "success");
      if (failures.length) toast("Some uploads failed", failures.slice(0, 2).join(" · "), "error");
    } finally { setUploading(false); setProgress(0); }
  }


  function toggleSelected(id: string) {
    setSelectedIds(current => { if (current.includes(id)) return current.filter(item => item !== id); if (current.length >= 100) { toast("Selection limit", "Select up to 100 files per deletion.", "error"); return current; } return [...current, id]; });
  }

  async function deleteMedia(ids: string[]) {
    const targets = [...new Set(ids)].filter(id => assets.some(asset => asset.id === id));
    if (!targets.length || deleting) return;
    if (!window.confirm(`Permanently delete ${targets.length} selected file${targets.length === 1 ? "" : "s"} from PostMax and Cloudinary? This cannot be undone.`)) return;
    const user = getFirebaseAuth().currentUser;
    if (!user) { toast("Sign in required", "Please sign in again before deleting media.", "error"); return; }
    setDeleting(true);
    try {
      const response = await fetch("/api/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
        body: JSON.stringify({ ids: targets }),
      });
      const result = await response.json().catch(() => ({}));
      const deletedIds = Array.isArray(result.results) ? result.results.filter((item: { id?: string; ok?: boolean }) => item.ok && typeof item.id === "string").map((item: { id: string }) => item.id) : [];
      if (deletedIds.length) {
        setAssets(current => current.filter(asset => !deletedIds.includes(asset.id)));
        setSelectedIds(current => current.filter(id => !deletedIds.includes(id)));
        setDetail(current => current && deletedIds.includes(current.id) ? null : current);
      }
      const failed = Array.isArray(result.results) ? result.results.filter((item: { ok?: boolean }) => !item.ok) : [];
      if (deletedIds.length && !failed.length) toast("Media deleted", deletedIds.length + " file(s) permanently removed from Cloudinary.", "success");
      else if (deletedIds.length) toast("Partially deleted", deletedIds.length + " file(s) deleted; " + failed.length + " could not be deleted.", "error");
      else throw new Error(result.error || failed[0]?.error || "No files could be deleted.");
    } catch (error) {
      toast("Media deletion failed", error instanceof Error ? error.message : "Please try again.", "error");
    } finally { setDeleting(false); }
  }

  const visible = assets.filter(asset => (kind === "All media" || (kind === "Images" ? asset.kind === "image" : asset.kind === "video")) && (asset.name + " " + asset.format).toLowerCase().includes(search.toLowerCase()));

  return <div>
    <PageHeading eyebrow="CONTENT LIBRARY" title="Your media, beautifully organized" description="A private home for your original images and videos. Uploads go directly to Cloudinary without browser-side resizing or re-encoding." action={<button type="button" className="btn btn-primary" disabled={uploading} onClick={() => inputRef.current?.click()}><Upload size={15}/> Add media</button>}/>
    <input ref={inputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={event => { if (event.target.files) addFiles(event.target.files); event.target.value = ""; }}/>
    <div className="mt-5 grid gap-4 lg:grid-cols-[215px_minmax(0,1fr)]">
      <aside className="space-y-4">
        <div className="panel p-4"><div className="flex items-center gap-2"><HardDrive size={17} className="text-brand"/><b className="text-[12px]">Cloud storage</b></div><p className="mt-3 text-[10px] leading-relaxed text-muted">Your originals are stored in Cloudinary and indexed in your private PostMax account. No client-side compression or resizing is applied.</p><div className="mt-3 flex items-center gap-2 text-brand"><ShieldCheck size={14}/><span className="text-[10px] font-semibold">Private account library</span></div></div>
        <div className="panel p-4"><b className="text-[12px]">Library summary</b><div className="mt-3 flex justify-between text-[11px]"><span className="text-muted">Total files</span><b>{assets.length}</b></div><div className="mt-2 flex justify-between text-[11px]"><span className="text-muted">Images</span><b>{assets.filter(a => a.kind === "image").length}</b></div><div className="mt-2 flex justify-between text-[11px]"><span className="text-muted">Videos</span><b>{assets.filter(a => a.kind === "video").length}</b></div></div>
      </aside>
      <section className="panel min-w-0 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-4"><div className="tabs !border-0"><button type="button" className={tab === "Files" ? "active" : ""} onClick={() => setTab("Files")}>Files</button><button type="button" className={tab === "Published" ? "active" : ""} onClick={() => { setTab("Published"); void loadPublishedPosts(); }}>Published</button><button type="button" className={tab === "Upload history" ? "active" : ""} onClick={() => setTab("Upload history")}>Upload history</button></div><Badge tone="green">Original quality</Badge></div>
        {tab === "Files" ? <>
          <div className="mt-4 flex flex-wrap gap-2"><div className="input-icon-wrap min-w-[160px] flex-1"><Search size={15}/><input className="input" placeholder="Search your media..." value={search} onChange={event => setSearch(event.target.value)}/></div><select className="select !w-auto" value={kind} onChange={event => setKind(event.target.value)}><option>All media</option><option>Images</option><option>Videos</option></select><div className="segmented"><button type="button" className={view === "grid" ? "active" : ""} onClick={() => setView("grid")} aria-label="Grid view"><Grid2X2 size={15}/></button><button type="button" className={view === "list" ? "active" : ""} onClick={() => setView("list")} aria-label="List view"><List size={15}/></button></div></div>
          <div className={"dropzone mt-4 !min-h-[105px] " + (dragging ? "dragging" : "")} role="button" tabIndex={0} onClick={() => !uploading && inputRef.current?.click()} onKeyDown={event => { if (!uploading && (event.key === "Enter" || event.key === " ")) inputRef.current?.click(); }} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}><CloudUpload size={23} className="text-brand"/><span className="text-[11px] font-bold">{uploading ? "Uploading original files…" : "Drop original files here, or click to choose"}</span><span className="text-[10px] text-muted">{uploading ? progress + "% uploaded" : "Images and videos · No browser-side compression"}</span>{uploading && <div className="mt-1 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-[var(--surface-alt)]"><div className="h-full rounded-full bg-brand" style={{ width: progress + "%" }}/></div>}</div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] font-bold">{visible.length} files</span><div className="flex flex-wrap items-center gap-3"><span className="text-[10px] text-muted">Newest uploads first</span><button type="button" className="text-[10px] font-semibold text-brand" onClick={() => setSelectedIds(current => current.length === visible.length ? [] : visible.slice(0, 100).map(asset => asset.id))}>{visible.length > 0 && visible.every(asset => selectedIds.includes(asset.id)) ? "Clear selection" : "Select all"}</button></div></div>{selectedIds.length > 0 && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-[var(--surface-alt)] p-3"><span className="text-[11px] font-semibold">{selectedIds.length} selected</span><button type="button" className="btn btn-danger btn-sm" disabled={deleting} onClick={() => deleteMedia(selectedIds)}><Trash2 size={13}/>{deleting ? "Deleting…" : "Delete selected"}</button></div>}
          {loading ? <p className="py-12 text-center text-[11px] text-muted">Loading your private media…</p> : visible.length ? view === "grid" ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{visible.map(asset => <div key={asset.id} className="relative min-w-0"><button type="button" className="media-tile w-full text-left" onClick={() => setDetail(asset)}><div className="relative">{asset.kind === "video" ? <video src={asset.url} poster={videoPosterUrl(asset.url)} className="media-tile-image" muted playsInline preload="none"/> : <img src={previewUrl(asset.url)} alt={asset.name} className="media-tile-image" loading="lazy" decoding="async"/>}{asset.kind === "video" && <span className="absolute bottom-2 left-2 grid h-7 w-7 place-items-center rounded-full bg-black/65 text-white"><Play size={13} fill="currentColor"/></span>}</div><div className="px-2.5 py-2.5"><p className="truncate text-[10px] font-bold">{asset.name}</p><p className="mt-1 text-[9px] text-muted">{asset.format} · {asset.size}</p></div></button><label className="absolute right-2 top-2 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/70 bg-white/95 shadow"><input type="checkbox" aria-label={"Select " + asset.name} checked={selectedIds.includes(asset.id)} onChange={() => toggleSelected(asset.id)} className="h-4 w-4 accent-[var(--brand)]"/></label></div>)}</div> : <div className="data-table-wrap mt-4"><table className="data-table"><thead><tr><th>Select</th><th>File</th><th>Type</th><th>Size</th><th>Dimensions</th></tr></thead><tbody>{visible.map(asset => <tr key={asset.id}><td><input type="checkbox" aria-label={"Select " + asset.name} checked={selectedIds.includes(asset.id)} onChange={() => toggleSelected(asset.id)} className="h-4 w-4 accent-[var(--brand)]"/></td><td className="cursor-pointer font-bold" onClick={() => setDetail(asset)}>{asset.kind === "video" ? <FileVideo size={15} className="mr-2 inline"/> : <FileImage size={15} className="mr-2 inline" />}{asset.name}</td><td>{asset.format}</td><td>{asset.size}</td><td>{asset.dimensions}</td></tr>)}</tbody></table></div> : <EmptyState icon={FileImage} title="Your library is ready" description="Upload an original image or video and it will appear here, saved to your private media library." action={<button type="button" className="btn btn-primary" onClick={() => inputRef.current?.click()}><Upload size={14}/> Upload your first file</button>}/>}
        </> : tab === "Published" ? <div className="mt-4">
          {publishedLoading ? <p className="py-12 text-center text-[11px] text-muted">Loading posts published through Instagram…</p> : publishedPosts.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{publishedPosts.map(post => <article key={post.id} className="overflow-hidden rounded-xl border border-border bg-surface"><div className="aspect-square bg-[var(--surface-alt)]">{post.mediaUrls?.[0] ? post.mediaType === "video" ? <video src={post.mediaUrls[0]} controls playsInline preload="none" className="h-full w-full object-cover"/> : <img src={post.mediaUrls[0]} alt="" loading="lazy" className="h-full w-full object-cover"/> : <div className="grid h-full place-items-center text-[11px] text-muted">No media preview</div>}</div><div className="p-3"><p className="line-clamp-3 text-[10px] leading-relaxed">{post.caption || "Instagram post"}</p><p className="mt-2 text-[9px] text-muted">{post.publishedAt ? new Date(post.publishedAt).toLocaleString() : "Published on Instagram"}</p>{post.permalink && <a href={post.permalink} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[10px] font-semibold text-brand">View on Instagram ↗</a>}</div></article>)}</div> : <EmptyState icon={FileImage} title="No Instagram posts found" description="Connect a professional Instagram account and publish through PostMax. Existing recent posts are imported from Meta when the account is connected." action={<button type="button" className="btn btn-outline" onClick={() => loadPublishedPosts()}>Refresh published media</button>}/>}
        </div> : history.length ? <div className="mt-4">{history.map((item, index) => <div key={item.name + index} className="list-row"><CloudUpload size={18} className="text-brand"/><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-bold">{item.name}</p><p className="text-[10px] text-muted">{item.time}</p></div><Badge tone={item.status === "Failed" ? "red" : "green"}>{item.status}</Badge></div>)}</div> : <EmptyState icon={CloudUpload} title="No upload activity yet" description="Your upload results will appear here during this session."/>}
      </section>
    </div>
    <Modal open={!!detail} onClose={() => setDetail(null)} title="Original file details" description="This is the original asset stored in Cloudinary." wide>{detail && <div className="grid min-w-0 gap-5 md:grid-cols-[.9fr_1.1fr]"><div className="min-w-0 overflow-hidden rounded-lg bg-[var(--surface-alt)]">{detail.kind === "video" ? <video src={detail.url} poster={videoPosterUrl(detail.url)} controls playsInline preload="metadata" className="max-h-[360px] min-h-[220px] w-full object-contain"/> : <img src={detail.url} alt={detail.name} className="max-h-[360px] min-h-[220px] w-full object-contain" decoding="async"/>}</div><div className="min-w-0"><Badge tone="green">Original stored</Badge><h3 className="mt-3 break-all text-[15px] font-extrabold">{detail.name}</h3><button type="button" className="btn btn-danger btn-sm mt-3" disabled={deleting} onClick={() => deleteMedia([detail.id])}><Trash2 size={13}/>{deleting ? "Deleting…" : "Delete this file"}</button><div className="mt-4 space-y-2 text-[11px]">{[["Format", detail.format], ["MIME type", detail.mime], ["File size", detail.size], ["Dimensions", detail.dimensions], ["Duration", detail.duration || "Not applicable"], ["Folder", detail.folder], ["Added", detail.added]].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-border py-2"><span className="text-muted">{label}</span><b>{value}</b></div>)}</div><p className="mt-4 rounded-lg bg-[var(--soft)] p-3 text-[10px] leading-relaxed text-brand"><ShieldCheck size={15} className="mb-1"/>Uploaded directly from the source file. PostMax does not apply client-side resizing or re-encoding.</p></div></div>}</Modal>
  </div>;
}
