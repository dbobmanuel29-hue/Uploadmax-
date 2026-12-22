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
    const accountRef = db.collection("workspaces").doc(workspaceId).collection("socialAccounts").doc("instagram-meta");
    await db.runTransaction(async transaction => {
      const currentState = await transaction.get(stateRef);
      if (!currentState.exists || currentState.data()?.used === true) throw new Error("This authorization response has already been used.");
      transaction.set(accountRef, {
        provider: "instagram",
        providerName: "Instagram",
        status: "authorized_pending_asset_selection",
        token: encrypted,
        tokenType: typeof tokenData.token_type === "string" ? tokenData.token_type : "bearer",
        expiresIn: typeof tokenData.expires_in === "number" ? tokenData.expires_in : null,
        connectedBy: uid,
        connectedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        permissionsRequested: ["instagram_basic", "instagram_content_publish", "instagram_manage_comments", "instagram_manage_messages"],
      }, { merge: true });
      transaction.update(stateRef, { used: true, usedAt: FieldValue.serverTimestamp() });
    });
    return resultPage("Instagram authorized", "Meta authorization succeeded. The account asset still needs to be confirmed in PostMax before publishing can be enabled.");
  } catch (cause) {
    console.error("Instagram OAuth callback failed:", cause instanceof Error ? cause.message : "unknown error");
    return resultPage("Instagram connection failed", "PostMax could not safely complete this connection. Check server configuration and try again.", 500);
  }
}
