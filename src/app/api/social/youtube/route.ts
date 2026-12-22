import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const workspaceId = new URL(request.url).searchParams.get("workspaceId") || "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor", "viewer"]);
    const snapshot = await workspaceRef.collection("socialAccounts").doc("youtube-google").get();
    if (!snapshot.exists) return Response.json({ account: null }, { headers: { "Cache-Control": "no-store" } });
    const data = snapshot.data() || {};
    return Response.json({
      account: {
        id: snapshot.id,
        provider: "youtube",
        status: data.status || "unknown",
        connectedAt: data.connectedAt?.toDate?.().toISOString?.() || null,
        channel: data.channel || null,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    await workspaceRef.collection("socialAccounts").doc("youtube-google").delete();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
