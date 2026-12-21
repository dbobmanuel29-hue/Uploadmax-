import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const fields = ["heroEyebrow", "heroTitle", "heroDescription", "ctaLabel", "bannerTitle", "bannerDescription", "announcement"] as const;

export async function GET() {
  if (!isFirebaseAdminConfigured()) return Response.json({ content: {} });
  try {
    const snapshot = await getAdminDb().collection("siteSettings").doc("homepage").get();
    const data = snapshot.data() || {};
    const content: Record<string, string> = {};
    for (const field of fields) if (typeof data[field] === "string") content[field] = data[field] as string;
    return Response.json({ content }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ content: {} }); }
}

export async function PATCH(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const admin = await requirePlatformAdmin(request);
    const body = await request.json();
    const updates: Record<string, string | Date> = {};
    for (const field of fields) {
      if (body[field] === undefined) continue;
      if (typeof body[field] !== "string" || body[field].length > (field === "heroDescription" || field === "bannerDescription" ? 500 : 180)) {
        return Response.json({ error: field + " must be text within the allowed length." }, { status: 400 });
      }
      updates[field] = body[field].trim();
    }
    if (!Object.keys(updates).length) return Response.json({ error: "No editable content was provided." }, { status: 400 });
    updates.updatedAt = new Date();
    updates.updatedBy = admin.uid as unknown as string;
    await getAdminDb().collection("siteSettings").doc("homepage").set(updates, { merge: true });
    await writeAdminAudit(admin.uid, "website.homepage.updated", "siteSettings", "homepage", { fields: Object.keys(updates).filter(key => key !== "updatedAt" && key !== "updatedBy") });
    return Response.json({ ok: true });
  } catch (error) { return adminError(error); }
}
