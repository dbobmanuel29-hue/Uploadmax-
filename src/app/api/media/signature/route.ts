import { createHash, randomUUID } from "node:crypto";
import { getAdminDb, isFirebaseAdminConfigured, isPostMaxOwner, verifyRequestUser } from "@/lib/firebase/admin";
import { getEffectivePlan, getWorkspaceEntitlement, PLAN_LIMITS } from "@/lib/firebase/plan-entitlements";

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
    const bytes = Number(body.bytes);
    if (!Number.isFinite(bytes) || bytes <= 0) return Response.json({ error: "A valid file size is required." }, { status: 400 });
    const db = getAdminDb();
    const profile = await db.collection("users").doc(user.uid).get();
    const workspaceId = typeof profile.data()?.defaultWorkspaceId === "string" ? profile.data()!.defaultWorkspaceId : user.uid;
    const [workspace, member] = await Promise.all([db.collection("workspaces").doc(workspaceId).get(), db.collection("workspaces").doc(workspaceId).collection("members").doc(user.uid).get()]);
    if (!workspace.exists || !member.exists || member.data()?.status !== "active") return Response.json({ error: "Your active workspace could not be verified." }, { status: 403 });
    const entitlement = await getWorkspaceEntitlement(db, workspaceId);
    if (!entitlement.allowed) return Response.json({ error: entitlement.reason, code: "WORKSPACE_LOCKED" }, { status: 403 });
    const plan = await getEffectivePlan(db, entitlement.ownerId);
    const media = await db.collection("users").doc(user.uid).collection("media").get();
    const usedBytes = media.docs.reduce((total, doc) => { const item = doc.data() || {}; const itemWorkspaceId = typeof item.workspaceId === "string" ? item.workspaceId : user.uid; return itemWorkspaceId === workspaceId ? total + (Number(item.bytes) || 0) : total; }, 0);
    if (!(await isPostMaxOwner(user.uid)) && usedBytes + bytes > PLAN_LIMITS[plan].storageBytes) return Response.json({ error: "Your " + plan + " plan storage limit has been reached. Upgrade your plan or remove unused media.", code: "STORAGE_LIMIT_REACHED", plan, limitBytes: PLAN_LIMITS[plan].storageBytes, usedBytes }, { status: 413, headers: { "Cache-Control": "no-store" } });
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
