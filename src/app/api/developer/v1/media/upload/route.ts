import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authenticateDeveloperRequest, enforceDeveloperRateLimit, getDeveloperWorkspace } from "@/lib/developer/public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Returns short-lived Cloudinary upload parameters. The media bytes go directly
// from the integration to Cloudinary; PostMax never proxies large uploads.
export async function POST(request: Request) {
  const principal = await authenticateDeveloperRequest(request);
  if (!principal) return NextResponse.json({ error: "A valid PostMax API key or OAuth access token is required." }, { status: 401, headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" } });
  if (!principal.scopes.includes("media:upload")) return NextResponse.json({ error: "Missing required permission: media:upload." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!(await enforceDeveloperRateLimit(principal.uid, principal.appId))) return NextResponse.json({ error: "Developer API rate limit exceeded." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return NextResponse.json({ error: "Cloudinary server credentials are not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });

  try {
    const body = await request.json();
    const resourceType = body.resourceType === "video" ? "video" : body.resourceType === "image" ? "image" : "";
    if (!resourceType) return NextResponse.json({ error: "resourceType must be image or video." }, { status: 400 });
    const workspace = await getDeveloperWorkspace(principal.uid);
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = randomUUID();
    const folder = `postmax/${principal.uid}/${workspace.id}`;
    const params: Record<string, string> = { folder, public_id: publicId, timestamp: String(timestamp) };
    const toSign = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => key + "=" + value).join("&");
    const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");
    return NextResponse.json({
      cloudName, apiKey, resourceType, uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
      params: { ...params, api_key: apiKey, signature },
      expiresAt: new Date((timestamp + 300) * 1000).toISOString(),
      instructions: "Upload the file directly to uploadUrl as multipart/form-data, including every params field. After upload, save the returned asset metadata in your PostMax integration workflow. The signature expires after five minutes.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to prepare upload." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
