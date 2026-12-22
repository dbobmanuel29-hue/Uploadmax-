# PostMax

PostMax is a responsive social media management platform built with Next.js, TypeScript, Tailwind CSS, Firebase Authentication, Firestore, and Cloudinary.

## Current implementation status

PostMax is under active development. Code in the repository does not by itself prove that production credentials, provider approvals, deployment, or end-to-end tests are complete.

### Implemented in the codebase

- Public marketing pages and responsive navigation.
- Firebase email/password registration and login, Google sign-in, password reset, email verification, and session persistence.
- Firebase Admin server initialization and ID-token verification.
- User profile synchronization, personal workspaces, membership, invitations, role checks, and workspace administration.
- Firestore default-deny security rules, with server routes enforcing access through Firebase Admin.
- Authenticated Cloudinary image/video uploads and per-user media metadata. The original selected file is uploaded without browser-side compression or re-encoding.
- Gemini caption-writing endpoint.
- Customer review submission and admin review management.
- Persistent workspace drafts and scheduled-post records, content library, calendar listing, and rescheduling.
- Instagram OAuth connection, account selection, encrypted token storage, media listing, image/video/carousel publishing, published-post history, and account insights API.
- Developer Centre foundation: developer app registration, API keys, OAuth authorization/token flows, read-only REST API, read-only MCP tools, webhooks, and usage/audit views.
- Admin user management, audit logging, site content/page editing foundations, and workspace ownership-transfer flows.

### Not yet complete or verified

- TikTok OAuth, profile connection, Content Posting API, publishing, and post-status tracking.
- Facebook, LinkedIn, and X integrations.
- Automatic background publishing for scheduled posts. Scheduled records are persisted, but a production worker/queue that publishes them automatically is not yet implemented.
- Full social inbox, messaging/comment ingestion, and campaign workflows.
- Paystack/Stripe checkout, payment webhooks, and production subscription enforcement.
- Full Developer API/MCP write operations.
- Final end-to-end verification of all admin/site-editor edge cases and multi-workspace ownership-transfer scenarios.
- Live production verification of every integration after deployment.

## Development phases

1. Core application, authentication, workspaces, media storage, and foundation.
2. Workspace/admin operations and customer-facing platform completion.
3. Developer Centre, public API, OAuth, MCP, and webhooks (foundation implemented; write operations remain).
4. Social integrations. Instagram is implemented; TikTok is the next integration.
5. Publishing automation, inbox/campaign workflows, billing, analytics expansion, and production hardening.

## Development

```bash
npm install
npm run dev
```

Before production deployment, run:

```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run lint
npm run build
```

## Backend configuration

See [BACKEND_SETUP.md](./BACKEND_SETUP.md) for Firebase, Vercel environment variables, Cloudinary, Gemini, Firestore rules, and verification steps.

The Firebase project currently used for PostMax is `postmax-6d59b`. Do not create a second Firebase project unless there is a deliberate migration plan.

Never commit service-account credentials, API secrets, or private OAuth credentials. Server-only secrets must not use a `NEXT_PUBLIC_` prefix.

## Deployment

GitHub repository: https://github.com/dbobmanuel29-hue/Uploadmax-.git

Production domain: https://uploadmax.vercel.app/

Vercel should deploy commits pushed to the `main` branch, subject to deployment limits. Production functionality must be verified after a successful deployment; a GitHub commit or passing CI run is not proof that production has updated.
