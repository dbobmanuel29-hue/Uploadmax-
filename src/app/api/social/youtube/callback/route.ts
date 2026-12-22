import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { encryptSocialToken, hashOAuthState } from "@/lib/social/meta";
import { youtubeConfig } from "@/lib/social/youtube";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function returnToAccounts(request: Request, result: "connected" | "error", reason?: string) {
  const url = new URL("/app/accounts", request.url);
  url.searchParams.set("youtube", result);
  if (reason) url.searchParams.set("reason", reason);
  return Response.redirect(url, 303);
}

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return returnToAccounts(request, "error", "server_not_configured");
  const url = new URL(request.url);
  if (url.searchParams.has("error")) return returnToAccounts(request, "error", "authorization_denied");
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state || code.length > 4096 || state.length > 512) {
    return returnToAccounts(request, "error", "invalid_response");
  }

  try {
    const config = youtubeConfig();
    const db = getAdminDb();
    const stateRef = db.collection("socialOAuthStates").doc(hashOAuthState(state));
    const stateSnapshot = await stateRef.get();
    const stateData = stateSnapshot.data();
    const expiresAt = stateData?.expiresAt as Timestamp | undefined;
    if (!stateSnapshot.exists || stateData?.provider !== "youtube" || stateData?.used === true ||
      !expiresAt || expiresAt.toMillis() < Date.now() || stateData?.redirectUri !== config.redirectUri) {
      return returnToAccounts(request, "error", "state_expired");
    }

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || typeof tokenData.access_token !== "string") {
      console.error("YouTube OAuth token exchange failed:", tokenResponse.status);
      return returnToAccounts(request, "error", "token_exchange_failed");
    }

    const channelResponse = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const channelData = await channelResponse.json().catch(() => ({}));
    if (!channelResponse.ok) {
      console.error("YouTube channel lookup failed:", channelResponse.status);
      return returnToAccounts(request, "error", "channel_lookup_failed");
    }
    const channel = Array.isArray(channelData.items) ? channelData.items[0] : null;
    const workspaceId = String(stateData.workspaceId || "");
    const uid = String(stateData.uid || "");
    if (!workspaceId || !uid) return returnToAccounts(request, "error", "invalid_workspace_state");

    const accountRef = db.collection("workspaces").doc(workspaceId).collection("socialAccounts").doc("youtube-google");
    const refreshToken = typeof tokenData.refresh_token === "string" ? encryptSocialToken(tokenData.refresh_token) : null;
    const accessToken = encryptSocialToken(tokenData.access_token);
    await db.runTransaction(async transaction => {
      const currentState = await transaction.get(stateRef);
      const existingAccount = await transaction.get(accountRef);
      if (!currentState.exists || currentState.data()?.used === true) throw new Error("This authorization response has already been used.");
      const previousRefreshToken = existingAccount.data()?.refreshToken;
      transaction.set(accountRef, {
        provider: "youtube",
        providerName: "YouTube",
        status: channel?.id ? "connected" : "authorized_pending_channel",
        token: accessToken,
        ...(refreshToken ? { refreshToken } : previousRefreshToken ? { refreshToken: previousRefreshToken } : {}),
        tokenType: typeof tokenData.token_type === "string" ? tokenData.token_type : "Bearer",
        expiresAt: typeof tokenData.expires_in === "number" ? Timestamp.fromMillis(Date.now() + tokenData.expires_in * 1000) : null,
        scopes: typeof tokenData.scope === "string" ? tokenData.scope.split(" ") : [],
        channel: channel ? {
          id: String(channel.id),
          title: typeof channel.snippet?.title === "string" ? channel.snippet.title : "YouTube channel",
          thumbnail: typeof channel.snippet?.thumbnails?.default?.url === "string" ? channel.snippet.thumbnails.default.url : null,
        } : null,
        connectedBy: uid,
        connectedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.update(stateRef, { used: true, usedAt: FieldValue.serverTimestamp() });
    });
    return returnToAccounts(request, "connected");
  } catch (cause) {
    console.error("YouTube OAuth callback failed:", cause instanceof Error ? cause.message : "unknown error");
    return returnToAccounts(request, "error", "connection_failed");
  }
}
