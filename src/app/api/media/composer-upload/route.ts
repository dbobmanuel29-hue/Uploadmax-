import { createHash, randomUUID } from "node:crypto";
import { requireWorkspaceRole, workspaceErrorResponse } from "@/lib/firebase/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    const resourceType = body.resourceType === "video" ? "video" : body.resourceType === "image" ? "image" : "";
    if (!resourceType) return Response.json({ error: "Choose an image or video upload." }, { status: 400 });
    const { user } = await requireWorkspaceRole(request, workspaceId, ["owner", "admin", "manager", "editor"]);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) return Response.json({ error: "Cloudinary server credentials are not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in Vercel." }, { status: 503 });
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = randomUUID();
    const folder = `postmax/${user.uid}/${workspaceId}`;
    const params: Record<string, string> = { folder, public_id: publicId, timestamp: String(timestamp) };
    const toSign = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&");
    const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");
    return Response.json({
      cloudName, apiKey, resourceType,
      uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
      params: { ...params, api_key: apiKey, signature },
      expiresAt: new Date((timestamp + 300) * 1000).toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
