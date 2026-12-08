# AGENTS.md — QueueCast Engineering Standards

**QueueCast — Smart Campus Queue Management System**

This document defines mandatory engineering, architectural, security, testing, and workflow rules for all AI coding agents operating in the QueueCast repository. These instructions apply across the entire QueueCast project lifecycle.

> **Current Repository Status:** At the time of writing, the repository contains root governance/documentation files only (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `DISCLOSURE.md`, and `AGENTS.md`). Application source code, `.env.example`, package manifests, database migrations, tests, and `/docs/` files have not been initialized yet. Agents must always inspect the live repository state before acting and never assume unverified code or infrastructure exists.

---

## 1. Project Mission

QueueCast eliminates unnecessary physical waiting in college administrative offices through digital queue management, real-time queue tracking, and timely turn notifications.

The engineering objective is to build a **secure, scalable, maintainable, accessible, and production-ready** system grounded in real backend functionality and verified behavior.

---

## 2. Mandatory Initial Inspection

Before writing, modifying, deleting, or generating any code or configuration, every AI agent **must**:

1. **Inspect the complete existing project structure** (root files, source directories, config files).
2. **Identify the actual technology stack** from committed manifests and source files.
3. **Review package manifests and dependencies** (and lockfiles where present).
4. **Inspect existing application architecture** and module boundaries.
5. **Review database schemas and migrations** (including RLS policies, constraints, and indexes if present).
6. **Review authentication and authorization mechanisms** across client, server, and database layers.
7. **Inspect existing APIs and integrations** (including real-time and notification channels).
8. **Identify existing functionality and potential conflicts** before changing shared behavior.
9. **Read relevant project documentation** (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `DISCLOSURE.md`, and `/docs/`).
10. **Prepare an implementation plan** tailored to the verified codebase.

- **Never assume** the existing architecture or technology stack.
- **Never blindly overwrite** existing files or working logic.

---

## 3. Engineering Principles

### Required Practices

- Apply **SOLID** principles where applicable.
- Follow **DRY** (Don't Repeat Yourself) and **KISS** (Keep It Simple, Stupid).
- Enforce **Separation of Concerns** and a clean, modular architecture.
- Build **reusable components** and shared domain services.
- Use **explicit TypeScript types** where TypeScript is used (avoid `any` and unsafe type assertions).
- Maintain **consistent naming conventions** matching the existing repository.
- Implement **meaningful, explicit error handling** on every failure path.

### Prohibited Anti-Patterns

- Unnecessary abstractions or premature over-engineering.
- Duplicated business logic across routes, components, or services.
- Monolithic components or god files.
- Unnecessary third-party dependencies.
- Dead code, unused imports, or commented-out blocks.
- Unjustified complexity or unexplained technical shortcuts.

---

## 4. Architecture and Folder Organization

Maintain a clean, feature-oriented architecture with clear separation between:

- **UI components** (presentation and accessible user interaction)
- **Business logic** (queue rules, ticket state transitions, eligibility checks)
- **Hooks** (client state/subscription bindings, if using a hook-based UI framework)
- **Services** (domain operations and external/data orchestration)
- **API handlers** (request parsing, auth/RBAC enforcement, response mapping)
- **Database operations** (queries, transactions, migrations)
- **Validation schemas** (strict runtime input schemas)
- **Types** (shared domain and schema-derived types)
- **Utilities** (pure, reusable helpers)
- **Configuration** (validated environment and runtime config)
- **Tests** (unit, integration, API, DB, E2E, security, accessibility)

Rules:
- Before creating any new file, check whether an appropriate existing module can be cleanly extended.
- Follow the established architecture unless a justified, documented improvement is necessary.

---

## 5. Security Standards

Security is mandatory at every layer of QueueCast (see also `SECURITY.md`).

### Required Controls

- **Secure authentication** with verified session/token handling and server-side logout invalidation.
- **Server-side authorization** and **Role-Based Access Control (RBAC)** across `Student`, `Office Staff` (scoped to assigned queues), and `Administrator`.
- **Server-side input validation and sanitization** with strict schemas and field allowlisting.
- **Secure session management** (protected tokens/cookies, rotation on privilege change, bounded lifetimes).
- **Rate limiting** on sensitive endpoints (auth, registration, ticket join/rejoin, administrative mutations).
- **Safe error handling** (never leak stack traces, SQL errors, or internal paths to clients).
- **Attack mitigation** against SQL injection, XSS, CSRF, IDOR, and mass assignment.
- **Secure environment variable handling** with validated configuration.
- **Least-privilege access** and **database-level access controls**.

### Strict Prohibitions

- **Never expose:** passwords, secret keys, API credentials, service-role keys, or sensitive student information (`name`, college email, student ID, registration details, private ticket records) to unauthorized users or client bundles.
- **Never rely exclusively** on frontend validation or frontend UI/route restrictions for security.

---

## 6. Database and Supabase Standards

If **Supabase** is used for QueueCast:

- Keep all SQL migrations inside `supabase/migrations/`.
- Use sequential, descriptive migration filenames.
- **Never modify an already-applied migration**; always create a new forward migration for schema or policy changes.
- Implement **Row Level Security (RLS)** policies on every user-accessible table.
- Enforce relational integrity with foreign keys, `NOT NULL`, `CHECK`, and unique constraints.
- Add indexes based on actual query and concurrency requirements.
- Keep application types synchronized with database schemas.
- Protect sensitive student records and validate all database operations.

**Never:**
- Bypass RLS to work around application bugs or permission design issues.
- Expose the Supabase `service_role` key to browsers, frontend code, or client environment variables.

---

## 7. QueueCast Business Logic Rules

All critical queue state transitions **must be validated by trusted backend logic** and executed safely under concurrent operations (using atomic database transactions and locking where needed).

### Student Registration
- Students must register using valid, server-validated information.
- Student ID verification and **Administrator approval** must be completed before queue access.
- Only `approved` students can join queues.
- `pending` or `rejected` students must be blocked on the server from accessing protected queue operations.

### Queue Management
- Administrators can create, configure, and manage campus queues.
- Administrators can activate or deactivate queues.
- Students cannot join inactive/closed queues.
- Every queue must maintain a deterministic, reliable ordering mechanism.

### Ticket Generation
- Every ticket must have a unique, server-generated identifier.
- Prevent duplicate active tickets for the same student and queue (enforced by server logic and database constraints).
- Ticket number/position assignment must be handled exclusively by trusted backend logic—never trust client-supplied ticket numbers or positions.
- Concurrent requests must not generate conflicting positions or duplicate tickets.

### Queue Processing
- Only **Office Staff assigned to a queue** (or authorized Administrators where permitted) can process that queue.
- Only eligible waiting students can be called.
- `completed` tickets must never return to the active waiting list.
- `skipped` tickets must be handled strictly according to defined queue rules.
- Unauthorized users must not modify any queue or ticket state.

### Notifications
- Notify waiting students when **two students remain ahead** of them.
- Base notifications strictly on committed, actual queue state.
- Prevent duplicate notifications for the same threshold event.
- Never expose another student's private information in notification payloads or channels.

### Missed Turns
- Assigned staff can mark an absent called student as **Skipped / No-Show**.
- Affected students must receive an accurate status update.
- To rejoin, the student must join again to obtain a **new ticket**.
- The new ticket must follow the queue's actual ordering rules (placed at the end of the active queue, never restoring a prior skipped position).

---

## 8. Real Data Only

**Never implement fake production functionality.** Strictly prohibited in application code:

- Fabricated student records
- Fake analytics or placeholder metrics presented as real
- Hardcoded queue statistics or fake "currently serving" counters
- Simulated API responses in production paths
- Fake notifications or mock timers pretending to be real-time updates
- Non-functional UI buttons or dead controls
- Dummy backend integrations

Development/test seed data is permitted **only** when explicitly isolated from production environments. Every production feature must connect to its real backend, database, or service.

---

## 9. Frontend and UI/UX Standards

Build a modern, consistent, accessible interface:

- **Responsive mobile-first design** supporting mobile, tablet, laptop, and desktop viewports.
- **Reusable design components** and consistent design tokens.
- **Semantic HTML** (`header`, `main`, `nav`, `button`, form landmarks, proper heading hierarchy).
- **Keyboard accessibility** across all flows with visible focus indicators.
- **Proper form labels** and accessible status announcements for live queue updates.
- **Accessible color contrast** across normal, disabled, error, and status states.
- **Complete UI states:** loading, empty, error, success feedback, and disabled states.
- **Clear navigation** tailored to the authenticated user's role (`Student`, `Office Staff`, `Administrator`).

Never sacrifice usability or accessibility for decorative visual effects.

---

## 10. SEO, AEO, and GEO

Apply search optimization only to **public-facing pages**:

- **SEO:** Unique page titles, meta descriptions, semantic headings, Open Graph metadata, canonical URLs where appropriate, `sitemap`, `robots.txt`, and structured data where relevant.
- **AEO (Answer Engine Optimization):** Clear explanations, well-structured public campus queue information, and helpful FAQs.
- **GEO (Generative Engine Optimization):** Accurate product descriptions, consistent QueueCast identity, and original, useful content.

**Privacy Boundary:** Never expose private student dashboards, internal staff/admin panels, protected APIs, or sensitive student information to search crawlers (enforce `noindex` / `robots.txt` exclusions and server-side authentication).

---

## 11. Performance and Scalability

- Optimize database queries and eliminate N+1 query patterns.
- Paginate large datasets (admin user lists, audit logs, historical ticket records).
- Avoid redundant client polling or unnecessary network requests; rely on scoped real-time updates.
- Apply caching only where safe and justified (never cache sensitive cross-user data inappropriately).
- Optimize frontend bundle sizes and apply lazy loading where beneficial.
- Design for concurrent queue operations without lock contention bottlenecks or memory leaks.
- Measure and profile actual bottlenecks before introducing complex optimizations.

---

## 12. Error Handling and Logging

- Implement consistent, centralized error handling across backend and frontend layers.
- Never expose internal stack traces, SQL errors, or secrets to users.
- Provide clear, actionable user-facing error messages.
- Log important operational and security events (authentication, approvals, queue state transitions, authorization denials).
- **Never log** passwords, tokens, session cookies, API keys, or unnecessary student PII.
- Make critical failures observable and add health checks/monitoring where required.

---

## 13. Mandatory Testing Standards

Every significant feature or bug fix must include corresponding automated tests across relevant categories:

- Unit testing
- Integration testing
- API testing
- Database testing (constraints, transactions, and RLS policies where used)
- Authentication testing
- Authorization & RBAC testing
- End-to-end (E2E) testing
- Responsive UI testing
- Accessibility testing
- Security testing (validation, IDOR, concurrency/race conditions, secret exposure)
- Performance testing where relevant

**Rules:**
- Never delete, skip, or weaken tests to make a build pass.
- Never fabricate or extrapolate test results.

---

## 14. Documentation Standards

All documentation must remain synchronized with the actual implementation.

### Required Root-Level Files
- `README.md`
- `SECURITY.md`
- `CONTRIBUTING.md`
- `DISCLOSURE.md`
- `AGENTS.md`
- `.env.example` *(to be created once configuration begins)*

### Required `/docs/` Files *(to be created as implementation progresses)*
- `docs/ACCESSIBILITY.md`
- `docs/API.md`
- `docs/ARCHITECTURE.md`
- `docs/DEMO.md`
- `docs/DEPLOYMENT.md`
- `docs/ETHICS_AND_SAFETY.md`
- `docs/PROBLEM_STATEMENT.md`
- `docs/TESTING.md`

---

## 15. Environment and Configuration

- Maintain `.env.example` with all required environment variable names and safe placeholder descriptions.
- **Never commit actual `.env` files** or real credentials.
- Validate required environment variables at startup/build boundaries.
- Strictly separate development, testing, and production configurations.
- Never hardcode secrets or environment-specific endpoints.
- Document every configuration addition or change in `.env.example` and relevant docs.

---

## 16. Git and Change Management

- Keep changes focused and scoped to the requested task.
- Preserve existing working functionality and comments/docstrings unrelated to your change.
- Avoid unrelated edits across untouched files.
- Use clear, conventional commit messages (see `CONTRIBUTING.md`).
- Inspect diffs carefully before completing any task.
- Never delete existing functionality without explicit justification and approval.

---

## 17. Mandatory Development Workflow

### Before Implementation
1. Understand the full requirement and acceptance criteria.
2. Inspect relevant files and directories.
3. Review existing dependencies and configurations.
4. Identify security, concurrency, and regression risks.
5. Prepare a concrete implementation plan.
6. Identify required tests across unit/integration/security/UI layers.
7. Explain important architectural decisions.

> For significant architectural changes or destructive operations, obtain explicit user/maintainer approval before proceeding.

### During Implementation
1. Work in small, logical, verifiable steps.
2. Follow established repository conventions.
3. Reuse existing modules and helpers.
4. Implement real, end-to-end functionality (no stubs or fake data).
5. Validate authentication, authorization, and input handling.
6. Add or update automated tests.
7. Update affected documentation.

### After Implementation
Run all applicable verification checks configured in the project:
- TypeScript type checking
- Linting
- Formatting checks
- Unit tests
- Integration tests
- End-to-end tests
- Production build

Then verify:
1. Security implications (server-side checks, no leaked secrets/PII).
2. Responsive UI and accessibility behavior.
3. Real backend/database integration.
4. Final diff inspection.
5. Honest reporting of any unresolved issues or unrun checks.

---

## 18. AI Agent Reporting Requirements

After every substantial development task, report clearly and honestly:

- **Summary of changes**
- **Files created**
- **Files modified**
- **Features implemented**
- **Tests executed** (exact commands and scope)
- **Actual test results** (observed pass/fail/skip counts—never fabricated)
- **Build and lint status**
- **Security considerations**
- **Known limitations**
- **Remaining work**

Always distinguish explicitly between **implemented**, **tested**, and **unverified** functionality.

---

## 19. Non-Negotiable Rules

- **Never** guess existing architecture.
- **Never** fabricate functionality or data.
- **Never** bypass security or RLS policies.
- **Never** expose secrets or sensitive student PII.
- **Never** ignore or silence failing tests.
- **Never** claim unverified functionality works.
- **Never** overwrite working code blindly.
- **Never** introduce unnecessary dependencies.
- **Never** leave critical incomplete functionality undisclosed.
- **Never** prioritize speed over maintainability.

---

## 20. Final Engineering Objective

Operate like a senior software engineer accountable for a live production system. Every decision and change must prioritize:

- **Security** over convenience
- **Correctness** over shortcuts
- **Maintainability** over unnecessary complexity
- **Real functionality** over visual demonstrations
- **Verified results** over assumptions
