# Security Policy & Architecture Requirements

**QueueCast — Smart Campus Queue Management System**

> **Implementation Status:** As of this document's creation, the QueueCast repository contains documentation only (`README.md` and `SECURITY.md`) with no application source code, database schemas, authentication configuration, or deployment manifests committed yet. Accordingly, **zero runtime security controls are currently implemented in code**. Every technical control below defines a **required / planned security standard** that must be built, verified, and kept synchronized with the codebase as implementation progresses.

---

## 1. Security Overview

QueueCast manages sensitive student identity records, administrative approval workflows, and live campus service queues. Compromising the platform could expose student personal information, enable unauthorized queue manipulation or impersonation, or disrupt daily campus administrative operations.

QueueCast's core security objectives are:

- **Confidentiality:** Protect student personally identifiable information (PII), verification records, credentials, and private ticket details from unauthorized disclosure.
- **Integrity:** Ensure queue ordering, ticket issuance, approval states, and service transitions can only be mutated through authorized, server-validated workflows.
- **Availability & Fairness:** Prevent abuse, automated flooding, and race conditions that could degrade service or allow queue jumping.
- **Least Privilege & Accountability:** Enforce strict server-side role boundaries across Students, Office Staff, and Administrators, supported by auditable security logging.

---

## 2. Authentication Security

*Status: **Planned / Required** (no authentication module is currently implemented).*

All access to protected QueueCast features must require verified authentication backed by trusted server-side controls:

- **Secure Student Registration and Login:**
  - Validate registration fields (such as college email format and required campus identifiers) on the server before creating an account.
  - Enforce HTTPS/TLS for all authentication, registration, and session-related traffic in non-local environments.
  - Apply brute-force protections (such as rate limiting and progressive throttling or temporary lockouts) on login and registration endpoints.
- **Secure Password Handling:**
  - Never store plaintext passwords or reversible encryptions.
  - Hash passwords using a strong, slow, salted adaptive hashing algorithm (such as Argon2id or bcrypt with appropriate cost parameters), or delegate credential hashing to a vetted authentication provider.
  - Enforce minimum password strength requirements and block commonly compromised passwords where supported.
- **Session Management:**
  - Issue cryptographically random, high-entropy session identifiers or signed short-lived tokens.
  - Rotate session identifiers upon login and privilege changes to prevent session fixation.
  - Configure idle and absolute session expiration lifetimes appropriate for campus web usage.
- **Authentication Token Protection:**
  - When using cookies for session transport, set `HttpOnly`, `Secure` (in production/HTTPS), and `SameSite` (`Lax` or `Strict`) attributes.
  - Never pass session tokens, access tokens, or refresh tokens in URL query parameters or log output.
  - Store any client-side tokens securely and minimize exposure to cross-site scripting (XSS).
- **Secure Logout:**
  - Invalidate the server-side session or revoke refresh tokens upon logout—do not rely solely on clearing client-side state.
  - Clear any cached user-specific state in the client upon sign-out.
- **Account Verification and Approval:**
  - Newly registered student accounts must start in a non-approved (`pending`) state.
  - Email/identity verification (if enabled) and **Administrator approval** are both distinct gates: an unverified or unapproved student account must be blocked on the server from joining any queue.
  - Rejected accounts must remain unable to join queues or access student queue features.

---

## 3. Authorization and Role-Based Access Control

*Status: **Planned / Required** (no RBAC middleware or policy layer is currently implemented).*

QueueCast enforces Role-Based Access Control (RBAC) across three roles: **Student**, **Administrator**, and **Office Staff**.

> **Mandatory Rule:** All authorization checks **must be enforced on the server side** (API handlers, backend services, and/or database policies). Frontend UI hiding or route guards are usability aids only and must never be relied upon for security.

### Student

- Access only their own user profile, verification status, and personal queue tickets.
- Join active queues **only** after their account has been approved by an Administrator.
- View public/aggregate queue state (such as active queues and currently serving ticket numbers) and their own queue position and ticket status.
- Cannot view other students' profiles, registration details, or private ticket records.
- Cannot call next tickets, skip tickets, approve accounts, configure queues, or access staff/admin dashboards or endpoints.

### Administrator

- Review pending student registrations and approve or reject student accounts.
- Create, configure, activate, and deactivate campus queues.
- Assign and unassign Office Staff to specific campus queues.
- Manage user accounts, role assignments, and access permissions (with safeguards against accidental privilege escalation or self-lockout).
- Monitor queue activity and operational/audit metrics across campus queues.

### Office Staff

- Access **only** the campus queues explicitly assigned to them.
- View waiting students and active ticket details necessary to serve assigned queues.
- Call the next eligible waiting student and update the currently serving number for assigned queues.
- Mark active requests as completed or skipped/no-show within assigned queues.
- Cannot access unassigned queues, approve or reject student registrations, alter user roles, or modify global administrative settings.

---

## 4. Database Security

*Status: **Planned / Required** (no database schema, ORM, or database platform is currently configured).*

Once the database layer is selected and implemented, the following controls are required:

- **Row Level Security (RLS) (If Supabase / PostgreSQL RLS Is Used):**
  - Enable RLS on every table containing user profiles, verification records, queue definitions, assignments, and tickets.
  - Write explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies scoped to `auth.uid()` (or equivalent verified session identity) and server-verified roles.
  - Deny access by default whenever no policy explicitly permits an operation.
  - Avoid overly broad policies (such as `USING (true)` on sensitive tables) and audit policies against every role.
- **Least-Privilege Database Access:**
  - Separate runtime application database roles from schema-migration/admin roles.
  - Grant application queries only the minimum table/column privileges required.
- **Secure Database Queries:**
  - Use parameterized queries or vetted query builders/ORMs exclusively; never concatenate untrusted user input into raw SQL statements.
- **Foreign Key and Constraint Validation:**
  - Enforce relational integrity at the database level using foreign keys, `NOT NULL` constraints, `CHECK` constraints, and unique constraints (for example, enforcing valid role/ticket states and preventing duplicate active tickets per student/queue where required).
- **Protection of Sensitive Student Information:**
  - Restrict column/table exposure so student PII is never returned in public or cross-student queries.
  - Enforce encryption in transit (TLS) for database connections and encryption at rest provided by the database host.
- **Secure Database Migrations:**
  - Track all schema and policy changes in version-controlled, peer-reviewed migration files.
  - Verify that every new table or column added in a migration includes appropriate constraints, indexes, and access controls (including RLS policies if applicable).
- **Prevention of Unauthorized Data Access:**
  - Ensure public or anonymous queries (if any public display view exists) expose only non-sensitive queue metadata (such as queue name, open/closed status, and currently serving number), never student names, IDs, or emails.

---

## 5. API Security

*Status: **Planned / Required** (no API routes or backend endpoints currently exist).*

All backend endpoints, server actions, or RPC interfaces must implement:

- **Server-Side Input Validation:**
  - Validate request bodies, path parameters, and query strings against strict schemas (type, format, length, allowed enums, and ranges).
  - Reject unexpected fields (prevent mass-assignment vulnerabilities such as clients injecting `role: "admin"` or `status: "approved"`).
- **Request Authorization:**
  - Authenticate every protected endpoint and verify both the caller's role and resource ownership/assignment (e.g., verifying an Office Staff member is assigned to the target queue) before executing business logic.
- **Rate Limiting:**
  - Apply rate limits to authentication endpoints, registration, ticket creation/rejoin endpoints, and sensitive administrative actions to mitigate brute-force and denial-of-service abuse.
- **Secure Error Responses:**
  - Return consistent, generic error messages to clients (avoid leaking stack traces, SQL errors, internal file paths, or database schema details).
  - Avoid user-enumeration leaks on login/password-reset flows where feasible.
- **SQL Injection Protection:**
  - Enforce parameterized queries across all data access layers; never construct dynamic SQL with unvalidated strings.
- **XSS and CSRF Prevention:**
  - Escape/encode untrusted output in UI templates, avoid unsafe HTML injection (`dangerouslySetInnerHTML` or equivalent) on user-supplied values, and apply Content Security Policy (CSP) headers where supported.
  - Protect state-changing cookie-authenticated endpoints against Cross-Site Request Forgery (CSRF) using anti-CSRF tokens, `SameSite` cookie policies, and origin/header verification.
- **Secure API Endpoint Design:**
  - Keep sensitive state transitions (ticket issuance, queue advancement, account approval) inside dedicated server endpoints rather than exposing raw table updates from clients.
  - Enforce HTTP method semantics (never perform state mutations on `GET` requests) and configure strict CORS rules allowing only trusted origins.

---

## 6. Student Data Protection

*Status: **Planned / Required**.*

QueueCast collects and processes sensitive student records and must follow strict data minimization and privacy practices:

| Data Category | Protection & Handling Requirements |
| :--- | :--- |
| **Student Names** | Accessible only to the student, assigned Office Staff serving the active ticket, and Administrators; excluded from public display boards. |
| **College Email Addresses** | Validated on registration; visible only to the account owner and authorized Administrators; never exposed to other students. |
| **Student ID Information** | Treated as sensitive identity data; masked or restricted in general UI views; accessible only for verification and authorized counter service. |
| **Registration Information** | Stored securely during pending/approved/rejected lifecycle; inaccessible to unauthenticated users and other students. |
| **Queue Participation Records** | Treated as private student activity; other students must never see who holds specific ticket numbers or historical office visits. |

**Data Minimization Principles:**

- Collect **only** the data strictly necessary to verify student eligibility, operate campus queues, and deliver turn notifications.
- Do not expose full student records in queue status feeds where only ticket numbers and counts are needed.
- Establish retention and deletion policies before production launch for rejected registrations, graduated/inactive accounts, and historical queue logs.

---

## 7. Queue Manipulation Protection

*Status: **Planned / Required**.*

Queue fairness and integrity must be enforced entirely by trusted backend logic and atomic database transactions—never by trusting client-submitted ticket numbers, positions, or timestamps.

Required controls against specific abuse vectors:

- **Unauthorized Queue Joining:**
  - Verify on the server that the caller is authenticated, holds the `Student` role (or authorized status), has an `approved` account status, and that the target queue is currently `active`.
- **Duplicate Active Tickets:**
  - Enforce server-side checks and database-level uniqueness constraints (such as a partial unique index on active/waiting tickets per student per queue, or per policy) so concurrent clicks or scripted requests cannot issue multiple active tickets.
- **Ticket Number Manipulation:**
  - Generate unique ticket numbers/identifiers strictly on the server (using atomic sequences or transactional counters). Ignore any client-provided ticket numbers or queue positions.
- **Unauthorized Ticket Cancellation:**
  - Allow cancellation only by the ticket-owning student (while in an eligible pre-service state) or authorized Administrators/assigned Staff according to defined rules.
- **Unauthorized Queue Completion:**
  - Permit marking a ticket as `completed` only for Office Staff explicitly assigned to that queue (or Administrators, if permitted by policy) and only from a valid preceding state (e.g., `serving`).
- **Unauthorized Skipping of Students:**
  - Restrict `skipped` / `no-show` transitions strictly to assigned Office Staff (or authorized Administrators) when a ticket has legitimately been called and failed to appear. Prevent staff from skipping tickets in unassigned queues.
- **Race Conditions During Simultaneous Queue Operations:**
  - Wrap ticket issuance, "call next student" transitions, completion, and skip operations in atomic database transactions with appropriate row-level locking (`SELECT ... FOR UPDATE` or serializable/atomic updates) so two staff counters or simultaneous student requests cannot issue duplicate numbers, double-call the same student, or corrupt queue ordering.
- **Cross-Student Private Ticket Access:**
  - Scope ticket detail endpoints and subscriptions to the owning student ID or authorized assigned staff/admin, preventing Insecure Direct Object Reference (IDOR) attacks via sequential or guessable ticket IDs.

---

## 8. Real-Time Security

*Status: **Planned / Required** (no real-time transport or subscription channels are currently implemented).*

QueueCast relies on real-time updates for currently serving numbers, live queue positions, and two-ahead turn notifications. Real-time channels must enforce the same authorization boundaries as REST/RPC APIs:

- **Authenticated Subscriptions:** Require valid authentication on real-time channel connections for any user-specific or staff-specific feed.
- **Channel & Payload Authorization:**
  - **Student channels:** Deliver only the student's own ticket updates, two-ahead notifications, and non-sensitive aggregate queue metrics (currently serving number, queue open/closed state, total waiting count).
  - **Staff channels:** Restrict live waiting lists and student service details strictly to queues the staff member is authorized and assigned to manage.
  - **Admin channels:** Restrict administrative dashboards and approval queues to verified `Administrator` sessions.
- **Data Filtering at Source:** Filter events on the server or via database-enforced subscription policies (e.g., RLS-backed real-time filters if using Supabase Realtime) rather than broadcasting full student records and filtering on the client.
- **No Sensitive Data in Broadcast Topics:** Never embed student emails, IDs, or PII in public channel names or unencrypted broadcast payloads.

---

## 9. Environment Variables and Secrets

*Status: **Planned / Required** (no `.env.example` or secret configuration exists in the repository yet).*

Strict secret management rules apply across local development, CI/CD, and production:

- **Never commit `.env` files** or any file containing real API keys, database passwords, JWT signing secrets, or service credentials to Git.
- Maintain a sanitized `.env.example` containing variable names and non-sensitive placeholder descriptions only.
- **Never expose secret keys in frontend code** or client-accessible environment prefixes (such as `NEXT_PUBLIC_*`, `VITE_*`, or equivalent public build variables). Only intentionally public client configuration may be bundled into frontend code.
- **If Supabase is used, never expose the `service_role` key** (or any admin/bypass key) to browsers, mobile clients, or public repositories. Service-role credentials bypass RLS and must reside strictly in trusted server environments.
- **Rotate compromised credentials immediately:** If any secret is accidentally committed, logged, or exposed, revoke and rotate it immediately, scrub or invalidate affected sessions/tokens, and audit logs for unauthorized use.

---

## 10. File Upload Security

*Status: **Conditional / Planned** (required only if student ID card or verification document uploads are implemented).*

If QueueCast introduces file uploads for student identity verification:

- **Validate File Types and Sizes:**
  - Enforce strict allowlists of safe MIME types and extensions (e.g., JPEG, PNG, PDF) alongside server-side magic-byte/content inspection—do not rely solely on client-supplied filenames or `Content-Type` headers.
  - Enforce strict maximum file size limits to prevent storage exhaustion and denial of service.
- **Private Storage Buckets:**
  - Store all uploaded student documents in **private**, non-publicly-listable storage buckets/directories. Never place student IDs in public buckets or predictable static URLs.
- **Strict Access Controls:**
  - Restrict document read access strictly to the uploading student (if needed for confirmation) and authorized Administrators conducting verification—never other students or general staff unless explicitly required.
  - Serve documents only via short-lived signed URLs or authenticated server proxies after verifying authorization.
- **Filename & Metadata Hygiene:**
  - Rename stored files using server-generated random identifiers (UUIDs) to prevent path traversal and filename collisions, and strip unnecessary metadata where appropriate.

---

## 11. Logging and Monitoring

*Status: **Planned / Required** (no logging or monitoring pipeline is currently implemented).*

QueueCast must implement structured, privacy-preserving security logging once backend services are built:

- **Security Events to Record:**
  - Authentication events (successful logins, failed logins, logouts, password resets).
  - Administrative actions (student registration approvals/rejections, role changes, staff queue assignments, queue activation/deactivation).
  - Authorization failures (HTTP `401`/`403` and denied access attempts).
  - Critical queue operations (ticket issuance, calls, completions, skips/no-shows, cancellations, rejoins).
- **Sensitive Data Exclusion:**
  - **Never** log plaintext passwords, session cookies, JWTs/API keys, authorization headers, or unnecessary student PII in application logs or crash reports.
- **Anomaly & Abuse Monitoring:**
  - Alert or monitor for repeated failed login attempts from a single account or IP range.
  - Monitor for suspicious queue operations (such as rapid ticket join/cancel loops, repeated invalid state transition attempts, or abnormal staff skip rates).
- **Log Protection:**
  - Restrict log access strictly to authorized maintainers/administrators, store logs centrally with tamper-resistant permissions where possible, and apply defined retention limits.

---

## 12. Security Testing

*Status: **Planned / Required** (no test suite currently exists in the repository).*

Before production deployment—and continuously via CI as features are built—QueueCast must include automated and manual security verification covering:

- **Authentication:** Registration validation, unapproved/rejected account login restrictions, password hashing verification, and token/session invalidation on logout.
- **Authorization & Role Permissions:** Positive and negative tests verifying `Student`, `Office Staff`, and `Administrator` boundaries (ensuring students cannot call admin/staff APIs and staff cannot access unassigned queues).
- **RLS Policies (if applicable):** Automated database policy tests verifying cross-tenant/cross-student isolation and anonymous access denials.
- **API Access & Rate Limiting:** Verification that unauthenticated requests fail closed, CORS/CSRF protections hold, and rate limits throttle abusive bursts.
- **Input Validation:** Fuzzing and boundary tests for malformed payloads, SQL injection strings, XSS payloads, and mass-assignment attempts.
- **Queue Manipulation & Concurrency:** Tests simulating duplicate ticket requests, concurrent "call next" actions by staff, invalid ticket state transitions, and IDOR attempts on other students' tickets.
- **Session Security:** Verification of cookie security flags (`HttpOnly`, `Secure`, `SameSite`), session expiration, and session rotation on privilege change.
- **Sensitive Data Exposure:** Inspection of API responses, error payloads, real-time broadcasts, and client bundles to confirm zero leaked secrets or unauthorized PII.

---

## 13. Vulnerability Reporting

We welcome responsible security research and disclosure to help keep QueueCast and campus users safe.

- **Contact:** Please report suspected security vulnerabilities privately to **`[SECURITY CONTACT EMAIL]`** *(replace with the maintained security contact address before public or production launch)*.
- **Do Not Disclose Publicly First:** Please do not open public GitHub issues, pull requests, or forum posts describing unpatched security vulnerabilities.

### What to Include in a Report

To help maintainers reproduce and verify the issue efficiently, please include:

- A clear description of the vulnerability and potential security impact.
- Affected component, endpoint, role, or file path.
- Step-by-step reproduction instructions or a minimal proof-of-concept.
- Any relevant screenshots, sanitized logs, or environment details (without including real student PII or production credentials).

### Responsible Disclosure & Investigation Process

- **Good-Faith Research:** Limit testing to accounts you own or explicit local/staging environments; do not access, modify, or exfiltrate other users' data, and avoid disruptive denial-of-service testing against shared systems.
- **Investigation:** Maintainers will review the report, attempt to reproduce the issue, assess affected roles and data paths, and determine whether a vulnerability is confirmed.
- **Remediation:** Confirmed vulnerabilities will be prioritized for a fix, verified with targeted tests, and documented transparently once patched and deployed.

*(Note: Specific acknowledgment timelines, triage SLAs, and bounty terms are not yet established for this repository and are intentionally not promised here.)*

---

## 14. Security Best Practices

All contributors and operators of QueueCast must follow these mandatory development and deployment practices:

1. **Enforce Defense in Depth:** Always validate authentication, role permissions, ownership, and input schemas on the server—even when validated on the client.
2. **Fail Closed:** Default to denying access whenever an authentication state, role check, or configuration value is missing or ambiguous.
3. **Keep Secrets Out of Source Control:** Use `.env.example` templates and secret scanning/pre-commit checks; never commit `.env` files or production keys.
4. **Maintain Dependency Hygiene:** Pin dependency versions via lockfiles, monitor advisories, and apply security patches promptly.
5. **Enforce Least Privilege Everywhere:** Scope database roles, API keys, storage buckets, staff queue assignments, and CI/CD tokens to the minimum access required.
6. **Review Security-Sensitive Changes:** Require peer review for any change touching authentication, RBAC, database migrations/RLS policies, queue state transitions, file uploads, or secret handling.
7. **Keep Documentation Synchronized:** Update `SECURITY.md`, `README.md`, and architecture/deployment docs whenever security controls, roles, or infrastructure change.
8. **Harden Production Environments:** Enforce HTTPS/TLS, secure HTTP security headers (CSP, `X-Content-Type-Options`, HSTS where appropriate), and separate staging from production data and credentials.
