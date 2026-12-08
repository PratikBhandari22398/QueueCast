# Contributing to QueueCast

Thank you for your interest in contributing to **QueueCast** (Smart Campus Queue Management System).

> **Repository Status:** This repository currently contains documentation only ([README.md](README.md), [SECURITY.md](SECURITY.md), and `CONTRIBUTING.md`). Application source code, package manifests, `.env.example`, test suites, `AGENTS.md`, and `/docs/` files have not been added yet. Verified setup and test commands will be added to this guide as the codebase is initialized.

---

## 1. Introduction

These guidelines establish clear engineering, security, testing, and documentation standards for everyone contributing to QueueCast. Because QueueCast handles student verification records, role-based administrative actions, and real-time campus queues, consistent practices are essential to protect data integrity, prevent queue manipulation, and keep the codebase maintainable as the system grows.

---

## 2. Getting Started

Because no runtime, package manifest, or database tooling has been committed yet, concrete tool versions and CLI commands are pending project initialization. When setting up a local environment once the codebase is initialized:

- **Prerequisites:** Install the runtime, package manager, Git, and any local database/CLI tools specified in [README.md](README.md) once finalized.
- **Repository Setup:** Clone the configured repository URL (`git clone <repository-url>`) and navigate into the `QueueCast` directory.
- **Dependency Installation:** Run the verified package installation command documented in [README.md](README.md) once the project manifest is present.
- **Environment Configuration:** Copy `.env.example` (once added) to your local environment file and fill in local development values without committing real secrets.
- **Local Development Setup:** Start the local development server using the verified start command configured in the project manifest.
- **Database Initialization:** Apply schema migrations and local seed data using the verified database setup instructions once the database layer is implemented.

---

## 3. Development Workflow

Follow this workflow for all feature, fix, security, and documentation contributions:

1. **Understand the existing project architecture** and verify how your change interacts with existing modules and roles.
2. **Review relevant documentation** (including [README.md](README.md), [SECURITY.md](SECURITY.md), and `/docs/` once created).
3. **Identify the feature or issue** and confirm its acceptance criteria, role impact, and edge cases.
4. **Prepare an implementation plan** before making non-trivial changes.
5. **Create a dedicated Git branch** following the [Branch Naming Conventions](#4-branch-naming-conventions).
6. **Implement changes using existing conventions**, keeping scope focused and minimal.
7. **Write or update relevant tests** covering normal paths, authorization, and edge cases.
8. **Run quality checks** (tests, type checking, linting, and build checks as configured).
9. **Review changes before submitting** (`git diff`) to ensure no unintended edits, debug artifacts, or secrets remain.
10. **Update documentation where necessary** so docs stay synchronized with the codebase.

---

## 4. Branch Naming Conventions

Use descriptive, lowercase, hyphen-separated branch names matching the change type:

- `feature/feature-name` — New functionality (e.g., `feature/staff-queue-dashboard`)
- `fix/bug-name` — Bug fixes (e.g., `fix/duplicate-ticket-race-condition`)
- `security/security-improvement` — Security hardening or vulnerability fixes (e.g., `security/enforce-staff-queue-rbac`)
- `docs/documentation-update` — Documentation additions or updates (e.g., `docs/update-setup-guide`)
- `refactor/module-name` — Structural improvements without changing behavior (e.g., `refactor/ticket-service`)
- `test/test-description` — Adding or improving tests (e.g., `test/queue-skip-rejoin-flow`)

---

## 5. Commit Message Guidelines

Follow [Conventional Commits](https://www.conventionalcommits.org/) with a concise imperative subject line:

| Prefix | Purpose |
| :--- | :--- |
| `feat:` | New functionality |
| `fix:` | Bug fixes |
| `docs:` | Documentation updates |
| `refactor:` | Code restructuring without behavior changes |
| `test:` | Testing-related changes |
| `security:` | Security improvements or vulnerability fixes |
| `chore:` | Maintenance, tooling, and configuration changes |

### Examples

```text
feat: add two-ahead queue notification trigger
fix: prevent duplicate active tickets on concurrent join requests
docs: document database migration workflow in README
refactor: extract queue position calculation into service helper
test: add integration tests for admin student approval flow
security: enforce assigned-queue check on staff skip endpoint
chore: add initial environment template .env.example
```

---

## 6. Coding Standards

All contributors must adhere to the following engineering standards:

- Write clean, readable, and maintainable code.
- Apply **SOLID** principles where appropriate.
- Follow **DRY** (Don't Repeat Yourself) and **KISS** (Keep It Simple, Stupid).
- Use strict TypeScript typing wherever TypeScript is used (avoid `any` and unsafe casts).
- Avoid adding unnecessary third-party dependencies when standard libraries or existing helpers suffice.
- Avoid duplicated logic; extract shared utilities cleanly.
- Separate business logic and data access from UI presentation components.
- Build modular, reusable components and services.
- Handle errors explicitly and safely across all async and state-changing paths.
- Remove dead code, unused imports, and temporary debug statements before committing.
- Follow existing repository conventions once established.

---

## 7. Frontend Contribution Guidelines

When building or updating client interfaces:

- **Reusable UI Components:** Build composable, single-purpose UI components aligned with the project's shared component structure.
- **Responsive Layouts:** Ensure student, staff, and admin interfaces work cleanly across mobile, tablet, and desktop viewports.
- **Accessibility:** Meet accessibility best practices (meaningful labels, sufficient contrast, ARIA attributes only where needed, screen-reader-friendly status updates for live queue changes).
- **Form Validation:** Provide clear client-side validation feedback while still relying on server-side validation as the source of truth.
- **Loading and Error States:** Handle loading, empty, unauthorized, offline/reconnecting, and error states gracefully—never leave users on silent failures.
- **Consistent Design System:** Reuse shared tokens, typography, spacing, and UI patterns rather than ad-hoc one-off styles.
- **Semantic HTML:** Use proper landmarks, headings, buttons, links, and form elements.
- **Keyboard Navigation:** Verify all interactive flows (joining queues, staff queue controls, admin approvals) are operable via keyboard with visible focus states.

---

## 8. Backend Contribution Guidelines

When building or updating backend logic, endpoints, or server actions:

- **Secure API Development:** Design narrow, task-specific endpoints and never expose raw administrative mutations to unauthorized clients.
- **Server-Side Input Validation:** Validate and sanitize all incoming inputs with strict schemas; reject unexpected fields.
- **Authentication and Authorization:** Verify session identity on every protected route before executing business logic.
- **Role-Based Access Control:** Enforce `Student`, `Office Staff` (queue-assignment scoped), and `Administrator` permissions strictly on the server.
- **Database Transaction Handling:** Wrap multi-step queue operations (ticket issuance, calling next, completing, skipping) in atomic transactions to prevent partial updates and race conditions.
- **Centralized Error Handling:** Map internal errors to consistent, safe client responses without leaking stack traces, queries, or internal identifiers.
- **Rate Limiting:** Apply rate limiting on authentication, registration, ticket creation/rejoin, and sensitive operational endpoints.

---

## 9. Database Contribution Guidelines

*Note: No database platform or migration directory is present in the repository yet. If **Supabase** is used for QueueCast's database layer, contributors must follow these rules:*

- Store all SQL migrations in `supabase/migrations/`.
- Use sequential, descriptive migration filenames following the project's migration CLI conventions.
- **Never modify previously applied migrations**; always create a new forward migration for schema or policy updates.
- Add appropriate primary keys, foreign keys, `CHECK` constraints, unique constraints, and indexes for query and integrity guarantees.
- Implement and test **Row Level Security (RLS)** policies for every table containing user, queue, or ticket data.
- Keep application types/interfaces synchronized with the current database schema.
- **Never make undocumented manual schema changes** directly in hosted dashboards without capturing them in version-controlled migrations.

---

## 10. QueueCast Business Logic Guidelines

All contributions touching queue behavior must preserve the integrity of QueueCast's core rules, and **all critical state transitions must be validated by trusted backend logic**:

- **Unique Queue Ticket Generation:** Generate distinct, server-controlled ticket identifiers; never accept client-supplied ticket numbers.
- **Queue Ordering:** Preserve strict, deterministic FIFO/sequence ordering within each queue.
- **Active Queue Restrictions:** Allow students to join a queue only when that queue is currently `active`.
- **Student Approval Requirements:** Allow queue participation only for authenticated students whose registration has been `approved` by an Administrator.
- **Duplicate Active Ticket Prevention:** Prevent a student from holding duplicate active/waiting tickets where prohibited by queue rules, even under concurrent requests.
- **Currently Serving Ticket:** Ensure only one eligible ticket is actively marked as currently serving per counter/queue flow as designed, updated atomically when staff advance the queue.
- **Completed and Skipped States:** Restrict `completed` and `skipped` transitions strictly to authorized assigned Office Staff (or Administrators where permitted) from valid active states.
- **No-Show Handling:** Support clean no-show/skip transitions so absent students do not stall the queue.
- **Rejoining at the End of the Queue:** When a skipped or prior ticket holder rejoins an active queue, issue a **new ticket** placed at the end of the queue—never restore an old position ahead of waiting students.
- **Real-Time Queue Synchronization:** Keep currently serving numbers, live queue positions, and two-ahead turn notifications synchronized with committed backend state.
- **Concurrent Queue Operations:** Guard simultaneous joins, calls, skips, and completions using database transactions/locking so concurrent actions cannot corrupt queue state.

---

## 11. Testing Requirements

*Current Status: No test suite or test runner commands exist in the repository yet. Exact test commands will be documented here once configured.*

Contributions must include appropriate automated tests for:

- New features and behavioral changes
- Bug fixes (regression tests demonstrating the fix)
- Authentication (registration, login, verification/approval gates, logout)
- Authorization & RBAC (`Student`, `Office Staff` queue scoping, `Administrator`)
- Database operations (constraints, transactions, and RLS policies if used)
- Queue processing (ticket issuance, ordering, serving, skipping, no-show, rejoining)
- Real-time updates and two-ahead notification triggers
- API endpoints (input validation, error handling, rate limits)
- Edge cases and concurrent operations

---

## 12. Pull Request Guidelines

Keep pull requests focused and easy to review. Every PR should include:

- **Clear title:** Concise summary matching the scope of the change.
- **Description of changes:** What changed and why.
- **Problem being addressed:** Link or explain the issue or requirement being solved.
- **Implementation summary:** Key files, modules, migrations, or architectural choices made.
- **Screenshots:** Before/after screenshots or screen recordings for UI changes where relevant.
- **Tests performed:** Exact verification steps and commands run (and their observed outcomes).
- **Documentation updates:** Confirmation that relevant docs were updated, or explanation of why none were needed.
- **Known limitations:** Any deferred edge cases, follow-up tasks, or open risks.

---

## 13. Code Review Standards

Reviewers should evaluate every pull request across these dimensions:

- **Functionality:** Does the change satisfy requirements and preserve QueueCast's queue and role rules?
- **Code Quality:** Is the code clear, modular, well-typed, and free of duplication or dead code?
- **Security:** Are authentication, server-side authorization, input validation, data minimization, and secret hygiene enforced?
- **Performance:** Are database queries indexed, N+1 patterns avoided, and real-time payloads minimal?
- **Accessibility:** Are UI changes semantic, keyboard-navigable, and screen-reader friendly?
- **Maintainability:** Is business logic decoupled from UI and easy for future contributors to understand?
- **Test Coverage:** Are unit, integration, and edge-case tests included and verified?
- **Documentation Accuracy:** Do [README.md](README.md), [SECURITY.md](SECURITY.md), and `/docs/` accurately reflect the code?

---

## 14. Documentation Requirements

Contributors must update relevant documentation in the same pull request whenever changes affect:

- System or module architecture (`/docs/ARCHITECTURE.md` once created)
- API contracts or endpoints
- Database schemas, migrations, or RLS policies
- Environment variables (`.env.example` and [README.md](README.md))
- Deployment procedures (`/docs/DEPLOYMENT.md` once created)
- Security controls or policies ([SECURITY.md](SECURITY.md))
- Setup, build, or testing procedures ([README.md](README.md) and `CONTRIBUTING.md`)

---

## 15. Security Responsibilities

All contributors must adhere to [SECURITY.md](SECURITY.md):

- Never commit `.env` files, API keys, passwords, or service-role secrets.
- Never bypass server-side authentication, account approval, or RBAC checks.
- Never expose sensitive student information (names, college emails, student IDs, private ticket history) to unauthorized users or public feeds.
- Report suspected security vulnerabilities privately following the disclosure process in [SECURITY.md](SECURITY.md).

---

## 16. AI-Assisted Development

QueueCast may be developed with assistance from AI coding agents (such as Google Antigravity). AI agents working on this repository must:

- Inspect existing files, schemas, and project configuration before making modifications.
- Follow `AGENTS.md` once created in the repository *(not yet present)*.
- Preserve existing functionality, tests, and documentation unless explicitly tasked with changing them.
- Avoid fake implementations, stubbed security checks, or mocked-up claims of completed features.
- Never fabricate command outputs or test results.
- Run all relevant verification commands after edits and report exact scope and results.
- Clearly report any incomplete features, missing prerequisites, or unresolved issues.

---

## 17. Final Contribution Checklist

Before opening or merging a pull request, confirm every item below:

- [ ] Code follows project conventions.
- [ ] No unnecessary dependencies added.
- [ ] No secrets committed.
- [ ] Server-side validation implemented.
- [ ] Authorization checked.
- [ ] Tests written or updated.
- [ ] Relevant tests pass.
- [ ] Type checking passes where applicable.
- [ ] Linting passes where configured.
- [ ] Documentation updated.
- [ ] No unrelated changes introduced.
