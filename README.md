# Clarix

**AI-powered project management for modern teams.**

Clarix is a full-stack project management app — workspaces, projects, Kanban/list/calendar views, exports, real-time team collaboration, and AI assistance ranging from task-writing support to a workspace-aware copilot chat — built on Next.js 16 and the App Router, with a multi-tenant architecture designed around strict workspace isolation.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Scripts](#scripts)
- [Testing](#testing)
- [Security](#security)
- [Deployment](#deployment)
- [Future Improvements](#future-improvements)
- [License](#license)

---

## Overview

Enterprise tools (Jira, Asana) are powerful but heavy; simple tools (Trello) are light but lack intelligence. Clarix sits between the two: a clean, fast project management app with AI woven into the workflow — without enterprise complexity.

Every workspace in Clarix is a fully isolated tenant — a user in Workspace A can never see, query, or modify data in Workspace B, enforced at the server-action layer, not just hidden in the UI. Within a workspace, teams organize work into projects, each viewable as a Kanban board, a filterable list, a calendar, or an analytics dashboard. AI assistance is available throughout the workflow: writing descriptions, breaking tasks down, suggesting priorities, summarizing projects — and a copilot chat that answers questions about the workspace's actual data and proposes task changes for explicit confirmation.

## Features

**Workspaces & Teams**
- Multi-tenant workspaces with members and roles (owner / admin / member), enforced server-side
- Email invitations (via Resend) with a branded acceptance page (workspace logo, name, inviter, and role), explicit join action, account-switch handling, resend, expiry display, and live member-page updates
- Role permission summaries in the invite flow and members settings — everyone sees what each role can do
- Workspace branding color and logo (upload/remove, shown in the sidebar switcher, invite page, and invitation emails), with the color as the fallback icon
- Workspace switcher for users who belong to more than one workspace
- Optional sample-project seeding during onboarding, so new workspaces are never empty
- Workspace-wide activity feed with day grouping and cursor-based pagination

**Projects & Tasks**
- Kanban board with keyboard-accessible drag-and-drop (dnd-kit) and live updates across sessions (Pusher)
- List view with status/priority/assignee filters, personal saved filter views, and bulk multi-select actions
- Calendar view (react-big-calendar) with drag-to-reschedule
- Per-project analytics: status/priority breakdowns, completion trends, assignee workload, date-range filtering, burndown chart
- Tasks carry status, priority, assignee, due date, comments, attachments, dependencies, labels, and a full activity log
- Colored labels — managed in workspace settings, assigned from the task sidebar, shown as chips, and filterable in the list view
- Task dependencies ("blocked by") with circular-dependency prevention
- Recurring tasks (daily/weekly/monthly) that spawn their next instance on completion
- Project archiving, restore, and reusable project templates
- Trash with restore, undo, and configurable auto-purge retention (default 30 days)
- CSV and PDF export — per project and workspace-wide

**AI Assistance** (Google Gemini via the Vercel AI SDK)
- Streamed task-description generation from a title
- AI task breakdown into suggested subtasks
- Priority suggestions based on task content
- AI-written project summaries on the analytics page
- **AI copilot** — a chat assistant grounded in a bounded snapshot of the workspace (projects, recent tasks, members, aggregates)
- **Copilot actions** — the copilot can propose task changes (set status, assign, create) as confirmation cards. Nothing happens without explicit approval, and confirmed actions run through the same permission-enforced server actions as the UI. Deletion is never available through the copilot.

**Collaboration**
- Comments with a Tiptap rich-text editor, markdown rendering, inline attachments, and @mentions
- File attachments (images and documents) via Cloudinary, with correct cleanup on delete
- In-app notifications (assignment, comments, mentions, invitations, due dates) with type grouping and a live unread badge
- Email notifications (Resend) with granular per-type preferences
- Real-time updates (Pusher): Kanban changes, notification badge, member list, invitation events
- Workspace-wide search plus a Cmd+K command palette

**Auth & Account**
- Email/password (bcrypt-hashed) and Google OAuth, via Auth.js v5
- Forgot/reset password flow: single-use hashed tokens with expiry, rate-limited and enumeration-safe
- Change password from account settings (current password verified)
- Profile avatars: upload/remove with server-side image validation

**Quality**
- Dark mode, fully responsive down to phone widths (375px), keyboard-navigable, screen-reader-tested
- SEO-correct public pages (metadata, sitemap, robots.txt, structured data) alongside fully noindexed authenticated pages
- Guided product tour — a zero-dependency spotlight walkthrough on the dashboard that auto-starts for new users and is restartable from profile settings
- Error monitoring via Sentry, with source maps uploaded on build

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, React Compiler) |
| Language | TypeScript |
| Database | MongoDB + Mongoose |
| Auth | Auth.js v5 (Credentials + Google) |
| Styling / UI | Tailwind CSS v4, shadcn/ui, lucide-react |
| Forms / validation | React Hook Form + Zod v4 |
| Drag & drop | dnd-kit |
| Rich text / markdown | Tiptap + react-markdown |
| Calendar | react-big-calendar |
| Charts | recharts |
| AI | Vercel AI SDK + Google Gemini |
| File storage | Cloudinary |
| Email | Resend |
| Real-time | Pusher |
| PDF generation | @react-pdf/renderer |
| Dates / utilities | date-fns |
| Testing | Vitest + mongodb-memory-server |
| Error monitoring | Sentry |

## Architecture

- **Server Actions, not a REST API.** All mutations (`src/actions/`) run as Next.js Server Actions, validated with Zod schemas (`src/lib/validations/`) before touching the database. Route handlers exist only where they must: uploads, AI streaming, copilot, exports, search, activity pagination, auth.
- **Tenant isolation is enforced server-side**, not just by hiding UI. Every query that touches workspace-scoped data filters by `workspaceId`, and permission checks (`src/lib/authorization.ts`, `src/lib/permissions.ts`) run before any read or write — verified by a dedicated cross-workspace isolation test suite.
- **Data access layer** (`src/lib/dal/`) centralizes read queries used by Server Components, keeping permission checks out of the page components themselves.
- **Cascading deletes** (`src/lib/cascade.ts`) clean up tasks, comments, attachments (including the actual Cloudinary files), and dependency references when a task, project, or workspace is deleted.
- **Real-time via Pusher** — tenant-scoped private channels (per project, per user, per workspace). Broadcasts are best-effort and never block the mutation that triggered them.
- **Email via Resend** — best-effort, scheduled with Next.js `after()`, HTML-escaped templates. The app degrades gracefully when no API key is configured.
- **AI grounding** — the copilot receives a bounded, workspace-scoped snapshot (project list, most-recently-updated tasks up to a cap, members, aggregates — all with their IDs) inside its system prompt. Every AI surface is membership-checked and rate-limited.
- **Copilot actions are confirmation-gated.** The copilot's only tool (`proposeAction`) is schema-validated and deliberately has no server-side execute logic — proposals stream to the client over a small NDJSON protocol, render as confirmation cards with server-resolved display names (so cards never show hallucinated titles), and run only after the user confirms — through the exact same permission-enforced server actions the UI uses. Deletion is excluded at the schema level.
- **Fixed-public-id Cloudinary assets** — avatar and workspace logo uploads overwrite a single per-user / per-workspace asset (`clarix/avatars/{userId}`, `clarix/workspace-logos/{workspaceId}`), so replacement never orphans files, and workspace deletion removes the logo asset too. Cleanup is a no-op for non-Cloudinary (e.g., Google) avatars.
- **Rate limiting** — an in-memory limiter guards AI, copilot, search, export, upload, and activity endpoints, plus the cheap-to-abuse actions (invitations, registration, comments, password resets). Per-instance best-effort on serverless; see Future Improvements.

## Project Structure

```
src/
├── actions/        # Server Actions (mutations), one file per domain
├── app/
│   ├── (auth)/      # login, register, forgot/reset password
│   ├── (main)/      # authenticated app, under [workspaceSlug]
│   ├── api/         # route handlers (uploads, AI, copilot, exports, search, activity, auth)
│   └── invite/      # invitation acceptance flow
├── components/      # organized by feature (tasks, projects, ai, members, ...)
├── hooks/
├── lib/
│   ├── dal/         # data access layer — read queries
│   └── validations/ # Zod schemas
├── models/          # Mongoose schemas
└── types/
```

## Getting Started

### Prerequisites

- Node.js 22+
- A MongoDB instance (local, or free tier on [Atlas](https://www.mongodb.com/cloud/atlas/register))

### Setup

```bash
git clone https://github.com/maaz-afzal/clarix.git
cd clarix
npm install
cp .env.example .env.local
```

Fill in `.env.local` using the table below, then:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | Yes | Connection string |
| `AUTH_SECRET` | Yes | Generate with `openssl rand -hex 32` |
| `AUTH_URL` | Yes | App URL; used by Auth.js for OAuth callback construction |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | For Google login | From [Google Cloud Console](https://console.cloud.google.com/apis/credentials) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | For AI features | Powers description generation, breakdowns, summaries, and the copilot |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | For file uploads | From [Cloudinary console](https://cloudinary.com/console) |
| `RESEND_API_KEY` | For email | Email notifications and invitation emails; skipped without a key |
| `EMAIL_FROM` | Optional | From address; falls back to Resend's onboarding sender |
| `PUSHER_APP_ID` / `PUSHER_KEY` / `PUSHER_SECRET` / `PUSHER_CLUSTER` | For real-time | Server-side Pusher credentials; real-time is skipped without them |
| `NEXT_PUBLIC_PUSHER_KEY` / `NEXT_PUBLIC_PUSHER_CLUSTER` | For real-time | Client-side Pusher config |
| `NEXT_PUBLIC_SITE_URL` | Yes | Used for invite links, email links, sitemap, and Open Graph tags |
| `SENTRY_AUTH_TOKEN` | Optional | For source map uploads during `next build` |
| `CRON_SECRET` | For scheduled Trash cleanup | Bearer secret checked by `/api/cron/trash`; Vercel Cron calls it daily from `vercel.json`. Expired Trash is also purged when Trash is opened |

Email and real-time integrations are optional: without their keys the app keeps working and simply skips those effects.

## Scripts

```bash
npm run dev          # development server
npm run build        # production build
npm run start         # run the production build
npm run lint          # ESLint
npm test              # run the test suite once
npm run test:watch    # watch mode
```

## Testing

The test suite runs against a real MongoDB instance (`mongodb-memory-server`), not a mocked database layer — only true third-party boundaries (Cloudinary's SDK) are mocked. Coverage focuses on what actually breaks production apps:

- Cross-workspace tenant isolation (a member of Workspace A can never read or mutate Workspace B's data)
- Permission checks for every role combination
- Open-redirect safety on post-login callback URLs
- Correct `resource_type` handling when deleting non-image Cloudinary attachments
- Domain logic of the newer features: dependency cycle prevention, bulk-operation boundaries, password-reset token lifecycle (hashing, expiry, single use), password-change verification, avatar-upload validation, cursor pagination, template creation, recurring-task spawning, label assignment and cascade cleanup, invitation preview states, explicit acceptance and resend token refresh, workspace branding palette and logo upload/removal enforcement, and AI context isolation
- Copilot proposal schemas — allowed action types, ID validation, and display-name resolution
- Schema-behavior regressions — e.g., a guard against Zod `.partial()` defaults leaking into task updates

## Security

- Passwords hashed with bcrypt; sessions via Auth.js v5 (JWT)
- Password reset tokens stored hashed (SHA-256), single-use, expiring after one hour; the request flow is rate-limited and returns identical responses whether or not an account exists
- Password changes verify the current password, and reject a new password identical to the old one
- Avatar and workspace logo uploads are image-only (extension, MIME type, and magic-byte checks), size-capped, rate-limited, and restricted to workspace owners/admins
- Every server action re-verifies the caller's workspace membership and role — the client is never trusted
- Input validated with Zod on every mutation, server-side, regardless of client-side validation
- Rate limiting on AI, copilot, search, export, upload, and activity endpoints, plus the invitation, registration, comment, and password-reset actions
- Private routes are excluded from both `robots.txt` and page-level `<meta name="robots">`
- The AI copilot cannot mutate anything directly: its only tool is schema-validated, carries no server-side execute logic, and every proposed change requires explicit user confirmation before running through the permission-enforced server actions. Deletion proposals are excluded at the schema level.

## Deployment

Deploys cleanly to [Vercel](https://vercel.com):

1. Set the required variables from the table above in the Vercel project's environment variables (optional integrations can be added later — the app degrades gracefully without them)
2. Add `https://<your-domain>/api/auth/callback/google` to your Google OAuth app's authorized redirect URIs
3. Push to `main` — Vercel builds and deploys automatically

## Future Improvements

- **Browser-level E2E tests** — the current suite covers server-side logic; full user-flow tests (login → workspace → task creation → drag-and-drop) are the next testing frontier
- **Session invalidation on password change** — JWT sessions currently expire naturally (30 days); revoking them immediately would need a password-change timestamp check or token versioning
- **Distributed rate limiting** — the in-memory limiter is per-instance; a store like Upstash Redis would make limits exact across serverless instances
- **Copilot conversation persistence** — chat history is session-scoped today; persisted threads would let users revisit past answers
- **Copilot action follow-up narration** — after a confirmed action the card carries the feedback, but the copilot doesn't yet narrate the outcome; a follow-up model call would close the loop

## License

MIT — see [LICENSE](./LICENSE).