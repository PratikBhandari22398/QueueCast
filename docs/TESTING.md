# Testing Strategy & Quality Assurance Guide

**QueueCast — Smart Campus Queue Management System**

> **Testing Implementation Status:** Vitest unit (`6` suites), Vitest security (`4` suites), Vitest integration (`5` suites including live staging Postgres/RLS checks against `TEST_SUPABASE_*`), and Playwright E2E specs (`2` spec files across desktop & mobile projects) are implemented in the repository.
>
> - **Executed Locally / Without Live Credentials:** `npm run test:unit`, `npm run test:security`, `npm run format:check`, `npm run typecheck`, `npm run lint`, and `tests/e2e/public-and-auth-guards.spec.ts`.
> - **Executed Against Isolated Staging:** `npm run test:integration` (including `tests/integration/database/schema-and-rls.test.ts`) when `APP_ENV=test` and isolated `TEST_SUPABASE_*` variables are configured.
> - **Gated Multi-Role E2E Spec:** `tests/e2e/full-queue-lifecycle.spec.ts` executes when `E2E_TEST_ENABLED=true` and staging test accounts (`E2E_ADMIN_*`, `E2E_STAFF_*`, `E2E_STUDENT_*`, `E2E_PENDING_STUDENT_*`, `E2E_STUDENT_2_*`) are supplied; otherwise it skips explicitly.

---

## 1. Introduction

### Purpose of Testing
QueueCast coordinates student verification, role-restricted campus administration, real-time queue state synchronization, and turn notifications. Testing ensures that queue ordering remains fair under concurrency, unauthorized users cannot bypass verification or RBAC boundaries, and regressions are caught before reaching campus users.

### Testing Goals
- Verify all QueueCast business rules ([AGENTS.md](../AGENTS.md) Section 7) against real backend and database behavior.
- Prevent duplicate active tickets, sequence corruption, race conditions, and cross-student PII leakage.
- Enforce authentication, Administrator approval gates, and role-scoped access across `Student`, `Office Staff`, and `Administrator`.
- Verify responsive layouts, keyboard navigation, screen-reader announcements, and WCAG 2.2 Level AA targets ([docs/ACCESSIBILITY.md](ACCESSIBILITY.md)).

### Scope & Testing Principles
- **Scope:** Covers unit, integration, API, database/RLS, authentication/authorization, end-to-end, UI/responsive, accessibility, security, concurrency/performance, and regression testing.
- **Principles:**
  - Test against real transactional logic and isolated test databases—never weaken, skip, or delete failing tests to pass a build.
  - Never fabricate coverage percentages or claim tests passed without running them.
  - Never run destructive or automated tests against production data.

---

## 2. Testing Strategy

*(Status: **Planned Strategy** — no test suites exist yet).*

- **Unit Testing:** Isolate pure business rules (ticket code formatting, sequence calculations, state-transition guards, validation schemas, helpers).
- **Integration Testing:** Verify multi-module workflows across services and database transactions (join queue + duplicate guard + two-ahead trigger evaluation).
- **API Testing:** Verify HTTP/RPC request validation, status codes, error envelopes, pagination, rate limiting, and authorization checks ([docs/API.md](API.md)).
- **Database Testing:** Verify relational constraints (foreign keys, `CHECK` constraints, partial unique indexes), atomic locking/transactions, and RLS policies (if PostgreSQL/Supabase is used).
- **Authentication & Authorization Testing:** Verify registration, login/logout, session expiration/rotation, `pending`/`rejected` blocks, and strict RBAC boundaries.
- **End-to-End (E2E) Testing:** Execute full multi-role browser workflows across Student, Office Staff, and Administrator journeys.
- **UI & Responsive Testing:** Verify form states, loading/empty/error/success feedback, and layout stability across mobile, tablet, and desktop viewports.
- **Accessibility Testing:** Verify automated rules (`axe`), manual keyboard operation, screen-reader live regions, contrast, zoom reflow, and reduced motion.
- **Security Testing:** Probe for IDOR, privilege escalation, SQL injection, XSS, CSRF, SSRF (where applicable), rate-limit bypass, and secret/PII exposure.
- **Performance & Load Testing:** Exercise simultaneous queue joins and concurrent staff advances in isolated staging/test environments.
- **Regression Testing:** Require an automated test for every resolved bug before closing an issue or merging a fix.

---

## 3. Testing Environment

> **Current State:** No test runtime, package manifest, or test database is configured yet.

Once initialized, all testing must follow these environment isolation rules:

- **Required Software & Runtime:** Runtime version, package manager, and browser/DB test runners pinned in the project manifest once chosen.
- **Test Environment Configuration:** Dedicated `.env.test` (never committed with real secrets) with `APP_ENV=test` (see [.env.example](../.env.example)).
- **Database Setup:** Isolated local or ephemeral test database instance running identical schema migrations and RLS policies as production—**never** shared with production.
- **Isolated Test Data & Accounts:** Deterministic, synthetic test fixtures covering:
  - `Administrator` test account
  - `Office Staff` test accounts (one assigned to Queue A, one unassigned to Queue A)
  - `Student` test accounts (`approved`, `pending`, and `rejected`)
  - `Active` and `Inactive` test queues
- **Safe Cleanup Procedures:** Truncate/reset or roll back transactions in the isolated test database between test suites; guard reset helpers so they refuse to execute if `APP_ENV=production`.

---

## 4. Testing Tools and Frameworks

*Inspection Result: **No testing tools or frameworks are currently installed or configured in the repository.***

The table below documents candidate tools as **Recommendations (Not Yet Installed/Verified)** depending on the chosen stack:

| Category | Current Configured Tool | Recommended Future Options *(Not Installed)* |
| :--- | :--- | :--- |
| **Unit & Integration Runner** | *None configured* | Vitest or Jest (if TypeScript/Node stack is chosen) |
| **Component / DOM Testing** | *None configured* | Testing Library (if React/web UI framework is chosen) |
| **API & HTTP Integration** | *None configured* | Supertest / framework test client / HTTP integration harness |
| **End-to-End & Browser** | *None configured* | Playwright (supports multi-browser, multi-tab real-time & mobile emulation) |
| **Accessibility Automation** | *None configured* | `@axe-core/playwright` / `axe-core`, Lighthouse |
| **Database & RLS Testing** | *None configured* | pgTAP / Supabase local test harness / SQL transaction test suite |
| **Load & Concurrency Testing** | *None configured* | k6 or concurrent worker test scripts against isolated staging/local DB |

---

## 5. Unit Testing *(Planned)*

Unit tests must cover pure domain logic and validation rules without external network dependencies:

- **Queue Number Generation:** Deterministic ticket code formatting (e.g., prefix + zero-padded sequence) and uniqueness guarantees.
- **Queue Ordering:** Deterministic sequence comparator ordering tickets strictly ascending by `sequence_number`.
- **Number of Students Ahead:** Accurate calculation (`0`, `1`, `2`, `N`) excluding `completed` and `skipped` tickets.
- **Current Serving Number:** Accurate resolution of the active `called` ticket (or null/none state when no ticket is currently called).
- **Join & Leave Queue Logic:** Pre-check eligibility evaluation (`approved` student + `active` queue + no duplicate active ticket).
- **Queue Status Transitions:** Valid vs. invalid state-machine transitions (`waiting -> called`, `called -> completed`, `called -> skipped`; rejecting `completed -> waiting`, `waiting -> completed`, `skipped -> called`).
- **Skipped / No-Show Handling & Rejoining:** Verifying skipped tickets remain terminal and rejoin logic issues a brand-new waiting entry at the tail sequence.
- **Input Validation:** Schema tests rejecting invalid emails, empty names, invalid student IDs, out-of-range pagination limits, and disallowed mass-assignment fields (`role`, `approvalStatus`, `sequenceNumber`).
- **Utility Functions:** Error mappers, PII-redacting log formatters, date/time helpers, and cursor/offset pagination calculators.

---

## 6. Authentication and Authorization Testing *(Planned)*

Test both valid flows and explicit denial cases:

- **Student Registration:** Valid input creates account in `pending` state; duplicate email/student ID returns conflict; invalid fields fail with `422`.
- **Login & Logout:** Valid credentials issue protected session; invalid credentials return generic `401` without enumeration; logout invalidates server session/token so replay of old session fails (`401`).
- **Student Verification States:**
  - `pending` student cannot join queues or access student queue operations (`403`).
  - `rejected` student cannot join queues (`403`).
  - `approved` student gains queue access immediately upon admin approval.
- **Admin Access:** Only `Administrator` can approve/reject registrations, create/activate/deactivate queues, assign staff, and manage roles (`Student` and `Office Staff` receive `403`).
- **Staff Access:** `Office Staff` can access and mutate **only** queues listed in their `staff_assignments` (`403` on unassigned queues).
- **Unauthorized Access & Protected Routes:** Every protected API endpoint and dashboard route fails closed (`401`/`403`) when unauthenticated.
- **Session Handling & Role Escalation Prevention:** Registration/profile update payloads injecting `role: "admin"` or `approvalStatus: "approved"` are rejected; privilege changes rotate session tokens.

---

## 7. Queue Management Testing *(Planned)*

- **Joining an Active Queue:** Approved student joins active queue and receives unique `waiting` ticket.
- **Preventing Unauthorized Joining:** Unauthenticated, `pending`, `rejected`, `staff`, or `admin` callers (if student-only) blocked appropriately.
- **Preventing Duplicate Active Tickets:** Same student joining the same active queue twice fails with conflict (`409`); only one active ticket exists in DB.
- **Unique Ticket Assignment & Ordering:** Sequential joins produce strictly increasing `sequence_number` and unique ticket identifiers.
- **Concurrent Join Requests:** Fire parallel join requests from multiple students (and simultaneous duplicate requests from one student) and verify zero duplicate sequence numbers and zero duplicate active tickets.
- **Queue Activation & Deactivation:** Admin deactivates queue -> subsequent joins fail (`409`); Admin reactivates -> joins succeed again.
- **Serving Next Student & Completing:** Staff calls next eligible student in order, marks `completed`, and confirms completed ticket never returns to active waiting list.
- **Skipping & Rejoining:** Staff marks absent `called` student `skipped`; student rejoins active queue and receives a **new** ticket placed at the end of the waiting list.
- **Queue Closure & Edge Cases:** Calling next on an empty queue returns clean conflict/empty state; completing/skipping an already-terminal ticket fails (`409`); deactivating a queue with waiting tickets behaves cleanly per defined operational rule.

---

## 8. Real-Time and Notification Testing *(Planned)*

- **Queue Position & Students-Ahead Updates:** Connected Student client receives live `studentsAhead` decrements as earlier tickets are completed or skipped.
- **Currently Serving Updates:** Connected Student and Staff clients reflect newly called ticket codes without manual page refresh.
- **Simultaneous User Updates:** Multiple Student sessions and Staff session viewing the same queue stay consistent across rapid transitions.
- **Two-Students-Ahead Notification:** Advancing queue so 2 waiting students remain ahead of Ticket X triggers exactly one `two_ahead` notification for Ticket X's owner.
- **Proceed-to-Office / Called & Completion Notifications:** Calling or completing Ticket X updates Ticket X's owner accurately without exposing PII to other users.
- **Skipped / No-Show Notification:** Marking Ticket X skipped delivers a clear missed-turn status update and rejoin option to Ticket X's owner.
- **Reconnection After Network Interruption:** Simulate WebSocket/channel drop, perform queue updates while disconnected, reconnect client, and verify REST snapshot reconciliation restores accurate queue state.
- **Duplicate / Delayed Notifications:** Rapid back-to-back `call-next` transitions never generate duplicate `two_ahead` records for the same `(ticket_id, type)`.

---

## 9. Database and API Testing *(Planned)*

- **Database Constraints & Foreign Keys:** Verify invalid `role`, invalid `status`, `NULL` required columns, orphan `queue_id`/`student_id`, and duplicate active tickets are rejected at the DB engine level.
- **Transactions & Concurrency:** Test transactional rollback when an intermediate step fails and verify row locking prevents double-calling the same ticket under parallel staff requests.
- **RLS Policies *(If Supabase / PostgreSQL RLS Is Used)*:** Test directly against database roles (`anon`, authenticated `student`, `staff`, `admin`) confirming students cannot `SELECT` or `UPDATE` other students' tickets/verifications and staff cannot mutate unassigned queues.
- **Server-Side Validation & API Response Correctness:** Verify schema validation, standardized success/error envelopes, and HTTP status codes (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`).
- **Error Handling:** Simulate DB errors and confirm responses omit stack traces, SQL queries, and internal paths.
- **Pagination & Rate Limiting:** Verify page/cursor bounds, max page size caps, sorting allowlists, and `429` throttling responses on login, registration, and queue-join bursts.

---

## 10. Frontend and Responsive Testing *(Planned)*

Verify all role screens and UI states across mobile (`375px`), tablet (`768px`), and desktop (`1280px+`):

- **Screens:** Registration, Login, Student Verification Status, Student Dashboard, Admin Dashboard, Staff Dashboard.
- **Components:** Queue cards, live ticket cards, registration/queue tables, confirmation dialogs, and notification banners.
- **Forms & Validation Messages:** Inline field errors, error summaries, and preservation of valid inputs on failure.
- **All UI States:** Loading skeletons/spinners, empty states (no active queues, no waiting students, no notifications), error retry banners, disabled states (inactive queue, pending account), and success confirmations.

---

## 11. Accessibility Testing *(Planned)*

Aligned with [docs/ACCESSIBILITY.md](ACCESSIBILITY.md) (targeting WCAG 2.2 Level AA):

- **Keyboard Navigation & Visible Focus:** Complete every Student, Staff, and Admin workflow with keyboard only (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`), verifying high-contrast, unobstructed focus indicators.
- **Semantic HTML & Form Labels:** Validate heading hierarchy, landmarks, `<button>` vs `<a>`, table headers, and explicit `<label>` associations.
- **Screen Reader Support & Dynamic Queue Announcements:** Test with NVDA / VoiceOver to confirm background counter updates do not spam speech output while meaningful milestones (`joined`, `two_ahead`, `called`, `skipped`) announce politely.
- **Contrast, Zoom & Reflow:** Verify `4.5:1` / `3:1` contrast, no color-only statuses, `200%`–`400%` (`320px`) zoom reflow without horizontal scroll, and `prefers-reduced-motion: reduce`.

---

## 12. Security Testing *(Planned)*

- **Authentication & Authorization Bypass:** Replay expired/logged-out tokens, forge cookies, tamper with user IDs in URLs/bodies (IDOR), and test vertical/horizontal privilege escalation (`Student -> Staff/Admin`, `Staff A -> Staff B's queue`).
- **Student Data Exposure:** Inspect public endpoints, client bundles, error payloads, notification payloads, and server logs to confirm zero passwords, service-role keys, or unauthorized student PII.
- **Injection & Web Attacks:** Test SQL injection payloads, stored/reflected XSS inputs (names, queue titles, rejection notes), CSRF protections on cookie-authenticated mutations, and SSRF checks if any URL-fetching feature is ever added.
- **Session Security, Rate Limiting & File Uploads:** Verify `HttpOnly`/`Secure`/`SameSite` flags, session rotation, `429` rate limits, and (if ID uploads are implemented) MIME/magic-byte validation, file-size caps, and private-bucket signed URL access control.
- **RLS Verification *(If Applicable)*:** Automated cross-user SQL/API policy checks confirming RLS cannot be bypassed.

---

## 13. Performance and Concurrency Testing *(Planned)*

> **Note:** No verified benchmark results or enforced numeric SLAs exist yet; any targets defined once infrastructure is chosen must be documented as proposals until measured on staging.

- **Concurrent Student Joins:** Simulate simultaneous joins on one queue (`N` parallel requests) verifying zero duplicate sequence numbers and deterministic ordering.
- **Concurrent Staff Operations:** Simulate multiple staff members calling next/completing tickets concurrently on the same queue verifying zero double-calls.
- **Database Query Performance & Indexing:** Inspect query execution plans (`EXPLAIN ANALYZE` where PostgreSQL is used) on hot paths to ensure indexes are utilized and N+1 queries do not occur.
- **Real-Time Update Load & Large Queue Handling:** Test subscriber fan-out when many clients watch an active queue and verify pagination/UI responsiveness when queues contain hundreds of historical tickets.

---

## 14. End-to-End Test Scenarios *(Planned)*

All scenarios below have **Actual Implementation Status: `Not Implemented`** until code and E2E runners are built.

| # | Scenario | Preconditions | Steps | Expected Result *(Target)* | Actual Implementation Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Student Registration & Verification** | Unregistered student; seeded Admin account. | Student submits registration + ID; Admin logs in, inspects pending registration, and approves. | Account starts `pending` (blocked from queues); after approval, student status updates to `approved`. | **Not Implemented** |
| **2** | **Approved Student Joins Queue** | Approved student; active queue exists. | Student logs in, opens active queues, clicks Join on target queue. | Unique ticket created (`waiting`), position and currently serving shown; second join click blocked (`409`). | **Not Implemented** |
| **3** | **Student Tracking Queue Progress** | Student holds `waiting` ticket behind 3 others. | Assigned staff calls and completes earlier tickets. | Student UI updates `Currently Serving` and `Students Ahead` in real time without reload. | **Not Implemented** |
| **4** | **Admin Activating a Queue** | Queue exists in `inactive` state. | Student confirms join blocked while inactive; Admin activates queue. | Inactive queue blocks joining; after activation, queue opens live and accepts joins. | **Not Implemented** |
| **5** | **Staff Serving & Completing Request** | Staff assigned to active queue with waiting student. | Staff clicks Call Next, verifies called ticket, clicks Complete. | Ticket moves `waiting -> called -> completed`; removed permanently from active waiting list. | **Not Implemented** |
| **6** | **Student Receiving Notification** | Approved student holds ticket with 3 students ahead. | Staff advances queue so 2 waiting students remain ahead. | Student receives one `two_ahead` notification; no duplicate alert fires and no other PII leaks. | **Not Implemented** |
| **7** | **Missing Turn & Rejoining** | Staff called student's ticket; student is absent. | Staff marks ticket `Skipped / No-Show`; student sees skipped notice and clicks Rejoin. | Original ticket stays `skipped`; student receives skipped alert and gets a **new** ticket at the end of the queue. | **Not Implemented** |
| **8** | **Unauthorized Access Denied** | Unauthenticated user, `pending` student, and unassigned staff exist. | Each attempts protected actions (join queue, call next on unassigned queue, access admin routes). | Unauthenticated gets `401`/login redirect; `pending` student and unassigned staff receive `403`. | **Not Implemented** |

---

## 15. Test Folder Organization *(Proposed — Not Yet Created)*

Once the project runtime and test runners are initialized, organize tests under a root-level `/tests/` directory (do not create these directories/files until test tooling is configured):

```text
tests/
├── unit/                   # Pure business logic, ticket ordering, validation schemas, utilities
├── integration/            # Service + database transaction & notification trigger workflows
├── api/                    # HTTP/RPC endpoint contract, auth, RBAC, pagination, rate-limit tests
├── e2e/                    # Full browser user journeys (Student, Staff, Admin, real-time, responsive)
├── security/               # IDOR, privilege escalation, injection, RLS policy, secret/PII checks
├── helpers/                # Shared test utilities, auth session helpers, safe DB reset guards
└── fixtures/               # Isolated synthetic test data (users, queues, tickets — never production data)
```

---

## 16. Running Tests

> **Current Status:** Commands are configured in [package.json](../package.json), **but have not been executed yet** because Node.js LTS is not installed on the current host and `npm install` has not run.

| Command Category | Configured Script (`package.json`) | Current Execution Status |
| :--- | :--- | :--- |
| **Run all Vitest tests** | `npm test` (`vitest run`) | Runs unit, integration, and security Vitest suites (`schema-and-rls.test.ts` activates with `APP_ENV=test` + `TEST_SUPABASE_*`) |
| **Run unit / integration / security** | `npm run test:unit`, `npm run test:integration`, `npm run test:security` | Implemented and runnable; live DB tests fail-closed unless `APP_ENV=test` & staging keys differ from main |
| **Run E2E tests** | `npm run test:e2e` (`playwright test`) | `public-and-auth-guards.spec.ts` runs desktop/mobile; `full-queue-lifecycle.spec.ts` requires `E2E_TEST_ENABLED=true` + staging credentials |
| **Run tests in watch mode** | `npm run test:watch` (`vitest`) | Implemented |
| **Run lint** | `npm run lint` (`next lint`) | Implemented |
| **Run formatting check** | `npm run format:check` (`prettier --check .`) | Implemented |
| **Run type checking** | `npm run typecheck` (`tsc --noEmit`) | Implemented |
| **Run production build** | `npm run build` (`next build`) | Implemented |

---

## 17. Bug Reporting and Regression Testing

Every confirmed defect must be tracked with a structured bug report and locked down with a regression test:

### Bug Report Format
- **Title & Affected Area:** Short summary + role/module (`Student Queue Join`, `Staff Call Next`, `Admin Approval`, etc.).
- **Environment:** Commit/branch, environment (`local`/`staging`), browser/viewport.
- **Severity & Priority:** E.g., `Critical` (security/data leak/queue corruption), `High` (core workflow blocked), `Medium`, `Low`.
- **Reproduction Steps:** Numbered deterministic steps using isolated test data.
- **Expected vs. Actual Result:** Clear comparison against QueueCast specifications.
- **Sanitized Evidence:** Screenshots or server logs with **zero** credentials, tokens, or real student PII.

### Fix Verification & Regression Rule
1. Write a failing automated test reproducing the bug before (or alongside) implementing the fix.
2. Verify the new test passes after the fix and that the full test suite passes without regressions.

---

## 18. Continuous Integration and Quality Gates

- **Existing CI Checks:** **None.** No `.github/workflows/` or CI pipeline files exist in the repository yet.
- **Recommended CI Quality Gates *(For Future Setup)*:**
  1. **Type Checking:** Must pass with zero errors.
  2. **Linting & Formatting:** Must pass project lint rules.
  3. **Unit & Integration Tests:** Must pass against isolated test environment/database.
  4. **API, Database/RLS & Security Checks:** Must pass authorization, constraint, and secret-scanning checks.
  5. **E2E & Accessibility Smoke Suite:** Must pass critical multi-role and `axe` checks on pull requests to `main`.
  6. **Production Build:** Must compile cleanly before merge/deploy approval.

---

## 19. Testing Status and Coverage

- **Existing Test Files:** `15` Vitest suites + `2` Playwright E2E specs:
  - Unit suites (`6`): `migrations-hardening.test.ts`, `staging-guard.test.ts`, `validation-and-rbac.test.ts`, `queue-validation-and-realtime.test.ts`, `staff-realtime-and-validation.test.ts`, `masking-and-user-validation.test.ts`
  - Security suites (`4`): `auth-and-rbac.test.ts`, `audit-regression.test.ts`, `queue-rbac-and-idor.test.ts`, `staff-rbac-and-isolation.test.ts`
  - Integration suites (`5`): `registration-and-verification.test.ts`, `queues-tickets-and-notifications.test.ts`, `staff-operations-and-rejoin.test.ts`, `history-notifications-and-onboarding.test.ts`, plus live Postgres/RLS `schema-and-rls.test.ts` (targeting isolated `TEST_SUPABASE_*` staging only)
  - Playwright E2E specs (`2`): `tests/e2e/public-and-auth-guards.spec.ts` (public UI, navigation, forms, and unauthenticated route guards) and `tests/e2e/full-queue-lifecycle.spec.ts` (gated by `E2E_TEST_ENABLED=true` + isolated `E2E_*` staging accounts)
- **Verified Live DB & Realtime Execution:** Live PostgreSQL constraint/RLS execution and authenticated multi-role E2E flows require isolated `TEST_SUPABASE_*` and `E2E_*` credentials.
- **Future Testing Priorities:**
  1. Execute `tests/integration/database/schema-and-rls.test.ts` against an isolated test Supabase instance after applying `0001`–`0004`.
  2. Implement Phases 3–4 queue APIs and staff workflows alongside queue domain, concurrency, and realtime tests.
  3. Implement Phases 5–7 UI and realtime features alongside E2E/UI/accessibility Playwright suites.

---

## 20. Final Release Testing Checklist

*All items remain unchecked (`[ ]`) until implemented, executed, and directly observed passing:*

- [ ] **Unit Tests Pass:** Ticket generation, ordering, state transitions, validation schemas, and helpers pass.
- [ ] **Integration & DB Tests Pass:** Foreign keys, constraints, atomic transactions, and RLS policies (if used) pass against isolated test DB.
- [ ] **Auth & RBAC Tests Pass:** Pending/rejected blocks, role boundaries, staff queue scoping, and session logout invalidation pass.
- [ ] **Queue & Concurrency Tests Pass:** Parallel joins and concurrent `call-next` actions produce zero duplicate tickets or ordering bugs.
- [ ] **Real-Time & Notification Tests Pass:** Live position, currently serving, `two_ahead` deduplication, and `skipped`/rejoin flows pass.
- [ ] **API & Security Tests Pass:** IDOR, SQLi, XSS, CSRF, rate limiting, and zero secret/PII leakage checks pass.
- [ ] **Responsive UI & Accessibility Pass:** Mobile/tablet/desktop layouts, keyboard navigation, screen-reader live regions, contrast, and zoom reflow pass.
- [ ] **Type Check, Lint & Production Build Pass:** Zero errors on clean CI/staging build.
- [ ] **Production Isolation Verified:** Zero test fixtures or test accounts present in production environment.
