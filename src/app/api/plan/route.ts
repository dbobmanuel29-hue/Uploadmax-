import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";
import { getPlanSummary } from "@/lib/firebase/plan-entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const summary = await getPlanSummary(getAdminDb(), user.uid);
    return Response.json({ ok: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load your plan.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400, headers: { "Cache-Control": "no-store" } });
  }
}