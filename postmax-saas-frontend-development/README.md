# PostMax

A premium, responsive social media management **frontend preview** built with Next.js App Router, TypeScript, Tailwind CSS, Lucide icons, and Recharts. It includes a public marketing site, authentication and onboarding flows, a complete sample user workspace, and a separate sample administration interface.

> **Important:** This release is an interactive frontend demonstration. It does **not** create real accounts, upload files, connect social networks, publish or schedule posts, deliver messages or emails, process payments, run AI, or authorize real admins. All displayed account, analytics, billing, status, and admin data is illustrative. UI actions are local previews unless explicitly stated otherwise.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The frontend preview requires **no environment variables**. An optional `.env.example` lists placeholders for future secure backend integrations. Do not commit real credentials.

Production checks:

```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

The `/api/health` endpoint reports frontend-preview availability; it does not claim that databases or third-party integrations are online.

## Routes

- `/` — full public homepage
- `/about`, `/features`, `/pricing`, `/contact`, `/help`, `/faq`, `/privacy`, `/terms`, `/cookies`, `/status` — complete public pages
- `/auth/sign-in`, `/auth/sign-up`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`, `/auth/verified`, `/auth/resend-verification`, `/auth/two-factor`, `/auth/account-recovery`, `/auth/accept-invite`, `/auth/onboarding` — authentication and onboarding UI previews
- `/app` — sample user overview; sidebar links lead to composer, library, calendar, content lists, accounts, analytics, inbox, campaigns, hashtags, AI, team, reports, billing, settings, support, and notifications
- `/admin` — intentional **sample admin preview entry screen**; admin navigation includes overview, users, subscriptions, moderation, integrations, support, system, admin directory, audit, and security

The user workspace does not link to admin controls. The admin preview contains fictional records only. Selecting an admin role or entering the preview is **not authentication or authorization**. Before connecting real data, protect every admin route, API operation, and permission check on the server.

## Frontend behavior

- The interface uses one consistent light editorial theme. Motion includes scroll reveals, page transitions, floating hero imagery, animated progress, and hover micro-interactions, with `prefers-reduced-motion` support.
- Sidebar state persists in browser local storage; admin preview role is session-scoped.
- Navigation, search, tabs, filters, forms, drawers, dialogs, dropdowns, notifications, charts, and calendar navigation are interactive.
- Public pages, workspace pages, admin pages, and authentication screens include additional contextual sections so every route feels complete rather than ending at its primary workflow.
- Local file selection and drag-and-drop use browser `File` objects and object URLs for image/video previews. Files are **not uploaded**. No image or video transforms are performed by the preview. Media selected in the browser is lost when the page is left/refreshed.
- Sample data can be filtered and locally adjusted during a session. This is not durable persistence. Sample CSV exports download real files clearly marked as demonstrations.
- Static sample AI writing templates show the assistant UX. No AI provider is called. Text can be handed to the composer through browser session storage.
- Toasts and inline notices explain whenever an action needs a real integration. Publishing, sending, billing, and admin actions never claim success against a real service.

## Original media design requirement

For the future backend, treat the uploaded **source file as an unchanged archival master**. Never silently compress, resize, transcode, lower bitrate/frame rate, remove streams, or overwrite it. Record the original filename, MIME type, size, resolution, duration, and available FPS/codec metadata. Store any user-requested **Create Compatible Copy** derivative separately, with explicit destination compatibility warnings and provenance. Support resumable uploads where the chosen storage service permits them. Social platforms may re-encode media after receiving it; PostMax cannot prevent platform-side processing. The bundled photographs in `public/images` are optimized **UI artwork**, not actual stored archival masters.

## Architecture

- `src/app` — App Router pages, API health route, loading/error/404 states
- `src/components/public` — marketing pages and site chrome
- `src/components/auth` — auth/onboarding screens
- `src/components/app` — user workspace shell and feature pages
- `src/components/admin` — separate admin shell and operational pages
- `src/components/ui.tsx`, `src/components/providers.tsx` — shared UI, theme, toast, and notification state
- `src/lib/types.ts`, `src/lib/demo-data.ts`, `src/lib/services.ts` — typed models, clearly sample data, and replaceable service contracts
- `src/db` — optional Drizzle/PostgreSQL starter wiring, unused by the frontend preview

## Future integration plan

1. Add Firebase Authentication and secure server-side session verification. Connect signup, login, recovery, email verification, and 2FA flows.
2. Add Firestore or an equivalent data layer for users, workspaces, posts, approvals, notifications, campaigns, tickets, and audit logs. Replace demonstration services with authenticated adapters.
3. Add original-file object storage (Cloudinary configured for original preservation or another suitable provider) with secure uploads, immutable source masters, separate derivatives, metadata extraction, and retry/resume support.
4. Add official platform OAuth and approved publishing/messaging APIs. Store tokens server-side and validate current platform restrictions.
5. Add secure billing via a payment provider, AI via a server-side proxy, analytics ingestion, and production monitoring.
6. Enforce admin roles and every sensitive operation on the server. Never rely on a browser gate or hidden button for security.

## Vercel deployment

Intended GitHub repository: **https://github.com/dbobmanuel29-hue/Uploadmax-.git**

This application lives in the **repository root**, not a nested app folder. Import the repository directly into Vercel with:

- Framework preset: **Next.js**
- Root directory: **`.`** (repository root)
- Build command: **`npm run build`** (default)
- Output directory: **Next.js default / automatic**
- Install command: **`npm install`** (default)

No environment variables are needed for the frontend preview. Add server-only secrets in Vercel project settings **only when** corresponding backend services are implemented. This sandbox may not be a Git checkout; verify the remote in your own clone before pushing. This README records the requested target URL, not a claim that code has been pushed.

## Image credits

Editorial demo imagery is locally bundled from Pexels photographs by Ron Lach, The Lazy Artist Gallery, AEN Studio, Hanna Pad, Skyler Ewing, Cemrecan Yurtman, Matheus Bertelli, Leeloo The First, Tima Miroshnichenko, and Ivan S. All images are used as illustrative interface artwork.
