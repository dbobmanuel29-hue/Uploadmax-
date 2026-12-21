import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reviewsCollection() {
  return getAdminDb().collection("publicReviews");
}

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ reviews: [], average: 0, count: 0, configured: false });
  try {
    const snapshot = await reviewsCollection().orderBy("createdAt", "desc").limit(100).get();
    const reviews = snapshot.docs.filter(doc => doc.data().published === true).slice(0, 60).map(doc => {
      const data = doc.data();
      return {
        displayName: data.displayName || "PostMax customer",
        rating: Number(data.rating) || 5,
        message: data.message || "",
        createdAt: data.updatedAt?.toDate?.()?.toISOString?.() || data.createdAt?.toDate?.()?.toISOString?.() || null,
      };
    });
    const average = reviews.length ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10 : 0;
    let ownReview = null;
    const authorization = request.headers.get("authorization");
    if (authorization?.startsWith("Bearer ")) {
      try {
        const user = await verifyRequestUser(request);
        const own = await reviewsCollection().doc(user.uid).get();
        if (own.exists && own.data()?.published === true) {
          const data = own.data()!;
          ownReview = { rating: Number(data.rating) || 5, message: data.message || "" };
        }
      } catch { /* Public reviews remain readable when an optional session is invalid. */ }
    }
    return Response.json({ reviews, average, count: reviews.length, ownReview }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Reviews are temporarily unavailable." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Reviews are temporarily unavailable because the server is not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const rating = Number(body.rating);
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return Response.json({ error: "Choose a rating from 1 to 5 stars." }, { status: 400 });
    if (message.length < 12 || message.length > 1000) return Response.json({ error: "Your review must be between 12 and 1,000 characters." }, { status: 400 });
    const db = getAdminDb();
    const ref = reviewsCollection().doc(user.uid);
    const existing = await ref.get();
    const displayName = String(user.name || user.email?.split("@")[0] || "PostMax customer").trim().slice(0, 80);
    await ref.set({
      uid: user.uid,
      displayName,
      email: user.email || null,
      rating,
      message,
      published: false,
      moderationStatus: "pending",
      createdAt: existing.exists ? existing.data()?.createdAt || FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return Response.json({ ok: true, message: existing.exists ? "Your review has been updated." : "Thank you. Your review has been submitted for admin approval." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to submit your review.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
