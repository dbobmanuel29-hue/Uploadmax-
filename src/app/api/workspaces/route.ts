import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";
import { getPlanSummary, getWorkspaceEntitlement } from "@/lib/firebase/plan-entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serializeTimestamp(value: unknown) {
  if (value && typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    return value.toDate().toISOString();
  }
  return null;
}

export async function GET(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  }

  try {
    const user = await verifyRequestUser(request);
    const db = getAdminDb();
    const memberships = await db.collection("users").doc(user.uid)
      .collection("workspaceMemberships").get();

    if (memberships.empty) {
      // Backward compatibility: the first version stored each user's personal
      // workspace at workspaces/{uid}, before membership mirrors existed.
      const legacyRef = db.collection("workspaces").doc(user.uid);
      const [legacyWorkspace, legacyMember] = await Promise.all([
        legacyRef.get(),
        legacyRef.collection("members").doc(user.uid).get(),
      ]);
      if (!legacyWorkspace.exists || !legacyMember.exists) {
        return Response.json({ ok: true, workspaces: [] }, { headers: { "Cache-Control": "no-store" } });
      }
      const legacyData = legacyWorkspace.data() || {};
      const memberData = legacyMember.data() || {};
      const entitlement = await getWorkspaceEntitlement(db, legacyWorkspace.id);
      const plan = await getPlanSummary(db, user.uid);
      return Response.json({
        ok: true, plan,
        workspaces: [{
          id: legacyWorkspace.id,
          name: typeof legacyData.name === "string" ? legacyData.name : "My workspace",
          role: typeof memberData.role === "string" ? memberData.role : "owner",
          status: entitlement.allowed ? (typeof memberData.status === "string" ? memberData.status : "active") : "locked",
          access: entitlement.allowed ? "active" : "locked",
          ownerId: typeof legacyData.ownerId === "string" ? legacyData.ownerId : user.uid,
          createdAt: serializeTimestamp(legacyData.createdAt),
          joinedAt: serializeTimestamp(memberData.joinedAt),
        }],
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const workspaceRefs = memberships.docs.map(item => db.collection("workspaces").doc(item.id));
    const workspaceSnapshots = await db.getAll(...workspaceRefs);
    const workspaces = workspaceSnapshots.flatMap((snapshot, index) => {
      if (!snapshot.exists) return [];
      const workspace = snapshot.data() || {};
      const membership = memberships.docs[index].data();
      return [{
        id: snapshot.id,
        name: typeof workspace.name === "string" ? workspace.name : "Untitled workspace",
        role: typeof membership.role === "string" ? membership.role : "member",
        status: typeof membership.status === "string" ? membership.status : "active",
        ownerId: typeof workspace.ownerId === "string" ? workspace.ownerId : null,
        createdAt: serializeTimestamp(workspace.createdAt),
        joinedAt: serializeTimestamp(membership.joinedAt),
      }];
    });

    // Include the original pre-membership personal workspace alongside newer
    // workspaces. Older accounts may not have a workspaceMemberships mirror
    // for workspaces/{uid}, so it must be checked even when newer memberships exist.
    const legacyId = user.uid;
    if (!workspaces.some(item => item.id === legacyId)) {
      const legacyRef = db.collection("workspaces").doc(legacyId);
      const [legacyWorkspace, legacyMember] = await Promise.all([
        legacyRef.get(),
        legacyRef.collection("members").doc(user.uid).get(),
      ]);
      if (legacyWorkspace.exists && legacyMember.exists && legacyMember.data()?.status === "active") {
        const legacyData = legacyWorkspace.data() || {};
        const memberData = legacyMember.data() || {};
        workspaces.unshift({
          id: legacyWorkspace.id,
          name: typeof legacyData.name === "string" ? legacyData.name : "My workspace",
          role: typeof memberData.role === "string" ? memberData.role : "owner",
          status: typeof memberData.status === "string" ? memberData.status : "active",
          ownerId: typeof legacyData.ownerId === "string" ? legacyData.ownerId : user.uid,
          createdAt: serializeTimestamp(legacyData.createdAt),
          joinedAt: serializeTimestamp(memberData.joinedAt),
        });
      }
    }

    const plan = await getPlanSummary(db, user.uid);
    const enrichedWorkspaces = await Promise.all(workspaces.map(async item => {
      const entitlement = await getWorkspaceEntitlement(db, item.id);
      return { ...item, access: entitlement.allowed ? "active" : "locked", status: entitlement.allowed ? item.status : "locked" };
    }));
    return Response.json({ ok: true, plan, workspaces: enrichedWorkspaces }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load workspaces.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  }

  try {
    const user = await verifyRequestUser(request);
    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";

    if (name.length < 2) {
      return Response.json({ error: "Workspace name must contain at least 2 characters." }, { status: 400 });
    }

    const db = getAdminDb();
    const plan = await getPlanSummary(db, user.uid);
    if (plan.ownedWorkspaceCount >= plan.limits.workspaces) {
      return Response.json({ error: "Your " + plan.plan + " plan allows up to " + plan.limits.workspaces + " owned workspaces. Upgrade your plan to create another workspace.", code: "WORKSPACE_LIMIT_REACHED", plan: plan.plan, limit: plan.limits.workspaces }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    const profileRef = db.collection("users").doc(user.uid);
    const workspaceRef = db.collection("workspaces").doc();
    const memberRef = workspaceRef.collection("members").doc(user.uid);
    const membershipRef = profileRef.collection("workspaceMemberships").doc(workspaceRef.id);

    await db.runTransaction(async transaction => {
      const profileSnapshot = await transaction.get(profileRef);
      transaction.create(workspaceRef, {
        id: workspaceRef.id,
        name,
        ownerId: user.uid,
        createdBy: user.uid,
        status: "active",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(memberRef, {
        uid: user.uid,
        role: "owner",
        status: "active",
        joinedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(membershipRef, {
        workspaceId: workspaceRef.id,
        workspaceName: name,
        role: "owner",
        status: "active",
        joinedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (!profileSnapshot.exists || !profileSnapshot.data()?.defaultWorkspaceId) {
        transaction.set(profileRef, {
          uid: user.uid,
          email: user.email || null,
          defaultWorkspaceId: workspaceRef.id,
          updatedAt: FieldValue.serverTimestamp(),
          ...(profileSnapshot.exists ? {} : {
            displayName: user.name || "",
            photoURL: user.picture || null,
            accountStatus: "active",
            onboardingComplete: false,
            createdAt: FieldValue.serverTimestamp(),
          }),
        }, { merge: true });
      }
    });

    return Response.json({
      ok: true,
      workspace: { id: workspaceRef.id, name, role: "owner", status: "active" },
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create workspace.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}

export async function PATCH(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ error: "Firebase server credentials are not configured." }, { status: 503 });
  }

  try {
    const user = await verifyRequestUser(request);
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    if (!workspaceId || workspaceId.length > 128) {
      return Response.json({ error: "Choose a valid workspace." }, { status: 400 });
    }

    const db = getAdminDb();
    const workspaceRef = db.collection("workspaces").doc(workspaceId);
    const memberRef = workspaceRef.collection("members").doc(user.uid);
    const [workspaceSnapshot, memberSnapshot] = await Promise.all([workspaceRef.get(), memberRef.get()]);
    if (!workspaceSnapshot.exists) return Response.json({ error: "Workspace not found." }, { status: 404 });
    const entitlement = await getWorkspaceEntitlement(db, workspaceId);
    if (!entitlement.allowed) return Response.json({ error: entitlement.reason, code: "WORKSPACE_LOCKED", plan: entitlement.plan, limit: entitlement.limit }, { status: 403, headers: { "Cache-Control": "no-store" } });
    if (!memberSnapshot.exists || memberSnapshot.data()?.status !== "active") {
      return Response.json({ error: "You are not an active member of this workspace." }, { status: 403 });
    }

    await db.collection("users").doc(user.uid).set({
      defaultWorkspaceId: workspaceId,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return Response.json({ ok: true, defaultWorkspaceId: workspaceId }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to switch workspace.";
    return Response.json({ error: message }, { status: message === "Authentication required." ? 401 : 400 });
  }
}
