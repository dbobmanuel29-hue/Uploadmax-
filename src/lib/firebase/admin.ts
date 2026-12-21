import "server-only";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function parseServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try { return JSON.parse(raw) as { project_id?: string; client_email: string; private_key: string }; }
  catch { throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON."); }
}
export function isFirebaseAdminConfigured() {
  return Boolean(process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) &&
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS);
}
function getAdminApp(): App {
  const existing = getApps().find(item => item.name === "postmax-admin");
  if (existing) return existing;
  const account = parseServiceAccount();
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  return initializeApp({
    credential: account ? cert({ projectId: account.project_id || projectId, clientEmail: account.client_email, privateKey: account.private_key.replace(/\\n/g, "\n") }) : applicationDefault(),
    projectId,
  }, "postmax-admin");
}
export function getAdminAuth() { return getAuth(getAdminApp()); }
export function getAdminDb() { return getFirestore(getAdminApp()); }
export async function verifyRequestUser(request: Request) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) throw new Error("Authentication required.");
  return getAdminAuth().verifyIdToken(header.slice(7));
}

/**
 * Platform-owner access is bound to the verified Firebase Authentication
 * account, never to a client-supplied email or editable profile field.
 */
export const POSTMAX_OWNER_EMAIL = "dbobmanuel29@gmail.com";
export async function isPostMaxOwner(uid: string) {
  try {
    const account = await getAdminAuth().getUser(uid);
    return account.email?.toLowerCase() === POSTMAX_OWNER_EMAIL && account.emailVerified === true && account.disabled !== true;
  } catch {
    return false;
  }
}
