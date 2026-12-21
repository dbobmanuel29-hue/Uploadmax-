import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const defaults = { brand:"#153f37", brandHover:"#205549", background:"#f9faf7", surface:"#ffffff", text:"#152c29", muted:"#70807a", logoText:"PostMax", footerText:"A better way to bring your social presence together. Made for the ideas worth sharing.", navLinks:[{label:"Home",href:"/"},{label:"Features",href:"/features"},{label:"Pricing",href:"/pricing"},{label:"About",href:"/about"},{label:"Help",href:"/help"}], footerLinks:[{group:"Product",label:"Features",href:"/features"},{group:"Product",label:"Pricing",href:"/pricing"},{group:"Product",label:"Status",href:"/status"},{group:"Company",label:"About",href:"/about"},{group:"Company",label:"Help centre",href:"/help"},{group:"Company",label:"FAQ",href:"/faq"},{group:"Legal",label:"Privacy policy",href:"/privacy"},{group:"Legal",label:"Terms of service",href:"/terms"},{group:"Legal",label:"Cookie policy",href:"/cookies"}] };
const colorFields = ["brand","brandHover","background","surface","text","muted"] as const;
const textFields = ["logoText","footerText"] as const;
const linkFields = ["navLinks","footerLinks"] as const;
const validHref = (value: unknown) => typeof value === "string" && value.length <= 500 && (value.startsWith("/") && !value.startsWith("//") || /^https:\/\//i.test(value));
function cleanLinks(value: unknown, groups: boolean) {
  if (!Array.isArray(value) || value.length > (groups ? 18 : 8)) return null;
  const result: Array<{label:string;href:string;group?:string}> = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const link = item as Record<string,unknown>;
    if (typeof link.label !== "string" || !link.label.trim() || link.label.length > 50 || !validHref(link.href)) return null;
    if (groups && !["Product","Company","Legal","More"].includes(String(link.group))) return null;
    result.push({label:link.label.trim(),href:String(link.href),...(groups?{group:String(link.group)}:{})});
  }
  return result;
}
const validColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);

export async function GET() {
  if (!isFirebaseAdminConfigured()) return Response.json({ settings: defaults });
  try {
    const snapshot = await getAdminDb().collection("siteSettings").doc("design").get();
    const data = snapshot.data() || {};
    const settings: Record<string,string> = { ...defaults };
    for (const field of colorFields) if (validColor(data[field])) settings[field] = data[field] as string;
    for (const field of textFields) if (typeof data[field] === "string") settings[field] = (data[field] as string).slice(0, field === "logoText" ? 32 : 240);
    for (const field of linkFields) { const links = cleanLinks(data[field], field === "footerLinks"); if (links) (settings as Record<string,unknown>)[field] = links; }
    return Response.json({ settings }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ settings: defaults }); }
}

export async function PATCH(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await request.json();
    const updates: Record<string,string|Date> = {};
    for (const field of colorFields) {
      if (body[field] === undefined) continue;
      if (!validColor(body[field])) return Response.json({ error: field + " must be a six-digit hex colour." }, { status: 400 });
      updates[field] = body[field];
    }
    for (const field of textFields) {
      if (body[field] === undefined) continue;
      const max = field === "logoText" ? 32 : 240;
      if (typeof body[field] !== "string" || body[field].length > max) return Response.json({ error: field + " must be text within " + max + " characters." }, { status: 400 });
      updates[field] = body[field].trim();
    }
    for (const field of linkFields) {
      if (body[field] === undefined) continue;
      const links = cleanLinks(body[field], field === "footerLinks");
      if (!links) return Response.json({ error: field + " contains an invalid link or too many entries." }, { status: 400 });
      (updates as Record<string,unknown>)[field] = links;
    }
    if (!Object.keys(updates).length) return Response.json({ error: "No design settings were provided." }, { status: 400 });
    updates.updatedAt = new Date();
    updates.updatedBy = admin.uid;
    await getAdminDb().collection("siteSettings").doc("design").set(updates,{merge:true});
    await writeAdminAudit(admin.uid,"website.design.updated","siteSettings","design",{fields:Object.keys(updates).filter(key=>key!=="updatedAt"&&key!=="updatedBy")});
    return Response.json({ ok:true });
  } catch(error) { return adminError(error); }
}
