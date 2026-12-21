import { createHash, timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, isPostMaxOwner, verifyRequestUser } from "@/lib/firebase/admin";
import { getEffectivePlan, getWorkspaceEntitlement, PLAN_LIMITS } from "@/lib/firebase/plan-entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getActiveWorkspaceId(uid: string) {
  const db = getAdminDb();
  const profile = await db.collection("users").doc(uid).get();
  const workspaceId = typeof profile.data()?.defaultWorkspaceId === "string" ? profile.data()!.defaultWorkspaceId : uid;
  const [workspace, member] = await Promise.all([
    db.collection("workspaces").doc(workspaceId).get(),
    db.collection("workspaces").doc(workspaceId).collection("members").doc(uid).get(),
  ]);
  if (!workspace.exists || !member.exists || member.data()?.status !== "active") {
    throw new Error("Your active workspace could not be verified. Please switch workspaces and try again.");
  }
  const entitlement = await getWorkspaceEntitlement(db, workspaceId);
  if (!entitlement.allowed) throw new Error(entitlement.reason || "This workspace is locked by its owner's subscription plan.");
  return workspaceId;
}

function mediaCollection(uid: string) {
  return getAdminDb().collection("users").doc(uid).collection("media");
}

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const workspaceId = await getActiveWorkspaceId(user.uid);
    const snapshot = await mediaCollection(user.uid).orderBy("createdAt", "desc").get();
    const assets = snapshot.docs
      .filter(doc => (typeof doc.data().workspaceId === "string" ? doc.data().workspaceId : user.uid) === workspaceId)
      .slice(0, 200)
      .map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.()?.toISOString?.() ?? null }));
    return Response.json({
      ok: true,
      workspaceId,
      assets,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load media.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const workspaceId = await getActiveWorkspaceId(user.uid);
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 240) : "";
    const secureUrl = typeof body.secureUrl === "string" ? body.secureUrl : "";
    const publicId = typeof body.publicId === "string" ? body.publicId : "";
    const version = typeof body.version === "string" || typeof body.version === "number" ? String(body.version) : "";
    const uploadSignature = typeof body.signature === "string" ? body.signature : "";
    const resourceType = body.resourceType === "video" ? "video" : body.resourceType === "image" ? "image" : "";
    const bytes = Number(body.bytes);
    const format = typeof body.format === "string" ? body.format.slice(0, 20) : "";
    const width = Number(body.width) || null;
    const height = Number(body.height) || null;

    if (!name || !publicId || !version || !uploadSignature || !resourceType || !Number.isFinite(bytes) || bytes <= 0) {
      return Response.json({ error: "The uploaded file details are incomplete." }, { status: 400 });
    }
    if (!publicId.startsWith(`postmax/${user.uid}/`)) {
      return Response.json({ error: "This media item does not belong to your account." }, { status: 403 });
    }
    let parsedUrl: URL;
    try { parsedUrl = new URL(secureUrl); } catch { return Response.json({ error: "Invalid media URL." }, { status: 400 }); }
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const expectedPathPrefix = `/${cloudName}/${resourceType}/upload/v${version}/${publicId}.`;
    if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "res.cloudinary.com" || !cloudName || !parsedUrl.pathname.startsWith(expectedPathPrefix)) {
      return Response.json({ error: "The Cloudinary URL does not match the verified upload." }, { status: 400 });
    }

    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!apiSecret) return Response.json({ error: "Cloudinary server credentials are not configured." }, { status: 503 });
    const expectedSignature = createHash("sha1").update(`public_id=${publicId}&version=${version}${apiSecret}`).digest("hex");
    const supplied = Buffer.from(uploadSignature, "hex");
    const expected = Buffer.from(expectedSignature, "hex");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return Response.json({ error: "Cloudinary could not verify this uploaded file." }, { status: 403 });
    }

    const id = createHash("sha256").update(publicId).digest("hex");
    const ref = mediaCollection(user.uid).doc(id);
    const entitlement = await getWorkspaceEntitlement(getAdminDb(), workspaceId);
    const plan = await getEffectivePlan(getAdminDb(), entitlement.ownerId);
    const workspaceMedia = await mediaCollection(user.uid).get();
    const usedBytes = workspaceMedia.docs.reduce((total, doc) => {
      const item = doc.data() || {};
      const itemWorkspaceId = typeof item.workspaceId === "string" ? item.workspaceId : user.uid;
      return itemWorkspaceId === workspaceId && doc.id !== id ? total + (Number(item.bytes) || 0) : total;
    }, 0);
    if (!(await isPostMaxOwner(user.uid)) && usedBytes + bytes > PLAN_LIMITS[plan].storageBytes) {
      return Response.json({ error: "Your " + plan + " plan storage limit has been reached. Upgrade your plan or remove unused media.", code: "STORAGE_LIMIT_REACHED", plan, limitBytes: PLAN_LIMITS[plan].storageBytes, usedBytes }, { status: 413, headers: { "Cache-Control": "no-store" } });
    }
    const existing = await ref.get();
    const data = {
      name,
      workspaceId,
      secureUrl,
      publicId,
      resourceType,
      bytes,
      format,
      mime: typeof body.mime === "string" ? body.mime.slice(0, 120) : "",
      width,
      height,
      duration: Number(body.duration) || null,
      folder: "Unsorted",
      collection: "Unsorted",
      createdAt: existing.exists
        ? existing.data()?.createdAt || FieldValue.serverTimestamp()
        : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    await ref.set(data, { merge: true });
    return Response.json({ ok: true, asset: { id, ...data, createdAt: new Date().toISOString() } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save media details.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}


export async function DELETE(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return Response.json({ error: "Cloudinary server credentials are not configured." }, { status: 503 });

  try {
    const user = await verifyRequestUser(request);
    const workspaceId = await getActiveWorkspaceId(user.uid);
    const body = await request.json().catch(() => ({}));
    const submittedIds = Array.isArray(body.ids) ? body.ids : [];
    if (submittedIds.length > 100) return Response.json({ error: "Delete up to 100 files at a time." }, { status: 400 });
    const ids: string[] = Array.from(new Set<string>(submittedIds.filter((id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{64}$/.test(id)) as string[]));
    if (!ids.length) return Response.json({ error: "Select at least one valid media file." }, { status: 400 });

    const results: { id: string; ok: boolean; error?: string }[] = [];
    for (const id of ids) {
      const ref = mediaCollection(user.uid).doc(id);
      const snapshot = await ref.get();
      if (!snapshot.exists) {
        results.push({ id, ok: false, error: "Media record not found." });
        continue;
      }
      const asset = snapshot.data() || {};
      const assetWorkspaceId = typeof asset.workspaceId === "string" ? asset.workspaceId : user.uid;
      if (assetWorkspaceId !== workspaceId) {
        results.push({ id, ok: false, error: "This media item belongs to a different workspace." });
        continue;
      }
      const publicId = typeof asset.publicId === "string" ? asset.publicId : "";
      const resourceType = asset.resourceType === "video" ? "video" : asset.resourceType === "image" ? "image" : "";
      if (!resourceType || !publicId.startsWith(`postmax/${user.uid}/`)) {
        results.push({ id, ok: false, error: "This media item cannot be verified as belonging to your account." });
        continue;
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const params: Record<string, string> = { invalidate: "true", public_id: publicId, timestamp: String(timestamp) };
      const toSign = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&");
      const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");
      try {
        const cloudinaryResponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ ...params, api_key: apiKey, signature }),
          cache: "no-store",
        });
        const cloudinaryResult = await cloudinaryResponse.json().catch(() => ({}));
        if (!cloudinaryResponse.ok || !["ok", "not found"].includes(String(cloudinaryResult.result || "").toLowerCase())) {
          throw new Error(typeof cloudinaryResult.error?.message === "string" ? cloudinaryResult.error.message : "Cloudinary could not delete this asset.");
        }
        await ref.delete();
        results.push({ id, ok: true });
      } catch (error) {
        results.push({ id, ok: false, error: error instanceof Error ? error.message : "Cloudinary deletion failed." });
      }
    }

    const deleted = results.filter(item => item.ok).length;
    return Response.json({ ok: deleted === results.length, deleted, failed: results.length - deleted, results }, {
      status: deleted === results.length ? 200 : deleted > 0 ? 207 : 502,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete media.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
