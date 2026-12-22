import { randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";
import { hashOAuthState, metaConfig } from "@/lib/social/meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const { db, user } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin"]);
    const config = metaConfig();
    const state = randomBytes(32).toString("base64url");
    await db.collection("socialOAuthStates").doc(hashOAuthState(state)).set({
      provider: "instagram",
      workspaceId,
      uid: user.uid,
      redirectUri: config.redirectUri,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000),
      used: false,
    });
    const url = new URL(`https://www.facebook.com/${config.version}/dialog/oauth`);
    url.searchParams.set("client_id", config.appId);
    url.searchParams.set("redirect_uri", config.redirectUri);
    url.searchParams.set("config_id", config.configId);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("state", state);
    return Response.json({ ok: true, authorizationUrl: url.toString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
