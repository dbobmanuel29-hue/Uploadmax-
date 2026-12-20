import { NextResponse } from "next/server";
import { getAdminDb, verifyRequestUser } from "@/lib/firebase/admin";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const db = getAdminDb();
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const [usage, audit] = await Promise.all([
      db.collection("developerApiUsage").where("uid", "==", user.uid).limit(500).get(),
      db.collection("developerAuditLogs").where("uid", "==", user.uid).limit(100).get(),
    ]);
    const rows: Array<{ id: string; createdAt: string | null; outcome?: unknown; [key: string]: unknown }> = usage.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.()?.toISOString?.() || null })).sort((a,b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const recent = rows.filter(row => {
      const time = row.createdAt ? new Date(row.createdAt).getTime() : 0;
      return time >= since;
    });
    return NextResponse.json({
      periodDays: 30,
      totalRequests: recent.length,
      successfulRequests: recent.filter(row => row.outcome === "success").length,
      failedRequests: recent.filter(row => row.outcome !== "success").length,
      requests: rows.slice(0, 100),
      audit: audit.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.()?.toISOString?.() || null })).sort((a,b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load developer analytics." }, { status: 401 });
  }
}
