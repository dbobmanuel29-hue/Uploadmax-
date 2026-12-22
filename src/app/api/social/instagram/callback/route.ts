import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { encryptSocialToken, hashOAuthState, metaConfig } from "@/lib/social/meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resultPage(title: string, message: string, status = 200) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:system-ui;background:#f6f7f8;color:#18212b;display:grid;min-height:100vh;place-items:center;margin:0"><main style="max-width:480px;padding:32px;background:white;border:1px solid #e5e7eb;border-radius:16px"><h1>${title}</h1><p>${message}</p><a href="/app/accounts">Return to PostMax</a></main></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return resultPage("Connection unavailable", "PostMax server authentication is not configured.", 503);
  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  if (error) return resultPage("Instagram connection cancelled", "Meta did not authorize the connection. Return to PostMax and try again.", 400);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state || code.length > 4096 || state.length > 512) return resultPage("Invalid connection response", "The authorization response was incomplete. Start the connection again.", 400);

  try {
    const config = metaConfig();
    const db = getAdminDb();
    const stateRef = db.collection("socialOAuthStates").doc(hashOAuthState(state));
    const stateSnapshot = await stateRef.get();
    const stateData = stateSnapshot.data();
    const expiresAt = stateData?.expiresAt as Timestamp | undefined;
    if (!stateSnapshot.exists || stateData?.provider !== "instagram" || stateData?.used === true || !expiresAt || expiresAt.toMillis() < Date.now() || stateData?.redirectUri !== config.redirectUri) {
      return resultPage("Connection expired", "This Instagram authorization link is invalid or expired. Return to PostMax and connect again.", 400);
    }

    const tokenUrl = new URL(`https://graph.facebook.com/${config.version}/oauth/access_token`);
    tokenUrl.searchParams.set("client_id", config.appId);
    tokenUrl.searchParams.set("client_secret", config.appSecret);
    tokenUrl.searchParams.set("redirect_uri", config.redirectUri);
    tokenUrl.searchParams.set("code", code);
    const tokenResponse = await fetch(tokenUrl, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || typeof tokenData.access_token !== "string") {
      console.error("Meta Instagram token exchange failed:", tokenData.error?.type || tokenResponse.status);
      return resultPage("Instagram authorization failed", "Meta could not complete the token exchange. Check the app configuration and try again.", 502);
    }

    const encrypted = encryptSocialToken(tokenData.access_token);
    const workspaceId = String(stateData.workspaceId || "");
    const uid = String(stateData.uid || "");
    if (!workspaceId || !uid) return resultPage("Connection could not be saved", "The workspace authorization record was incomplete.", 400);

    // Unified Login returns a business integration token. Discover the Instagram
    // assets shared with that token; /me is the system user, not the IG profile.
    let availableAccounts: { id: string; username: string | null }[] = [];
    let assetDiscoveryStatus: "complete" | "pending" = "complete";
    try {
      const assetsUrl = new URL(`https://graph.facebook.com/${config.version}/me/assigned_instagram_accounts`);
      assetsUrl.searchParams.set("fields", "id,username");
      const assetsResponse = await fetch(assetsUrl, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      const assetsData = await assetsResponse.json().catch(() => ({}));
      if (assetsResponse.ok && Array.isArray(assetsData.data)) {
        availableAccounts = assetsData.data
          .filter((item: unknown): item is { id: string; username?: string } =>
            !!item && typeof item === "object" && "id" in item && typeof item.id === "string")
          .map((item: { id: string; username?: string }) => ({ id: item.id, username: typeof item.username === "string" ? item.username : null }));
      } else {
        assetDiscoveryStatus = "pending";
        console.warn("Meta Instagram asset discovery returned HTTP", assetsResponse.status);
      }
    } catch {
      assetDiscoveryStatus = "pending";
      console.warn("Meta Instagram asset discovery could not be completed.");
    }

    const accountRef = db.collection("workspaces").doc(workspaceId).collection("socialAccounts").doc("instagram-meta");
    let connectionStatus: "connected" | "authorized_pending_asset_selection" = "authorized_pending_asset_selection";
    await db.runTransaction(async transaction => {
      const currentState = await transaction.get(stateRef);
      const existingAccountSnapshot = await transaction.get(accountRef);
      if (!currentState.exists || currentState.data()?.used === true) throw new Error("This authorization response has already been used.");

      // Reconnecting refreshes the token. Keep a previously confirmed destination
      // when Meta's asset-discovery response is empty or temporarily unavailable.
      const previous = existingAccountSnapshot.data()?.confirmedAccount as { id?: string; username?: string | null } | undefined;
      const previousStillValid = !!previous?.id && (
        availableAccounts.length === 0 ||
        availableAccounts.some(account => account.id === previous.id)
      );
      connectionStatus = previousStillValid ? "connected" : "authorized_pending_asset_selection";

      transaction.set(accountRef, {
        provider: "instagram",
        providerName: "Instagram",
        status: connectionStatus,
        token: encrypted,
        tokenType: typeof tokenData.token_type === "string" ? tokenData.token_type : "bearer",
        expiresIn: typeof tokenData.expires_in === "number" ? tokenData.expires_in : null,
        connectedBy: uid,
        connectedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        availableAccounts,
        assetDiscoveryStatus,
        ...(previousStillValid ? {
          confirmedAccount: previous,
        } : {
          confirmedAccount: FieldValue.delete(),
          confirmedAt: FieldValue.delete(),
        }),
        permissionsRequested: ["instagram_basic", "instagram_content_publish", "instagram_manage_comments", "instagram_manage_messages", "instagram_manage_insights", "pages_read_engagement", "pages_show_list"],
      }, { merge: true });
      transaction.update(stateRef, { used: true, usedAt: FieldValue.serverTimestamp() });
    });
    return resultPage(
      "Instagram authorized",
      availableAccounts.length
        ? `Meta authorization succeeded and ${availableAccounts.length} Instagram account(s) were discovered. Confirm the account in PostMax before publishing is enabled.`
        : "Meta authorization succeeded, but no Instagram account asset was confirmed yet. Check the configuration's assigned assets in Meta and retry asset discovery from PostMax."
    );
  } catch (cause) {
    console.error("Instagram OAuth callback failed:", cause instanceof Error ? cause.message : "unknown error");
    return resultPage("Instagram connection failed", "PostMax could not safely complete this connection. Check server configuration and try again.", 500);
  }
}
