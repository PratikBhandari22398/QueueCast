# QueueCast Test Suite

**QueueCast — Smart Campus Queue Management System**

> **Test Suite Status:** Phases 0–5 automated test infrastructure is initialized with Vitest (`14` test files across `unit`, `integration`, and `security`, with `1` live PostgreSQL suite `tests/integration/database/schema-and-rls.test.ts` gated by isolated `TEST_SUPABASE_*` credentials) plus Playwright (`2` E2E spec files in `tests/e2e/`). See [docs/TESTING.md](../docs/TESTING.md) for current execution results.

---

## 1. Purpose of This Directory

The root `tests/` directory centralizes QueueCast's automated verification suites separately from production application source code. It provides a clean, scalable structure for verifying QueueCast's core guarantees—fair FIFO queue ordering, concurrency-safe ticket issuance, strict role-based access control (`Student`, `Office Staff`, `Administrator`), real-time synchronization, two-ahead notifications, and accessibility/security compliance—before changes reach campus users.

---

## 2. Directory Structure & Planned Coverage

| Directory | Purpose | Current Implementation Status | Planned QueueCast Testing Focus |
| :--- | :--- | :--- | :--- |
| `tests/unit/` | Isolated tests for pure functions, utilities, schemas, and domain rules without external I/O. | **Planned (0 tests)** | Unique ticket formatting, queue ordering comparators, students-ahead & currently serving calculations, join/leave/skip/rejoin state transitions, validation schemas. |
| `tests/integration/` | Multi-module tests verifying services interacting with an isolated test database and notification triggers. | **Planned (0 tests)** | Transactional ticket generation, concurrent queue joining & staff call-next locking, two-ahead & skipped notification creation, student verification approval flow. |
| `tests/api/` | HTTP/RPC endpoint contract, validation, status code, pagination, rate-limit, and authorization tests. | **Planned (0 tests)** | Student/Staff/Admin API endpoints ([docs/API.md](../docs/API.md)), invalid payload rejection (`400`/`422`), conflict handling (`409`), rate limiting (`429`). |
| `tests/e2e/` | End-to-end browser journeys across multiple user roles and responsive viewports. | **Planned (0 tests)** | Registration -> Admin approval -> queue join -> live position & two-ahead alert -> staff call/complete/skip -> rejoin at end of queue; accessibility (`axe`) & responsive checks. |
| `tests/security/` | Security-focused tests probing auth, RBAC, IDOR, injection, secret hygiene, and DB/RLS rules. | **Planned (0 tests)** | Role-based access enforcement (`Student`, assigned `Office Staff`, `Administrator`), `pending`/`rejected` student blocks, SQLi/XSS/CSRF checks, database security & RLS policies (if Supabase/PostgreSQL RLS is used). |
| `tests/fixtures/` | Reusable, isolated, synthetic test data factories and static fixtures. | **Planned (0 files)** | Synthetic Student (`pending`, `approved`, `rejected`), Office Staff, Admin, Queue (`active`, `inactive`), and Ticket fixtures—never real student data. |
| `tests/helpers/` | Shared test setup, teardown, authentication session helpers, and DB reset utilities. | **Planned (0 files)** | Isolated test DB setup/cleanup helpers, concurrency test runners, and `APP_ENV=test` safety guards. |

### QueueCast Core Workflows Covered Across Suites

1. Student registration and Student ID verification
2. Administrator approval and rejection
3. Role-based Student, Office Staff, and Administrator access control
4. Joining and leaving campus queues
5. Unique queue ticket generation
6. Queue ordering and position calculation
7. Currently serving number and students-ahead calculation
8. Concurrent queue joining and processing
9. Office Staff serving and completing requests
10. Skipped / No-Show handling
11. Rejoining at the end of the active queue
12. Real-time queue updates
13. Student notifications (`two_ahead`, `called`, `skipped`)
14. Database security and Row Level Security (RLS) policies *(if applicable)*

---

## 3. Test Naming Conventions

*(Adaptable to the chosen language/test runner once initialized in the project manifest)*:

- Use clear, lowercase, hyphen-separated or domain-matched filenames that describe the module or behavior under test:
  - Unit / Integration / API / Security tests: `<domain-or-feature>.test.<ext>` (for example, `ticket-ordering.test.ts` or `staff-rbac.test.ts`)
  - End-to-End tests: `<workflow>.spec.<ext>` (for example, `student-queue-lifecycle.spec.ts`)
- Name `describe` / `it` / test cases explicitly around observable behavior and expected outcomes (including failure and authorization-denial cases).
- Do not create empty placeholder test files or trivial tests that always pass without exercising real logic.

---

## 4. How to Add a New Test

1. Read [docs/TESTING.md](../docs/TESTING.md) and [AGENTS.md](../AGENTS.md) to identify the right layer (`unit`, `integration`, `api`, `security`, or `e2e`).
2. Reuse existing synthetic factories in `tests/fixtures/` and setup/reset utilities in `tests/helpers/` rather than duplicating boilerplate.
3. Cover both the happy path and failure/edge cases (invalid inputs, unauthorized roles, inactive queues, concurrent calls).
4. Keep each test isolated and deterministic so suites can run in any order without shared mutable state leaks.
5. Execute the relevant suite and full check commands once configured, and verify real assertions fail before a fix and pass after.

---

## 5. Test Data and Fixture Guidelines

- **Synthetic Data Only:** Use clearly synthetic, non-personal test records in `tests/fixtures/` (for example, `@example.edu` test addresses and fake test IDs).
- **Zero Real Student PII:** Never store real student names, real college email addresses, real student IDs, or exported production records anywhere in `tests/`.
- **Zero Secrets:** Never commit API keys, database passwords, session tokens, or Supabase `service_role` keys inside fixtures or test files.
- **Deterministic Fixtures:** Keep fixture builders predictable so tests do not depend on wall-clock timing or random unseeded collisions.

---

## 6. Setup and Teardown Guidelines

- **Strict Environment Isolation:** Automated tests must execute only when configured for an isolated test environment (such as `APP_ENV=test`) pointing to a local or ephemeral test database.
- **Production Safety Guard:** Database reset/truncate helpers in `tests/helpers/` must explicitly refuse to run if environment checks indicate production (`APP_ENV=production`).
- **Clean State Between Tests:** Reset modified database rows or roll back test transactions during teardown so every test starts from a known clean state.

---

## 7. Running Tests

> **Current Status:** No package manifest (`package.json` or equivalent), test framework, linter, or build script is configured in the repository yet. Therefore, **no verified test execution commands exist yet** (none are invented here).

Once the codebase and test runners are initialized, update both this section and [docs/TESTING.md](../docs/TESTING.md) Section 16 with the verified project commands for running:
- All test suites
- Individual suites (`unit`, `integration`, `api`, `security`, `e2e`)
- Watch mode and coverage reports
- Type checking, linting, and production build verification

---

## 8. Security Rules for Test Environments

- **Never connect destructive or automated tests to production databases** or production external services.
- **Never bypass security controls in application code to simplify testing** (for example, never disable RLS or add auth backdoors in production code paths).
- **Test negative security cases explicitly:** Verify unauthenticated (`401`), unapproved/rejected student (`403`), cross-student IDOR (`403`/`404`), and unassigned-staff (`403`) denials on every protected endpoint.
- Follow [SECURITY.md](../SECURITY.md) for all credential handling in `.env.test` and CI secrets.

---

## 9. Regression Testing Requirements

Per [docs/TESTING.md](../docs/TESTING.md) Section 17 and [AGENTS.md](../AGENTS.md):

- Every bug fix must include an automated regression test in the appropriate `tests/` category (`unit`, `integration`, `api`, `security`, or `e2e`).
- Confirm the regression test reproduces the defect (fails before the fix) and passes after the fix without weakening or deleting existing assertions.

---

## 10. Evolution of the Test Structure

As QueueCast grows:

- Group growing suites cleanly into domain subfolders inside existing categories (e.g., `tests/unit/queues/`, `tests/unit/auth/`, `tests/api/staff/`, `tests/api/admin/`) without duplicating top-level test directories.
- Adapt file extensions and config files cleanly to match the finalized language/framework (for example, adding a root test runner config once installed).
- Keep this `tests/README.md` and [docs/TESTING.md](../docs/TESTING.md) synchronized whenever suites, tools, or commands change.
