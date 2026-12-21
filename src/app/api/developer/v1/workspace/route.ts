import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { authenticateDeveloperRequest, enforceDeveloperRateLimit, getDeveloperWorkspace } from "@/lib/developer/public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const principal = await authenticateDeveloperRequest(request);
  if (!principal) return NextResponse.json({ error: "A valid PostMax API key or OAuth access token is required." }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" } });
  if (!principal.scopes.includes("workspace:read")) return NextResponse.json({ error: "Missing required permission: workspace:read." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!(await enforceDeveloperRateLimit(principal.uid, principal.appId))) return NextResponse.json({ error: "Developer API rate limit exceeded." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  try {
    const workspace = await getDeveloperWorkspace(principal.uid);
    const media = await getAdminDb().collection("users").doc(principal.uid).collection("media").limit(500).get();
    const mediaItems = media.docs.filter(doc => {
      const data = doc.data();
      const assetWorkspaceId = typeof data.workspaceId === "string" ? data.workspaceId : principal.uid;
      return assetWorkspaceId === workspace.id;
    }).length;
    return NextResponse.json({ workspace: { id: workspace.id, name: workspace.name }, mediaItems, mediaSampleTruncated: media.size === 500 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to read workspace." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
}
