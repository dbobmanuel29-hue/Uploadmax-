import { createHash, randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyRequestUser } from "@/lib/firebase/admin";
import { dispatchDeveloperWebhook } from "@/lib/developer/webhooks";

export const runtime = "nodejs";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
function keyHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeRedirectUris(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(
    input
      .filter((value): value is string => typeof value === "string")
      .map(value => value.trim())
      .filter(Boolean),
  )].slice(0, 10);
}

export async function GET(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const db = getAdminDb();
    const [apps, keys] = await Promise.all([
      db.collection("users").doc(user.uid).collection("developerApps").orderBy("createdAt", "desc").get(),
      db.collection("developerApiKeys").where("uid", "==", user.uid).get(),
    ]);
    const keysByApp = new Map<string, Array<Record<string, unknown>>>();
    keys.docs.forEach(doc => {
      const data = doc.data();
      const list = keysByApp.get(String(data.appId)) || [];
      list.push({ id: doc.id, label: data.label || "API key", prefix: data.prefix, scopes: data.scopes || [], active: data.active === true, createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null, lastUsedAt: data.lastUsedAt?.toDate?.()?.toISOString?.() || null });
      keysByApp.set(String(data.appId), list);
    });
    return NextResponse.json({ applications: apps.docs.map(doc => ({ id: doc.id, ...doc.data(), keys: keysByApp.get(doc.id) || [] })) });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Authentication required.", 401);
  }
}

export async function POST(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const db = getAdminDb();

    if (body.action === "create-application") {
      const name = String(body.name || "").trim().slice(0, 70);
      const description = String(body.description || "").trim().slice(0, 240);
      const redirectUris = normalizeRedirectUris(body.redirectUris);
      for (const value of redirectUris) {
        let parsed: URL;
        try { parsed = new URL(value); } catch { return jsonError("Every redirect URI must be a valid absolute URL."); }
        if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname))) return jsonError("Redirect URIs must use HTTPS. HTTP is allowed only for localhost development.");
        if (parsed.hash || parsed.username || parsed.password || value.length > 2048) return jsonError("Redirect URIs cannot contain fragments or credentials and must be at most 2048 characters.");
      }
      if (name.length < 2) return jsonError("Give your application a name (at least 2 characters).");
      const id = randomUUID();
      await db.collection("users").doc(user.uid).collection("developerApps").doc(id).set({
        name, description, redirectUris, status: "active", createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
      });
      await db.collection("oauthClients").doc(id).set({ ownerUid: user.uid, name, redirectUris, status: "active", createdAt: FieldValue.serverTimestamp() });
      await db.collection("developerAuditLogs").add({ uid: user.uid, action: "application.created", targetId: id, createdAt: FieldValue.serverTimestamp() });
      try { await dispatchDeveloperWebhook(user.uid, "application.created", { applicationId: id, name }); } catch {}
      return NextResponse.json({ application: { id, name, description, redirectUris, status: "active" } }, { status: 201 });
    }

    if (body.action === "update-redirect-uris") {
      const appId = String(body.applicationId || "");
      const redirectUris = normalizeRedirectUris(body.redirectUris);
      for (const value of redirectUris) {
        let parsed: URL;
        try { parsed = new URL(value); } catch { return jsonError("Every redirect URI must be a valid absolute URL."); }
        if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname))) return jsonError("Redirect URIs must use HTTPS. HTTP is allowed only for localhost development.");
        if (parsed.hash || parsed.username || parsed.password || value.length > 2048) return jsonError("Redirect URIs cannot contain fragments or credentials and must be at most 2048 characters.");
      }
      const ref = db.collection("users").doc(user.uid).collection("developerApps").doc(appId);
      const app = await ref.get();
      if (!app.exists || app.data()?.status === "deleted") return jsonError("Application not found.", 404);
      await ref.update({ redirectUris, updatedAt: FieldValue.serverTimestamp() });
      await db.collection("oauthClients").doc(appId).set({ ownerUid: user.uid, name: app.data()?.name || "PostMax application", redirectUris, status: app.data()?.status || "active" }, { merge: true });
      await db.collection("developerAuditLogs").add({ uid: user.uid, action: "application.redirect_uris_updated", targetId: appId, createdAt: FieldValue.serverTimestamp() });
      return NextResponse.json({ success: true, redirectUris });
    }

    if (body.action === "create-key") {
      const appId = String(body.applicationId || "");
      const label = String(body.label || "Development key").trim().slice(0, 60);
      const appRef = db.collection("users").doc(user.uid).collection("developerApps").doc(appId);
      const app = await appRef.get();
      if (!app.exists || app.data()?.status !== "active") return jsonError("Application not found or inactive.", 404);
      const secret = `pm_live_${randomBytes(32).toString("base64url")}`;
      const hash = keyHash(secret);
      const allowedScopes = new Set(["workspace:read", "media:read", "media:write", "media:delete", "media:upload", "content:read", "content:write", "content:delete", "social:publish"]);
      const requestedScopes = Array.isArray(body.scopes) ? body.scopes.filter((scope: unknown): scope is string => typeof scope === "string" && allowedScopes.has(scope)) : ["workspace:read", "media:read"];
      const scopes = [...new Set(requestedScopes)];
      if (!scopes.length) return jsonError("Choose at least one valid API permission.");
      await db.collection("developerApiKeys").doc(hash).set({
        uid: user.uid, appId, label, prefix: secret.slice(0, 15), scopes, active: true,
        createdAt: FieldValue.serverTimestamp(),
      });
      await db.collection("developerAuditLogs").add({ uid: user.uid, action: "api_key.created", targetId: appId, label, scopes, createdAt: FieldValue.serverTimestamp() });
      try { await dispatchDeveloperWebhook(user.uid, "api_key.created", { applicationId: appId, label, prefix: secret.slice(0, 15), scopes }); } catch {}
      return NextResponse.json({ key: secret, prefix: secret.slice(0, 15), scopes }, { status: 201 });
    }

    return jsonError("Unknown developer action.");
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Unable to complete the request.", 400);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const db = getAdminDb();

    if (body.action === "update-application" || body.action === "set-application-status") {
      const appId = String(body.applicationId || "");
      const ref = db.collection("users").doc(user.uid).collection("developerApps").doc(appId);
      const app = await ref.get();
      if (!app.exists || app.data()?.status === "deleted") return jsonError("Application not found.", 404);
      if (body.action === "update-application") {
        const name = typeof body.name === "string" ? body.name.trim().slice(0, 70) : String(app.data()?.name || "");
        const description = typeof body.description === "string" ? body.description.trim().slice(0, 240) : String(app.data()?.description || "");
        if (name.length < 2) return jsonError("Application name must contain at least 2 characters.");
        await ref.update({ name, description, updatedAt: FieldValue.serverTimestamp() });
        await db.collection("oauthClients").doc(appId).set({ name, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        try { await dispatchDeveloperWebhook(user.uid, "application.updated", { applicationId: appId, name }); } catch {}
        await db.collection("developerAuditLogs").add({ uid: user.uid, action: "application.updated", targetId: appId, createdAt: FieldValue.serverTimestamp() });
        return NextResponse.json({ success: true, name, description });
      }
      const status = body.status === "paused" ? "paused" : body.status === "active" ? "active" : "";
      if (!status) return jsonError("Status must be active or paused.");
      const batch = db.batch();
      batch.update(ref, { status, updatedAt: FieldValue.serverTimestamp() });
      batch.set(db.collection("oauthClients").doc(appId), { status, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      await batch.commit();
      await db.collection("developerAuditLogs").add({ uid: user.uid, action: status === "active" ? "application.activated" : "application.paused", targetId: appId, createdAt: FieldValue.serverTimestamp() });
      try { await dispatchDeveloperWebhook(user.uid, status === "active" ? "application.activated" : "application.paused", { applicationId: appId }); } catch {}
      return NextResponse.json({ success: true, status });
    }

    if (body.action === "revoke-key") {
      const keyId = String(body.keyId || "");
      const ref = db.collection("developerApiKeys").doc(keyId);
      const key = await ref.get();
      if (!key.exists || key.data()?.uid !== user.uid) return jsonError("API key not found.", 404);
      await ref.update({ active: false, revokedAt: FieldValue.serverTimestamp() });
      await db.collection("developerAuditLogs").add({ uid: user.uid, action: "api_key.revoked", targetId: keyId, createdAt: FieldValue.serverTimestamp() });
      try { await dispatchDeveloperWebhook(user.uid, "api_key.revoked", { keyId, applicationId: key.data()?.appId }); } catch {}
      return NextResponse.json({ success: true });
    }

    if (body.action === "delete-application") {
      const appId = String(body.applicationId || "");
      const ref = db.collection("users").doc(user.uid).collection("developerApps").doc(appId);
      const app = await ref.get();
      if (!app.exists) return jsonError("Application not found.", 404);
      const keys = await db.collection("developerApiKeys").where("uid", "==", user.uid).get();
      const batch = db.batch();
      keys.docs.filter(doc => doc.data().appId === appId).forEach(doc => batch.update(doc.ref, { active: false, revokedAt: FieldValue.serverTimestamp() }));
      batch.update(ref, { status: "deleted", deletedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      batch.set(db.collection("oauthClients").doc(appId), { status: "deleted" }, { merge: true });
      await batch.commit();
      await db.collection("developerAuditLogs").add({ uid: user.uid, action: "application.deleted", targetId: appId, createdAt: FieldValue.serverTimestamp() });
      try { await dispatchDeveloperWebhook(user.uid, "application.deleted", { applicationId: appId }); } catch {}
      return NextResponse.json({ success: true });
    }

    return jsonError("Unknown developer action.");
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Unable to complete the request.", 400);
  }
}
