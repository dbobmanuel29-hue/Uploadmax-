import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured, isPostMaxOwner, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Admin services are not configured." }, { status: 503 });
  try {
    const caller = await verifyRequestUser(request);
    if (!(await isPostMaxOwner(caller.uid))) return Response.json({ error: "Platform administrator access required." }, { status: 403 });
    const [users, workspaces, authUsers, pendingReviewDocs] = await Promise.all([
      getAdminDb().collection("users").get(),
      getAdminDb().collection("workspaces").get(),
      getAdminAuth().listUsers(1000),
      getAdminDb().collection("publicReviews").where("moderationStatus", "==", "pending").get(),
    ]);
    const activeSubscriptions = users.docs.filter(doc => {
      const data = doc.data();
      const subscription = data.subscription && typeof data.subscription === "object" ? data.subscription as Record<string, unknown> : {};
      return ["active", "trialing", "canceling"].includes(String(subscription.status || data.subscriptionStatus || ""));
    }).length;
    const pendingReviews = pendingReviewDocs.size;
    return Response.json({
      ok: true,
      admin: { email: caller.email, uid: caller.uid },
      metrics: {
        totalUsers: authUsers.users.length,
        totalWorkspaces: workspaces.size,
        activeSubscriptions,
        pendingReviews,
        disabledUsers: authUsers.users.filter(user => user.disabled).length,
      },
      recentUsers: authUsers.users.slice(-8).reverse().map(user => ({
        uid: user.uid, email: user.email || "", displayName: user.displayName || "",
        disabled: user.disabled, createdAt: user.metadata.creationTime || null,
      })),
      generatedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load administration data.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400, headers: { "Cache-Control": "no-store" } });
  }
}
