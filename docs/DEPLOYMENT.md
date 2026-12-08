# Deployment & Operations Guide

**QueueCast — Smart Campus Queue Management System**

> **Deployment Implementation Status:** Application source code, `supabase/migrations/0001`–`0005`, Next.js build scripts, and Vitest/Playwright test suites are implemented and verified locally and against isolated staging. No CI/CD pipeline (`.github/workflows/`) or hosted production deployment is active yet (`deployment pending`), and `SUPABASE_SECRET_KEY` must be provisioned on the host for server audit logging and unjoined queue counts.
>
> Accordingly, this document records both the **Verified Application Stack** and the **Required Pre-Deployment Steps** (including initial administrator bootstrap and multi-instance rate limiting).

---

## 1. Introduction

### Purpose
This guide defines how **QueueCast** should be configured, built, deployed, monitored, backed up, and rolled back safely across development, staging/testing, and production environments.

### Application Overview
QueueCast is a web-based Smart Campus Queue Management System serving three user roles (`Student`, `Office Staff`, and `Administrator`) with server-authoritative queue ordering, atomic ticket issuance, role-based dashboards, real-time queue synchronization, and turn/skip notifications (see [docs/ARCHITECTURE.md](ARCHITECTURE.md)).

### Supported Deployment Environments *(Target)*
- **Local Development:** Isolated developer workstation runtime and local/dev database.
- **Staging / Testing:** Pre-production verification environment for automated tests, database migration dry runs, and real-time QA.
- **Production:** Live campus-facing deployment serving real students, staff, and administrators under strict security, backup, and monitoring controls.

---

## 2. Architecture and Deployment Requirements

### Current Repository Inspection

| Area | Current Verified State | Target / Planned Requirements |
| :--- | :--- | :--- |
| **Frontend & Backend Architecture** | Next.js App Router + React 19 + Supabase SSR/Service layers implemented | Modular separation across Presentation, API, Domain Services, and Postgres/RLS ([docs/ARCHITECTURE.md](ARCHITECTURE.md)). |
| **Database & External Services** | Supabase PostgreSQL with migrations `0001`–`0005`, RLS, and Realtime configured | Separate staging & production instances; PITR backups prior to campus launch. |
| **Runtime Versions** | Pinned in [package.json](../package.json) & [package-lock.json](../package-lock.json) | Reproducible `npm ci` install in CI and hosting runtime. |
| **Hosting Requirements** | Deployment pending (no live cloud host provisioned yet) | HTTPS/TLS, server-side runtime execution, encrypted secret store, and WebSocket support. |

---

## 3. Environment Strategy

QueueCast enforces strict separation between environments so testing or demos never affect real student data:

| Aspect | Local Development | Staging / Testing | Production |
| :--- | :--- | :--- | :--- |
| **Purpose** | Feature development and local debugging | Pre-release QA, E2E/integration tests, migration rehearsal | Live campus office queue operations |
| **Data Source** | Isolated local/dev seed data only | Synthetic/anonymized test data only | Real verified campus records only |
| **Data Isolation** | Completely isolated from staging & production | Isolated database/project instance; no production PII | Strictly isolated database, storage, and credentials |
| **Secrets & Keys** | Local developer `.env.local` (never committed) | Dedicated staging secrets in CI/hosting secret store | Separate high-privilege-controlled production secret store |
| **Access Restrictions** | Localhost / developer workstation | Restricted to maintainers/testers (not indexed by search engines) | Public landing pages indexed where intended; dashboards & APIs strictly authenticated and `noindex` |

---

## 4. Environment Variables and Secrets

### Implemented Variables ([.env.example](../.env.example))

| Variable | Purpose | Scope | Required | Environments |
| :--- | :--- | :--- | :--- | :--- |
| `APP_ENV` | Runtime mode (`development`, `test`, `production`) | Server config | Optional (defaults `development`) | All |
| `NEXT_PUBLIC_APP_NAME` | Application display name | Public (client + server) | Optional (defaults `QueueCast`) | All |
| `NEXT_PUBLIC_APP_URL` | Base origin URL (no trailing slash) used for Auth callback & `robots`/`sitemap` | Public (client + server) | **Yes** in staging/production | All |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project HTTPS URL | Public (client + server) | **Yes** | All |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key (governed by strict RLS; legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` also supported) | Public (client + server) | **Yes** | All |
| `SUPABASE_SECRET_KEY` | Supabase service-role secret key (**bypasses RLS**; legacy `SUPABASE_SERVICE_ROLE_KEY` also supported) | **Server-only** (never `NEXT_PUBLIC_*`) | **Recommended / Required for server audit writes & unjoined student waiting counts** | Staging, Production |

### Secret Management Practices

- **Use [.env.example](../.env.example) as a sanitized template:** Copy it to `.env.local` for local runs and supply real values only in `.env.local` or encrypted hosting secret stores.
- **Never commit `.env`, `.env.local`, or secrets to Git** (already listed in [.gitignore](../.gitignore)).
- **Protect client bundles:** Server-only modules (`src/lib/env/server.ts`, `src/lib/db/supabase-admin.ts`) import `"server-only"` and guard against browser access.

---

## 5. Local Setup, Production Build & Initial Admin Bootstrap

### Verified Commands (`package.json`)

1. **Install dependencies:** `npm ci` (or `npm install` matching `package-lock.json`)
2. **Type checking:** `npm run typecheck` (`tsc --noEmit`)
3. **Lint & formatting check:** `npm run lint` and `npm run format:check`
4. **Unit & integration suite:** `npm test` (`vitest run`)
5. **Production build:** `npm run build` (`next build`)
6. **Start production server:** `npm run start` (`next start`)

### Safe Initial Administrator Bootstrap (No Public Admin Registration)

QueueCast intentionally disables public admin signup. To bootstrap the first campus Administrator safely on a fresh Supabase database:

1. Create or sign up the intended admin account via Supabase Auth Dashboard (`Authentication -> Users -> Add user`, checking *Auto Confirm User*) using your campus admin email and a strong password, or register via `/register` and confirm the email. Copy the resulting `auth.users.id` UUID.
2. Execute the following SQL in the **Supabase SQL Editor** (runs as `postgres`, permitted by `guard_profile_privileged_columns()`):
   ```sql
   INSERT INTO public.profiles (id, full_name, college_email, role, approval_status)
   VALUES (
     '<AUTH_USER_UUID>',
     'Primary Campus Administrator',
     'admin@your-college.edu',
     'admin',
     'approved'
   )
   ON CONFLICT (id) DO UPDATE
     SET role = 'admin',
         approval_status = 'approved';
   ```
3. Verify login at `/login` → redirects to `/admin`. From `/admin/users`, that administrator can then promote verified accounts to `staff` and assign them in `/admin/queues`.

---

## 6. Database Deployment

> **Current Status:** Five forward SQL migrations (`0001_initial_schema.sql` through `0005_fix_security_definer_role_checks.sql`) exist in `supabase/migrations/` and are verified against isolated staging and read-only checks.

Follow the database deployment workflow below when provisioning a new environment:

### Standard Database Deployment Steps *(Planned)*
1. **Database Initialization:** Provision separate database instances for local development, staging, and production.
2. **Applying Migrations:** Run version-controlled forward migrations strictly via the project's migration tool during deployment—never apply untracked manual schema edits in production dashboards.
3. **Managing Schema Changes:** Review every migration for backward compatibility, `NOT NULL` / `CHECK` / foreign key constraints, and indexes before applying to staging and production.
4. **Database Functions & Triggers *(If Used)*:** Version transactional queue procedures (such as atomic ticket numbering or call-next locking functions) inside migration files alongside table schemas.
5. **Production Data Protection:** Enforce least-privilege runtime DB roles, TLS-encrypted connections, and zero direct public network exposure where private networking is supported.

### Additional Rules If Supabase Is Used
Per [AGENTS.md](../AGENTS.md) and [CONTRIBUTING.md](../CONTRIBUTING.md):
- Store all SQL migrations inside `supabase/migrations/`.
- Use sequential, descriptive migration filenames.
- **Never modify an already-applied migration**; always create a new forward migration for schema, RLS, or function changes.
- Enable and test **Row Level Security (RLS)** policies on every user-accessible table before production cutover.
- Never bypass RLS in application code or expose the Supabase `service_role` key to client bundles.

### Backup and Recovery Baseline
Configure automated database backups and test point-in-time/snapshot restoration on staging **before** accepting live student registrations (see [Section 11](#11-backup-and-disaster-recovery)).

---

## 7. Hosting and Application Deployment

> **Current Status:** **No hosting provider or deployment workflow is configured or operational yet.**

### Provider Selection Requirements
Any hosting and database architecture chosen for QueueCast must provide:
- **Automatic HTTPS/TLS** with custom domain support
- **Encrypted environment secret management** separated per environment (preview/staging vs. production)
- **Support for trusted server-side execution** (API routes/server logic enforcing RBAC and atomic transactions)
- **Reliable WebSocket / real-time connection support** (or managed real-time service compatibility)
- **Immutable deployment history** enabling rapid application rollback

### Recommended Deployment Approach *(Proposed — Not Yet Configured)*
1. Connect the Git repository to a hosting platform supporting preview/staging environments per pull request or staging branch and protected production deployments from `main`.
2. Require passing CI checks (type check, lint, tests, production build) before promoting to staging or production.
3. Apply forward database migrations against the target environment **before** switching production traffic to the new application build (ensuring new builds and in-flight requests remain compatible during rollout).
4. Run post-deployment smoke/health checks against the live environment immediately after cutover.

---

## 8. Domain, HTTPS and Security

*(Status: **Planned Requirements** aligned with [SECURITY.md](../SECURITY.md)).*

- **Custom Domain & DNS:** Configure institutional/project DNS records (`A`/`AAAA`/`CNAME`) pointing to the hosting provider and verify DNS propagation before enabling strict TLS policies.
- **HTTPS / TLS:** Enforce HTTPS exclusively in staging and production (redirecting `HTTP -> HTTPS` and enabling HSTS once TLS certificates are verified).
- **Secure Cookies & Sessions:** If cookie-based sessions are used, enforce `HttpOnly`, `Secure`, and `SameSite` (`Lax` or `Strict`) attributes in production.
- **CORS Configuration:** Restrict `Access-Control-Allow-Origin` strictly to verified QueueCast frontend origin(s); avoid wildcard `*` on authenticated endpoints.
- **Security Headers:** Configure standard response headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options` or CSP `frame-ancestors`).
- **Authentication Redirect URLs:** Register exact allowlisted callback/redirect URLs per environment (local, staging, production) in the chosen auth provider—never leave wildcard or `localhost` redirects enabled in production auth settings.
- **Production Access Restrictions:** Enforce `noindex` / `robots.txt` exclusions on private Student, Staff, and Admin routes while keeping public landing pages crawlable per [AGENTS.md](../AGENTS.md).

---

## 9. CI/CD Pipeline

- **Existing Automation:** **None.** No `.github/workflows/` or other CI/CD pipeline files exist in the repository yet.
- **Proposed CI/CD Pipeline *(Recommended)*:**
  1. **Repository Integration:** Trigger automated checks on every pull request and push to protected branches.
  2. **Build & Quality Verification:** Install locked dependencies, run type checking, linting, formatting checks, and production build.
  3. **Automated Tests:** Run unit, integration, API, database/RLS, security, and accessibility checks against an isolated test environment.
  4. **Environment-Specific Configuration:** Inject staging vs. production environment variables strictly from protected CI/hosting scopes—never from committed files.
  5. **Deployment Approvals:** Require passing checks and manual maintainer approval before deploying to production.
  6. **Failed Deployment Handling:** Halt promotion immediately on any failed check or migration error, alert maintainers, and retain the previous healthy production release active.

---

## 10. Monitoring and Logging

*(Status: **Planned Operational Controls** — no monitoring/logging pipeline is configured yet).*

Once deployed, monitor and log the following operational signals safely:

- **Application Health:** Expose and monitor a lightweight health check endpoint verifying app responsiveness and database connectivity.
- **Server Errors:** Track `5xx` responses, unhandled exceptions, and transaction failures with correlation IDs.
- **Database Connectivity:** Monitor connection pool saturation, query timeouts, and lock contention on queue transactions.
- **Authentication Failures:** Monitor elevated `401`/`403` bursts, brute-force login patterns, and unexpected admin privilege failures.
- **Queue Operation Failures:** Track failed ticket generation attempts, unexpected `409` spikes, or invalid state transition errors.
- **Real-Time Connection Issues:** Monitor real-time channel disconnect rates and client fallback rates.
- **Performance Monitoring:** Track API latency percentiles and database query execution times on hot paths (`call-next`, `join-queue`, queue listing).
- **Privacy-Safe Logging Rule:** **Never** log passwords, session cookies, JWTs, API keys, service-role secrets, or unnecessary student PII (`college_email`, student IDs, full names) in application logs or external error trackers.

---

## 11. Backup and Disaster Recovery

> **Current Status:** **No backups are configured or verified yet** because no database or hosting environment exists.

Once production infrastructure is provisioned:

- **Database Backups:** Enable automated daily snapshots plus continuous Write-Ahead Log / Point-in-Time Recovery (PITR) where supported by the database host.
- **Backup Frequency Recommendations *(Proposed)*:** Automated daily base backups + continuous PITR (or at minimum frequent pre-migration manual snapshots before every schema change), stored encrypted in separate backup storage.
- **Recovery Procedure:**
  1. Confirm scope and timestamp of data corruption or outage.
  2. Restore the most recent clean snapshot/PITR point into a **new/staging recovery instance** first (avoid blindly overwriting surviving audit logs).
  3. Verify schema version and data integrity before promoting or re-pointing traffic.
- **Migration Recovery Considerations:** Test destructive or complex schema migrations against a staging clone of schema/test data first, and always take an explicit pre-migration backup before running production migrations.
- **Incident Response:** Follow [SECURITY.md](../SECURITY.md) for credential rotation if any secret compromise is suspected, pause affected queues/traffic if needed, and record an incident timeline.
- **Data Integrity Verification:** After restoration, validate row counts, foreign key integrity, active queue sequence numbers (`next_sequence_number` >= max ticket sequence), and absence of duplicate active tickets before reopening queues.

---

## 12. Rollback Strategy

- **Application Rollback:** Maintain immutable deployment artifacts/releases on the hosting platform so a faulty application build can be reverted to the previous known-good release quickly.
- **Database Rollback Considerations:**
  - Treat production database rollbacks carefully—blindly running destructive `DROP` down-migrations risks permanent data loss (lost tickets, audit history, or registrations).
  - **Never recommend or execute destructive database changes without a verified backup and an explicit recovery plan.**
- **Safe Migration Practices:** Prefer backward-compatible **expand-and-contract** forward migrations (e.g., add new nullable columns/tables first, deploy code supporting both shapes, backfill, and only remove deprecated columns in a later release) so an application rollback remains compatible with the database schema.
- **Recovery from Failed Deployment:** If a deployment fails mid-migration or immediately post-cutover, revert application traffic to the previous release (if schema-compatible), or pause queue intake and restore from the pre-deployment backup if the schema was corrupted.
- **Post-Rollback Verification:** Re-run health checks, verify login/RBAC boundaries, confirm active queue state and sequence integrity, and verify real-time updates before resuming normal campus operations.

---

## 13. Performance and Scalability

*(Aligned with [AGENTS.md](../AGENTS.md) Section 11 and [docs/ARCHITECTURE.md](ARCHITECTURE.md) Section 14).*

- **Concurrent Student Queue Access & Consistency:** Peak campus periods (registration or exam deadlines) generate bursty concurrent joins. Keep ticket-generation and `call-next` database transactions short and row-scoped so independent queues do not block one another.
- **Database Connection Management:** Use connection pooling appropriate for the chosen runtime (especially important in serverless environments to avoid exhausting database connection limits).
- **Pagination:** Enforce pagination on admin registration queues, user directories, ticket histories, and audit logs.
- **Real-Time Scaling:** Scope subscriptions strictly to active queues/own tickets; monitor concurrent subscriber limits on the chosen real-time service.
- **Caching *(Only Where Justified)*:** Cache only non-sensitive aggregate/public metadata if needed; never cache private student data or stale ticket positions.
- **Load Testing *(Planned)*:** Before campus-wide rollout, run isolated load tests on staging simulating concurrent student joins and simultaneous staff counter advances to verify zero duplicate tickets and acceptable latency.

---

## 14. Troubleshooting

| Issue | Likely Cause | Practical Resolution |
| :--- | :--- | :--- |
| **Build Failure** | TypeScript/lint error, missing dependency in lockfile, or missing build-time public env var. | Run local type-check, lint, and production build once configured; verify lockfile sync and build environment variables. |
| **Missing Environment Variables** | `.env.local` or hosting environment secret not populated from [.env.example](../.env.example). | Compare target environment variables against [.env.example](../.env.example) and startup validation logs; add missing keys in the secure secret store. |
| **Database Connection Failure** | Incorrect connection string, database paused/unreachable, TLS mismatch, or exhausted connection pool. | Verify DB host status, credentials, SSL/TLS mode, firewall/allowlist rules, and pooling configuration. |
| **Migration Errors** | Modifying an already-applied migration, schema drift from manual edits, or constraint violation on existing rows. | Never edit applied migrations; inspect migration history table, write a corrective forward migration, and verify on staging first. |
| **Authentication Redirect Errors** | Production `APP_URL` or auth callback URL missing from auth provider allowlist. | Verify `APP_URL` and register exact HTTPS redirect URLs for staging and production in auth settings. |
| **CORS Errors** | Frontend origin missing from backend `Access-Control-Allow-Origin` allowlist or protocol mismatch (`http` vs `https`). | Update backend CORS allowlist strictly to the verified frontend origin(s). |
| **HTTPS / Cookie Issues** | Mixed content (`http` asset on `https` page), invalid DNS/TLS cert, or `Secure` cookie tested over plain `http`. | Ensure HTTPS end-to-end in staging/production and check DNS/certificate status. |
| **Real-Time Connection Failure** | Proxy/host blocking WebSockets, expired auth token on socket handshake, or channel authorization failure. | Verify WebSocket/SSE proxy support, token refresh handling, and RLS/channel permissions; rely on REST snapshot fallback on reconnect. |
| **Production-Only Bugs** | Environment parity gap (missing prod env var, stricter CSP/CORS, RLS policy difference, or real concurrency). | Reproduce in an isolated staging environment mirroring production config and inspect PII-sanitized server logs. |

---

## 15. Production Readiness Checklist

*All items remain unchecked (`[ ]`) until QueueCast is implemented, configured, and verified in staging/production:*

- [ ] **Environment Configuration:** Staging and production environments strictly separated; startup env validation active.
- [ ] **Secrets Protection:** Zero secrets in Git or client bundles (`VITE_*`/`NEXT_PUBLIC_*`); `.gitignore` excludes `.env*` files.
- [ ] **Database Migrations:** All forward migrations applied cleanly; no manual untracked schema drift.
- [ ] **RLS & Authorization:** Server-side RBAC (`Student`, `Office Staff`, `Administrator`) and database RLS policies (if applicable) verified with automated tests.
- [ ] **Authentication:** Secure password hashing, session/cookie flags, logout invalidation, and `pending`/`rejected` student blocking verified.
- [ ] **HTTPS & Headers:** TLS enforced, valid domain/DNS, auth redirect URLs locked down, CORS and security headers configured.
- [ ] **Tests & Build Verification:** Type check, lint, unit, integration, API, concurrency, security, and E2E tests pass on production build.
- [ ] **Logging & Monitoring:** Health checks, error tracking, and audit logging active with zero secret/PII leakage.
- [ ] **Backups:** Automated backups and PITR enabled, and a restoration test completed on staging.
- [ ] **Rollback Plan:** Immutable release rollback verified and pre-migration backup procedure documented.
- [ ] **Responsive UI & Accessibility:** Mobile/tablet/desktop responsiveness and WCAG 2.2 AA accessibility checks ([docs/ACCESSIBILITY.md](ACCESSIBILITY.md)) verified.
- [ ] **Production Data Integrity:** Zero test/seed records in production; atomic queue transactions verified under concurrency.

---

## 16. Deployment Status and Future Improvements

### Verified Deployment Configuration
- Comprehensive [.env.example](../.env.example) template documents application, Supabase public/secret keys, isolated `TEST_SUPABASE_*` variables, and optional `E2E_*` test credentials.
- Production build (`npm run build`), Vitest unit/security/integration suites, and Playwright public/auth guard tests execute cleanly.

### Existing Hosting Setup
- **Pending initial cloud deployment.** Local development and isolated Supabase staging verification are configured; no live production domain or `.github/workflows/` CI/CD pipeline is active yet.

### Remaining Pre-Launch Setup
- Provision production hosting (Vercel or Node container platform) with HTTPS, encrypted secret storage, and updated Supabase Auth redirect URLs.
- Configure external Redis/Upstash backing for multi-instance rate limiting if running across serverless edge/lambdas.
- Configure `.github/workflows/` CI automation and automated database backups/PITR verification prior to admitting real students.

### Recommended Improvements *(Future)*
- Automated staging preview environments for pull requests with isolated ephemeral/seeded test databases.
- Automated post-deployment smoke tests verifying auth, queue join, and real-time updates before promoting traffic.
- Scheduled load/concurrency testing against staging prior to peak campus admission or examination periods.
