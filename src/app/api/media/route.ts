import { createHash, timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function mediaCollection(uid: string) {
  return getAdminDb().collection("users").doc(uid).collection("media");
}

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const snapshot = await mediaCollection(user.uid).orderBy("createdAt", "desc").limit(200).get();
    return Response.json({
      ok: true,
      assets: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.()?.toISOString?.() ?? null })),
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
    const existing = await ref.get();
    const data = {
      name,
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
