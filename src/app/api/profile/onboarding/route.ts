import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedRoles = ["Creator", "Business", "Agency", "Social media manager"];
const allowedGoals = [
  "Plan & schedule content",
  "Grow my audience",
  "Organize my media",
  "Understand performance",
  "Manage conversations",
  "Collaborate with a team",
];
const allowedPlatforms = ["Instagram", "TikTok", "Facebook", "YouTube", "LinkedIn", "X"];

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  }

  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const workspaceName = typeof body.workspaceName === "string" ? body.workspaceName.trim().slice(0, 60) : "";
    const role = typeof body.role === "string" ? body.role.trim() : "";

    if (workspaceName.length < 2 || !allowedRoles.includes(role)) {
      return Response.json({ error: "Please choose a valid account type and workspace name." }, { status: 400 });
    }

    const cleanList = (value: unknown, allowed: string[]) =>
      Array.isArray(value)
        ? [...new Set(value.filter((item): item is string => typeof item === "string" && allowed.includes(item)))]
        : [];

    const goals = cleanList(body.goals, allowedGoals);
    const platforms = cleanList(body.platforms, allowedPlatforms);
    const db = getAdminDb();
    const profileRef = db.collection("users").doc(user.uid);
    const workspaceRef = db.collection("workspaces").doc(user.uid);
    const memberRef = workspaceRef.collection("members").doc(user.uid);
    const userMembershipRef = profileRef.collection("workspaceMemberships").doc(user.uid);

    await db.runTransaction(async transaction => {
      const [profileSnapshot, workspaceSnapshot, memberSnapshot] = await Promise.all([
        transaction.get(profileRef),
        transaction.get(workspaceRef),
        transaction.get(memberRef),
      ]);

      transaction.set(workspaceRef, {
        id: user.uid,
        name: workspaceName,
        ownerId: user.uid,
        role,
        goals,
        preferredPlatforms: platforms,
        createdAt: workspaceSnapshot.exists
          ? workspaceSnapshot.data()?.createdAt || FieldValue.serverTimestamp()
          : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });

      transaction.set(memberRef, {
        uid: user.uid,
        role: "owner",
        status: "active",
        joinedAt: memberSnapshot.exists
          ? memberSnapshot.data()?.joinedAt || FieldValue.serverTimestamp()
          : FieldValue.serverTimestamp(),
      }, { merge: true });

      transaction.set(userMembershipRef, {
        workspaceId: user.uid,
        workspaceName,
        role: "owner",
        status: "active",
        joinedAt: memberSnapshot.exists
          ? memberSnapshot.data()?.joinedAt || FieldValue.serverTimestamp()
          : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });

      transaction.set(profileRef, {
        uid: user.uid,
        email: user.email || null,
        displayName: user.name || "",
        photoURL: user.picture || null,
        accountStatus: "active",
        onboardingComplete: true,
        defaultWorkspaceId: user.uid,
        workspaceName,
        role,
        goals,
        preferredPlatforms: platforms,
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: profileSnapshot.exists
          ? profileSnapshot.data()?.createdAt || FieldValue.serverTimestamp()
          : FieldValue.serverTimestamp(),
      }, { merge: true });
    });

    return Response.json({ ok: true, workspaceId: user.uid });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to finish account setup.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
