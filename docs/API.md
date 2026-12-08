# API Specification

**QueueCast — Smart Campus Queue Management System**

> **API Implementation Status:** **Database-layer atomic PostgreSQL RPC functions (`join_queue_atomic`, `call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`, `get_ticket_position_metrics`) and RLS policies are written in `supabase/migrations/`, while Next.js `/api/v1` REST route handlers are not yet implemented.**
>
> Accordingly:
> - **Implemented Next.js HTTP Endpoints:** `0` (scheduled for Phases 2–3).
> - **Implemented SQL / Supabase RPC Layer (Not Yet Applied to Live DB):** `supabase/migrations/0002_atomic_queue_functions.sql` & `src/types/database.ts`.
> - **Proposed HTTP API Contract:** Every `/api/v1` endpoint, payload, status code, real-time event, and parameter documented below remains **Proposed** until the Phase 2–3 route handlers are built and verified.

---

## 1. Initial Inspection

An inspection of `QueueCast` confirms the following current backend state:

| Area Inspected | Findings |
| :--- | :--- |
| **Root & Docs Files Read** | [README.md](../README.md), [AGENTS.md](../AGENTS.md), [SECURITY.md](../SECURITY.md), [docs/ARCHITECTURE.md](ARCHITECTURE.md), [docs/PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md), [.env.example](../.env.example) |
| **Backend Implementation** | None (`src/`, `app/`, `server/`, `api/`, or package manifests do not exist yet) |
| **Existing API Routes / Endpoints** | None (`0` implemented endpoints) |
| **Database Schemas & Migrations** | None (`supabase/migrations/` or SQL/ORM schemas do not exist yet) |
| **Authentication & Authorization** | None implemented in code; policy requirements defined in [SECURITY.md](../SECURITY.md) |
| **Real-Time & Notifications** | None implemented; conceptual design in [docs/ARCHITECTURE.md](ARCHITECTURE.md) |
| **Validation & Error Handling** | None implemented in code; standards defined below as proposed |

---

## 2. API Overview *(Proposed)*

- **Purpose:** Provide trusted, server-authoritative endpoints for student registration and verification, role-based access control, queue administration, concurrency-safe ticket issuance and processing, live queue tracking, and turn/skip notifications.
- **API Architecture:** RESTful JSON HTTP API (with an authenticated real-time subscription channel for live queue and notification events), backed by transactional database operations.
- **Communication Protocols:**
  - `HTTPS` (TLS required in staging/production; `HTTP` permitted only on local development).
  - Real-time transport (`WebSocket` / `SSE` / database real-time stream) pending stack selection.
- **Supported Request Formats:** `application/json` (UTF-8) for API request bodies. *(If student ID file uploads are later enabled, `multipart/form-data` would apply strictly to the upload endpoint.)*
- **Response Formats:** `application/json` (UTF-8) following the standardized envelope in [Section 10](#10-request-and-response-standards-proposed).
- **Authentication Requirements:** Authenticated session cookie (`HttpOnly`, `Secure`, `SameSite`) or verified Bearer token (mechanism pending stack selection) required for all non-public endpoints.
- **Versioning Strategy *(Proposed)*:** URI prefix versioning under `/api/v1` so breaking changes can be introduced cleanly under `/api/v2` without disrupting active clients.
- **Base URL Placeholders:**
  - Local development: `<API_BASE_URL>` (e.g., `http://localhost:3000/api/v1`)
  - Staging / Production: `https://<your-queuecast-domain>/api/v1`

---

## 3. Authentication *(Phase 2 Implemented)*

*Status: **Implemented** via Supabase Auth SSR cookies (`@supabase/ssr`), server-validated via `supabase.auth.getUser()`.*

| Operation | Method | Path | Auth Required | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Student Registration | `POST` | `/api/v1/auth/register` | Public (rate-limited) | Creates account in `pending` approval state; normalizes email/Student ID. |
| User Login | `POST` | `/api/v1/auth/login` | Public (rate-limited) | Verifies credentials via Supabase Auth and loads trusted `profiles` row. |
| User Logout | `POST` | `/api/v1/auth/logout` | Public / Authenticated | Invalidates server-side session (`scope: "local"`). |
| Current Session Retrieval | `GET` | `/api/v1/auth/session` | Authenticated | Returns verified user identity, role, and approval status (`401` if missing). |
| Password Reset Request & Update | `POST` / `PATCH` | `/api/v1/auth/password-reset` | Public (`POST`, rate-limited) / Recovery Session (`PATCH`) | Dispatches Supabase recovery email to `/auth/callback?next=/reset-password` and updates password. |
| Auth Email Callback | `GET` | `/auth/callback` | Public (PKCE code) | Exchanges Supabase confirmation/recovery code, provisions profile if pending confirmation, and redirects safely. |
| Account Verification Status | `GET` | `/api/v1/students/me/verification` | Authenticated (`Student`) | Returns `pending`, `approved`, or `rejected` status and optional rejection reason. |

### `POST /api/v1/auth/register` *(Proposed)*

- **Authentication:** Public (strictly rate-limited).
- **Request Body *(Example — Proposed)*:**
  ```json
  {
    "fullName": "Aarav Sharma",
    "collegeEmail": "aarav.sharma@college.edu",
    "studentIdNumber": "CS2026-0142",
    "password": "<strong-user-password>"
  }
  ```
- **Success Response (`201 Created` — Example — Proposed):**
  ```json
  {
    "success": true,
    "data": {
      "userId": "usr_01J...",
      "role": "student",
      "approvalStatus": "pending"
    },
    "message": "Registration submitted. Account awaits administrator verification."
  }
  ```
- **Possible Errors:** `400` (malformed JSON), `409` (email or student ID already registered), `422` (validation failure), `429` (rate limit exceeded), `500` (server error).

### `POST /api/v1/auth/login` *(Proposed)*

- **Authentication:** Public (strictly rate-limited).
- **Request Body *(Example — Proposed)*:**
  ```json
  {
    "collegeEmail": "aarav.sharma@college.edu",
    "password": "<user-password>"
  }
  ```
- **Success Response (`200 OK` — Example — Proposed):**
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "userId": "usr_01J...",
        "role": "student",
        "approvalStatus": "approved"
      }
    },
    "message": "Authenticated successfully."
  }
  ```
  *(Note: Session tokens set via `HttpOnly` cookie or returned according to chosen auth architecture; never log credentials or tokens.)*
- **Possible Errors:** `400`, `401` (invalid credentials — generic message avoiding account enumeration), `422`, `429`, `500`.

### `POST /api/v1/auth/logout` *(Proposed)*

- **Authentication:** Required (any authenticated role).
- **Request Body:** None.
- **Success Response (`200 OK` or `204 No Content` — Example — Proposed):**
  ```json
  {
    "success": true,
    "data": null,
    "message": "Logged out successfully."
  }
  ```
- **Possible Errors:** `401` (no active session), `500`.

### `GET /api/v1/auth/session` *(Proposed)*

- **Authentication:** Required (any authenticated role).
- **Request Body:** None.
- **Success Response (`200 OK` — Example — Proposed):**
  ```json
  {
    "success": true,
    "data": {
      "userId": "usr_01J...",
      "fullName": "Aarav Sharma",
      "role": "student",
      "approvalStatus": "approved"
    },
    "message": "Active session retrieved."
  }
  ```
- **Possible Errors:** `401` (missing/expired/invalid session), `500`.

---

## 4. Student APIs *(Phase 4 Implemented)*

*Status: Student profile/verification, active queue listing (`/api/v1/queues`), atomic queue joining (`/api/v1/queues/{queueId}/tickets`), skipped-ticket rejoining (`/api/v1/students/me/tickets/{ticketId}/rejoin`), active ticket/position metrics (`/api/v1/students/me/tickets/active`, `/api/v1/tickets/{ticketId}/position`), and ticket history (`/api/v1/students/me/tickets`) are **implemented**.*

**Authorization Rules:**
- Every endpoint below requires a verified `Student` session.
- Students may **only** read/update their own profile, verification status, tickets, and positions (IDOR checks enforced against authenticated `userId`).
- Joining or rejoining a queue strictly requires `approvalStatus === "approved"`; `pending` and `rejected` students must receive `403 Forbidden`.

| Operation | Method | Path *(Proposed)* | Auth & Gate |
| :--- | :--- | :--- | :--- |
| Retrieve own profile | `GET` | `/api/v1/students/me` | Authenticated `Student` |
| Update own safe profile fields | `PATCH` | `/api/v1/students/me` | Authenticated `Student` (role/approval fields rejected) |
| Check verification status | `GET` | `/api/v1/students/me/verification` | Authenticated `Student` |
| List campus queues | `GET` | `/api/v1/queues` | Authenticated (`approved` student for joining context) |
| Join an active queue | `POST` | `/api/v1/queues/{queueId}/tickets` | Authenticated `Student` + `approved` |
| View active ticket(s) | `GET` | `/api/v1/students/me/tickets/active` | Authenticated `Student` + `approved` |
| View live position for a ticket | `GET` | `/api/v1/tickets/{ticketId}/position` | Authenticated owning `Student` |
| View personal ticket history | `GET` | `/api/v1/students/me/tickets` | Authenticated `Student` (paginated) |
| Rejoin queue after skipped/completed turn | `POST` | `/api/v1/queues/{queueId}/rejoin` | Authenticated `Student` + `approved` (creates new ticket at end) |

### Example: `POST /api/v1/queues/{queueId}/tickets` *(Proposed)*

- **Purpose:** Issue a new unique ticket for an approved student in an active queue.
- **Request Body:** Empty JSON `{}` or omitted (client never sends ticket number or position).
- **Success Response (`201 Created` — Example — Proposed):**
  ```json
  {
    "success": true,
    "data": {
      "ticketId": "tkt_01J...",
      "queueId": "que_exam_cell",
      "ticketCode": "EXM-042",
      "status": "waiting",
      "studentsAhead": 5,
      "currentlyServing": "EXM-036",
      "createdAt": "2026-12-07T15:00:00Z"
    },
    "message": "Joined queue successfully."
  }
  ```
- **Possible Errors:** `401` (unauthenticated), `403` (not approved or non-student role), `404` (queue not found), `409` (duplicate active ticket or queue inactive), `429` (rate limit), `500`.

### Example: `POST /api/v1/queues/{queueId}/rejoin` *(Proposed)*

- **Purpose:** Issue a **new** ticket placed at the end of the active queue after a prior ticket was `skipped` (or `completed`), never restoring the prior position.
- **Success Response (`201 Created` — Example — Proposed):** Returns a newly generated `ticketId`, `ticketCode`, `status: "waiting"`, and recalculated `studentsAhead`.
- **Possible Errors:** `401`, `403`, `404`, `409` (already has an active ticket or queue is inactive), `429`, `500`.

---

## 5. Administrator APIs *(Phase 5 Implemented)*

*Status: Student verification (`/api/v1/admin/registrations*`), queue management (`/api/v1/admin/queues*`), staff assignment (`/api/v1/admin/queues/{queueId}/staff*`), and staff onboarding (`GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{userId}` for `student` ↔ `staff` transitions) are **implemented**.*

**Authorization Rule:** Strictly restricted to authenticated users with server-verified `role === "admin"`. Any `Student` or `Office Staff` caller must receive `403 Forbidden`.

| Operation | Method | Path *(Proposed)* | Description |
| :--- | :--- | :--- | :--- |
| List pending registrations | `GET` | `/api/v1/admin/registrations` | Filterable by `status` (`pending`, `approved`, `rejected`), paginated. |
| Approve student registration | `POST` | `/api/v1/admin/registrations/{userId}/approve` | Sets student `approvalStatus` to `approved` and records reviewer/timestamp. |
| Reject student registration | `POST` | `/api/v1/admin/registrations/{userId}/reject` | Sets student `approvalStatus` to `rejected` with optional reason. |
| Create campus queue | `POST` | `/api/v1/admin/queues` | Creates queue with name, office, prefix, and initial `isActive` flag. |
| Update queue details | `PATCH` | `/api/v1/admin/queues/{queueId}` | Updates name, office description, or configuration. |
| Activate queue | `POST` | `/api/v1/admin/queues/{queueId}/activate` | Opens queue for approved student joins. |
| Deactivate queue | `POST` | `/api/v1/admin/queues/{queueId}/deactivate` | Closes queue to new joins. |
| Assign Office Staff to queue | `POST` | `/api/v1/admin/queues/{queueId}/staff` | Creates assignment linking a `staff` user to `queueId`. |
| Unassign Office Staff from queue | `DELETE` | `/api/v1/admin/queues/{queueId}/staff/{staffId}` | Removes assignment for `queueId`. |
| View live queue statistics | `GET` | `/api/v1/admin/queues/stats` | Returns real counts computed from committed database state (waiting, called, completed, skipped). |
| Manage users & roles | `GET` / `PATCH` | `/api/v1/admin/users` / `/api/v1/admin/users/{userId}` | Paginated user listing and role/status management. |

### Example: `POST /api/v1/admin/queues` *(Proposed)*

- **Request Body *(Example — Proposed)*:**
  ```json
  {
    "name": "Bonafide Certificate Desk",
    "officeName": "Student Affairs Office",
    "ticketPrefix": "BON",
    "isActive": true
  }
  ```
- **Success Response (`201 Created` — Example — Proposed):**
  ```json
  {
    "success": true,
    "data": {
      "queueId": "que_01J...",
      "name": "Bonafide Certificate Desk",
      "officeName": "Student Affairs Office",
      "ticketPrefix": "BON",
      "isActive": true
    },
    "message": "Queue created successfully."
  }
  ```

---

## 6. Office Staff APIs *(Phase 4 Implemented)*

*Status: **Implemented** via server-side `requireStaff(queueId)` assignment checks and atomic PostgreSQL RPCs (`call_next_ticket_atomic`, `complete_ticket_atomic`, `skip_ticket_atomic`).*

**Authorization Rule:** Strictly restricted to authenticated `Office Staff` **assigned to the target `queueId`**. Staff attempting to view or mutate unassigned queues receive `403 Forbidden`.

| Operation | Method | Path | Description |
| :--- | :--- | :--- | :--- |
| View assigned queues | `GET` | `/api/v1/staff/queues` | Lists only queues assigned to the authenticated staff user with live ticket counts. |
| View assigned queue detail | `GET` | `/api/v1/staff/queues/{queueId}` | Returns queue status, currently called ticket, FIFO waiting list (safe display names only), and recent activity. |
| Call next eligible student | `POST` | `/api/v1/staff/queues/{queueId}/call-next` | Invokes `call_next_ticket_atomic` to promote next FIFO `waiting` ticket to `called`. |
| Mark ticket completed | `POST` | `/api/v1/staff/tickets/{ticketId}/complete` | Invokes `complete_ticket_atomic` to transition `called` ticket to `completed`. |
| Mark ticket skipped / No-Show | `POST` | `/api/v1/staff/tickets/{ticketId}/skip` | Invokes `skip_ticket_atomic` to transition `called` ticket to `skipped` and issue missed-turn notification. |

### Example: `POST /api/v1/staff/queues/{queueId}/call-next` *(Proposed)*

- **Success Response (`200 OK` — Example — Proposed):**
  ```json
  {
    "success": true,
    "data": {
      "queueId": "que_01J...",
      "calledTicket": {
        "ticketId": "tkt_01J...",
        "ticketCode": "BON-014",
        "status": "called",
        "calledAt": "2026-12-07T15:10:00Z"
      },
      "waitingCount": 7
    },
    "message": "Next student called."
  }
  ```
- **Possible Errors:** `401`, `403` (staff not assigned to `queueId`), `404` (queue not found), `409` (no waiting students or current `called` ticket must be resolved first), `500`.

---

## 7. Queue Management API *(Proposed Lifecycle & Concurrency)*

Every queue and ticket operation must uphold these invariants in trusted backend logic:

- **Queue Creation, Activation & Deactivation:** Only Administrators create/configure/activate/deactivate queues. Deactivating a queue immediately blocks new `POST /queues/{queueId}/tickets` and `rejoin` calls (`409 Conflict`).
- **Ticket Creation & Ordering:** Tickets are generated inside an atomic database transaction that locks the queue row, increments `next_sequence_number`, builds the unique `ticketCode` and `ticketId`, and inserts status `waiting`.
- **Duplicate Active Ticket Prevention:** Enforced by transactional checks plus a database partial unique index on `(queue_id, student_id)` for active statuses (`waiting`, `called`). Simultaneous clicks from the same student yield one `201 Created` and a `409 Conflict` for duplicates.
- **Currently Serving Ticket & Position Calculation:** `currentlyServing` reflects the active `called` ticket; `studentsAhead` equals the count of `waiting` tickets in the same queue with `sequence_number < userTicket.sequence_number`.
- **Next Eligible Student, Completion & Skipping:** Staff endpoints verify queue assignment and run inside transactions with row locking so two staff members cannot call the same waiting ticket simultaneously. `completed` and `skipped` are terminal states.
- **Rejoining:** Rejoining creates a brand-new `waiting` ticket at the end of the queue; prior skipped positions are never restored.

---

## 8. Real-Time API and Events *(Phase 3 Implemented via Supabase Realtime)*

*Status: **Implemented** for approved student dashboard synchronization (`src/lib/realtime/queue-subscriptions.ts` and `src/hooks/use-student-queue-realtime.ts`) over RLS-filtered `supabase_realtime` Postgres Changes.*

- **Subscription Scope:** One consolidated channel per student (`student-portal-{studentId}`) subscribed to `public.queues`, `public.queue_tickets` (`filter: student_id=eq.{studentId}`), and `public.notifications` (`filter: user_id=eq.{studentId}`), with `150ms` debounced snapshot reconciliation (`GET /api/v1/queues`, `GET /api/v1/students/me/tickets/active`, `GET /api/v1/notifications`) and immediate snapshot reconciliation after reconnect.

---

## 9. Notification API *(Phase 5 Implemented)*

*Status: **Implemented** (`GET /api/v1/notifications`, `PATCH /api/v1/notifications/{notificationId}/read`, and `POST /api/v1/notifications/read-all`), backed by persisted `notifications` generated atomically by PostgreSQL triggers/RPCs (`two_ahead` deduplicated by `(ticket_id, type)`).*

---

## 10. Request and Response Standards *(Proposed)*

All JSON responses follow a consistent envelope:

### Success Envelope *(Example — Proposed)*

```json
{
  "success": true,
  "data": {},
  "message": "Descriptive human-readable outcome."
}
```

### Error Envelope *(Example — Proposed)*

```json
{
  "success": false,
  "error": "Conflict",
  "message": "You already hold an active ticket in this queue.",
  "code": "DUPLICATE_ACTIVE_TICKET"
}
```

---

## 11. HTTP Status Codes *(Proposed Mapping)*

| Status | Meaning | Typical QueueCast Usage |
| :--- | :--- | :--- |
| `200` | OK | Successful `GET`, `PATCH`, `POST` state action returning data. |
| `201` | Created | Registration, queue creation, or new ticket issuance. |
| `204` | No Content | Successful deletion/unassignment or logout with empty body. |
| `400` | Bad Request | Malformed JSON body or missing required protocol structure. |
| `401` | Unauthorized | Missing, expired, or invalid authentication session/token. |
| `403` | Forbidden | Authenticated user lacks required role, approval, or queue assignment. |
| `404` | Not Found | Queue, ticket, registration, or notification does not exist (or hidden for IDOR safety). |
| `409` | Conflict | Duplicate active ticket, inactive queue, duplicate email/ID, or invalid ticket state transition. |
| `422` | Unprocessable Entity | Valid JSON syntax that fails schema/field validation rules. |
| `429` | Too Many Requests | Rate limit threshold exceeded on auth, join, or admin endpoint. |
| `500` | Internal Server Error | Unexpected server or database failure (generic message only). |

---

## 12. Validation Rules *(Proposed)*

All validation must execute on the server with strict schemas rejecting unknown fields:

- **Student Registration:** Valid non-empty `fullName`, valid institutional `collegeEmail` format, valid `studentIdNumber` format/length, password meeting minimum strength policy; reject client-supplied `role` or `approvalStatus`.
- **Student IDs / User IDs:** Strictly formatted UUID/prefixed ID strings matching server ID format.
- **Queue Identifiers:** Valid queue ID format existing in `queues`.
- **Ticket Identifiers:** Valid ticket ID format; reject client-supplied `ticketCode` or `sequenceNumber`.
- **Queue Status:** Allowlisted boolean `isActive` (`true` | `false`) or enum states only.
- **User Roles:** Strict allowlist (`student`, `staff`, `admin`) assignable only via authorized Administrator endpoints.
- **Staff Assignments:** Verify target user holds `staff` role and target `queueId` exists before creating assignment.
- **Notification Requests:** Only allow owners to mark their own notifications read; clients cannot forge `two_ahead` or `skipped` triggers via API.

---

## 13. Authorization Matrix *(Proposed)*

- **Authentication** verifies *who* the caller is (`401 Unauthorized` if missing/invalid).
- **Authorization** verifies *what* the authenticated caller is allowed to do (`403 Forbidden` if denied).

| API Operation Group | Unauthenticated | Student (`pending`/`rejected`) | Student (`approved`) | Office Staff (Assigned Queue) | Office Staff (Unassigned Queue) | Administrator |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `POST /auth/register`, `POST /auth/login` | Allow | N/A | N/A | N/A | N/A | N/A |
| `POST /auth/logout`, `GET /auth/session` | `401` | Allow | Allow | Allow | Allow | Allow |
| `GET /students/me`, `GET /students/me/verification` | `401` | Allow (own) | Allow (own) | `403` | `403` | `403` |
| `POST /queues/{queueId}/tickets` & `/rejoin` | `401` | `403` | Allow | `403` | `403` | `403` |
| `GET /tickets/{ticketId}/position` | `401` | `403` | Allow (own) | `403` | `403` | `403` |
| `GET /staff/queues/*`, `POST /staff/.../call-next`, `complete`, `skip` | `401` | `403` | `403` | Allow | `403` | Policy-dependent |
| `POST/PATCH/GET /admin/*` | `401` | `403` | `403` | `403` | `403` | Allow |

---

## 14. Error Handling *(Proposed)*

Every error path returns the safe error envelope (`success: false`, `error`, `message`, `code`) without leaking stack traces, SQL queries, table names, or internal file paths:

- **Validation Errors (`422`):** Return field-level validation messages for invalid user inputs.
- **Authentication Failures (`401`):** Return generic authentication failure messages without revealing whether an email exists.
- **Authorization Failures (`403`):** Return clear permission denial (e.g., `ACCOUNT_NOT_APPROVED`, `QUEUE_NOT_ASSIGNED`, `INSUFFICIENT_ROLE`).
- **Duplicate Ticket Conflicts (`409`):** Return `DUPLICATE_ACTIVE_TICKET` when an approved student already holds an active ticket in the target queue.
- **Inactive Queue Errors (`409`):** Return `QUEUE_INACTIVE` when joining/rejoining a deactivated queue.
- **Invalid Ticket State Transitions (`409`):** Return `INVALID_TICKET_TRANSITION` if attempting to complete/skip a non-`called` ticket or re-call a terminal ticket.
- **Database Failures (`500`):** Roll back transactions, log internal diagnostics securely on the server, and return `INTERNAL_ERROR`.
- **Real-Time & Notification Failures:** Degrade gracefully (REST fallback for real-time; non-blocking error logging for notification dispatch).

---

## 15. Rate Limiting and Security *(Proposed)*

Per [SECURITY.md](../SECURITY.md), apply server-side rate limiting and abuse controls on:

- **Login (`POST /auth/login`):** Tight per-IP and per-account throttling to prevent brute-force credential stuffing.
- **Registration (`POST /auth/register`):** Per-IP rate limits to prevent automated fake student account spam.
- **Verification / Profile Requests:** Reasonable per-user request limits.
- **Queue Joining / Rejoining (`POST /queues/{queueId}/tickets`, `/rejoin`):** Tight per-user burst limits to prevent scripted queue flooding.
- **Administrative Operations:** Per-admin rate limits plus audit logging of approvals, rejections, role edits, and queue mutations.
- **Notification Endpoints:** Standard authenticated rate limits preventing polling abuse.

All endpoints enforce parameterized queries (SQLi protection), output sanitization/CSP (XSS protection), CSRF protections for cookie-based auth, and strict IDOR ownership checks.

---

## 16. Pagination and Filtering *(Proposed)*

Collection endpoints (`GET /admin/registrations`, `GET /admin/users`, `GET /students/me/tickets`, `GET /staff/queues/{queueId}/tickets`, `GET /notifications`) will support bounded pagination and allowlisted filters:

- **Pagination Parameters *(Proposed)*:** `page` (default `1`) and `limit` (default `20`, capped at e.g. `100`), or opaque `cursor` + `limit` for large/live ticket lists.
- **Sorting *(Proposed)*:** `sort` restricted to allowlisted fields (e.g., `createdAt:desc`, `sequenceNumber:asc`).
- **Filtering *(Proposed)*:**
  - `status`: Allowlisted ticket or approval status (`waiting`, `called`, `completed`, `skipped`, or `pending`, `approved`, `rejected`).
  - `queueId`: Filter tickets or staff views by specific queue identifier (subject to caller authorization).

---

## 17. API Testing

API testing standards will be maintained in `docs/TESTING.md` *(pending creation)*. Once backend endpoints exist, automated integration and API security tests must cover:

- **Successful requests:** Valid registration, approval, queue creation, join, call-next, complete, skip, rejoin, and notification retrieval.
- **Invalid requests:** Missing fields, unexpected mass-assignment fields (`role`, `sequenceNumber`), malformed IDs (`400`/`422`).
- **Unauthorized (`401`) & Forbidden (`403`) requests:** Unauthenticated calls, `pending`/`rejected` students joining queues, students calling staff/admin routes, staff mutating unassigned queues, and IDOR access to another student's ticket.
- **Duplicate requests & Concurrency:** Concurrent join attempts by the same student (only 1 ticket created) and concurrent staff `call-next` requests (no double-calling).
- **Invalid state transitions:** Completing a `waiting` ticket directly, skipping a `completed` ticket, joining an inactive queue (`409`).
- **Error scenarios:** Simulated database/notification failures verifying clean rollback and zero stack-trace/PII leakage.

---

## 18. API Change Management

- **API Compatibility:** Avoid breaking changes to active `/api/v1` request/response contracts (do not remove/rename required fields or alter status semantics without versioning).
- **Versioning:** Introduce breaking contract changes under a new version prefix (`/api/v2`) while maintaining migration windows.
- **Deprecation:** Announce deprecated endpoints in `docs/API.md` and release notes with replacement paths before removal.
- **Documentation Updates:** Every PR adding, modifying, or removing an endpoint, validation rule, status code, or real-time event must update `docs/API.md` in the same PR.
- **Backward Compatibility:** Prefer additive optional response fields when extending `/api/v1` payloads.
