import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const defaults = { brand:"#153f37", brandHover:"#205549", background:"#f9faf7", surface:"#ffffff", text:"#152c29", muted:"#70807a", logoText:"PostMax", footerText:"A better way to bring your social presence together. Made for the ideas worth sharing." };
const colorFields = ["brand","brandHover","background","surface","text","muted"] as const;
const textFields = ["logoText","footerText"] as const;
const validColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);

export async function GET() {
  if (!isFirebaseAdminConfigured()) return Response.json({ settings: defaults });
  try {
    const snapshot = await getAdminDb().collection("siteSettings").doc("design").get();
    const data = snapshot.data() || {};
    const settings: Record<string,string> = { ...defaults };
    for (const field of colorFields) if (validColor(data[field])) settings[field] = data[field] as string;
    for (const field of textFields) if (typeof data[field] === "string") settings[field] = (data[field] as string).slice(0, field === "logoText" ? 32 : 240);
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
    if (!Object.keys(updates).length) return Response.json({ error: "No design settings were provided." }, { status: 400 });
    updates.updatedAt = new Date();
    updates.updatedBy = admin.uid;
    await getAdminDb().collection("siteSettings").doc("design").set(updates,{merge:true});
    await writeAdminAudit(admin.uid,"website.design.updated","siteSettings","design",{fields:Object.keys(updates).filter(key=>key!=="updatedAt"&&key!=="updatedBy")});
    return Response.json({ ok:true });
  } catch(error) { return adminError(error); }
}
