import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin } from "@/lib/firebase/admin-guard";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    await requirePlatformAdmin(request);
    const snapshot = await getAdminDb().collection("adminAuditLogs").orderBy("createdAt", "desc").limit(100).get();
    return Response.json({ logs: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.()?.toISOString?.() || null })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return adminError(error); }
}
