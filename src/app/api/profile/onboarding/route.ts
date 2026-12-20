import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const workspaceName = typeof body.workspaceName === "string" ? body.workspaceName.trim().slice(0, 60) : "";
    const role = typeof body.role === "string" ? body.role.slice(0, 60) : "";
    const goals = Array.isArray(body.goals) ? body.goals.filter((v: unknown) => typeof v === "string").slice(0, 12) : [];
    const platforms = Array.isArray(body.platforms) ? body.platforms.filter((v: unknown) => typeof v === "string").slice(0, 10) : [];
    if (workspaceName.length < 2 || !role) return Response.json({ error: "Please choose an account type and workspace name." }, { status: 400 });
    const db = getAdminDb();
    const profileRef = db.collection("users").doc(user.uid);
    const workspaceRef = db.collection("workspaces").doc(user.uid);
    const batch = db.batch();
    batch.set(workspaceRef, {
      id: user.uid, name: workspaceName, ownerId: user.uid, role,
      goals, preferredPlatforms: platforms, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    batch.set(workspaceRef.collection("members").doc(user.uid), {
      uid: user.uid, role: "owner", status: "active", joinedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    batch.set(profileRef, {
      uid: user.uid, email: user.email || null, displayName: user.name || "",
      photoURL: user.picture || null, accountStatus: "active",
      onboardingComplete: true, defaultWorkspaceId: user.uid,
      workspaceName, role, goals, preferredPlatforms: platforms,
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    await batch.commit();
    return Response.json({ ok: true, workspaceId: user.uid });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to finish account setup.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
