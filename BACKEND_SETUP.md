# PostMax backend foundation

This document describes the backend code currently in the repository and how to configure it. The public website and dashboard UI are intentionally preserved.

**Important:** An implemented route is not proof that production credentials are configured or that the route has passed end-to-end testing. The latest production deployment must be successful before live verification.

## Existing Firebase project

PostMax already uses the Firebase project:

- Project ID: `postmax-6d59b`
- Firebase Authentication: email/password and Google
- Firestore: user profiles, personal workspaces, membership records, and media metadata
- Firebase Admin SDK: trusted server-side API access

Do not create another Firebase project for this existing application.

## Implemented backend code

- Firebase Web SDK initialization from public Firebase web-app configuration.
- Firebase Admin SDK initialization from server-only service-account credentials.
- Email/password registration and login.
- Google popup sign-in.
- Password-reset email requests.
- Email verification delivery and verification-state checking.
- Authenticated profile creation/synchronization.
- Personal workspace onboarding and owner membership records.
- Firestore rules with default-deny behavior. User profile reads are owner-only; workspace reads require membership. Server routes use Firebase Admin and must enforce their own ownership checks.
- Health endpoint at `/api/health`, which reports whether expected integration environment variables are present.
- Cloudinary signed image/video upload authorization.
- Cloudinary upload metadata verification and per-user Firestore media records.
- Gemini caption writing endpoint at `/api/ai/write`.
- Firestore-backed customer reviews at `/api/reviews`.

These items are implemented in code but still require a successful production deployment and end-to-end verification.

## Vercel environment variables

Set values for the appropriate Preview and Production environments in Vercel.

### Firebase Web App configuration

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`

The public values come from Firebase Console → Project settings → Your apps.

### Firebase Admin credentials

- `FIREBASE_PROJECT_ID` — should be `postmax-6d59b`.
- `FIREBASE_SERVICE_ACCOUNT_JSON` — the complete service-account JSON value.

Keep the service-account JSON private. Never commit it, expose it through a `NEXT_PUBLIC_` variable, or send it in chat. If the private key is ever exposed, revoke and rotate it in Google Cloud.

### Cloudinary media uploads

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

These are server-side values. The browser receives a short-lived upload signature from the authenticated server route and uploads the selected original file directly to Cloudinary.

### Gemini caption writing

- `GEMINI_API_KEY`

This must be configured as a server-only Vercel environment variable. Do not prefix it with `NEXT_PUBLIC_`.

### Payments — future phase

- `PAYSTACK_SECRET_KEY`

Paystack is not integrated yet. Do not add a live key or advertise paid subscriptions as operational until the payment initialization, verification, webhook signature validation, subscription state, cancellation, and plan-limit enforcement are implemented and tested.

### Social integrations — future phase

OAuth credentials will be introduced individually as each official platform integration is built. Each platform has its own developer application, redirect URLs, scopes, app review/approval, API limits, and publishing restrictions.

## Firestore rules

The repository includes:

- `firebase.json`
- `firestore.rules`
- `firestore.indexes.json`

The rules default-deny client access except for explicitly allowed owner/member reads. Server-side Firebase Admin SDK operations bypass Firestore Security Rules, so every API route must verify the Firebase ID token and enforce user/workspace ownership itself.

Before deploying rules, confirm the selected Firebase project is `postmax-6d59b`. From the repository root, with Firebase CLI installed and authenticated:

```bash
firebase use postmax-6d59b
firebase deploy --only firestore:rules,firestore:indexes
```

Do not deploy to a different Firebase project by accident.

## Verification checklist

After configuring environment variables and obtaining a successful Vercel deployment:

1. Open `https://uploadmax.vercel.app/api/health`.
2. Confirm Firebase Admin, Cloudinary, and Gemini report configured when their environment variables are present. This endpoint checks configuration presence, not full provider connectivity.
3. Register a test account using email/password.
4. Verify the email, sign out, and sign back in.
5. Test Google sign-in.
6. Request a password reset.
7. Complete onboarding and confirm the profile/workspace records are created only once, with stable creation timestamps.
8. Upload a small image and video; confirm the original files appear in Cloudinary and metadata appears under the authenticated user's Firestore media subcollection.
9. Confirm one user cannot read another user's media or profile.
10. Test Gemini caption generation with a configured key.
11. Submit a customer review and verify it remains after refresh and sign-in on another browser.

## Known boundaries

- The app uses Cloudinary for uploaded media. Firebase Storage is not the current upload path.
- Preview URLs may use Cloudinary transformations; the stored source upload is not browser-compressed.
- There is not yet a social account connection or publishing engine.
- Scheduling, background jobs, payments, subscription enforcement, production analytics, and notifications remain future backend phases.
- The Developer Centre is deferred until the major customer-facing backend is complete.
