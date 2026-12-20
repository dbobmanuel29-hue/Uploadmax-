# PostMax

PostMax is a responsive social media management platform built with Next.js, TypeScript, Tailwind CSS, Firebase Authentication, Firestore, and Cloudinary.

## Current implementation status

The project is under active development. Code being present in the repository does not by itself mean that production credentials, deployment, platform approvals, or end-to-end tests are complete.

Implemented in the codebase:
- Public marketing pages and responsive navigation.
- Firebase email/password registration and login.
- Firebase Google popup sign-in.
- Password-reset email requests and email-verification flow.
- Browser session persistence and remember-me behavior.
- Firebase Admin server initialization and ID-token verification.
- Authenticated user profile synchronization.
- Initial personal workspace onboarding and membership records.
- Firestore default-deny security rules, with narrowly scoped profile/workspace reads.
- Authenticated Cloudinary signed image/video upload flow.
- Per-user media metadata stored in Firestore.
- Gemini caption-writing API endpoint.
- Customer review submission and public review API.

Not implemented yet:
- Social network OAuth and account connections.
- Publishing and post scheduling.
- Background publishing workers and retry queues.
- Paystack subscriptions, payment webhooks, and plan enforcement.
- Production analytics ingestion and reporting.
- Real inbox messages and team collaboration.
- Full admin moderation and production operational workflows.

The Developer Centre and its API/OAuth/MCP features are separate work and are intentionally deferred until the major customer-facing backend is complete.

## Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Before production deployment, run:

```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run lint
npm run build
```

## Backend configuration

See [BACKEND_SETUP.md](./BACKEND_SETUP.md) for the existing Firebase project, Vercel environment variables, Cloudinary, Gemini, Firestore rules, and verification steps.

The Firebase project currently used for PostMax is `postmax-6d59b`. Do not create a second Firebase project unless there is a deliberate migration plan.

Never commit service-account credentials, API secrets, or private OAuth credentials. Server-only secrets must not use a `NEXT_PUBLIC_` prefix.

## Original media quality requirement

The upload flow sends the selected source file directly to Cloudinary and does not browser-compress, resize, or re-encode the uploaded original. The library may request transformed preview URLs for display; those previews are not the stored original master. Social platforms may independently re-encode media after publishing.

## Deployment

GitHub repository: https://github.com/dbobmanuel29-hue/Uploadmax-.git

Production domain: https://uploadmax.vercel.app/

Vercel should deploy commits pushed to the `main` branch, subject to Vercel deployment limits. Production functionality must be verified after a successful deployment; do not treat a GitHub commit as proof of a live deployment.
