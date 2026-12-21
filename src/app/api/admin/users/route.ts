import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { adminError, requirePlatformAdmin, writeAdminAudit } from "@/lib/firebase/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    await requirePlatformAdmin(request);
    const url = new URL(request.url);
    const query = (url.searchParams.get("q") || "").trim().toLowerCase();
    const result = await getAdminAuth().listUsers(1000);
    const users = result.users.filter(user => !query || [user.email, user.displayName, user.uid].some(value => value?.toLowerCase().includes(query)))
      .map(user => ({ uid: user.uid, email: user.email || "", displayName: user.displayName || "", disabled: user.disabled, emailVerified: user.emailVerified, createdAt: user.metadata.creationTime || null, lastSignInAt: user.metadata.lastSignInTime || null }));
    return Response.json({ users, total: users.length }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return adminError(error); }
}
