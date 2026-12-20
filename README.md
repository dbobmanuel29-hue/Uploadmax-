# PostMax

PostMax is a responsive social media management platform built with Next.js, TypeScript, Tailwind CSS, and Firebase.

## Current status

The project is under active development. The latest main branch also includes the authenticated media library API foundation. The public website and workspace interface are in place, with Firebase Authentication and the initial profile/workspace onboarding flow being connected.

Implemented:
- Public marketing pages and responsive navigation.
- Email/password and Google authentication UI backed by Firebase.
- First-time user onboarding for workspace name, role, goals, and preferred social platforms.
- Authenticated profile and workspace setup API routes using Firebase Admin.
- Workspace shell that uses the signed-in user's profile rather than fictional sample identities.
- Honest empty states for features that are not yet connected.
- A custom PostMax favicon.

Not yet integrated:
- Social network OAuth and account connections.
- Publishing and post scheduling.
- Real inbox messages, analytics ingestion, and campaign reporting.
- Media storage and uploads.
- AI assistant, billing, and team collaboration.

Reviews on the public website are intentionally retained. Other fictional/demo account records, sample conversations, sample campaigns, and seeded hashtag groups are being removed.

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
npm run build
```

## Firebase configuration

The application uses Firebase Authentication in the browser and Firebase Admin on the server. Configure the required Firebase public configuration values and the server-only service account JSON in the deployment environment. Never commit service-account credentials or other secrets.

The Firebase project currently used for PostMax is `postmax-6d59b`.

## Original media quality requirement

The intended upload architecture must preserve each uploaded source file as an unchanged original master. Do not silently compress, resize, transcode, lower bitrate/frame rate, remove streams, or overwrite the original. Any compatibility copy or derivative must be stored separately and created only with clear user intent. Social platforms may independently re-encode media after publishing.

## Deployment

GitHub repository: https://github.com/dbobmanuel29-hue/Uploadmax-.git

Production domain: https://uploadmax.vercel.app/

Vercel should deploy commits pushed to the `main` branch. The app is located in the repository root and uses the standard Next.js build command:

```bash
npm run build
```

A successful GitHub commit triggers Vercel's automatic deployment process, subject to Vercel account and deployment limits.
