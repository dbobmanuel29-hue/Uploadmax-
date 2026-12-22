import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const firebaseAdminCredentialsPresent = isFirebaseAdminConfigured();
  const cloudinaryCredentialsPresent = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
  const geminiCredentialsPresent = Boolean(process.env.GEMINI_API_KEY);

  return Response.json({
    ok: true,
    application: "postmax",
    note: "This endpoint checks environment-variable presence only. It does not make live provider API calls or verify OAuth grants.",
    integrations: {
      firebaseAdmin: firebaseAdminCredentialsPresent ? "credentials-present" : "missing-credentials",
      cloudinary: cloudinaryCredentialsPresent ? "credentials-present" : "missing-credentials",
      gemini: geminiCredentialsPresent ? "credentials-present" : "missing-credentials",
      instagram: "code-integrated-live-authorization-required",
      tiktok: "not-integrated",
      facebook: "not-integrated",
      linkedin: "not-integrated",
      x: "not-integrated",
      billing: "not-integrated",
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
