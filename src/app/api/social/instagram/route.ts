import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor", "viewer"]);
    const snapshot = await workspaceRef.collection("socialAccounts").get();
    const accounts = snapshot.docs.map(doc => {
      const data = doc.data();
      return { id: doc.id, provider: data.provider, providerName: data.providerName, status: data.status, connectedAt: data.connectedAt?.toDate?.()?.toISOString?.() || null, availableAccounts: Array.isArray(data.availableAccounts) ? data.availableAccounts : [], assetDiscoveryStatus: data.assetDiscoveryStatus || "pending" };
    });
    return Response.json({ ok: true, accounts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    await workspaceRef.collection("socialAccounts").doc("instagram-meta").delete();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
