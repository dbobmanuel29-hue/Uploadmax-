import { createHash } from "node:crypto";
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
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `postmax/${user.uid}`;
    // Sign only upload parameters. No eager transformations are applied, so the
    // original uploaded asset remains the stored source file.
    const params: Record<string, string | number> = {
      folder,
      overwrite: "false",
      timestamp,
      unique_filename: "true",
      use_filename: "true",
    };
    const toSign = Object.keys(params).sort().map(key => `${key}=${params[key]}`).join("&");
    const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");

    return Response.json({
      cloudName,
      apiKey,
      timestamp,
      folder,
      signature,
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
      options: { overwrite: false, unique_filename: true, use_filename: true },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to authorize this upload.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
