# QueueCast Audit State & Project Fact Sheet

- **Purpose:** Persistent engineering ledger tracking baseline inventory, rubric scores, findings, decisions, and phase completion across Phases 1–11 of the QueueCast audit & hardening pass.
- **Intended Audience:** Maintainers, audit reviewers, and hackathon judges.
- **Branch:** `audit/hardening` (branched from `main` at `d5e2016`, with verified 1-Click Evaluator Login feature committed at `48305f2`)
- **Last Updated:** 2026-12-08

---

## 1. Phase Checklist

| Phase | Scope | Status | Commit |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Recon & Project Fact Sheet | Completed | `7da42a6` |
| **Phase 2** | Baseline Audit & Rubric Scoring | Completed | Pending commit |
| **Phase 3** | Code Quality Fixes (CQ-1 … CQ-10) | Next | — |
| **Phase 4** | Security Hardening (SEC-1 … SEC-11) | Pending | — |
| **Phase 5** | Efficiency & Performance (EFF-1 … EFF-9) | Pending | — |
| **Phase 6** | Accessibility WCAG 2.2 AA (A11Y-1 … A11Y-10) | Pending | — |
| **Phase 7** | Full Test Suite & Coverage Enforcement (TST-1 … TST-11) | Pending | — |
| **Phase 8** | Documentation Suite & README Rewrite (CQ-11, Sec 4–5) | Pending | — |
| **Phase 9** | Problem Statement Alignment & Clean-Room Walkthrough | Pending | — |
| **Phase 10** | Adversarial Re-Audit Loop (up to 3 passes) | Pending | — |
| **Phase 11** | Final Audit Report (`docs/AUDIT_REPORT.md`) & Changelog | Pending | — |

---

## 2. Project Fact Sheet (Baseline Verified at `48305f2`)

### 2.1 Overview & Purpose
**QueueCast** is a Smart Campus Queue Management System that replaces congested physical corridors outside college administrative offices with identity-verified digital queues, atomic PostgreSQL ticket sequencing, real-time queue tracking, pro-active two-ahead turn notifications, role-scoped staff counter controls, and dedicated 1-click evaluator demo access.

### 2.2 Detected Stack & Runtime Versions
- **Runtime / Package Manager:** Node.js `v26.14.0`, npm `11.21.3`
- **Framework / UI:** Next.js `15.5.29` (App Router, `package.json` range `^15.1.4`), React `^19.0.0`, React DOM `^19.0.0`, Tailwind CSS `^3.4.17`, `lucide-react` `^0.468.0`, `clsx` `^2.1.1`, `tailwind-merge` `^2.6.0`
- **Language & Type Checking:** TypeScript `^5.7.2` (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`; missing `exactOptionalPropertyTypes`)
- **Database, Auth & Realtime (BaaS):** Supabase (`@supabase/ssr` `^0.12.7`, `@supabase/supabase-js` `^2.47.10`), PostgreSQL 5 forward migrations (`0001`–`0005`) with RLS and `supabase_realtime`
- **Validation & Security Helpers:** Zod `^3.24.1`, `server-only` `^0.0.1`
- **Testing Tooling:** Vitest `^2.1.8`, Testing Library (`@testing-library/react` `^16.1.0`, `@testing-library/jest-dom` `^6.6.3`, `@testing-library/user-event` `^14.5.2`, `jsdom` `^25.0.1`), Playwright `^1.49.1` (Chromium + Mobile Chrome Pixel 5)
- **Linting & Formatting:** ESLint `^9.17.0` (`eslint-config-next` `^15.1.4`), Prettier `^3.4.2`
- **CI/CD & Git Hooks:** None configured yet (no `.github/workflows/`, no Husky/lint-staged/commitlint, no `LICENSE` file, no Dependabot)
- **Hosting Target:** Pending hosted deployment (Vercel / Node runtime documented as target in `docs/DEPLOYMENT.md`)

### 2.3 Dependencies & Repository Metrics
- **Production Dependencies:** `10`
- **Dev Dependencies:** `18`
- **Tracked Files (before `AUDIT_STATE.md`):** `172` (including `48305f2` files)
- **Source LOC (`src/`):** `13,367` + `1-Click Evaluator Login` modules (~`490` LOC; exact current count refreshed in Phase 2)
- **Test LOC (`tests/`):** `5,762` + new demo login specs (~`520` LOC)

#### 15 Largest Files Observed (`48305f2` baseline)
1. `src/components/student/student-queue-dashboard.tsx` (`746` lines)
2. `tests/integration/queue/staff-operations-and-rejoin.test.ts` (`698` lines)
3. `supabase/migrations/0002_atomic_queue_functions.sql` (`691` lines)
4. `src/components/admin/queue-manager.tsx` (`676` lines)
5. `tests/integration/database/schema-and-rls.test.ts` (`675` lines)
6. `tests/integration/queue/queues-tickets-and-notifications.test.ts` (`635` lines)
7. `tests/e2e/full-queue-lifecycle.spec.ts` (`576` lines)
8. `supabase/migrations/0004_security_and_two_ahead_hardening.sql` (`569` lines)
9. `src/components/marketing/role-walkthrough.tsx` (`557` lines)
10. `src/services/queue.service.ts` (`522` lines)
11. `src/app/page.tsx` (`488` lines)
12. `src/components/staff/staff-queue-control.tsx` (`466` lines)
13. `docs/API.md` (`451` lines)
14. `src/components/layout/navbar.tsx` (`432` lines)
15. `src/components/admin/verification-manager.tsx` (`426` lines)

### 2.4 Routes & Pages (16 Pages + Special App Router Files)
- **Public & Auth Pages (6):**
  - `/` (`src/app/page.tsx`)
  - `/login` (`src/app/(auth)/login/page.tsx`)
  - `/register` (`src/app/(auth)/register/page.tsx`)
  - `/forgot-password` (`src/app/(auth)/forgot-password/page.tsx`)
  - `/reset-password` (`src/app/(auth)/reset-password/page.tsx`)
  - `/unauthorized` (`src/app/unauthorized/page.tsx`)
- **Student Portal (4):**
  - `/student` (`src/app/student/page.tsx`)
  - `/student/history` (`src/app/student/history/page.tsx`)
  - `/student/notifications` (`src/app/student/notifications/page.tsx`)
  - `/student/profile` (`src/app/student/profile/page.tsx`)
- **Office Staff Workspace (2):**
  - `/staff` (`src/app/staff/page.tsx`)
  - `/staff/queues/[queueId]` (`src/app/staff/queues/[queueId]/page.tsx`)
- **Administrator Console (4):**
  - `/admin` (`src/app/admin/page.tsx`)
  - `/admin/queues` (`src/app/admin/queues/page.tsx`)
  - `/admin/users` (`src/app/admin/users/page.tsx`)
  - `/admin/verifications` (`src/app/admin/verifications/page.tsx`)
- **App Router System Files:** `src/app/layout.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts` (Note: `loading.tsx` and `global-error.tsx` are missing)

### 2.5 API Route Handlers (35 Handlers)
- **Auth & Callback (7):**
  - `GET /auth/callback`
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/demo-login`
  - `POST /api/v1/auth/logout`
  - `GET /api/v1/auth/session`
  - `POST, PATCH /api/v1/auth/password-reset`
- **Queues & Tickets (3):**
  - `GET /api/v1/queues`
  - `POST /api/v1/queues/[queueId]/tickets`
  - `GET /api/v1/tickets/[ticketId]/position`
- **Student Operations (6):**
  - `GET, PATCH /api/v1/students/me`
  - `GET /api/v1/students/me/verification`
  - `GET /api/v1/students/me/tickets`
  - `GET /api/v1/students/me/tickets/active`
  - `POST /api/v1/students/me/tickets/[ticketId]/rejoin`
- **Notifications (3):**
  - `GET /api/v1/notifications`
  - `PATCH /api/v1/notifications/[notificationId]/read`
  - `POST /api/v1/notifications/read-all`
- **Office Staff Operations (5):**
  - `GET /api/v1/staff/queues`
  - `GET /api/v1/staff/queues/[queueId]`
  - `POST /api/v1/staff/queues/[queueId]/call-next`
  - `POST /api/v1/staff/tickets/[ticketId]/complete`
  - `POST /api/v1/staff/tickets/[ticketId]/skip`
- **Administrator Operations (12):**
  - `GET /api/v1/admin/registrations`
  - `POST /api/v1/admin/registrations/[userId]/approve`
  - `POST /api/v1/admin/registrations/[userId]/reject`
  - `GET, POST /api/v1/admin/queues`
  - `PATCH, DELETE /api/v1/admin/queues/[queueId]`
  - `POST /api/v1/admin/queues/[queueId]/activate`
  - `POST /api/v1/admin/queues/[queueId]/deactivate`
  - `POST /api/v1/admin/queues/[queueId]/staff`
  - `DELETE /api/v1/admin/queues/[queueId]/staff/[staffId]`
  - `GET /api/v1/admin/staff`
  - `GET /api/v1/admin/users`
  - `PATCH /api/v1/admin/users/[userId]`
- **Note:** No lightweight `/api/health` endpoint exists yet (explicitly needed by `TST-9`, `DEPLOYMENT.md`, and smoke tests).

### 2.6 Database Tables, RPCs & RLS Status (`supabase/migrations/0001`–`0005`)
| Table | RLS Enabled | Realtime Published | Key Constraints & Guards |
| :--- | :--- | :--- | :--- |
| `public.profiles` | Yes (`0003`) | No | PK -> `auth.users(id)`, unique `college_email`, role check (`student`,`staff`,`admin`), approval check (`pending`,`approved`,`rejected`), trigger `guard_profile_privileged_columns()` (`0004`) |
| `public.student_verifications` | Yes (`0003`) | No | Unique `student_id`, unique `student_id_number`, hidden from Staff |
| `public.queues` | Yes (`0003`) | Yes | Unique `ticket_prefix` (`^[A-Z0-9]{2,8}$`), composite deferrable FK to `queue_tickets(id, queue_id)` |
| `public.staff_assignments` | Yes (`0003`) | No | Unique `(staff_id, queue_id)` |
| `public.queue_tickets` | Yes (`0003`) | Yes | Zero direct client write policies; partial unique indexes (`queue_id, student_id` active, `queue_id` called); strict timestamp `CHECK` constraints |
| `public.notifications` | Yes (`0003`) | Yes | Unique `(ticket_id, type)` preventing duplicate `two_ahead` alerts |
| `public.audit_logs` | Yes (`0003`) | No | Admin-read only via RLS; server writes via `SUPABASE_SECRET_KEY` / atomic RPCs |

- **Atomic SQL RPC Functions:** `join_queue_atomic`, `call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`, `get_ticket_position_metrics`, `notify_two_ahead_for_queue` (`0002`/`0004`/`0005`), plus RBAC helpers `is_admin`, `is_staff_assigned_to_queue`, `is_trusted_db_or_service_context`.
- **Observed Baseline DB Issue:** `0003` RLS policies invoke bare `auth.uid()` instead of `(select auth.uid())`, which causes per-row initplan re-evaluation overhead at scale.

### 2.7 Environment Variables Inventory
- **Public (`NEXT_PUBLIC_*`):** `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (legacy fallback)
- **Server-Only:** `APP_ENV` (`development|test|production`), `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (legacy fallback), `DEMO_LOGIN_ENABLED` (`true|false`), `DEMO_STUDENT_EMAIL`, `DEMO_STUDENT_PASSWORD`, `DEMO_STAFF_EMAIL`, `DEMO_STAFF_PASSWORD`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD`
- **Isolated Staging & E2E Only:** `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`, `TEST_SUPABASE_SECRET_KEY`, `E2E_TEST_ENABLED`, `E2E_ADMIN_*`, `E2E_STAFF_*`, `E2E_STUDENT_*`, `E2E_PENDING_STUDENT_*`, `E2E_STUDENT_2_*`, `E2E_SCREENSHOT_DIR`
- **Dev Seed Only:** `DEV_SEED_PASSWORD` (`scripts/seed-dev.ts`)

### 2.8 Package Scripts
`dev`, `build`, `start`, `typecheck`, `lint`, `format`, `format:check`, `test`, `test:watch`, `test:unit`, `test:integration`, `test:security`, `test:e2e`.
- **Missing Scripts (`CQ-10`, `TST-10`):** `lint:fix`, `test:a11y`, `test:coverage`, `test:ci`, `validate`, `seed`.

### 2.9 Baseline Verification Output (Phase 1)
- `npm run format:check`: **PASS** (`All matched files use Prettier code style!`)
- `npm run typecheck`: **PASS** (0 TypeScript errors after fixing `evaluator-demo-login.spec.ts` `noUncheckedIndexedAccess` issue)
- `npm run lint`: **PASS** (`No ESLint warnings or errors`)
- `npm run test:unit`: **PASS** (`6` files, `29/29` tests passed)
- `npm run test:security`: **PASS** (`5` files, `25/25` tests passed)
- `npm run build` (`APP_ENV=test`): **PASS** (`38/38` static pages, `0` errors; emitted 3 Webpack `PackFileCacheStrategy` big-string serialization `<w>` warnings)
- Playwright `evaluator-demo-login.spec.ts` (against isolated Staging `48305f2`): **PASS** (`8/8` tests across desktop Chromium and Mobile Chrome)
- **Known Baseline Issues Spotted in Recon:**
  1. Multiple root & `/docs/` docs (`SECURITY.md`, `CONTRIBUTING.md`, `DISCLOSURE.md`, `AGENTS.md`, `docs/PROBLEM_STATEMENT.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/ACCESSIBILITY.md`, `docs/DEMO.md`, `docs/ETHICS_AND_SAFETY.md`, `docs/TESTING.md`) still carry contradictory pre-implementation status banners.
  2. Oversized UI/service files (`student-queue-dashboard.tsx` 746 lines, `queue-manager.tsx` 676, `role-walkthrough.tsx` 557, `queue.service.ts` 522, `page.tsx` 488, `staff-queue-control.tsx` 466, `navbar.tsx` 432, `verification-manager.tsx` 426).
  3. Missing repo files: `LICENSE`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `.editorconfig`, `.nvmrc`, `.github/` CI/CodeQL/Dependabot/templates, Husky + lint-staged + commitlint.
  4. Missing `/docs/` files: `docs/README.md`, `docs/auth-and-profiles.md`, `docs/DATABASE_SCHEMA.md`, `docs/DESIGN_SYSTEM.md`, `docs/LIMITATIONS_AND_FUTURE_SCOPE.md`, `docs/PRIVACY_POLICY.md`, `docs/ROADMAP.md`, `docs/SEO_AND_PERFORMANCE.md`, `docs/supabase-setup.md`, `docs/TERMS_OF_SERVICE.md`, `docs/TROUBLESHOOTING.md`, `docs/USER_GUIDE.md`, `docs/adr/*`.
  5. No HTTP security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`) configured in `next.config.ts` or middleware yet.
  6. No `/api/health` endpoint, no Vitest coverage enforcement config, no `@axe-core/playwright` / Lighthouse CI measurements yet.

---

## 3. Extracted Requirements (`R1`…`R15` + `NFR1`…`NFR9`)

Derived from [docs/PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md) (`FR-01`–`FR-13`, Section 10 NFRs) plus implemented codebase features (`R14`, `R15` — marked *derived from codebase — confirm with team*):

| ID | Legacy ID | Requirement Summary | Source Status |
| :--- | :--- | :--- | :--- |
| **R1** | `FR-01` | Student Registration with college email, Student ID, department, password -> `pending` profile + verification record | `PROBLEM_STATEMENT.md` |
| **R2** | `FR-02` | Administrator Verification (`approve` / `reject` with reason); server blocks `pending`/`rejected` students from queues | `PROBLEM_STATEMENT.md` |
| **R3** | `FR-03` | Server-side RBAC across `Student` (own data), `Office Staff` (assigned queues), and `Administrator` (system/queues/users) | `PROBLEM_STATEMENT.md` |
| **R4** | `FR-04` | Queue Discovery showing active/inactive queues, non-PII currently serving code, and waiting counts | `PROBLEM_STATEMENT.md` |
| **R5** | `FR-05` | Administrator Queue Management: create, edit, activate/deactivate queues, assign/remove Office Staff | `PROBLEM_STATEMENT.md` |
| **R6** | `FR-06` | Active Queue Joining strictly for approved students on active queues, rejecting duplicate active tickets | `PROBLEM_STATEMENT.md` |
| **R7** | `FR-07` | Server-authoritative atomic unique ticket code & sequential `sequence_number` generation (no client overrides) | `PROBLEM_STATEMENT.md` |
| **R8** | `FR-08` | Live Queue Position Tracking (`studentsAhead` count, currently serving code, queue history) without exposing peers' PII | `PROBLEM_STATEMENT.md` |
| **R9** | `FR-09` | Assigned Staff Queue Processing (`call_next_ticket_atomic`, `complete_ticket_atomic`) with row locks | `PROBLEM_STATEMENT.md` |
| **R10** | `FR-10` | Authenticated RLS-scoped Real-Time Queue & Notification Synchronization across connected roles | `PROBLEM_STATEMENT.md` |
| **R11** | `FR-11` | Deduplicated Two-Ahead Turn Notification triggered atomically from committed queue state when 2 waiting students remain ahead | `PROBLEM_STATEMENT.md` |
| **R12** | `FR-12` | Skipped / No-Show Handling by assigned staff (`skip_ticket_atomic`) with accurate student status update & notification | `PROBLEM_STATEMENT.md` |
| **R13** | `FR-13` | Rejoin Queue after Skipped Turn issuing a brand-new end-of-line ticket (never restoring prior skipped slot) | `PROBLEM_STATEMENT.md` |
| **R14** | *(Codebase)* | 1-Click Evaluator Demo Login on `/login` (`Student Demo`, `Staff Demo`, `Admin Demo`) via server-only env config + real Supabase Auth + `/register` link *(derived from codebase — confirm with team)* | Derived from codebase |
| **R15** | *(Codebase)* | Public Interactive 3-Role Walkthrough (`Student View` \| `Teacher View` \| `Admin View`, no auth required) & Homepage Preview *(derived from codebase — confirm with team)* | Derived from codebase |
| **NFR1–NFR9** | Sec 10 | Security (auth/RBAC/RLS/headers/rate limits/audit), Performance, Concurrency Scalability, Atomic Reliability, WCAG 2.2 AA Accessibility, Maintainability, Usability/UI states, Data Privacy/Masking, Mobile-First Responsiveness | `PROBLEM_STATEMENT.md` |

---

## 4. Phase 2 Baseline Measurements & Rubric Scores (`7da42a6`)

### 4.1 Automated Baseline Measurements Executed

| Check / Tool | Scope | Observed Baseline Result |
| :--- | :--- | :--- |
| `madge --circular --extensions ts,tsx src` | Dependency graph (`117` files) | **PASS** — `0` circular dependencies found (`59` type-only/Next warnings) |
| `jscpd@3.5.10 src` | Code duplication (`159` parsed blocks, `16,803` lines) | **57 clones** (`733` duplicated lines / `4.36%` total; `6.54%` in `.tsx`) |
| TypeScript AST audit (`scratch/audit-ast.cjs`) | `116` TS/TSX source files | `59` functions `>=50` lines; `37` functions with cyclomatic complexity `>=10` (max `CC=65`); `6` unused internal exports; `0` `any`, `0` `@ts-ignore`, `0` `eslint-disable`, `1` `as unknown as`, `5` ad-hoc `console.*` |
| `npm audit --json` | Installed dependency tree | **9 advisories** (`2` critical: `vitest` tree; `3` high: `zod`, `postcss`; `4` moderate: `next`/`postcss`) |
| Git history secret scan (`5` commits) | Tracked files & commit diffs | **PASS** — `0` `.env` files, `0` secret matches |
| Client static bundle scan (`.next/static`) | `76` JS chunks (`1357.8 KB` raw JS, `26.8 KB` CSS) | **PASS** — `0` server secret leaks (`sb_secret_` occurs once inside `@supabase/supabase-js` key-prefix validator only) |
| HTTP Response Security Headers (`/`) | Live Next.js production server (`next start`) | **FAIL** — `csp: null`, `hsts: null`, `xcto: null`, `xfo: null`, `ref: null`, `perm: null` |
| Vitest `tests/integration` (isolated Staging) | `5` files (`23` tests, including live `schema-and-rls.test.ts`) | **PASS** (`23/23` passed in `34.43s`) |
| Playwright `public-and-auth-guards.spec.ts` | Public UI & unauthenticated guards (Desktop + Mobile Chrome) | **PASS** (`6/6` passed in `3.9s`) |
| `axe-core` WCAG 2.2 AA baseline | `5` public routes × Desktop + Mobile (`10` runs) | **PASS** (`0` violations on public routes; authenticated portals & dark mode unverified) |
| Lighthouse 13.7.0 (Mobile) | `/` , `/login` , `/register` | Perf `100` (`FCP 0.8–0.9s`, `LCP 0.8–0.9s`, `CLS 0`, `TBT 30–40ms`), A11y `100`, Best Practices `100`, **SEO `91`** (`meta-description` score `0`) |
| WCAG Contrast & CSS Token Scan | Compiled CSS `:root` + evaluator cards | Light tokens pass (`5.04:1`–`18.89:1`); **0 `prefers-color-scheme: dark` rules** |
| Markdown Hygiene Audit (`15` `.md` files) | Root & `/docs/` links and status text | `0` broken local links; **27 stale pre-implementation banners** (`Not Yet Implemented` / `Not Yet Built`); `14` required docs missing |
| `knip` CLI note | Native addon check on Windows host | Blocked by Windows Application Control on `_npx\...\oxc-parser.node`; replaced with TypeScript Compiler AST check in `audit-ast.cjs` |

### 4.2 Baseline Rubric Scorecards (`0–100` per Criterion)

#### Code Quality (`48 / 100`)

| Item | Max | Baseline | Final | Evidence |
| :--- | :---: | :---: | :---: | :--- |
| Modularity, file sizes & cyclomatic complexity | 20 | 10 | — | `madge` `0` cycles, but `10` files `>300` LOC, `59` functions `>=50` lines, `37` functions `CC>=10` (`StudentQueueDashboard` `CC=65`, `QueueManager` `CC=58`) |
| TypeScript strictness & type hygiene | 15 | 11 | — | `tsc --noEmit` passes (`strict`, `noUncheckedIndexedAccess`), `0` `any`/`@ts-ignore`, but missing `exactOptionalPropertyTypes`, `1` `as unknown as`, `!` assertions, `6` unused exports |
| DRY, reuse & duplication control | 15 | 8 | — | `jscpd` found `57` clones / `4.36%` duplication (`6.54%` TSX): `4x` `getConnectionBadge`, `4x` pagination, duplicated route wrappers |
| Linting, error boundaries & structured logging | 15 | 8 | — | `prettier` & `eslint` `0` warnings, central `handleApiError`, but no `jsx-a11y`/complexity rules, `5` `console.*` calls, `staff.service.ts:167` ignores error, no `global-error.tsx`/`loading.tsx` |
| Repo standards, tooling & CI gates | 15 | 3 | — | Missing `LICENSE`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `.nvmrc`, `engines`, Husky/commitlint, GitHub Actions CI/CodeQL/Dependabot, `lint:fix`/`validate`/`test:ci`/`seed` scripts; `9` audit advisories |
| Documentation accuracy & completeness | 20 | 8 | — | `0` broken links across `15` `.md` files, but `27` stale pre-implementation lines (`docs/*.md`, `admin/page.tsx:111`), and `14` required `/docs/` files missing |
| **Total** | **100** | **48** | — | Weighted evidence from `madge`, `jscpd`, TS AST scan, `npm audit`, and full source inspection |

#### Security (`69 / 100`)

| Item | Max | Baseline | Final | Evidence |
| :--- | :---: | :---: | :---: | :--- |
| Authentication, sessions & identity boundaries | 20 | 17 | — | Real Supabase Auth SSR cookies, middleware + layout fail-closed guards, isolated 1-click demo login + local signout guard; lacks self-service deletion/export & explicit Origin CSRF check |
| Server-side RBAC & database RLS | 20 | 19 | — | Server RBAC on all `35` handlers + `0001`–`0005` `SECURITY DEFINER` RPCs + `23/23` live integration/RLS tests pass; `staff.service.ts:167` ignores lookup error |
| Input validation, SQLi, XSS & mass assignment | 15 | 12 | — | Strict Zod allowlists across routes + parameterized Supabase queries; missing explicit body size caps (`parseJsonBody`) & `<` escaping safeguard on JSON-LD |
| HTTP security headers, CORS & CSRF | 15 | 2 | — | Runtime response check confirmed `CSP`, `HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` are all `null` (`next.config.ts`) |
| Secrets hygiene & PII minimization | 15 | 13 | — | `0` secrets in git history or `.next/static`; `student_verifications` hidden from staff; `MaskedStudentId`; lacks PII-redacting logger abstraction |
| Rate limiting, dependencies & threat model | 15 | 6 | — | Sliding-window rate limiters active, but `9` `npm audit` vulnerabilities (`2` critical, `3` high), no CodeQL/Dependabot, no STRIDE/OWASP Top 10 doc or header/CSRF/XSS tests |
| **Total** | **100** | **69** | — | Live `curl`/header check, `npm audit`, git & `.next` secret scans, `25/25` security tests |

#### Efficiency (`68 / 100`)

| Item | Max | Baseline | Final | Evidence |
| :--- | :---: | :---: | :---: | :--- |
| Bundle size, fonts & Webpack build hygiene | 20 | 14 | — | Lean `26.8 KB` CSS & `1357.8 KB` total JS (`250.6 KB` max chunk), but `3` Webpack `PackFileCacheStrategy` `<w>` warnings, no `next/font`, no bundle analyzer report |
| Runtime performance & streaming | 20 | 16 | — | Mobile Lighthouse Performance `100` (`FCP 0.8–0.9s`, `CLS 0`) on public routes; missing `<Suspense>`/`loading.tsx` streaming & large client component bundles on portals |
| Database queries, indexes & RLS overhead | 25 | 13 | — | Atomic RPCs & composite partial indexes exist, but `0003` uses bare `auth.uid()`, `ticket.service.ts:171` executes N+1 active-ticket RPC loop, `staff.service.ts:141` unbounded history read, no `EXPLAIN ANALYZE` yet |
| Realtime connection & state efficiency | 20 | 16 | — | Single multiplexed channel per student with `150ms` debounce & visibility reconnect recovery; minor timer/refetch tightening needed |
| SEO, metadata & crawler hygiene | 15 | 9 | — | `robots.ts` & `sitemap.ts` exist, but Mobile Lighthouse `SEO = 91` across `/`, `/login`, `/register` due to missing `<meta name="description">`; missing `SEO_AND_PERFORMANCE.md` |
| **Total** | **100** | **68** | — | `.next/static` chunk audit, `next build` logs, Lighthouse 13.7.0 mobile reports, SQL/service review |

#### Testing (`38 / 100`)

| Item | Max | Baseline | Final | Evidence |
| :--- | :---: | :---: | :---: | :--- |
| Unit, integration & security test depth | 25 | 19 | — | `29` unit + `23` integration + `25` security Vitest tests pass; realtime client & response helpers untested |
| Coverage tooling & threshold enforcement | 20 | 0 | — | `@vitest/coverage-v8` not installed; zero coverage thresholds or reports |
| UI component tests (RTL) | 15 | 0 | — | `@testing-library/react` installed in `package.json`, `0` component test files exist |
| End-to-end, cross-browser & visual specs | 20 | 12 | — | `3` E2E specs (`6/6` public + `8/8` evaluator demo verified), but Chromium-only (no Firefox), conditional skips on env flags, `full-queue-lifecycle.spec.ts` unverified here |
| Accessibility, security headers & CI gates | 20 | 7 | — | Security RBAC suite exists, but `0` automated `axe-core` / `vitest-axe` tests, `0` header/CSRF/XSS/body-cap tests, no `/api/health` endpoint or `test:ci` gate |
| **Total** | **100** | **38** | — | Test file inventory (`19` files, `84` cases), live Vitest & Playwright execution results |

#### Accessibility (`59 / 100`)

| Item | Max | Baseline | Final | Evidence |
| :--- | :---: | :---: | :---: | :--- |
| Automated `axe` & Lighthouse checks | 25 | 17 | — | `0` axe violations on `10` public runs + Lighthouse A11y `100` (`/` `/login` `/register`), but zero `jsx-a11y` lint rules & zero authenticated portal axe checks |
| Keyboard nav, focus management & ARIA widgets | 25 | 14 | — | `role="tablist"` missing `aria-label` in `notification-center.tsx:210` & `user-role-manager.tsx:129`; `6` tablists lack Arrow/Home/End keys; drawers lack focus-on-open & `dashboard-shell.tsx` lacks `Escape` close |
| Color contrast, dark mode & target size | 20 | 11 | — | Computed light contrast passes (`>=5.04:1`), but `0` dark-mode / `prefers-contrast` tokens and `masked-student-id.tsx:24` toggle button `<24×24px` |
| Forms, live regions & semantic HTML | 15 | 12 | — | Polite milestone `aria-live`, `<label>`/`<dl>` present; `queue-manager.tsx:519` uses raw `<a>` instead of `<Link>`, verify `aria-invalid`/`aria-describedby` across forms |
| Accessibility docs & manual evidence | 15 | 5 | — | `docs/ACCESSIBILITY.md` contains `11` stale `"Not Yet Implemented"` flags and unchecked acceptance checklist |
| **Total** | **100** | **59** | — | Live `axe-core` runs, Lighthouse A11y audits, CSS variable contrast math, DOM/ARIA source review |

#### Problem Statement Alignment (`72 / 100`)

| Item | Max | Baseline | Final | Evidence |
| :--- | :---: | :---: | :---: | :--- |
| Core functional requirements (`R1`–`R13`) | 40 | 35 | — | Backend & UI flows for `R1`–`R13` implemented; stale `"Phase 3"` card text in `src/app/admin/page.tsx:111`, full E2E lifecycle unverified in this run |
| Evaluator demo & walkthrough (`R14`–`R15`) | 20 | 18 | — | `evaluator-demo-login` (`8/8` E2E) + `role-walkthrough` verified; needs formal alignment tagging & confirmation note |
| Non-functional requirements (`NFR1`–`NFR9`) | 25 | 15 | — | Missing HTTP security headers, dark mode, DB `auth.uid()`/N+1 fixes, SEO `meta-description`, `/api/health`, `npm audit` patches |
| Traceability, clean-room setup & demo readiness | 15 | 4 | — | No requirements traceability matrix, no `npm run seed`, no clean-room clone test, `docs/DEMO.md` stale (`Not Yet Built`), no repo screenshots |
| **Total** | **100** | **72** | — | Mapping against `PROBLEM_STATEMENT.md` + runtime/test verification |

---

## 5. Findings Register (`P0` → `P1` → `P2` → `P3`)

| ID | Sev | Category | Location | Finding Description | Fix Plan | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CQ-11` | `P0` | Code Quality / Docs | `SECURITY.md`, `CONTRIBUTING.md`, `DISCLOSURE.md`, `AGENTS.md`, `docs/*`, `src/app/admin/page.tsx:111` | `27` stale pre-implementation status lines (`Not Yet Implemented`, `Phase 3`) contradict implemented code; `14` required `/docs/` files missing | Update all stale docs/copy truthfully and author all missing `/docs/` files + `README.md` rewrite (Phase 8); fix `admin/page.tsx:111` in Phase 3/9 | Open |
| `CQ-1` | `P1` | Code Quality | `student-queue-dashboard.tsx` (746), `queue-manager.tsx` (676), `role-walkthrough.tsx` (557), `queue.service.ts` (522), `page.tsx` (488), `staff-queue-control.tsx` (466), `navbar.tsx` (432), `verification-manager.tsx` (426), `ticket.service.ts` (357), `staff.service.ts` (346) | `10` files exceed 300 LOC; `59` functions `>=50` lines; `37` functions with `CC>=10` (up to `CC=65`) | Write characterization tests first, then decompose into cohesive focused components, hooks, and helpers `<=250` LOC / `CC<10` | Open |
| `CQ-4` | `P1` | Code Quality / DRY | `4` UI files (`getConnectionBadge`), `4` UI files (pagination), `6` route files (`activate`/`deactivate`, `complete`/`skip`, `approve`/`reject`), `ticket.service.ts`/`staff.service.ts` | `jscpd` measured `57` clones / `733` lines (`4.36%`, TSX `6.54%`) | Extract `<RealtimeBadge>`, `<PaginationControls>`, `<StatusAlert>`, route action wrapper helper, shared RPC row normalizer | Open |
| `CQ-8` | `P1` | Code Quality | Repo root & `.github/` | Missing `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `.nvmrc`, `engines`, Husky + lint-staged + commitlint, CI + CodeQL + Dependabot, templates, missing `validate`/`test:ci`/`lint:fix`/`test:coverage`/`test:a11y`/`seed` scripts; `LICENSE` decision needed | Add tooling, CI workflows, templates, scripts; flag `LICENSE` as `Needs input` if holder unspecified | Open |
| `SEC-5` | `P1` | Security | `next.config.ts`, `src/middleware.ts`, cookie-auth POST/PATCH/DELETE handlers | Missing all `6` HTTP security headers (`CSP`, `HSTS`, `XCTO`, `XFO`, `Referrer-Policy`, `Permissions-Policy`); no explicit CORS allowlist or `Origin`/`Host` CSRF verification on mutations | Add strict HTTP headers in `next.config.ts` / `middleware.ts`, add shared `assertTrustedOrigin` CSRF check + CORS headers on `/api/*` | Open |
| `SEC-7` | `P1` | Security | `package.json`, `package-lock.json` | `npm audit` reports `9` advisories (`2` critical `vitest`, `3` high `zod`/`postcss`, `4` moderate `next`/`postcss`) | Safely upgrade vulnerable packages (`vitest`, `zod`, check `next`/`postcss` compatibility without breaking React 19/App Router) and verify build + tests | Open |
| `SEC-8` | `P1` | Security | `src/lib/logger.ts` (missing), `5` `console.*` call sites, account deletion/export | `5` ad-hoc `console.*` calls lack centralized PII redaction; no self-service account deletion/data export endpoint | Create structured PII-redacting `logger.ts`, replace all `console.*`, add self-service account export/deletion API + tests | Open |
| `EFF-1` | `P1` | Efficiency | `next.config.ts`, `src/app/layout.tsx`, `student/*`, `staff/*`, `admin/*` | `3` Webpack `PackFileCacheStrategy` `<w>` warnings, no `next/font`, no `@next/bundle-analyzer`, no `<Suspense>`/`loading.tsx` boundaries | Configure `next/font/google` (`Inter` + `JetBrains_Mono`), `optimizePackageImports`, analyze bundle, add `loading.tsx`/`global-error.tsx`, eliminate Webpack cache warnings | Open |
| `EFF-4` | `P1` | Efficiency / DB | `supabase/migrations/0003` (forward fix in `0006`), `src/services/ticket.service.ts:171`, `src/services/staff.service.ts:141` | `0003` uses bare `auth.uid()`; `listActiveTicketsForStudent` causes N+1 RPC calls; `getStaffQueueDetail` unbounded ticket read | Author `0006_security_rls_and_performance.sql` (`(select auth.uid())`, covering index, batch active-ticket metrics RPC), cap staff history, verify `EXPLAIN ANALYZE` on Staging | Open |
| `EFF-9` | `P1` | Efficiency / SEO | `/` , `/login`, `/register`, `docs/` | Mobile Lighthouse `SEO = 91` across all 3 audited routes due to missing `<meta name="description">`; missing `SEO_AND_PERFORMANCE.md` | Ensure explicit metadata descriptions & OG/Twitter tags render cleanly in `<head>` across public routes; target Lighthouse SEO `100` | Open |
| `TST-3` | `P1` | Testing | `vitest.config.ts`, `tests/unit/components/` (missing), `tests/a11y/` (missing) | Zero `@vitest/coverage-v8` thresholds, zero RTL component tests, zero `@axe-core`/`vitest-axe` checks, zero `/api/health` smoke or header/CSRF/XSS security tests, conditional `test.skip` on E2E | Install coverage + RTL/axe tooling, enforce `>=90%` coverage (`100%` critical auth/RBAC/validation), test all components, add health endpoint + security/a11y suites + multi-browser E2E | Open |
| `A11Y-2` | `P1` | Accessibility | `notification-center.tsx:210`, `user-role-manager.tsx:129`, `role-walkthrough.tsx`, `queue-manager.tsx`, `verification-manager.tsx`, `ticket-history-view.tsx`, `navbar.tsx`, `dashboard-shell.tsx` | Missing `aria-label` on `2` tablists; `6` tablists lack ArrowLeft/ArrowRight/Home/End keyboard pattern; mobile drawers lack focus-on-open and `Escape` close (`dashboard-shell.tsx`) | Build reusable accessible `<Tabs>` / `<TabPanel>` helper and shared drawer focus/Escape hook; apply across all 6 tablists and both shells | Open |
| `A11Y-5` | `P1` | Accessibility | `src/app/globals.css`, `tailwind.config.ts`, `src/components/student/masked-student-id.tsx:24` | Zero `prefers-color-scheme: dark` and `prefers-contrast: more` design tokens; `masked-student-id.tsx:24` reveal button is `<24×24px` | Implement WCAG-AA verified dark mode + high-contrast CSS tokens; resize `MaskedStudentId` reveal button to `min-h-8 min-w-8` (`>=32px`); verify light+dark via `axe-core` | Open |
| `CQ-2` | `P2` | Code Quality | `tsconfig.json`, `notification.service.ts:135`, `staff.service.ts:167,267`, `test-env.ts`, `6` unused exports | Missing `exactOptionalPropertyTypes`, `1` `as unknown as`, `!` assertions, ignored `error` at `staff.service.ts:167`, `6` unused internal exports | Enable stricter TS flags, eliminate `!` & `as unknown as`, check all DB errors, prune/internalize unused exports | Open |
| `CQ-3` | `P2` | Code Quality | `eslint.config.mjs`, `.editorconfig` | Missing `eslint-plugin-jsx-a11y`, `complexity`/`max-depth`/`no-console` rules, `.editorconfig` | Configure strict ESLint rules + `jsx-a11y` + `.editorconfig` and keep `0` warnings | Open |
| `SEC-6` | `P2` | Security | `src/lib/api/response.ts:5`, `src/app/page.tsx:198` | Missing JSON body size cap in `parseJsonBody`; `JSON.stringify(jsonLd)` lacks `<` unicode escaping | Enforce `64KB` default max request body (`413` Payload Too Large) + escape `<` in JSON-LD | Open |
| `A11Y-8` | `P2` | Accessibility | `src/components/admin/queue-manager.tsx:519` | Uses raw `<a href="/admin/users">` instead of Next `<Link>` | Replace with `<Link>` and audit all internal anchor navigation | Open |

---

## 6. Decisions Log

- **2026-12-08 (Phase 1):** Preserved all existing user-facing functionality, including `1-Click Evaluator Login` (`48305f2`) and `RoleWalkthrough` preview (`/`), keeping all real backend security controls intact.
- **2026-12-08 (Phase 2):** Substituted TypeScript Compiler API AST analysis (`audit-ast.cjs`) for `knip` CLI because Windows Application Control blocks unsigned `.node` addons unpacked into `%LocalAppData%\npm-cache\_npx`; likewise pinned `jscpd@3.5.10` (pure JS) after `jscpd@4/5` native `jscpd.exe` was blocked. Kept all `0001`–`0005` SQL migrations immutable; DB optimizations will land cleanly in forward migration `0006`.
