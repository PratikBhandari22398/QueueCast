# QueueCast

**Smart Campus Queue Management System** · **Vertical:** Campus Administration & Student Services

QueueCast eliminates congested hallway waiting lines at college administrative offices through verified digital queues, server-enforced Role-Based Access Control (RBAC), atomic turn transitions, live updates, and proactive two-ahead turn notifications.

> **Current Live Deployment Status:** **Deployment pending.** QueueCast is verified locally and against an isolated Supabase staging environment. No hosted production URL is deployed yet.

---

## Table of Contents

- [Problem Statement](#problem-statement)
- [Target Audience](#target-audience)
- [Solution Overview](#solution-overview)
- [How the Application Works](#how-the-application-works)
- [Role Workflows](#role-workflows)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture Overview](#architecture-overview)
- [Database Overview](#database-overview)
- [Local Installation](#local-installation)
- [Environment Variable Setup](#environment-variable-setup)
- [Supabase Setup & Migrations](#supabase-setup--migrations)
- [Testing Instructions](#testing-instructions)
- [Deployment Instructions](#deployment-instructions)
- [Assumptions & Limitations](#assumptions--limitations)
- [Additional Documentation](#additional-documentation)

---

## Problem Statement

College administrative offices (such as Registrar, Financial Aid, Examinations, Admissions, and ID Card Issuance) experience severe physical crowding during peak academic periods:

- Students lose lecture and study time standing in long physical corridors without knowing counter throughput or remaining wait length.
- Stepping away briefly to attend class risks losing a turn or causing paper-slip disputes.
- Office staff rely on manual rosters or shouting names across crowded hallways instead of handling verified requests sequentially.

---

## Target Audience

- **College Students:** Seeking transparent, remote queue entry and timely walk-over alerts without waiting outside offices.
- **Office Staff:** Front-desk staff processing student requests at specific campus counters cleanly and sequentially.
- **Campus Administrators:** Office coordinators governing student identity verification, queue capacity, staff assignments, and system security.

---

## Solution Overview

QueueCast replaces physical campus queues with one authoritative PostgreSQL-backed digital queue system:

1. **Identity-Gated Access:** Students register with their college email and Student ID and remain blocked on the server until approved by an Administrator.
2. **Atomic Digital Tickets:** Approved students claim a unique ticket in an active office queue with duplicate-ticket and sequence-ordering guarantees enforced in SQL transactions.
3. **Real-Time Visibility & Alerts:** Students track the currently serving ticket and remaining turns ahead, receiving an automatic in-app alert once when exactly two turns remain ahead.
4. **Role-Scoped Operations:** Staff operate strictly on queues assigned to them; skipped/no-show turns close cleanly and require issuing a fresh end-of-line ticket to rejoin.

---

## How the Application Works

1. A student creates an account at `/register` with full name, college email, Student ID, department, and password.
2. An Administrator reviews the pending registration at `/admin/verifications` and marks the student `approved` or `rejected`.
3. Once approved, the student views currently active queues at `/student`, joins an open office queue, and receives a sequential ticket (e.g., `REG-018`).
4. Assigned Office Staff at `/staff` call the next waiting student atomically (`waiting -> called`), serve them (`called -> completed`), or mark an absent student as skipped (`called -> skipped`).
5. When a waiting ticket reaches **two students remaining ahead**, PostgreSQL atomic transition logic inserts a single deduplicated `two_ahead` notification for the ticket owner.
6. A skipped student can request a new ticket via the rejoin workflow, placing them at the end of the active waiting line.

---

## Role Workflows

### Student Workflow (`/student`, `/student/history`, `/student/notifications`, `/student/profile`)
- Register with college identity details (`pending` until Administrator review).
- View active office queues, active ticket code, `studentsAhead`, and currently serving counter state.
- Join active queues (blocked if unapproved, rejected, or already holding an active ticket in that queue).
- Receive `two_ahead`, `called`, `completed`, and `skipped` notifications with read/unread filtering.
- Inspect masked Student ID (`Reveal`/`Hide`) and update display name (`role` and `approval_status` locked against escalation).
- View complete personal ticket history and rejoin after `skipped` turns under a newly numbered ticket.

### Staff Workflow (`/staff`, `/staff/queues/[queueId]`)
- Inspect only the active/paused campus queues explicitly assigned to that staff member.
- Monitor real-time queue roster updates (`waiting`, `called`, recent completions/skips).
- Call Next eligible student atomically (row-level locking prevents double-calls).
- Mark called turn as Completed or confirm Skip / No-Show.

### Admin Workflow (`/admin`, `/admin/verifications`, `/admin/queues`, `/admin/users`)
- Review pending student registrations with Student ID & department context; approve or reject with audit logging.
- Create queues, edit queue metadata, activate/deactivate office intake, and assign or remove Office Staff per queue.
- Manage user roles (`student`, `staff`, `admin`) and inspect activity/verification summaries.

---

## Key Features

- Handcrafted Cream + Lavender + Ink-bordered editorial UI across public, auth, and workspace routes.
- Role-aware sticky navigation (`Navbar` renders guest actions or active user portal/sign-out controls) and accessible mobile navigation drawer.
- Server-side SSR authentication guards + Supabase Row Level Security (`supabase/migrations/0001`–`0005`).
- Atomic PostgreSQL queue procedures (`join_queue_atomic`, `call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`, `rejoin_skipped_ticket_atomic`).
- Two-ahead deduplicated notification logic backed by `notifications` unique constraint per `(ticket_id, type)`.
- Full Playwright E2E coverage for public/auth guards and gated staging multi-role lifecycle workflows.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (strict mode)
- **Styling & Icons:** Tailwind CSS, `lucide-react`, `clsx`, `tailwind-merge`
- **Backend & Database:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`), PostgreSQL, RLS, Supabase Auth, Realtime subscriptions
- **Validation:** Zod
- **Testing & Quality:** Vitest, Testing Library, Playwright, ESLint, Prettier

---

## Architecture Overview

- **Presentation & Layouts (`src/app/`, `src/components/`):** Semantic App Router pages, reusable UI primitives (`Button`, `Card`, `Badge`, `Input`), auth forms, interactive homepage preview, and role dashboards wrapped in `DashboardShell`.
- **Hooks (`src/hooks/`):** Scoped Supabase Realtime channel bindings (`useStudentQueueRealtime`, `useStaffQueueRealtime`) with clean unsubscribe & snapshot resync.
- **API Route Handlers (`src/app/api/v1/`):** REST handlers parsing validated Zod payloads, enforcing server session & RBAC, rate limiting sensitive routes, and returning uniform error envelopes without stack-trace leaks.
- **Domain Services (`src/services/`):** Encapsulated business workflows (`auth`, `verification`, `queue`, `ticket`, `staff`, `notification`, `user-admin`, `audit`).
- **Database Layer (`supabase/migrations/`):** PostgreSQL schema, atomic RPCs, triggers, constraints, indexes, and RLS policies.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/API.md](docs/API.md) for deep technical details.

---

## Database Overview

SQL migrations live sequentially in `supabase/migrations/`:

1. `0001_initial_schema.sql`: Core tables (`profiles`, `student_verifications`, `queues`, `staff_assignments`, `tickets`, `notifications`, `audit_logs`), foreign keys, `CHECK` constraints, and unique ticket indexes.
2. `0002_atomic_queue_functions.sql`: Row-locked transactional RPC functions (`join_queue_atomic`, `call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`, `rejoin_skipped_ticket_atomic`) and `two_ahead` threshold evaluation.
3. `0003_rls_and_realtime.sql`: Strict Row Level Security policies across `anon`, `student`, `staff`, and `admin`, plus Supabase Realtime publication setup.
4. `0004_security_and_two_ahead_hardening.sql`: Profile privileged-column protection triggers, notification uniqueness/two-ahead hardening, and RPC access restrictions.
5. `0005_fix_security_definer_role_checks.sql`: Security-definer authorization context hardening (`is_trusted_db_or_service_context`, `is_admin`, `is_staff_assigned_to_queue`, `notify_two_ahead_for_queue`) and internal grant scoping.

---

## Local Installation

### Prerequisites
- Node.js LTS (20+ recommended) and npm
- Git
- A Supabase project (plus an isolated staging Supabase project if running DB integration / Playwright lifecycle tests)

### Steps
```bash
git clone https://github.com/PratikBhandari22398/QueueCast.git
cd QueueCast
npm ci
```

Copy [.env.example](.env.example) to `.env.local` and configure your Supabase project values, then start the development server:

```bash
npm run dev
```

Visit `http://localhost:3000`. *(Note: `scripts/seed-dev.ts` can seed local dev accounts when `APP_ENV=development` and `DEV_SEED_PASSWORD` are set.)*

---

## Environment Variable Setup

See [.env.example](.env.example) for the complete template:

- **Public (`NEXT_PUBLIC_*`):** `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- **Server-only:** `APP_ENV`, `SUPABASE_SECRET_KEY` (required for privileged server routes, `audit_logs` writes, and unjoined queue waiting counts — never prefix with `NEXT_PUBLIC_`)
- **Isolated Staging Test Variables:** `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`, `TEST_SUPABASE_SECRET_KEY`
- **Optional Multi-Role Staging E2E Variables:** `E2E_TEST_ENABLED`, `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD`, `E2E_STAFF_EMAIL`/`E2E_STAFF_PASSWORD`, `E2E_STUDENT_EMAIL`/`E2E_STUDENT_PASSWORD`, `E2E_PENDING_STUDENT_*`, `E2E_STUDENT_2_*`

Never commit `.env`, `.env.local`, or real service/secret keys.

---

## Supabase Setup & Migrations

1. Provision separate Supabase projects for **Development / Staging** and **Production**.
2. Apply migrations `0001` through `0005` cleanly in strict numerical order (`supabase db push` or via Supabase SQL Editor):
   - `0001_initial_schema.sql`
   - `0002_atomic_queue_functions.sql`
   - `0003_rls_and_realtime.sql`
   - `0004_security_and_two_ahead_hardening.sql`
   - `0005_fix_security_definer_role_checks.sql`
3. Configure Auth Site URL and Redirect URLs (`/auth/callback`, `/reset-password`) to match `NEXT_PUBLIC_APP_URL`.
4. Bootstrap the first Administrator safely via SQL Editor as documented in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#safe-initial-administrator-bootstrap-no-public-admin-registration) (public Admin signup is intentionally disabled).

---

## Testing Instructions

All project verification commands live in [package.json](package.json):

```bash
npm run format:check       # Prettier formatting verification
npm run typecheck          # TypeScript strict check (tsc --noEmit)
npm run lint               # ESLint (next lint)
npm run test:unit          # Vitest unit suites
npm run test:security      # Vitest API/RBAC security tests
npm run build              # Production Next.js build
```

For live database integration and end-to-end tests against an **isolated staging Supabase project** (guarded fail-closed against `APP_ENV=production` or main URL collisions by [tests/helpers/staging-guard.ts](tests/helpers/staging-guard.ts)):

```bash
# Requires APP_ENV=test and isolated TEST_SUPABASE_* variables pointing to staging
npm run test:integration

# Playwright desktop & mobile E2E (multi-role lifecycle requires E2E_TEST_ENABLED=true & staging E2E_* users)
npx playwright test --reporter=list
```

See [docs/TESTING.md](docs/TESTING.md) and [tests/README.md](tests/README.md) for detailed test matrices.

---

## Deployment Instructions

1. Ensure staging migrations `0001`–`0005` and verification gates pass before production cutover.
2. Provision production environment variables in your host's encrypted secret manager (Node.js runtime, HTTPS, WebSocket support).
3. Apply migrations `0001`–`0005` cleanly to the production database.
4. Build (`npm run build`) and deploy, then verify auth redirect URLs, health checks, and RBAC smoke tests.

Full deployment, backup, and rollback runbooks are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Assumptions & Limitations

- **Live Deployment Status:** Deployment to a public cloud host is pending (`http://localhost:3000` local verification + isolated Supabase staging testing completed; no production host URL is live yet).
- **Rate Limiting Storage:** The current request rate limiter (`src/lib/rate-limit.ts`) operates in-process per server instance; serverless/multi-instance production hosting should pair it with shared Redis/Upstash state as noted in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Multi-Role Playwright Lifecycle Tests:** `tests/e2e/full-queue-lifecycle.spec.ts` skips cleanly unless `E2E_TEST_ENABLED=true` and staging credentials (`E2E_ADMIN_*`, `E2E_STAFF_*`, `E2E_STUDENT_*`, `E2E_PENDING_STUDENT_*`, `E2E_STUDENT_2_*`) are supplied.
- **Advisory Notes (`npm audit`):** Pinned lockfile advisories exist upstream (`next` moderate, `zod` high; dev-only advisories in `vitest`/`vite`/`tinypool`); track upstream minor/patch upgrades after regression verification before production launch.

---

## Additional Documentation

- [docs/PROBLEM_STATEMENT.md](docs/PROBLEM_STATEMENT.md) — Functional requirements & problem framing
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Architecture diagrams & relational data flow
- [docs/API.md](docs/API.md) — `/api/v1` endpoint contracts & response envelopes
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) — WCAG 2.2 AA accessibility targets
- [docs/DEMO.md](docs/DEMO.md) — Walkthrough & demo scenario guide
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Deployment, bootstrap, backup & rollback guide
- [docs/ETHICS_AND_SAFETY.md](docs/ETHICS_AND_SAFETY.md) — Student privacy & safety guidelines
- [docs/TESTING.md](docs/TESTING.md) — Full QA matrix
- [SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [DISCLOSURE.md](DISCLOSURE.md) · [AGENTS.md](AGENTS.md)
