import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { browserLocalPersistence, browserPopupRedirectResolver, getAuth, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

export function isFirebaseClientConfigured() {
  // Next.js only inlines public environment variables when referenced directly.
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  );
}
let app: FirebaseApp | undefined;
let auth: Auth | undefined;
export function getFirebaseApp() {
  if (!isFirebaseClientConfigured()) throw new Error("Firebase is not configured yet. Add the NEXT_PUBLIC_FIREBASE_* values from your Firebase project settings.");
  if (!app) app = getApps().length ? getApp() : initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  });
  return app;
}
export function getFirebaseAuth(): Auth {
  if (auth) return auth;
  const firebaseApp = getFirebaseApp();
  try {
    // Explicitly restore auth from durable browser storage on every fresh visit.
    // IndexedDB is preferred, with localStorage persistence as a browser fallback.
    auth = initializeAuth(firebaseApp, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  } catch (error) {
    // Fast Refresh or another module may already have initialized this app's Auth instance.
    if (error && typeof error === "object" && "code" in error && error.code === "auth/already-initialized") {
      auth = getAuth(firebaseApp);
    } else {
      throw error;
    }
  }
  return auth;
}
export function getFirebaseDb(): Firestore { return getFirestore(getFirebaseApp()); }
export function getGoogleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}
