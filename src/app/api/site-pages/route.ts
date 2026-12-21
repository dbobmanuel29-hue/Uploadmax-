import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowed = ["about","features","pricing","help","faq","privacy","terms","cookies","status"] as const;
const fields = ["eyebrow","title","description","seoTitle","seoDescription"] as const;

export async function GET() {
  if (!isFirebaseAdminConfigured()) return Response.json({ pages: {} });
  try {
    const snapshot = await getAdminDb().collection("sitePages").get();
    const pages: Record<string, Record<string,string>> = {};
    for (const doc of snapshot.docs) {
      if (!(allowed as readonly string[]).includes(doc.id)) continue;
      const data = doc.data();
      pages[doc.id] = {};
      for (const field of fields) if (typeof data[field] === "string") pages[doc.id][field] = data[field] as string;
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
    if (!(allowed as readonly string[]).includes(slug)) return Response.json({ error: "Choose a supported public page." }, { status: 400 });
    const updates: Record<string,string|Date> = {};
    for (const field of fields) {
      if (body[field] === undefined) continue;
      const max = field === "description" || field === "seoDescription" ? 500 : 180;
      if (typeof body[field] !== "string" || body[field].length > max) return Response.json({ error: field + " must be text within " + max + " characters." }, { status: 400 });
      updates[field] = body[field].trim();
    }
    if (!Object.keys(updates).length) return Response.json({ error: "No page content was provided." }, { status: 400 });
    updates.updatedAt = new Date();
    updates.updatedBy = admin.uid;
    await getAdminDb().collection("sitePages").doc(slug).set(updates,{merge:true});
    await writeAdminAudit(admin.uid,"website.page.updated","sitePages",slug,{fields:Object.keys(updates).filter(k=>k!=="updatedAt"&&k!=="updatedBy")});
    return Response.json({ok:true});
  } catch(error) { return adminError(error); }
}
