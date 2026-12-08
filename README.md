# QueueCast

**Smart Campus Queue Management System** · **Vertical:** Campus Administration & Student Services

QueueCast eliminates unnecessary physical crowding outside college administrative offices by replacing corridor queues with verified digital lines, server-authoritative FIFO ticket issuance, real-time status tracking, role-scoped Office Staff counters, and deduplicated **Two-Ahead Turn Notifications**.

---

## Table of Contents

- [Problem Statement](#problem-statement)
- [Target Audience](#target-audience)
- [Proposed End-to-End Flow](#proposed-end-to-end-flow)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [System Architecture & Diagrams](#system-architecture--diagrams)
- [Database Schema & Migrations](#database-schema--migrations)
- [API Endpoints Summary](#api-endpoints-summary)
- [Project Structure](#project-structure)
- [Local Installation & `.env` Setup](#local-installation--env-setup)
- [Traditional Seed Data & Demo Accounts](#traditional-seed-data--demo-accounts)
- [Testing & Quality Verification](#testing--quality-verification)
- [Deployment & Sync Checklist (Vercel + Supabase)](#deployment--sync-checklist-vercel--supabase)
- [Documentation Index](#documentation-index)

---

## Problem Statement

College administrative offices — such as **Bonafide Certificate Desks**, **Exam Form Submission**, **HOD Offices**, and **Admission Form Submission** counters — suffer daily hallway bottlenecks:

- Students spend valuable lecture hours physically standing in unmonitored corridors with zero visibility into counter speed.
- Stepping away briefly risks losing turns or sparking manual queue disputes.
- Office staff rely on verbal roll-calls rather than an identity-verified, deterministic FIFO queue system.

---

## Target Audience

| Role | Workspace Routes | Primary Responsibilities |
| :--- | :--- | :--- |
| **Student** | `/student`, `/student/history`, `/student/notifications`, `/student/profile`, `/account` | Sign up with college ID, await Admin approval, join active office queues, track live `studentsAhead`, respond to `two_ahead` alerts, and rejoin cleanly if skipped. |
| **Office Staff** | `/staff`, `/staff/queues/[queueId]`, `/account` | Operate strictly on Admin-assigned queues: call the next student in FIFO sequence, mark requests completed, or record skipped / no-show turns. |
| **Administrator** | `/admin`, `/admin/verifications`, `/admin/queues`, `/admin/users`, `/account` | Approve or reject pending student ID registrations, create/edit/lock/unlock campus queues, assign staff counters, manage roles, and inspect PostgreSQL audit logs. |

---

## Proposed End-to-End Flow

1. **Student Registration & Verification:** Students register at `/register` with their college email and Student ID. Unapproved (`pending` / `rejected`) students remain blocked server-side until an Administrator approves them in `/admin/verifications`.
2. **Available Campus Queues:** Verified students inspect open desks such as **Bonafide Certificate Desk (`BON`)**, **Exam Form Submission (`EXM`)**, **HOD Office (`HOD`)**, and **Admission Form Submission (`ADM`)** — seeing each counter's office location, purpose, currently serving ticket, and waiting line count. *(Anonymized aggregate queue counts are also surfaced cleanly on `/` when `SUPABASE_SECRET_KEY` is configured.)*
3. **Admin Lock / Unlock Control:** Administrators create, edit, open, or pause any office queue via `/admin/queues`. Inactive/locked queues reject joins on both UI and SQL layers.
4. **Student Queue Participation:** Approved students join an open queue once (`1` active ticket per student per queue enforced via unique partial index) and view their sequential ticket code, `studentsAhead`, `totalWaiting`, and `currentlyServingCode`.
5. **Queue Processing by Assigned Staff:** Assigned staff at `/staff/queues/[queueId]` process tickets atomically using `FOR UPDATE` row locks (`call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`). Completed tickets never return to the waiting line.
6. **Real-Time Updates & Two-Ahead Alert:** Scoped Supabase Realtime subscriptions stream committed database transitions. When a waiting ticket reaches **two students remaining ahead**, PostgreSQL triggers one deduplicated `two_ahead` alert (`notifications` unique constraint on `(ticket_id, type)`).
7. **Missed Turns & End-of-Line Rejoin:** If a called student is absent, staff mark the ticket **Skipped / No-Show**. The student receives a `skipped` notification and may trigger **Rejoin Queue** (`rejoin_skipped_ticket_atomic`), issuing a fresh ticket strictly at the end of the active line.

---

## Key Features

- **Light Editorial UI & Responsive Navigation:** High-contrast Cream, Ink, and Lavender design system across desktop, tablet, and mobile viewports with semantic landmarks, skip-to-content link, and accessible live status announcements.
- **Public Live Campus Queues Board (`/`) & Zero-Login Interactive Walkthrough:** Visitors and hackathon judges can inspect live non-PII open desk counts right on the homepage and explore Student / Teacher / Admin flows in the interactive sample walkthrough without creating an account.
- **1-Click Evaluator Login & Traditional Login (`/login`):** Role cards (`Student Demo`, `Staff Demo`, `Admin Demo`) backed by server-only env configuration (`DEMO_LOGIN_ENABLED=true`, never exposing demo passwords to the browser), alongside full email/password and password-reset flows.
- **Shared Account Page (`/account`) & Masked Student ID (`/student/profile`):** All roles have a dedicated Account view showing identity, role permissions, and portal shortcuts; Students can update display names and toggle masked Student ID visibility.
- **Defense-in-Depth Security:** Next.js edge middleware session guard, strict Zod validation, server-side RBAC helpers (`requireApprovedStudent`, `requireStaff`, `requireAdmin`), per-IP and per-account rate limiting, PostgreSQL Row Level Security (RLS), and immutable column protection triggers.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework & UI** | Next.js 15 (App Router, SSR + Route Handlers), React 19, TypeScript (strict + `exactOptionalPropertyTypes`), Tailwind CSS, `lucide-react` |
| **Auth, DB & Realtime** | Supabase (`@supabase/ssr`, `@supabase/supabase-js`), PostgreSQL 15+, Row Level Security (RLS), `SECURITY DEFINER` PL/pgSQL atomic RPCs, Supabase Realtime |
| **Validation & Security** | Zod runtime schemas, in-process sliding rate limiter (`src/lib/rate-limit.ts`), PII-redacting structured logger (`src/lib/logger.ts`) |
| **Testing & Tooling** | Vitest, React Testing Library, Playwright, `@axe-core/playwright`, ESLint 9, Prettier, Husky, Commitlint, `markdownlint-cli2` |

---

## System Architecture & Diagrams

### 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Interfaces (Browser / Mobile / Desktop)"]
        PUB["Public Visitor & Judge Views (/ , /login, /register)"]
        STU["Student Portal (/student, /student/history, /student/notifications, /account)"]
        STF["Office Staff Desk (/staff, /staff/queues/id, /account)"]
        ADM["Admin Console (/admin, /admin/verifications, /admin/queues, /admin/users, /account)"]
    end

    subgraph Edge["Next.js App Router & Security Middleware"]
        MW["src/middleware.ts (Cookie Gate + Session Check)"]
        SSR["Server Components & Page Guards (requirePageRole)"]
        API["REST Route Handlers (/api/v1/* + Zod + Rate Limiter + RBAC)"]
        SVC["Domain Services (src/services/*)"]
    end

    subgraph Supabase["Supabase Platform (PostgreSQL + Auth + Realtime)"]
        AUTH["Supabase Auth (GoTrue JWT + Cookies)"]
        RPC["Atomic PL/pgSQL RPCs (FOR UPDATE Locks + 2-Ahead Trigger)"]
        DB[("PostgreSQL Tables + Strict RLS Policies + Unique Constraints")]
        RT["Supabase Realtime (Scoped Postgres Changes: queues, tickets, notifications)"]
    end

    PUB --> SSR
    STU & STF & ADM --> MW --> SSR
    STU & STF & ADM -->|Validated Mutations| API --> SVC
    SVC --> AUTH
    SVC -->|Atomic Queue Operations| RPC --> DB
    SVC -->|Scoped Queries| DB
    DB -->|Committed Row Changes| RT -->|JWT-Authenticated Push| STU & STF
```

### 2. Ticket Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> waiting: "join_queue_atomic (Approved Student + Open Queue)"
    waiting --> waiting: "2 Students Ahead -> Insert single two_ahead notification"
    waiting --> called: "call_next_ticket_atomic (Assigned Staff FIFO Lock)"
    called --> completed: "complete_ticket_atomic (Counter Service Done)"
    called --> skipped: "skip_ticket_atomic (Student Absent / No-Show)"
    skipped --> waiting: "rejoin_skipped_ticket_atomic (Issues brand-new end-of-line ticket)"
    completed --> [*]
```

### 3. Security & Atomic Call-Next Sequence

```mermaid
sequenceDiagram
    actor Staff as Assigned Office Staff
    participant UI as StaffQueueControl (/staff/queues/id)
    participant API as POST /api/v1/staff/queues/id/call-next
    participant RBAC as requireStaff + Assignment Guard
    participant DB as call_next_ticket_atomic (PostgreSQL)
    participant RT as Supabase Realtime

    Staff->>UI: Click "Call Next Student"
    UI->>API: POST request with HTTP-only session cookies
    API->>RBAC: Verify user role = 'staff' & assigned to queueId
    RBAC-->>API: Authorized staff context
    API->>DB: Lock queue row (FOR UPDATE) & lowest waiting sequence_number
    DB->>DB: Transition waiting -> called, update current_ticket_id, write 'called' alert
    DB->>DB: Recompute waiting queue & emit deduplicated 'two_ahead' alert if rank == 2
    DB-->>API: Return called ticket + audit_logs insert
    DB-->>RT: Broadcast committed queue/ticket/notification changes (RLS scoped)
    RT-->>UI: Refresh staff counter + student position dashboards
```

---

## Database Schema & Migrations

Sequential, non-destructive PostgreSQL migrations reside in `supabase/migrations/`:

| File | Responsibility |
| :--- | :--- |
| `0001_initial_schema.sql` | Creates `profiles`, `student_verifications`, `queues`, `staff_assignments`, `queue_tickets`, `notifications`, and `audit_logs` with `CHECK` constraints, `UNIQUE` active ticket & notification indexes, and `updated_at` triggers. |
| `0002_atomic_queue_functions.sql` | Implements transactional PL/pgSQL RPCs (`join_queue_atomic`, `call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`, `rejoin_skipped_ticket_atomic`, `get_ticket_position_metrics`) and `two_ahead` threshold evaluation. |
| `0003_rls_and_realtime.sql` | Enables Row Level Security on every table, enforces least-privilege read/write isolation across roles, and adds `queues`, `queue_tickets`, and `notifications` to `supabase_realtime`. |
| `0004_security_and_two_ahead_hardening.sql` | Protects privileged profile columns (`id`, `role`, `approval_status`, `college_email`) from self-escalation and restricts helper `SECURITY DEFINER` execution. |
| `0005_fix_security_definer_role_checks.sql` | Hardens `is_trusted_db_or_service_context`, `is_admin`, `is_staff_assigned_to_queue`, and internal notification helper grants. |

Standalone seed files:

- `supabase/seed.sql` — Traditional SQL Editor seed creating verified demo accounts (`demo.admin`, `demo.staff`, `demo.student`, 3 peer waiting students, 1 pending verification student), 4 realistic campus queues (`BON`, `EXM`, `HOD`, `ADM`), active tickets, notifications, and audit logs.
- `scripts/seed-dev.mjs` — Node.js ES module seed (`npm run seed`) loading `.env` / `.env.local` cleanly, invoking Supabase Admin Auth SDK + verification `signInWithPassword` checks.

---

## API Endpoints Summary

All JSON endpoints live under `src/app/api/v1/` with unified `{ success, message, data }` / `{ success, error, message, code }` envelopes:

- **Auth & Session:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/demo-login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/session`, `POST|PATCH /api/v1/auth/password-reset`
- **Student Operations:** `GET /api/v1/queues`, `POST /api/v1/queues/[queueId]/tickets`, `GET /api/v1/tickets/[ticketId]/position`, `GET /api/v1/students/me/tickets`, `GET /api/v1/students/me/tickets/active`, `POST /api/v1/students/me/tickets/[ticketId]/rejoin`, `GET|PATCH /api/v1/students/me`, `GET /api/v1/students/me/verification`
- **Notifications:** `GET /api/v1/notifications`, `PATCH /api/v1/notifications/[notificationId]/read`, `PATCH /api/v1/notifications/read-all`
- **Staff Counter Operations:** `GET /api/v1/staff/queues`, `GET /api/v1/staff/queues/[queueId]`, `POST /api/v1/staff/queues/[queueId]/call-next`, `POST /api/v1/staff/tickets/[ticketId]/complete`, `POST /api/v1/staff/tickets/[ticketId]/skip`
- **Administrator Governance:** `GET|POST /api/v1/admin/queues`, `PATCH /api/v1/admin/queues/[queueId]`, `POST /api/v1/admin/queues/[queueId]/activate`, `POST /api/v1/admin/queues/[queueId]/deactivate`, `POST /api/v1/admin/queues/[queueId]/staff`, `DELETE /api/v1/admin/queues/[queueId]/staff/[staffId]`, `GET /api/v1/admin/registrations`, `POST /api/v1/admin/registrations/[userId]/approve`, `POST /api/v1/admin/registrations/[userId]/reject`, `GET /api/v1/admin/staff`, `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/[userId]`

See [docs/API.md](docs/API.md) for detailed request and error schemas.

---

## Project Structure

```text
QueueCast/
├── scripts/
│   ├── seed-dev.mjs                      # Node idempotent demo seed (.env + .env.local + login verification)
│   └── seed-e2e-staging.ts               # Isolated staging E2E user reconciliation
├── supabase/
│   ├── migrations/0001..0005*.sql        # Authoritative PostgreSQL schema, atomic RPCs, RLS & Realtime
│   └── seed.sql                          # Standalone Supabase SQL Editor seed (accounts + queues + live tickets)
├── src/
│   ├── middleware.ts                     # Route cookie gate for /student, /staff, /admin, /account
│   ├── app/
│   │   ├── page.tsx                      # Public homepage (Hero, Live Campus Queues, Walkthrough, FAQs)
│   │   ├── account/page.tsx              # Shared light Account page for Student, Staff & Admin
│   │   ├── (auth)/                       # login, register, forgot-password, reset-password
│   │   ├── student/                      # dashboard, history, notifications, profile
│   │   ├── staff/                        # assigned queues overview & live counter desk
│   │   ├── admin/                        # console overview, queues, verifications, users
│   │   └── api/v1/                       # Validated, rate-limited REST handlers
│   ├── components/
│   │   ├── admin/                        # QueueManager, QueueAdminCard, VerificationManager, UserRoleManager
│   │   ├── auth/                         # LoginForm, RegisterForm, EvaluatorDemoLogin, password forms
│   │   ├── layout/                       # Navbar, NavbarMobileDrawer, DashboardShell, Footer
│   │   ├── marketing/                    # LiveCampusQueuesSection, HomepagePreview, RoleWalkthrough, landing sections
│   │   ├── staff/                        # StaffOverviewDashboard, StaffQueueControl, StaffServingCard
│   │   ├── student/                      # StudentQueueDashboard, StudentOverviewSummary, StudentQueuesCatalog, NotificationCenter
│   │   └── ui/                           # Badge, Button, Card, Input, Label, StatusAlert, PaginationControls, RealtimeBadge
│   ├── hooks/                            # useStudentDashboard, useAdminQueues, useVerificationQueue, useUserRoles, realtime hooks
│   ├── lib/                              # api helpers, auth guards/RBAC/session, env config, postgrest/supabase clients, logger, rate-limit, zod validation
│   ├── services/                         # auth, verification, queue, queue-public, staff, ticket, notification, user-admin, audit
│   └── types/                            # Shared TypeScript interfaces and database definitions
├── tests/
│   ├── unit/                             # Unit & React Testing Library component tests
│   ├── security/                         # RBAC, IDOR, rate-limit, and demo-login isolation tests
│   ├── integration/                      # Live Supabase schema/RLS/transaction tests (APP_ENV=test)
│   └── e2e/                              # Playwright desktop & mobile route, auth, and lifecycle specs
└── docs/                                 # ARCHITECTURE.md, API.md, TESTING.md, DEPLOYMENT.md, DEMO.md, ACCESSIBILITY.md, etc.
```

---

## Local Installation & `.env` Setup

### Prerequisites

- **Node.js** 20+ (`>=20.0.0`) and **npm** (`>=10.0.0`)
- A **Supabase** project with migrations `0001`–`0005` applied

### Setup Steps

```bash
git clone https://github.com/PratikBhandari22398/QueueCast.git
cd QueueCast
npm ci
```

Create either `.env` **or** `.env.local` from [.env.example](.env.example):

```env
APP_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_or_anon_key
SUPABASE_SECRET_KEY=your_service_role_or_secret_key

# Optional 1-Click Evaluator Login (must match seeded accounts)
DEMO_LOGIN_ENABLED=true
DEMO_STUDENT_EMAIL=demo.student@queuecast.edu
DEMO_STUDENT_PASSWORD=QueueCastDemo!2026
DEMO_STAFF_EMAIL=demo.staff@queuecast.edu
DEMO_STAFF_PASSWORD=QueueCastDemo!2026
DEMO_ADMIN_EMAIL=demo.admin@queuecast.edu
DEMO_ADMIN_PASSWORD=QueueCastDemo!2026
```

Start the local server:

```bash
npm run dev
```

Visit `http://localhost:3000`.

---

## Traditional Seed Data & Demo Accounts

### Option 1 — Run the Node Seed Script (Supports `.env` and `.env.local`)

Requires `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) in `.env` or `.env.local` (and `APP_ENV=development` or `test`):

```bash
npm run seed
```

Pass `--staging` to explicitly target `TEST_SUPABASE_*` in `APP_ENV=test`. The script creates Auth accounts via Supabase Admin Auth API, verifies login via `signInWithPassword`, seeds **4 campus queues** (`BON`, `EXM`, `HOD`, `ADM`), live running tickets, `two_ahead` and `skipped` notifications, and audit events.

### Option 2 — Paste & Run `supabase/seed.sql` Directly in Supabase SQL Editor

If you do not have `SUPABASE_SECRET_KEY` configured locally, open your **Supabase Dashboard → SQL Editor → New query**, paste the contents of [supabase/seed.sql](supabase/seed.sql), and click **Run**.

### Seeded Accounts Reference Table

All demo accounts created by `npm run seed` and `supabase/seed.sql` use password **`QueueCastDemo!2026`** (unless overridden via `DEV_SEED_PASSWORD` / `DEMO_*_PASSWORD` in `.env` — never reuse demo passwords for real campus admin operations):

| Role | Email | Default Password | Status | Sample State in Seeded DB |
| :--- | :--- | :--- | :--- | :--- |
| **Administrator** | `demo.admin@queuecast.edu` | `QueueCastDemo!2026` | Approved | Reviews pending Student `neha.pending@queuecast.edu`, opens/locks `ADM`, manages counters & users |
| **Office Staff** | `demo.staff@queuecast.edu` | `QueueCastDemo!2026` | Approved | Assigned to all desks; `BON-002`, `EXM-001`, `HOD-002` currently serving cleanly on `/staff` |
| **Student (Primary Demo)** | `demo.student@queuecast.edu` | `QueueCastDemo!2026` | Approved | Holds `BON-005` (`2` students ahead + unread `two_ahead` alert), `HOD-001` (`skipped` rejoin card), and open `EXM` queue |
| **Peer Waiting Student 1** | `riya.patel@queuecast.edu` | `QueueCastDemo!2026` | Approved | Currently called `BON-002` & `EXM-001`, waiting `HOD-003` |
| **Peer Waiting Student 2** | `kabir.verma@queuecast.edu` | `QueueCastDemo!2026` | Approved | Waiting in line (`BON-003`, `EXM-002`) |
| **Peer Waiting Student 3** | `ananya.singh@queuecast.edu` | `QueueCastDemo!2026` | Approved | Completed `BON-001`, waiting `BON-004`, called `HOD-002` |
| **Pending Student** | `neha.pending@queuecast.edu` | `QueueCastDemo!2026` | Pending | Blocked from queues until Admin approves on `/admin/verifications` |

---

## Testing & Quality Verification

```bash
npm run format:check       # Prettier check across repository
npm run typecheck          # Strict TypeScript compiler check (tsc --noEmit)
npm run lint               # ESLint with --max-warnings 0
npm run test:unit          # Vitest unit & component tests
npm run test:security      # Vitest API RBAC, IDOR, rate-limit & demo isolation tests
npm run test:coverage      # Vitest coverage run
npm run docs:lint          # Markdown linting via markdownlint-cli2
npm run build              # Next.js production bundle verification
npm run validate           # Combined format + typecheck + lint + unit + security gate
```

For live Supabase integration & Playwright E2E checks against isolated staging:

```bash
# Requires APP_ENV=test and isolated TEST_SUPABASE_* variables
npm run test:integration
npx playwright test --reporter=list
```

See [docs/TESTING.md](docs/TESTING.md) and [tests/README.md](tests/README.md).

---

## Deployment & Sync Checklist (Vercel + Supabase)

1. Push the latest `main` branch commit to GitHub so Vercel builds the latest UI (`Live Campus Queues`, `1-Click Evaluator Login`, and `/account`).
2. In **Supabase Dashboard** (matching `NEXT_PUBLIC_SUPABASE_URL`), confirm migrations `0001`–`0005` are applied and run [supabase/seed.sql](supabase/seed.sql) in the SQL Editor (or run `npm run seed` against `.env`).
3. In **Vercel → Project Settings → Environment Variables**, configure:
   - `APP_ENV=production` *(or `staging` — note runtime `seed-dev.mjs` protects prod against accidental re-runs)*
   - `NEXT_PUBLIC_APP_URL=https://queue-cast.vercel.app`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and **server-only `SUPABASE_SECRET_KEY`**
   - For evaluator hackathon demos: `DEMO_LOGIN_ENABLED=true`, `DEMO_STUDENT_EMAIL=demo.student@queuecast.edu`, `DEMO_STAFF_EMAIL=demo.staff@queuecast.edu`, `DEMO_ADMIN_EMAIL=demo.admin@queuecast.edu`, and matching `DEMO_*_PASSWORD` values.
4. In **Supabase Dashboard → Authentication → URL Configuration**, add `https://queue-cast.vercel.app` as Site URL and `https://queue-cast.vercel.app/auth/callback` as Redirect URL.
5. Redeploy Vercel so updated environment variables take effect.

---

## Documentation Index

- [docs/PROBLEM_STATEMENT.md](docs/PROBLEM_STATEMENT.md) — Problem framing & requirements
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Architectural layers & data flow
- [docs/API.md](docs/API.md) — `/api/v1` endpoint reference
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) — WCAG 2.2 AA accessibility targets
- [docs/DEMO.md](docs/DEMO.md) — Evaluator walkthrough guide
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Operations, bootstrap & rollback runbook
- [docs/ETHICS_AND_SAFETY.md](docs/ETHICS_AND_SAFETY.md) — Student privacy & security boundaries
- [docs/TESTING.md](docs/TESTING.md) — Test strategy & QA gates
- [SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [DISCLOSURE.md](DISCLOSURE.md) · [AGENTS.md](AGENTS.md)
