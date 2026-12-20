import { createHash, randomUUID } from "node:crypto";
import { isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase authentication is not configured." }, { status: 503 });
  if (!cloudName || !apiKey || !apiSecret) return Response.json({ error: "Cloudinary server credentials are not configured." }, { status: 503 });

  try {
    const user = await verifyRequestUser(request);
    const body = await request.json().catch(() => ({}));
    const resourceType = body.resourceType === "video" ? "video" : body.resourceType === "image" ? "image" : "";
    if (!resourceType) return Response.json({ error: "Choose an image or video upload." }, { status: 400 });
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = "postmax/" + user.uid + "/" + randomUUID();
    // Sign only upload parameters. No eager transformations are applied, so the
    // original uploaded asset remains the stored source file.
    const params: Record<string, string | number> = {
      public_id: publicId,
      overwrite: "false",
      timestamp,
    };
    const toSign = Object.keys(params).sort().map(key => `${key}=${params[key]}`).join("&");
    const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");

    return Response.json({
      cloudName,
      apiKey,
      timestamp,
      publicId,
      signature,
      resourceType,
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to authorize this upload.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
