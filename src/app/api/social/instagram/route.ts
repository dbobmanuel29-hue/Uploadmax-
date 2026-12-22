import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";
import { decryptSocialToken, metaConfig } from "@/lib/social/meta";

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
      return { id: doc.id, provider: data.provider, providerName: data.providerName, status: data.status, connectedAt: data.connectedAt?.toDate?.()?.toISOString?.() || null, availableAccounts: Array.isArray(data.availableAccounts) ? data.availableAccounts : [], assetDiscoveryStatus: data.assetDiscoveryStatus || "pending", confirmedAccount: data.confirmedAccount || null };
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
    const accountRef = workspaceRef.collection("socialAccounts").doc("instagram-meta");
    const snapshot = await accountRef.get();
    if (!snapshot.exists) return Response.json({ ok: true, alreadyDisconnected: true }, { headers: { "Cache-Control": "no-store" } });
    const account = snapshot.data() || {};
    // Revoke the provider grant when possible; always remove the local token.
    if (account.token?.ciphertext) {
      try {
        const token = decryptSocialToken(account.token);
        const config = metaConfig();
        const revokeUrl = new URL("https://graph.facebook.com/" + config.version + "/me/permissions");
        const revoke = await fetch(revokeUrl, { method: "DELETE", headers: { Authorization: "Bearer " + token }, cache: "no-store", signal: AbortSignal.timeout(10000) });
        if (!revoke.ok) console.warn("Meta permission revocation did not complete; local connection will still be removed.");
      } catch (error) { console.warn("Meta revocation unavailable; local connection will still be removed.", error instanceof Error ? error.message : ""); }
    }
    await accountRef.delete();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}


export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const accountId = typeof body.accountId === "string" ? body.accountId.trim() : "";
    if (!accountId || accountId.length > 128) {
      return Response.json({ error: "Choose a valid Instagram account." }, { status: 400 });
    }
    const { workspaceRef } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const accountRef = workspaceRef.collection("socialAccounts").doc("instagram-meta");
    const snapshot = await accountRef.get();
    if (!snapshot.exists) {
      return Response.json({ error: "Connect Instagram through Meta before confirming an account." }, { status: 404 });
    }
    const data = snapshot.data() || {};
    const availableAccounts = Array.isArray(data.availableAccounts) ? data.availableAccounts : [];
    const selected = availableAccounts.find((account: { id?: string }) => account?.id === accountId);
    if (!selected) {
      return Response.json({ error: "That Instagram account was not returned by Meta. Refresh the account list and try again." }, { status: 400 });
    }
    await accountRef.set({
      status: "connected",
      confirmedAccount: { id: selected.id, username: typeof selected.username === "string" ? selected.username : null },
      confirmedAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });
    return Response.json({ ok: true, account: { id: selected.id, username: selected.username || null }, status: "connected" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
