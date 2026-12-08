# System Architecture

**QueueCast — Smart Campus Queue Management System**

> **Architecture Status:** QueueCast is currently at **Phase 0 (App Shell) + Phase 1 (Database Migrations & Types Written)**:
> - **Implemented in Repository:** Next.js App Router public landing shell, UI primitives, Supabase client/server wrappers, TypeScript strict database types (`src/types/database.ts`), and sequential PostgreSQL migrations (`supabase/migrations/0001_initial_schema.sql`, `0002_atomic_queue_functions.sql`, `0003_rls_and_realtime.sql`, `0004_security_and_two_ahead_hardening.sql`) with schema, atomic RPC functions, two-ahead trigger helper, RLS policies, hardening guards, and Realtime publication config.
> - **Not Yet Deployed / Wired:** Migrations have not yet been applied to a live Supabase project (no live `.env.local` or local Node.js/Supabase CLI runtime is connected yet), and Next.js `/api/v1` route handlers and role dashboards remain planned for Phases 2–6.
> - **Recommended Future Improvements:** Post-MVP extensions explicitly outside initial scope.

---

## 1. Initial Architecture Inspection

An inspection of the complete `QueueCast` repository confirms the following live state:

| Area Inspected | Findings |
| :--- | :--- |
| **Root Files Present** | [README.md](../README.md), [SECURITY.md](../SECURITY.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [DISCLOSURE.md](../DISCLOSURE.md), [AGENTS.md](../AGENTS.md), [.env.example](../.env.example), [package.json](../package.json), [tsconfig.json](../tsconfig.json), [vitest.config.ts](../vitest.config.ts), [playwright.config.ts](../playwright.config.ts) |
| **Documentation Folder (`/docs/`)** | `ACCESSIBILITY.md`, `API.md`, `ARCHITECTURE.md`, `DEMO.md`, `DEPLOYMENT.md`, `ETHICS_AND_SAFETY.md`, `PROBLEM_STATEMENT.md`, `TESTING.md` |
| **Package Manifests & Dependencies** | Configured in [package.json](../package.json) (Next.js 15, React 19, TypeScript, Tailwind CSS, Zod, `@supabase/supabase-js`, `@supabase/ssr`, Vitest, Playwright); `npm install` pending Node.js LTS availability |
| **Frontend & Backend Modules** | Phase 0 public landing shell (`src/app/page.tsx`), UI primitives (`src/components/ui/*`), env/Supabase helpers (`src/lib/*`), database types (`src/types/database.ts`); role dashboards & API routes pending Phases 2–5 |
| **Database Schemas & Migrations** | SQL migrations written in `supabase/migrations/0001_initial_schema.sql`, `0002_atomic_queue_functions.sql`, `0003_rls_and_realtime.sql`, and `0004_security_and_two_ahead_hardening.sql` *(not yet applied to a live Supabase instance)* |
| **Authentication & Authorization** | DB-level `is_admin`, `is_staff_assigned_to_queue`, column-guard triggers, and RLS policies defined in migrations; Next.js auth routes & middleware pending Phase 2 |
| **API Routes & Server Services** | PostgreSQL atomic RPC functions defined (`join_queue_atomic`, `call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`, `get_ticket_position_metrics`); Next.js `/api/v1` handlers pending Phase 3 |
| **Real-Time & Notification Integrations** | `supabase_realtime` publication configured in `0003_rls_and_realtime.sql` for `queues`, `queue_tickets`, `notifications`; client hooks pending Phase 6 |
| **Deployment & CI/CD Configs** | Pending Phase 8 / hosting setup |

### Architectural Gaps & Decisions Still Pending

Before implementation begins, the team must finalize:
1. Target frontend/backend web framework and programming runtime.
2. Database engine/platform (e.g., managed PostgreSQL/Supabase vs. custom API + PostgreSQL) and migration tooling.
3. Authentication provider and session transport mechanism.
4. Real-time transport mechanism (database change streams, WebSockets, or Server-Sent Events).
5. Initial notification delivery channel(s) for two-ahead and skipped-turn alerts.
6. Policy details such as whether an approved student may hold active tickets across multiple distinct queues simultaneously (while strictly forbidding duplicate active tickets within the same queue).

---

## 2. Architecture Overview

*(Status: **Planned Architecture** — no runtime components exist yet).*

QueueCast is designed as a centralized, server-authoritative web application separating role-specific user interfaces from trusted backend business logic, persistent relational storage, real-time state distribution, and notification delivery.

### Component Responsibilities

- **Student-Facing Application *(Proposed)*:** Enables student registration and ID submission, displays account verification status (`pending`, `approved`, `rejected`), lists active campus queues, allows approved students to join/rejoin queues, displays currently serving ticket numbers and live waiting positions, and surfaces turn/skip notifications.
- **Administrator Dashboard *(Proposed)*:** Enables Administrators to review and approve/reject student registrations, create/configure/activate/deactivate campus queues, assign Office Staff to specific queues, manage user permissions, and monitor overall queue activity.
- **Office Staff Dashboard *(Proposed)*:** Provides an operational counter view scoped strictly to the staff member's assigned queues, allowing staff to view eligible waiting tickets, call the next student in order, update the currently serving ticket, and mark tickets `completed` or `skipped` / no-show.
- **Backend Application Logic *(Proposed)*:** Acts as the single trusted authority for input validation, queue eligibility checks, atomic ticket number generation, deterministic ordering, state transitions, and notification threshold evaluation.
- **Authentication & Authorization *(Proposed)*:** Verifies user identities, enforces the Administrator approval gate for students, manages session lifecycles, and enforces server-side Role-Based Access Control (`Student`, `Office Staff`, `Administrator`).
- **Database *(Proposed)*:** Persists user profiles, roles, verification statuses, queue definitions, staff assignments, queue tickets, and notification/audit records using relational constraints and atomic transactions (plus Row Level Security if a platform like Supabase/PostgreSQL RLS is chosen).
- **Real-Time Communication *(Proposed)*:** Pushes committed queue state updates (currently serving number, queue open/closed state, ticket status, waiting counts) to authorized connected clients without exposing cross-student PII.
- **Notification Mechanism *(Proposed)*:** Evaluates committed queue transitions and delivers alerts when **two students remain ahead** of a waiting ticket or when a called ticket is marked **skipped / no-show**, preventing duplicate threshold notifications.

---

## 3. Architecture Diagram

All runtime nodes below represent **proposed** components pending stack selection and implementation.

```mermaid
flowchart LR
    subgraph Clients["User Interfaces (Proposed)"]
        S["Student Client (Proposed)"]
        ST["Office Staff Dashboard (Proposed)"]
        AD["Administrator Dashboard (Proposed)"]
    end

    FE["Frontend Web Application (Proposed)"]
    AUTH["Authentication and RBAC Layer (Proposed)"]
    BE["Backend Services and Queue Engine (Proposed)"]
    DB[("Relational Database and Transactions (Proposed)")]
    RT["Real-Time Update Channel (Proposed)"]
    NOTIF["Notification Service (Proposed)"]

    S --> FE
    ST --> FE
    AD --> FE

    FE -->|Authenticated Requests| AUTH
    AUTH -->|Verified Role Context| BE
    BE -->|Atomic Queries and Locking| DB
    DB -->|Committed State Changes| RT
    BE -->|Threshold and Skip Events| NOTIF
    RT -->|Scoped Live Updates| FE
    NOTIF -->|Turn and Skip Alerts| FE
```

---

## 4. Technology Stack

*(Configured in [package.json](../package.json) — local `npm install` and live Supabase connection pending Node.js LTS and project credentials).*

| Category | Configured Technology | Intended Purpose in QueueCast |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js 15 (App Router) + React 19 | Render responsive, accessible interfaces for public, Student, Staff, and Admin workflows. |
| **Programming Language** | TypeScript (strict mode) | Type-safe frontend, server, and database query code (`src/types/database.ts`). |
| **Styling System** | Tailwind CSS | Design tokens, light dashboard surfaces, mobile-first layouts, and accessible contrast. |
| **UI Component Library** | Local shadcn-style primitives + `lucide-react` | Accessible reusable buttons, cards, badges, inputs, and labels. |
| **Backend / Validation** | Next.js Route Handlers *(planned)* + `zod` | Server-side input validation, RBAC guards, and `/api/v1` endpoints. |
| **Database & Migrations** | Supabase PostgreSQL (`supabase/migrations/`) | ACID transactions, constraints, atomic RPC functions, and Row Level Security. |
| **Authentication Provider** | Supabase Auth (`@supabase/ssr`) | Cookie-bound SSR sessions (`auth.uid()`) paired with `profiles` role & approval gates. |
| **Real-Time Communication** | Supabase Realtime (`supabase_realtime` pub) | RLS-scoped live updates on `queues`, `queue_tickets`, and `notifications`. |
| **Notification Service** | PostgreSQL `notifications` table + Realtime | Persisted deduplicated in-app alerts (`two_ahead`, `called`, `completed`, `skipped`). |
| **Testing Framework** | Vitest + Testing Library + Playwright | Unit, DB/RLS integration, security, E2E, and responsive UI tests. |
| **Code Quality Tools** | ESLint + Prettier + `tsc` | Static linting, formatting, and strict TypeScript verification. |
| **Deployment Platform** | *Pending selection* | Host Next.js app and connect to managed Supabase production project. |

---

## 5. Application Architecture

*(Status: **Planned Architecture** aligned with [AGENTS.md](../AGENTS.md) Section 4).*

QueueCast separates presentation concerns from trusted backend business rules and database operations using four logical layers:

### Presentation Layer *(Proposed)*

- **Pages & Layouts:** Role-based routes and shell navigation tailored to `Student`, `Office Staff`, and `Administrator`, plus public landing/information views.
- **Reusable Components:** Shared semantic UI primitives (buttons, accessible form controls, status badges, live queue cards, empty/loading/error states).
- **Forms & Dashboards:** Registration/verification forms, student live ticket tracker, staff counter processing panel, and admin verification/queue management console.
- *Boundary:* Never holds authoritative ticket numbering, queue ordering decisions, or security enforcement.

### Application Layer *(Proposed)*

- **Authentication Workflows:** Registration submission, login/logout orchestration, and verification-status gating.
- **Queue Operations:** Use-case coordinators for joining a queue, advancing to the next student, completing service, skipping/no-show handling, and rejoining.
- **User Management:** Admin approval/rejection workflows, role updates, and staff-to-queue assignment orchestration.

### Business Logic Layer *(Proposed)*

- **Ticket Generation:** Server-side unique ticket identifier creation and deterministic sequence assignment.
- **Queue Ordering & Processing:** Eligibility checks (approved student, active queue, assigned staff), next-ticket selection, and valid state-transition enforcement.
- **Notification Triggering:** Evaluating committed queue state after transitions to detect when **two waiting students remain ahead** or a ticket becomes `skipped`.

### Data Access Layer *(Proposed)*

- **Database Queries & Repositories:** Parameterized queries and typed data-access helpers scoped to domain entities.
- **Transaction Handling:** Atomic multi-step operations and row-level locking during ticket creation, calling, completion, and skipping.
- **Data Validation:** Runtime schema validation at API/service boundaries and database-level constraint enforcement.

---

## 6. User Roles and Access Architecture

*(Status: **Planned Architecture** — server-side enforcement mandatory per [SECURITY.md](../SECURITY.md)).*

### Role Summaries

- **Student:** Registers and submits student ID details; checks approval status; views active campus queues; joins an active queue once `approved`; tracks personal ticket status, live waiting position, and currently serving number; receives two-ahead and skipped notifications; rejoins active queues with a new ticket if needed.
- **Administrator:** Reviews and approves/rejects pending student registrations; creates, configures, activates, and deactivates campus queues; assigns/unassigns Office Staff to queues; manages user roles and permissions; monitors campus-wide queue activity.
- **Office Staff:** Accesses only assigned queues; views eligible waiting tickets for assigned counters; calls the next eligible waiting student; updates currently serving state; marks active tickets as `completed` or `skipped` / no-show.

### Role-Permission Matrix *(Proposed)*

| Capability / Action | Student (`pending`/`rejected`) | Student (`approved`) | Office Staff | Administrator |
| :--- | :---: | :---: | :---: | :---: |
| Register account & view own verification status | Yes | Yes | N/A | N/A |
| Approve or reject student registrations | No | No | No | Yes |
| Create, configure, activate, or deactivate queues | No | No | No | Yes |
| Assign Office Staff to queues | No | No | No | Yes |
| View active queue list & currently serving number | Restricted* | Yes | Yes (assigned) | Yes |
| Join / rejoin an active queue | No | Yes | No | No |
| View own ticket details & live queue position | No | Yes | No | No |
| View other students' private ticket details / PII | No | No | Assigned queue service only | Yes (verification/admin) |
| Call next student, mark `completed`, or mark `skipped` | No | No | Assigned queues only | Policy-dependent** |
| Manage user roles & system permissions | No | No | No | Yes |

*\*Unapproved/rejected students must be blocked on the server from all protected queue-joining and ticket operations.*  
*\*\*Administrators may process or intervene in queues only if explicitly permitted by operational policy and enforced on the server.*

> **Enforcement Rule:** Every permission above must be validated on trusted backend handlers/services and reinforced by database-level access controls (such as RLS policies if PostgreSQL/Supabase is used)—never solely via client UI conditionals.

---

## 7. Database Architecture

*(Status: **Implemented in SQL Migrations (`supabase/migrations/0001`–`0004`) & `src/types/database.ts`** — not yet applied to a live Supabase project).*

The relational schema in [supabase/migrations/0001_initial_schema.sql](../supabase/migrations/0001_initial_schema.sql), [0002_atomic_queue_functions.sql](../supabase/migrations/0002_atomic_queue_functions.sql), [0003_rls_and_realtime.sql](../supabase/migrations/0003_rls_and_realtime.sql), and [0004_security_and_two_ahead_hardening.sql](../supabase/migrations/0004_security_and_two_ahead_hardening.sql) implements the following PostgreSQL tables:

| Table | Purpose | Key Columns | Constraints & Foreign Keys | Indexes & RLS Policies |
| :--- | :--- | :--- | :--- | :--- |
| **`profiles`** | User identity (1:1 with `auth.users`), role, and verification state. | `id` (PK -> `auth.users.id`), `full_name`, `college_email`, `role`, `approval_status`, `created_at`, `updated_at` | `CHECK` on `role` (`student`\|`staff`\|`admin`) and `approval_status` (`pending`\|`approved`\|`rejected`); `UNIQUE (college_email)`; `guard_profile_privileged_columns()` trigger. | `profiles_role_approval_idx`. RLS: own read/safe-update; admin full; staff reads active-queue student profiles only. |
| **`student_verifications`** | Student ID submission and admin review record. | `id` (PK), `student_id`, `student_id_number`, `department`, `decision`, `reviewed_by`, `rejection_reason`, `submitted_at`, `reviewed_at` | `UNIQUE (student_id)`, `UNIQUE (student_id_number)`, FKs to `profiles(id)`; `CHECK` on `decision`. | `student_verifications_decision_submitted_idx`. RLS: strictly owner + admin (hidden from staff). |
| **`queues`** | Campus office queues and current serving state. | `id` (PK), `name`, `office_name`, `description`, `ticket_prefix`, `is_active`, `next_sequence_number`, `current_ticket_id`, `current_ticket_code`, `created_by`, `created_at`, `updated_at` | `UNIQUE (ticket_prefix)` matching `^[A-Z0-9]{2,8}$`; composite FK `(current_ticket_id, id) -> queue_tickets(id, queue_id)` (`DEFERRABLE`). | `queues_is_active_idx`. RLS: read for approved students, assigned staff, admins; admin writes. |
| **`staff_assignments`** | Scopes Office Staff access to assigned queues. | `id` (PK), `staff_id`, `queue_id`, `assigned_by`, `assigned_at` | `UNIQUE (staff_id, queue_id)`, FKs to `profiles` and `queues`. | `staff_assignments_queue_id_idx`. RLS: own assignments + admin. |
| **`queue_tickets`** | Issued tickets, FIFO order, and lifecycle timestamps. | `id` (PK), `queue_id`, `student_id`, `ticket_code`, `sequence_number`, `status`, `created_at`, `called_at`, `completed_at`, `skipped_at`, `processed_by` | `UNIQUE (ticket_code)`, `UNIQUE (queue_id, sequence_number)`, `UNIQUE (id, queue_id)`, status/timestamp `CHECK`. | Partial unique indexes: `queue_tickets_one_active_per_student_idx` (`waiting`\|`called`) and `queue_tickets_one_called_per_queue_idx`; `queue_tickets_queue_status_seq_idx`. RLS: read own / assigned staff / admin; writes via atomic RPCs only. |
| **`notifications`** | Turn and status alerts with deduplication. | `id` (PK), `user_id`, `ticket_id`, `queue_id`, `type`, `message`, `is_read`, `created_at` | `UNIQUE (ticket_id, type)`; `CHECK` on `type` (`two_ahead`\|`called`\|`completed`\|`skipped`); `guard_notification_update()` trigger. | `notifications_user_unread_created_idx`. RLS: owner read and `is_read` update only. |
| **`audit_logs`** | Security and queue-transition audit trail. | `id` (PK), `actor_id`, `action`, `target_type`, `target_id`, `metadata` (JSONB), `created_at` | FK `actor_id -> profiles(id) ON DELETE SET NULL`. | `audit_logs_created_at_idx`, `audit_logs_target_idx`. RLS: admin read only; writes via `SECURITY DEFINER`/server. |

### Atomic Queue RPCs & Two-Ahead Trigger Condition

- `join_queue_atomic(p_queue_id)`: Uses `auth.uid()`, verifies `student` + `approved`, locks `queues` row `FOR UPDATE`, verifies `is_active`, rejects duplicate active tickets, allocates `next_sequence_number`, inserts `waiting` ticket, evaluates `notify_two_ahead_for_queue(p_queue_id)` (notifying a 3rd waiting student immediately if 2 waiting students are ahead), and logs audit event.
- `call_next_ticket_atomic(p_queue_id)`: Verifies admin or assigned staff, locks `queues` row, blocks concurrent `called` tickets, locks earliest `waiting` ticket, sets `called` + `current_ticket_id`/`current_ticket_code`, inserts `called` alert, invokes `notify_two_ahead_for_queue(p_queue_id)`.
- `complete_ticket_atomic(p_ticket_id)` & `skip_ticket_atomic(p_ticket_id)`: Lock parent `queues` row first, then child `queue_tickets` row (`status = 'called'`) for consistent deadlock-free lock order, verify assignment, update terminal state + timestamps, clear `current_ticket_id`/`current_ticket_code`, emit notification + audit log, and re-evaluate `notify_two_ahead_for_queue`.
- **Exact Two-Ahead Trigger Condition (`notify_two_ahead_for_queue`):** Selects waiting tickets in `p_queue_id` with `status = 'waiting'` ordered by `sequence_number ASC` at `OFFSET 2 LIMIT 1` (the 3rd eligible waiting student, meaning **exactly 2 waiting students remain ahead**), inserting a `two_ahead` notification with `ON CONFLICT (ticket_id, type) DO NOTHING`. Completed, skipped, and called tickets are excluded.

### Realtime Publication Boundaries (`0003_rls_and_realtime.sql`)

- Published to `supabase_realtime`: `public.queues`, `public.queue_tickets`, `public.notifications` (filtered per subscriber by RLS).
- Excluded from Realtime: `public.student_verifications`, `public.profiles`, `public.staff_assignments`, `public.audit_logs`.

### Conceptual Entity Relationship Diagram *(Proposed)*

```mermaid
erDiagram
    USERS ||--o{ STUDENT_VERIFICATIONS : "submits"
    USERS ||--o{ STAFF_ASSIGNMENTS : "assigned_as_staff"
    QUEUES ||--o{ STAFF_ASSIGNMENTS : "staffed_by"
    QUEUES ||--o{ QUEUE_TICKETS : "contains"
    USERS ||--o{ QUEUE_TICKETS : "holds"
    QUEUE_TICKETS ||--o{ NOTIFICATIONS : "triggers"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ AUDIT_EVENTS : "performs"
```

---

## 8. Queue Processing Architecture

*(Status: **Planned Architecture** — backend-authoritative state machine).*

### Ticket Lifecycle States

1. **`waiting`:** Ticket has been issued by the backend and is ordered in the active queue awaiting service.
2. **`called`:** Ticket has been selected by assigned Office Staff as the next eligible student and represents the currently serving turn.
3. **`completed`:** Service has finished; terminal state (`completed` tickets can never return to `waiting`).
4. **`skipped`:** Student did not appear when called (No-Show); terminal state for that ticket.

```mermaid
stateDiagram-v2
    [*] --> waiting : "Approved student joins active queue (new ticket)"
    waiting --> called : "Assigned staff calls next eligible ticket"
    called --> completed : "Assigned staff marks request completed"
    called --> skipped : "Assigned staff marks student No-Show"
    completed --> [*]
    skipped --> [*]
    note right of skipped : "To rejoin, student requests a new ticket placed at end of waiting queue"
```

### Core Queue Mechanics *(Proposed)*

- **Queue Joining:** Backend verifies authenticated session, `Student` role, `approved` status, `queues.is_active = true`, and absence of an existing active (`waiting` or `called`) ticket for that student in that queue.
- **Ticket Generation & Ordering:** Inside a single database transaction, the backend locks the target queue row (`SELECT ... FOR UPDATE` or atomic counter update), increments the queue's sequence number, generates a unique ticket identifier, and inserts the new `waiting` ticket. Client-supplied ticket numbers or positions are never accepted.
- **Currently Serving & Position Calculation:** The currently serving ticket is the active `called` ticket (or latest served reference) tracked in committed queue state. A waiting student's live position equals the count of `waiting` tickets in the same queue with a lower `sequence_number` (plus any currently `called` turn ahead if displayed as total turns ahead—defined consistently in backend query logic).
- **Next Eligible Student:** When assigned staff click "Call Next", a backend transaction verifies staff assignment for that queue, ensures the prior `called` ticket is resolved (`completed` or `skipped`) or transitions appropriately, selects the `waiting` ticket with the minimum `sequence_number` (using row locking such as `FOR UPDATE SKIP LOCKED` or queue-level lock), transitions it to `called`, and updates `queues.current_ticket_number`.
- **Completion, Skipping & Rejoining:** Marking `completed` or `skipped` is restricted to assigned staff on a currently `called` ticket. Rejoining creates a **brand-new** `waiting` ticket with a new higher `sequence_number` at the end of the queue—never reactivating or restoring a skipped ticket's old position.

### Concurrency & Integrity Safeguards

- **Preventing Duplicate Active Tickets:** Enforced both in transactional service logic and via a database partial unique index on `(queue_id, student_id)` for active ticket statuses.
- **Preventing Invalid Transitions:** Enforced via transactional state checks (`WHERE status = 'waiting'` / `WHERE status = 'called'`) and database `CHECK` constraints.
- **Preventing Race Conditions:** Simultaneous student joins and simultaneous staff "Call Next" clicks serialize cleanly via database transactions and row locks, preventing duplicate sequence numbers or two staff counters calling the same student.
- **Server-Authoritative Sorting:** Frontend sorting is strictly visual; authoritative turn order comes exclusively from the database `sequence_number`.

---

## 9. Real-Time Architecture

*(Status: **Planned Architecture** — no real-time provider is configured yet).*

- **Subscription Mechanism *(Proposed)*:** Clients establish authenticated subscriptions scoped to permitted queue/user channels (e.g., WebSocket, SSE, or database-backed real-time channels once a stack is chosen).
- **Relevant Database Events:** Committed updates to `queues` (`is_active`, `current_ticket_number`), `queue_tickets` (`INSERT` waiting, `UPDATE` to `called`/`completed`/`skipped`), and `notifications` (`INSERT`).
- **Authorized Data Delivery:**
  - Students receive only their own ticket/notification records and non-sensitive aggregate queue metrics (currently serving number, active status, waiting count).
  - Staff receive waiting queue details strictly for queues in their `staff_assignments`.
  - No cross-student PII is broadcast on shared topics.
- **Client Synchronization, Reconnection & Failure Handling:** Clients maintain an authoritative snapshot fetched on initial load, apply real-time deltas by sequence/timestamp, re-fetch current queue state automatically upon WebSocket/channel reconnect (to recover missed events), and display a clear "Reconnecting / Live updates paused" banner with manual/backoff retry if real-time connectivity drops.

---

## 10. Notification Architecture

*(Status: **Planned Architecture** — **zero notification channels are currently implemented**).*

### Notification Triggers *(Proposed)*

1. **Two-Students-Ahead Notification:** Whenever a queue advances (ticket transitions out of `waiting` via `called` or cancellation) or updates committed waiting order, backend logic checks the waiting tickets in that queue and triggers a `two_ahead` alert for the waiting student who now has **exactly two waiting students ahead** of them (or reaches `<= 2` ahead if not yet notified for that ticket).
2. **Ticket Skipped Notification:** When assigned staff mark a `called` ticket as `skipped` / no-show, backend logic creates a `skipped` notification for the owning student indicating they missed their turn and may rejoin for a new ticket.

### Delivery Channels & Reliability *(Proposed)*

| Channel | Current Status | Planned Role |
| :--- | :--- | :--- |
| **In-App Real-Time Alerts** | *Not implemented (Planned MVP)* | Primary immediate banner/notification feed inside the authenticated Student UI. |
| **Browser Push / Email** | *Not implemented (Pending decision/future)* | Optional secondary delivery if web push or SMTP/email provider is configured. |
| **SMS** | *Not implemented (Future/Optional)* | Explicitly deferred unless an institutional SMS gateway is integrated later. |

- **Duplicate Notification Prevention:** Persist notification records keyed uniquely by `(ticket_id, type)` (e.g., unique constraint on `(ticket_id, 'two_ahead')`) inside the same transaction or idempotent worker step so repeated state checks never send duplicate two-ahead alerts for the same ticket.
- **Failure & Retry Handling:** Notification creation/delivery failures must never roll back core queue transitions (`call next` / `skip`); instead, record delivery status where tracked, log errors without PII, and retry asynchronous external deliveries with bounded backoff if external channels are added.

---

## 11. API and Service Architecture

*(Status: **Planned Architecture** — no API endpoints exist yet; detailed endpoint contracts will live in [docs/API.md](API.md) once created).*

The backend API and service layer will follow a consistent request pipeline:

1. **API Routes / Controllers:** Parse HTTP/RPC inputs, enforce HTTP method semantics, and map domain outcomes to sanitized HTTP status codes.
2. **Authentication & RBAC Middleware:** Verify session/token validity, load server-verified user role and approval status, and reject unauthenticated (`401`) or unauthorized (`403`) requests before business logic runs.
3. **Validation Schemas:** Validate request payloads strictly with allowlisted fields (rejecting mass-assignment attempts such as client-supplied `role`, `approval_status`, or `sequence_number`).
4. **Domain Services:** Encapsulate queue, ticket, verification, assignment, and notification rules cleanly outside route handlers so business logic is unit-testable and reusable.
5. **Data Access Layer:** Execute parameterized queries and atomic database transactions against persistent storage.

---

## 12. Security Architecture

*(Status: **Planned Architecture** — full policy requirements are documented in [SECURITY.md](../SECURITY.md)).*

- **Authentication Boundaries:** Protected endpoints and private dashboards fail closed when no verified session exists.
- **Role-Based Access & Server-Side Authorization:** `Student`, `Office Staff` (queue-scoped), and `Administrator` permissions are enforced strictly on backend endpoints and reinforced by database policies.
- **Row Level Security (If Applicable):** All user-accessible tables enforce least-privilege RLS policies with zero client-side `service_role` exposure.
- **Input Validation & Attack Mitigation:** Strict schema validation, parameterized queries (SQLi prevention), output escaping/CSP (XSS prevention), CSRF safeguards on cookie-authenticated mutations, rate limiting on auth/registration/ticket joins, and ownership checks (IDOR prevention).
- **Secret Management & Sensitive Data Protection:** Secrets remain strictly in server environment variables (never committed or prefixed with `VITE_*`/`NEXT_PUBLIC_*`), and student PII (`full_name`, `college_email`, student ID, private ticket history) is omitted from public views and error responses.
- **Audit Logging *(Planned)*:** Security-relevant events (auth failures, account approvals/rejections, queue state mutations, authorization denials) will be logged without passwords, tokens, or unnecessary PII.

---

## 13. Error Handling and Observability

*(Status: **Planned Architecture** — no logging/monitoring stack is implemented yet).*

- **Centralized Error Handling:** Backend services map domain errors (e.g., unapproved student, inactive queue, duplicate active ticket, unauthorized queue) to structured, user-friendly error codes/messages without leaking stack traces, SQL errors, or internal paths.
- **Application Logging:** Structured server logs capture operational transitions and security events while redacting credentials and student PII.
- **Database Failure Handling:** Transaction conflicts or transient connection errors roll back safely without partial ticket creation, returning safe retryable errors.
- **Real-Time & Notification Failures:** Clients fall back cleanly to manual/periodic state refresh when real-time sockets drop; notification failures are isolated from core ticket commits.
- **Health Checks & Monitoring *(Planned)*:** A lightweight server/database readiness health endpoint will be added once the backend runtime is initialized.

---

## 14. Scalability and Performance

*(Status: **Planned Design Principles** — avoiding premature optimization until real bottlenecks are profiled).*

- **Database Indexing:** Index hot query paths (`queue_tickets(queue_id, status, sequence_number)`, `staff_assignments(staff_id, queue_id)`, partial unique index on active tickets).
- **N+1 Avoidance & Pagination:** Fetch queue summaries with aggregate queries rather than per-ticket loops, and paginate large admin user lists, historical tickets, and audit logs.
- **Concurrent Queue Operations:** Keep transactions short and focused (locking only the active queue/ticket row required) to avoid lock contention across independent campus queues.
- **Real-Time Subscription Efficiency:** Scope client subscriptions to active queues or the student's own ticket rather than streaming all campus tables to every browser.
- **Caching *(Only Where Safe)*:** Cache only non-sensitive public/aggregate metadata if needed; never cache cross-user PII or stale ticket positions.

---

## 15. Deployment Architecture

*(Status: **Not Yet Configured** — detailed deployment procedures will be documented in [docs/DEPLOYMENT.md](DEPLOYMENT.md) once infrastructure is selected).*

QueueCast will maintain strict separation across environments configured via environment variables (see [.env.example](../.env.example)):

- **Development:** Local developer runtime and isolated local/dev database with non-production test accounts.
- **Testing:** Isolated test environment/database for automated unit, integration, API, RLS/DB, and E2E suites—never sharing data with production.
- **Staging *(Planned)*:** Production-like preview environment for verifying migrations, auth flows, and real-time updates before release.
- **Production *(Planned)*:** HTTPS-enforced deployment with protected server secrets, applied version-controlled migrations, and verified health checks.

*(A concrete deployment topology diagram is intentionally omitted until hosting, backend runtime, and database infrastructure are selected and verified.)*

---

## 16. Architecture Decisions

All decisions below are **Proposed** baseline architectural decisions guiding initial implementation (none reflect historical code changes yet):

| ID | Decision *(Proposed)* | Context | Reasoning | Alternatives Considered | Trade-Offs |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADR-01** | **Server-authoritative ticket ordering with database transactions** | Multiple students may join simultaneously and staff may advance queues concurrently. | Prevents duplicate active tickets, sequence collisions, and client-side number tampering. | Client-assigned timestamps or optimistic client-side counters. | Slightly higher database transaction design discipline required; eliminates race conditions. |
| **ADR-02** | **Enforce RBAC in backend services and database policies (defense in depth)** | Staff must only process assigned queues; pending/rejected students must be blocked from queues. | Frontend route guards alone can be bypassed via direct API calls. | Frontend-only role checks or single-layer API checks without DB constraints. | Requires keeping app authorization logic and DB/RLS policies synchronized. |
| **ADR-03** | **Rejoin issues a new ticket at the end of the queue** | Skipped/no-show students may still need service after missing their turn. | Preserves fairness for waiting students and keeps sequence ordering strictly deterministic. | Re-inserting skipped tickets near the front or restoring original sequence numbers. | Skipped students wait again from the end, reducing disputes and complexity. |
| **ADR-04** | **Persist notification events uniquely per `(ticket_id, type)`** | Queue shifts can occur rapidly; two-ahead alerts must fire reliably once per ticket. | Database uniqueness guarantees idempotency and prevents duplicate alerts under concurrency. | Ephemeral in-memory flags or unpersisted broadcast triggers. | Adds a small notifications table/write, in exchange for reliable deduplication. |
| **ADR-05** | **Keep initial architecture modular monolith before microservices** | QueueCast is a focused campus application at initial build stage. | Minimizes operational overhead, avoids distributed-transaction complexity, and speeds safe iteration (KISS). | Separate microservices for auth, queues, and notifications from day one. | All modules deploy together initially; internal service boundaries remain clean if split later. |

---

## 17. Future Architecture Improvements

The following enhancements are explicitly separated as **future architectural extensions** beyond the initial release:

- **Estimated Waiting Time Engine:** Service-duration modeling from historical completion timestamps.
- **QR-Code Desk Check-In & Lobby Displays:** Physical kiosk/TV screen views showing anonymized currently serving numbers.
- **Advanced Queue Analytics:** Peak-hour throughput, average wait time, and no-show rate dashboards for campus leadership.
- **Multi-Campus / Multi-Tenant Partitioning:** Tenant isolation across multiple college campuses or institutions.
- **College ERP / SIS Integrations:** Automated student identity verification via campus directory / SSO / ERP APIs.
- **Extended Notification Channels:** Optional SMS gateways or native mobile push integrations alongside in-app alerts.

---

## 18. Conclusion

QueueCast's proposed architecture combines role-separated web interfaces, server-authoritative queue processing, atomic relational transactions, scoped real-time synchronization, and privacy-preserving notifications into a clean, modular system design. By deferring premature infrastructure complexity while enforcing strict security boundaries, concurrency safety, and clear layer separation from the outset, this architecture provides a dependable blueprint for building a maintainable and production-ready campus queue platform.
