import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token.startsWith("pm_live_")) {
      return NextResponse.json({ valid: false, error: "A PostMax API key is required." }, { status: 401 });
    }

    const hash = createHash("sha256").update(token).digest("hex");
    const snapshot = await getAdminDb().collection("developerApiKeys").doc(hash).get();
    const data = snapshot.data();

    if (!snapshot.exists || data?.active !== true) {
      return NextResponse.json({ valid: false, error: "This API key is invalid or has been revoked." }, { status: 401 });
    }

    const appId = String(data.appId || "");
    const app = await getAdminDb().collection("users").doc(String(data.uid)).collection("developerApps").doc(appId).get();
    if (!app.exists || app.data()?.status !== "active") {
      return NextResponse.json({ valid: false, error: "The application associated with this key is no longer active." }, { status: 401 });
    }

    return NextResponse.json({
      valid: true,
      message: "Your PostMax API key is valid and active.",
      application: app.data()?.name || "PostMax application",
      scopes: Array.isArray(data.scopes) ? data.scopes : [],
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ valid: false, error: "The API key could not be verified right now." }, { status: 500 });
  }
}
