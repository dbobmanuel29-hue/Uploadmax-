"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { FileText, Save, RefreshCw, Plus, Trash2, ChevronUp, ChevronDown } from "lucide-react";

const pages = [["about","About"],["features","Features"],["pricing","Pricing"],["help","Help centre"],["faq","FAQ"],["privacy","Privacy"],["terms","Terms"],["cookies","Cookies"],["status","Status"]] as const;
type PageSlug = typeof pages[number][0];
type SectionType = "text"|"feature"|"image"|"cta";
type Section = {id:string;type:SectionType;title:string;body:string;imageUrl:string;buttonLabel:string;buttonUrl:string};
type Fields = {eyebrow:string;title:string;description:string;seoTitle:string;seoDescription:string;sections:Section[]};
const empty:Fields={eyebrow:"",title:"",description:"",seoTitle:"",seoDescription:"",sections:[]};
const newSection=(type:SectionType):Section=>({id:"section-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),type,title:"New section",body:"Write your section content here.",imageUrl:"",buttonLabel:"",buttonUrl:""});

export default function WebsiteManager(){
 const [token,setToken]=useState(""),[slug,setSlug]=useState<PageSlug>("about");
 const [all,setAll]=useState<Record<string,Partial<Fields>>>({}),[fields,setFields]=useState<Fields>(empty);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 useEffect(()=>onAuthStateChanged(getFirebaseAuth(),async user=>{if(user)setToken(await user.getIdToken());}),[]);
 useEffect(()=>{let active=true;fetch("/api/site-pages",{cache:"no-store"}).then(r=>r.json()).then(data=>{if(active){setAll(data.pages||{});setLoading(false);}}).catch(()=>{if(active){setError("Could not load website pages.");setLoading(false);}});return()=>{active=false;}},[]);
 useEffect(()=>setFields({...empty,...all[slug],sections:Array.isArray(all[slug]?.sections)?all[slug]!.sections as Section[]:[]}),[slug,all]);
 const updateSection=(index:number,key:keyof Section,value:string)=>setFields(v=>({...v,sections:v.sections.map((s,i)=>i===index?{...s,[key]:value}:s)}));
 const moveSection=(index:number,direction:number)=>setFields(v=>{const next=[...v.sections];const target=index+direction;if(target<0||target>=next.length)return v;[next[index],next[target]]=[next[target],next[index]];return {...v,sections:next};});
 async function save(){setSaving(true);setError("");setMessage("");try{const response=await fetch("/api/site-pages",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({slug,...fields})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save page.");setAll(old=>({...old,[slug]:{...fields}}));setMessage("Page content and section order saved.");}catch(e){setError(e instanceof Error?e.message:"Save failed.");}finally{setSaving(false);}}
 const input="input mt-2 w-full";
 return <section className="rounded-2xl border border-[#e0e9e3] bg-white p-5 shadow-sm sm:p-7">
  <div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eaf1e8] text-[#153f37]"><FileText size={20}/></span><div><h2 className="text-lg font-extrabold">Website visual editor</h2><p className="mt-1 text-[11px] text-muted">Edit page copy and build extra sections without touching code.</p></div></div>
  <label className="mt-6 block text-[11px] font-bold">Choose a page<select value={slug} onChange={e=>setSlug(e.target.value as PageSlug)} className={input+" max-w-md"}>{pages.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  {loading?<p className="py-8 text-sm text-muted">Loading page settings…</p>:<>
   <div className="mt-5 grid gap-4 md:grid-cols-2">
    <label className="text-[11px] font-semibold">Small label<input className={input} maxLength={180} value={fields.eyebrow} onChange={e=>setFields(v=>({...v,eyebrow:e.target.value}))}/></label>
    <label className="text-[11px] font-semibold">Main heading<input className={input} maxLength={180} value={fields.title} onChange={e=>setFields(v=>({...v,title:e.target.value}))}/></label>
    <label className="text-[11px] font-semibold md:col-span-2">Page description<textarea className={input+" resize-y"} rows={3} maxLength={500} value={fields.description} onChange={e=>setFields(v=>({...v,description:e.target.value}))}/></label>
    <label className="text-[11px] font-semibold">SEO title<input className={input} maxLength={180} value={fields.seoTitle} onChange={e=>setFields(v=>({...v,seoTitle:e.target.value}))}/></label>
    <label className="text-[11px] font-semibold">SEO description<textarea className={input+" resize-y"} rows={2} maxLength={500} value={fields.seoDescription} onChange={e=>setFields(v=>({...v,seoDescription:e.target.value}))}/></label>
   </div>
   <div className="mt-8 border-t border-border pt-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-extrabold">Page sections ({fields.sections.length}/20)</h3><p className="mt-1 text-[10px] text-muted">Add content blocks, images and call-to-action buttons. Use arrows to change their order.</p></div><select aria-label="Add section type" className="input w-auto" value="" onChange={e=>{if(e.target.value)setFields(v=>({...v,sections:[...v.sections,newSection(e.target.value as SectionType)]}));}}><option value="">＋ Add section…</option><option value="text">Text section</option><option value="feature">Feature / highlight</option><option value="image">Image with text</option><option value="cta">Call to action</option></select></div>
   <div className="mt-4 space-y-3">{fields.sections.map((section,index)=><article key={section.id} className="rounded-xl border border-[#e0e9e3] bg-[#fbfcfa] p-4"><div className="flex items-center justify-between gap-3"><div><span className="text-[9px] font-bold uppercase tracking-wider text-brand">Section {index+1}</span><span className="ml-2 rounded bg-[#eaf1e8] px-2 py-1 text-[9px] font-bold">{section.type}</span></div><div className="flex gap-1"><button type="button" title="Move up" disabled={index===0} onClick={()=>moveSection(index,-1)} className="btn btn-outline !p-2"><ChevronUp size={14}/></button><button type="button" title="Move down" disabled={index===fields.sections.length-1} onClick={()=>moveSection(index,1)} className="btn btn-outline !p-2"><ChevronDown size={14}/></button><button type="button" title="Remove section" onClick={()=>setFields(v=>({...v,sections:v.sections.filter((_,i)=>i!==index)}))} className="btn btn-outline !p-2 text-red-600"><Trash2 size={14}/></button></div></div>
   <div className="mt-3 grid gap-3 md:grid-cols-2"><label className="text-[10px] font-semibold">Section heading<input className={input} maxLength={180} value={section.title} onChange={e=>updateSection(index,"title",e.target.value)}/></label><label className="text-[10px] font-semibold md:col-span-2">Section text<textarea className={input+" resize-y"} rows={3} maxLength={1200} value={section.body} onChange={e=>updateSection(index,"body",e.target.value)}/></label>{(section.type==="image")&&<label className="text-[10px] font-semibold md:col-span-2">Image URL (HTTPS)<input className={input} maxLength={1000} value={section.imageUrl} onChange={e=>updateSection(index,"imageUrl",e.target.value)} placeholder="https://…"/></label>}{section.type==="cta"&&<><label className="text-[10px] font-semibold">Button label<input className={input} maxLength={80} value={section.buttonLabel} onChange={e=>updateSection(index,"buttonLabel",e.target.value)}/></label><label className="text-[10px] font-semibold">Button link<input className={input} maxLength={500} value={section.buttonUrl} onChange={e=>updateSection(index,"buttonUrl",e.target.value)} placeholder="/features or https://…"/></label></>}</div></article>)}</div>
   </div>
  </>}
  {error&&<p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}{message&&<p className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{message}</p>}
  <div className="mt-5 flex flex-wrap items-center gap-3"><button disabled={saving||loading||!token} onClick={()=>void save()} className="btn btn-primary">{saving?<RefreshCw size={14} className="animate-spin"/>:<Save size={14}/>} {saving?"Saving…":"Save page changes"}</button><span className="text-[10px] text-muted">Sections are limited to 20 per page.</span></div>
 </section>;
}
