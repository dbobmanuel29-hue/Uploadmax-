import { randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";
import { hashOAuthState } from "@/lib/social/meta";
import { youtubeConfig } from "@/lib/social/youtube";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const { db, user } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const config = youtubeConfig();
    const state = randomBytes(32).toString("base64url");
    await db.collection("socialOAuthStates").doc(hashOAuthState(state)).set({
      provider: "youtube",
      workspaceId,
      uid: user.uid,
      redirectUri: config.redirectUri,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000),
      used: false,
    });
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", config.clientId);
    url.searchParams.set("redirect_uri", config.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.upload");
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    url.searchParams.set("include_granted_scopes", "true");
    url.searchParams.set("state", state);
    return Response.json({ ok: true, authorizationUrl: url.toString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
