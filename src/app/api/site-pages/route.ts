import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowed = ["home","about","features","pricing","help","faq","privacy","terms","cookies","status"] as const;
const fields = ["eyebrow","title","description","seoTitle","seoDescription"] as const;
const isCustomSlug = (slug:string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 48 && !(allowed as readonly string[]).includes(slug);
type EditableSection = { id:string; type:"text"|"feature"|"image"|"cta"; title:string; body:string; imageUrl:string; buttonLabel:string; buttonUrl:string };

export async function GET() {
  if (!isFirebaseAdminConfigured()) return Response.json({ pages: {} });
  try {
    const snapshot = await getAdminDb().collection("sitePages").get();
    const pages: Record<string, Record<string, unknown>> = {};
    for (const doc of snapshot.docs) {
      if (!(allowed as readonly string[]).includes(doc.id) && !isCustomSlug(doc.id)) continue;
      const data = doc.data();
      pages[doc.id] = {};
      for (const field of fields) if (typeof data[field] === "string") pages[doc.id][field] = data[field] as string;
      if (Array.isArray(data.sections)) pages[doc.id].sections = data.sections;
      if (data.isCustom === true) pages[doc.id].isCustom = true;
    }
    return Response.json({ pages }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ pages: {} }); }
}

export async function PATCH(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await request.json();
    const slug = typeof body.slug === "string" ? body.slug : "";
    if (!(allowed as readonly string[]).includes(slug) && !isCustomSlug(slug)) return Response.json({ error: "Choose a supported page slug." }, { status: 400 });
    if (isCustomSlug(slug)) { const existing = await getAdminDb().collection("sitePages").doc(slug).get(); if (!existing.exists || existing.data()?.isCustom !== true) return Response.json({ error: "Create this custom page before editing it." }, { status: 404 }); }
    const updates: Record<string,unknown> = {};
    for (const field of fields) {
      if (body[field] === undefined) continue;
      const max = field === "description" || field === "seoDescription" ? 500 : 180;
      if (typeof body[field] !== "string" || body[field].length > max) return Response.json({ error: field + " must be text within " + max + " characters." }, { status: 400 });
      updates[field] = body[field].trim();
    }
    if (body.sections !== undefined) {
      if (!Array.isArray(body.sections) || body.sections.length > 20) return Response.json({ error: "A page can contain up to 20 editable sections." }, { status: 400 });
      const sections: EditableSection[] = [];
      for (const item of body.sections) {
        if (!item || typeof item !== "object" || !["text","feature","image","cta"].includes(item.type)) return Response.json({ error: "A section has an unsupported type." }, { status: 400 });
        const section = item as Record<string,unknown>;
        const values = ["id","title","body","imageUrl","buttonLabel","buttonUrl"];
        if (values.some(key => typeof section[key] !== "string") || String(section.id).length > 80 || String(section.title).length > 180 || String(section.body).length > 1200 || String(section.imageUrl).length > 1000 || String(section.buttonLabel).length > 80 || String(section.buttonUrl).length > 500) return Response.json({ error: "Section fields are invalid or too long." }, { status: 400 });
        if (section.imageUrl && !String(section.imageUrl).toLowerCase().startsWith("https://")) return Response.json({ error: "Section images must use secure HTTPS URLs." }, { status: 400 });
        if (section.buttonUrl && !(String(section.buttonUrl).toLowerCase().startsWith("https://") || String(section.buttonUrl).startsWith("/") || String(section.buttonUrl).toLowerCase().startsWith("mailto:"))) return Response.json({ error: "Button links must be HTTPS, internal paths or mailto links." }, { status: 400 });
        sections.push({ id:String(section.id), type:section.type as EditableSection["type"], title:String(section.title), body:String(section.body), imageUrl:String(section.imageUrl), buttonLabel:String(section.buttonLabel), buttonUrl:String(section.buttonUrl) });
      }
      updates.sections = sections;
    }
    if (!Object.keys(updates).length) return Response.json({ error: "No page content was provided." }, { status: 400 });
    updates.updatedAt = new Date();
    updates.updatedBy = admin.uid;
    await getAdminDb().collection("sitePages").doc(slug).set(updates,{merge:true});
    await writeAdminAudit(admin.uid,"website.page.updated","sitePages",slug,{fields:Object.keys(updates).filter(k=>k!=="updatedAt"&&k!=="updatedBy")});
    return Response.json({ok:true});
  } catch(error) { return adminError(error); }
}

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await request.json();
    const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!isCustomSlug(slug)) return Response.json({ error: "Use a unique URL slug with lowercase letters, numbers and hyphens." }, { status: 400 });
    if (!title || title.length > 180) return Response.json({ error: "Enter a page title up to 180 characters." }, { status: 400 });
    const ref = getAdminDb().collection("sitePages").doc(slug);
    if ((await ref.get()).exists) return Response.json({ error: "A page with that URL already exists." }, { status: 409 });
    await ref.set({ isCustom:true, title, eyebrow:"", description:"", seoTitle:title, seoDescription:"", sections:[], createdAt:new Date(), updatedAt:new Date(), updatedBy:admin.uid });
    await writeAdminAudit(admin.uid,"website.page.created","sitePages",slug,{title});
    return Response.json({ ok:true, slug });
  } catch(error) { return adminError(error); }
}

export async function DELETE(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await request.json();
    const slug = typeof body.slug === "string" ? body.slug : "";
    if (!isCustomSlug(slug)) return Response.json({ error: "Only custom pages can be deleted." }, { status: 400 });
    const ref = getAdminDb().collection("sitePages").doc(slug);
    const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data()?.isCustom !== true) return Response.json({ error: "Custom page not found." }, { status: 404 });
    await ref.delete();
    await writeAdminAudit(admin.uid,"website.page.deleted","sitePages",slug,{});
    return Response.json({ ok:true });
  } catch(error) { return adminError(error); }
}
