"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { FileText, Save, RefreshCw } from "lucide-react";

const pages = [
  ["about","About"],["features","Features"],["pricing","Pricing"],["help","Help centre"],
  ["faq","FAQ"],["privacy","Privacy"],["terms","Terms"],["cookies","Cookies"],["status","Status"]
] as const;
type PageSlug = typeof pages[number][0];
type Fields = { eyebrow:string; title:string; description:string; seoTitle:string; seoDescription:string };
const empty:Fields={eyebrow:"",title:"",description:"",seoTitle:"",seoDescription:""};

export default function WebsiteManager(){
 const [token,setToken]=useState("");
 const [slug,setSlug]=useState<PageSlug>("about");
 const [all,setAll]=useState<Record<string,Partial<Fields>>>({});
 const [fields,setFields]=useState<Fields>(empty);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 useEffect(()=>onAuthStateChanged(getFirebaseAuth(),async user=>{if(user)setToken(await user.getIdToken());}),[]);
 useEffect(()=>{let active=true;setLoading(true);fetch("/api/site-pages",{cache:"no-store"}).then(r=>r.json()).then(data=>{if(!active)return;setAll(data.pages||{});setLoading(false);}).catch(()=>{if(active){setError("Could not load website pages.");setLoading(false);}});return()=>{active=false;}},[]);
 useEffect(()=>setFields({...empty,...all[slug]}),[slug,all]);
 async function save(){setSaving(true);setError("");setMessage("");try{const response=await fetch("/api/site-pages",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({slug,...fields})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save page.");setAll(old=>({...old,[slug]:{...fields}}));setMessage("Page content saved. The public page will use these changes.");}catch(e){setError(e instanceof Error?e.message:"Save failed.");}finally{setSaving(false);}}
 return <section className="rounded-2xl border border-[#e0e9e3] bg-white p-5 shadow-sm sm:p-7">
  <div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eaf1e8] text-[#153f37]"><FileText size={20}/></span><div><h2 className="text-lg font-extrabold">Website page editor</h2><p className="mt-1 text-[11px] text-muted">Manage the main heading, description and search preview for each public page.</p></div></div>
  <label className="mt-6 block text-[11px] font-bold">Choose a page<select value={slug} onChange={e=>setSlug(e.target.value as PageSlug)} className="input mt-2 w-full max-w-md">{pages.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  {loading?<p className="py-8 text-sm text-muted">Loading page settings…</p>:<div className="mt-5 grid gap-4 md:grid-cols-2">
   <label className="text-[11px] font-semibold">Eyebrow / small label<input className="input mt-2 w-full" maxLength={180} value={fields.eyebrow} onChange={e=>setFields(v=>({...v,eyebrow:e.target.value}))} placeholder="OUR STORY"/></label>
   <label className="text-[11px] font-semibold">Main page heading<input className="input mt-2 w-full" maxLength={180} value={fields.title} onChange={e=>setFields(v=>({...v,title:e.target.value}))} placeholder="Your page heading"/></label>
   <label className="text-[11px] font-semibold md:col-span-2">Page description<textarea className="input mt-2 w-full resize-y" rows={4} maxLength={500} value={fields.description} onChange={e=>setFields(v=>({...v,description:e.target.value}))} placeholder="Short introduction shown below the heading."/></label>
   <label className="text-[11px] font-semibold">SEO title<input className="input mt-2 w-full" maxLength={180} value={fields.seoTitle} onChange={e=>setFields(v=>({...v,seoTitle:e.target.value}))} placeholder="Browser and search title"/></label>
   <label className="text-[11px] font-semibold">SEO description<textarea className="input mt-2 w-full resize-y" rows={3} maxLength={500} value={fields.seoDescription} onChange={e=>setFields(v=>({...v,seoDescription:e.target.value}))} placeholder="Search engine description"/></label>
  </div>}
  {error&&<p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}{message&&<p className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{message}</p>}
  <div className="mt-5 flex flex-wrap items-center gap-3"><button disabled={saving||loading||!token} onClick={()=>void save()} className="btn btn-primary">{saving?<RefreshCw size={14} className="animate-spin"/>:<Save size={14}/>} {saving?"Saving…":"Save page changes"}</button><span className="text-[10px] text-muted">Blank fields keep the original PostMax wording.</span></div>
 </section>;
}
