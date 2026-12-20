import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const firebaseConfigured = isFirebaseAdminConfigured();
  return Response.json({
    ok: true,
    application: "postmax",
    mode: firebaseConfigured ? "backend-foundation-configured" : "backend-foundation-awaiting-credentials",
    integrations: {
      firebaseAdmin: firebaseConfigured ? "configured" : "not-configured",
      cloudinary: process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET ? "configured" : "not-configured",
      gemini: process.env.GEMINI_API_KEY ? "configured" : "not-configured",
      paystack: process.env.PAYSTACK_SECRET_KEY ? "configured" : "not-configured",
      stripe: process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET ? "configured" : "not-configured"
    }
  });
}
