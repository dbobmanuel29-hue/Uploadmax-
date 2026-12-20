# PostMax backend setup

This repository now contains the first Firebase backend foundation. The existing public site and dashboard design are intentionally preserved.

## Current implementation

- Firebase Web SDK initialization from public Firebase web-app configuration.
- Firebase Admin SDK initialization from server-only service-account credentials.
- Email/password registration and login.
- Google popup sign-in.
- Password-reset email requests.
- Email verification delivery and verification-state checking.
- Authenticated server endpoint to create/synchronize a user's Firestore profile.
- Initial Firestore rules with default-deny access; user profile reads are owner-only.
- Health endpoint that reports whether server integrations have credentials configured.
- Environment variable template in `.env.example`.

These features are wired in code but are not live until the Firebase project and Vercel environment variables are configured.

## 1. Create the Firebase project

1. Open https://console.firebase.google.com/ and choose **Add project**.
2. Use the project name **PostMax** (the project ID can be a unique available variation).
3. Register a Web App in Project settings. Do not enable Firebase Hosting; the frontend remains on Vercel.
4. Copy the Web App configuration values into the Vercel environment variables listed below.
5. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**.
6. In **Authentication → Settings → Authorized domains**, add the production Vercel hostname and any custom PostMax domain.
7. In **Firestore Database**, create a database in production mode. Choose the database location carefully; it cannot be changed later.
8. In **Project settings → Service accounts**, generate a private key for the Admin SDK. Keep it private.

## 2. Configure Vercel environment variables

Add these to the PostMax Vercel project for Preview and Production as appropriate:

### Firebase Web App values

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` (if shown)
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` (if shown)

### Firebase Admin values

- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON`

For `FIREBASE_SERVICE_ACCOUNT_JSON`, paste the entire service-account JSON document as one environment-variable value. Do not commit the JSON file, expose it with a `NEXT_PUBLIC_` prefix, or send it in chat.

Redeploy after adding the variables.

## 3. Deploy Firestore rules

The repository includes `firestore.rules` and `firebase.json`. Install the Firebase CLI locally, sign in to the correct Google account, select the PostMax project, then deploy:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules,firestore:indexes
```

The initial rules deliberately deny direct client writes. Application writes should go through authenticated server routes until each collection has narrowly scoped ownership and validation rules.

## 4. Verify the foundation

After the Firebase environment variables are configured and Vercel has redeployed, open:

`https://uploadmax.vercel.app/api/health`

The response should report Firebase Admin as configured. Then test:
- Create an account with email/password.
- Receive and follow the verification email.
- Sign in with email/password.
- Sign in with Google.
- Request a password reset.

## 5. Secrets still required for later phases

Cloudinary:
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Payments:
- `PAYSTACK_SECRET_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

These are server-only secrets. Never place secret keys in frontend code or variables beginning with `NEXT_PUBLIC_`.

Social OAuth credentials will be added individually for each official platform integration. Each platform requires its own developer application, review/approval where applicable, redirect URLs, scopes, and production permissions.
