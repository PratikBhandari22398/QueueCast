# Demonstration Guide

**QueueCast — Smart Campus Queue Management System**

> **Demo Readiness Status:** **QueueCast is currently in its documentation and specification phase—no executable application code, database schemas/migrations, dev server scripts, or demo seed scripts exist in the repository yet.**
>
> Accordingly, **a live interactive software demo cannot be executed from this repository yet**. This guide clearly distinguishes:
> - **Currently Available Today:** Specification walkthrough using [README.md](../README.md), [docs/PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md), [docs/ARCHITECTURE.md](ARCHITECTURE.md), [docs/API.md](API.md), [SECURITY.md](../SECURITY.md), and [docs/ACCESSIBILITY.md](ACCESSIBILITY.md).
> - **Planned Live Walkthrough (Not Yet Implemented):** Step-by-step live demo procedures, test scenarios, and recovery plans ready for execution once the application is built and verified.

---

## 1. Introduction

### What QueueCast Does
**QueueCast** is a web-based Smart Campus Queue Management System that replaces physical waiting lines at college administrative offices with verified digital queues, server-authoritative ticket generation, live position tracking, role-based staff/admin dashboards, and timely turn notifications.

### Campus Problem Addressed
Students visiting campus offices (examination cells, HOD desks, admissions, bonafide certificate counters) frequently wait in crowded physical corridors without knowing how fast a line is moving or when their turn will arrive. QueueCast gives students remote visibility into queue progress while giving staff and administrators structured digital control over queue intake and service order.

### Target Audience
- Hackathon judges and technical reviewers
- College administrators and department heads
- Administrative office staff
- Student users and campus stakeholders

### Intended Benefits *(Target Design — Not Yet Measured in Production)*
- Less unnecessary physical waiting near office corridors
- Real-time transparency into currently serving ticket numbers and students ahead
- Structured verification and role-based governance across campus offices
- Clean handling of missed turns (`Skipped / No-Show`) and orderly rejoining

---

## 2. Demo Objectives

Once implemented, a live QueueCast demonstration is designed to prove the following capabilities:

- **Student Registration & Verification:** Students submit registration and campus ID details (`pending` state) and cannot join queues until approved by an Administrator.
- **Role-Based Access Control (RBAC):** Strict separation between `Student`, `Office Staff` (assigned queues only), and `Administrator` capabilities enforced on the server.
- **Queue Discovery & Joining:** Approved students view active campus queues, join an active queue, and receive a unique server-generated ticket without duplicate active tickets.
- **Queue Position Tracking:** Students see the currently serving ticket number and accurate count of waiting students ahead.
- **Admin Queue Management:** Administrators approve/reject students, create/activate/deactivate queues, assign staff, and view real queue activity.
- **Staff Queue Processing:** Office Staff call the next eligible student in order, mark requests `completed`, or mark absent students `skipped` / no-show.
- **Real-Time Status Updates:** Connected Student, Staff, and Admin views reflect committed queue transitions automatically without manual refreshes.
- **Notifications & Rejoining *(Planned)*:** Waiting students receive a two-students-ahead notification, skipped students receive a missed-turn update, and rejoining issues a **new ticket** at the end of the active queue.

---

## 3. Demo Prerequisites

> **Inspection Result:** No package manifest (`package.json` or equivalent), runtime lockfile, database migration directory, seed script, or startup script exists in the repository yet. Therefore, exact runtime CLI commands and software versions are **pending initialization**.

| Prerequisite | Current Repository Status | Notes |
| :--- | :--- | :--- |
| **Runtime & Package Manager** | *Not configured yet* | Will be documented in [README.md](../README.md) once initialized. |
| **Supported Web Browser** | *Any modern desktop/mobile browser (planned)* | E.g., recent Chromium, Firefox, or Safari for multi-window role demos. |
| **Environment File** | Baseline [.env.example](../.env.example) exists | Currently contains minimal `APP_NAME`, `APP_ENV`, `APP_URL`, `PORT` placeholders only. |
| **Database & Migrations** | *Not configured yet* | No SQL schema, ORM, or `supabase/migrations/` exists yet. |
| **Required Env Variables** | Minimal baseline in [.env.example](../.env.example) | Database, auth, and notification variables remain commented out until integrated. |
| **Dev Server Startup** | *No start script exists yet* | Will be documented once the application framework is initialized. |
| **Demo Accounts & Roles** | *No seed script or auth system exists yet* | Requires isolated demo accounts for `Administrator`, `Office Staff`, and `Student` (`approved` and `pending`). |

---

## 4. Demo Environment Setup

*(Status: **Procedure Template — Not Executable Until Codebase & Database Are Initialized**).*

When setting up a demonstration once implemented, follow these isolation and security rules:

1. **Configure an Isolated Demo Environment:**
   - Copy [.env.example](../.env.example) to `.env.local` (or the framework's local env file) pointing **strictly** to a local or dedicated staging/demo database—never a production database.
   - Set `APP_ENV=development` (or dedicated staging mode) and never commit `.env.local` or real API keys.
2. **Apply Database Migrations *(Pending Implementation)*:**
   - Run the verified migration command once database tooling exists (e.g., applying all files in `supabase/migrations/` or the chosen migration runner) so all tables, constraints, indexes, and RLS policies are current.
3. **Prepare Isolated Demo Accounts *(Pending Seed Tooling)*:**
   - Use development-only seed data or test registration scripts isolated from production to provision:
     - 1 `Administrator` account
     - 1–2 `Office Staff` accounts assigned to specific sample queues
     - 3–4 `Student` accounts (`approved`, plus 1 `pending` account for live approval demonstration)
     - 2–3 sample campus queues (e.g., *Examination Form Desk* active, *Bonafide Certificate Desk* active, *Admissions Desk* inactive)
   - Never use real student PII, real college IDs, or shared production passwords in demo accounts.
4. **Reset Demo Data Safely *(Pending Reset Script)*:**
   - Reset only the isolated local/demo database before each presentation using a dedicated dev-only reset/re-seed script (guarded against running when `APP_ENV=production`).
5. **Verify Readiness:**
   - Start the local development server and verify database connectivity, login for all 3 roles, and real-time subscription connectivity before presenting.

---

## 5. Student Demonstration *(Planned Flow — Not Yet Implemented)*

> **Current Status:** None of the interactive UI screens or backend endpoints below exist yet. The steps below document the planned demonstration flow and **target expected behavior once implemented**.

1. **Open QueueCast:** Navigate to the local/demo `APP_URL` in a clean browser window or mobile-sized viewport.
   - *Target behavior:* Public landing/login entry loads cleanly with accessible navigation.
2. **Register a Student Account:** Open the registration screen and enter sample non-real demo student details (name, demo college email, password).
   - *Target behavior:* Account is created with server-assigned `pending` approval status.
3. **Submit Student ID Information:** Enter the demo campus Student ID details during registration/onboarding.
   - *Target behavior:* Submission is validated on the server and saved for administrator review.
4. **Wait for Admin Verification:** Attempt to view/join queues while still `pending`.
   - *Target behavior:* Server blocks queue joining and UI clearly shows `Pending Administrator Approval` status.
5. **Log In After Approval:** Switch to the Admin window (Section 6) to approve the student, then refresh/log in on the Student window.
   - *Target behavior:* Student session reflects `approved` status and grants access to queue discovery.
6. **View Available Campus Queues:** Browse the active campus queues list (and observe any `inactive` queue clearly marked closed/unavailable).
   - *Target behavior:* Only `active` queues allow joining.
7. **Join an Active Queue:** Select an active queue (e.g., *Bonafide Certificate Desk*) where 2+ demo students are already waiting, and click **Join Queue**.
   - *Target behavior:* Request succeeds atomically; attempting a second click does not create a duplicate ticket.
8. **Receive a Queue Ticket Number:** Observe the newly issued ticket card.
   - *Target behavior:* Displays a unique server-generated ticket code (never client-chosen).
9. **Track Currently Serving Number & Students Ahead:** Monitor the student dashboard as Office Staff process earlier tickets.
   - *Target behavior:* `Currently Serving` and `Students Ahead` decrement automatically in real time.
10. **Receive Proceed-to-Office Notification:** When staff advance the queue so **two waiting students remain ahead**, observe the alert banner/notification feed.
    - *Target behavior:* Exactly one two-ahead notification appears based on committed queue state.

---

## 6. Admin Demonstration *(Planned Flow — Not Yet Implemented)*

> **Current Status:** Not yet implemented. Target walkthrough once built:

1. **Admin Login:** Sign in with the isolated `Administrator` demo account in a separate browser profile/window.
2. **Review Student Verification Requests:** Open the pending registrations queue and inspect the newly registered demo student's name, college email, and Student ID details.
3. **Approve or Reject Registrations:** Approve the primary demo student (and optionally reject a secondary invalid test registration to demonstrate that rejected accounts remain blocked from queues).
4. **Create or Manage Queues:** Create a new sample campus queue or edit an existing queue's office details.
5. **Activate & Deactivate Queues:** Toggle a queue `Inactive` to verify students can no longer join it, then re-activate it.
6. **Assign Staff Access:** Assign the demo `Office Staff` user to specific queues (leaving at least one queue unassigned to demonstrate staff permission scoping).
7. **Monitor Queue Activity:** View live waiting/called/completed/skipped counts derived strictly from committed database state.

---

## 7. Office Staff Demonstration *(Planned Flow — Not Yet Implemented)*

> **Current Status:** Not yet implemented. Target walkthrough once built:

1. **Staff Login & Permissions:** Sign in with the `Office Staff` demo account in a third browser profile/window.
2. **View Assigned Queues:** Confirm the dashboard displays *only* the queue(s) assigned to that staff member (unassigned queues are inaccessible).
3. **View Current Queue:** Inspect the ordered waiting list and currently serving ticket for the assigned queue.
4. **Call / Serve Next Student:** Click **Call Next** to transition the lowest-sequence `waiting` ticket to `called` and update `Currently Serving`.
5. **Mark Request Completed:** Once served, mark the active `called` ticket `Completed` and confirm it leaves the active queue permanently.
6. **Handle Skipped / No-Show Students:** Call the next demo student, simulate absence, and mark the ticket **Skipped / No-Show**. Confirm the queue advances cleanly and the student receives a missed-turn update.
7. **Demonstrate the Rejoin Process:** On the skipped student's window, rejoin the active queue and highlight that a **new ticket** is issued at the **end** of the queue rather than restoring the missed spot.

---

## 8. Real-Time Demonstration *(Planned Flow — Not Yet Implemented)*

> **Current Status:** Real-time subscriptions and notifications are **not yet implemented** in code. Do **not** mock or fake real-time timers for a live demo.

Once implemented, demonstrate live synchronization by placing **three browser windows side by side** (Student A, Student B, and Office Staff):

- **Multiple Users Viewing the Same Queue:** Open the same active queue on Student A, Student B, and Staff dashboards.
- **Queue Position & Currently Serving Updates:** Have Staff click **Call Next** and **Complete**; show Student windows updating `Currently Serving` and `Students Ahead` immediately without refreshing.
- **Two-Ahead Student Notification:** Position Student B so 3 students are ahead, have Staff complete/call 1 ticket, and show Student B's two-ahead alert appearing automatically.
- **Rejoining After a Missed Turn:** Have Staff mark Student A as **Skipped / No-Show**; show Student A's live status change to `Skipped`, then have Student A click **Rejoin Queue** and show the new ticket appearing at the tail of the Staff waiting list.

---

## 9. Suggested Presentation Script *(Hackathon / Stakeholder Walkthrough)*

Use this ~4–5 minute flow (explicitly adapting to current build status—presenting architecture/specs honestly if features are still in progress):

1. **Problem Introduction (~30s):** *"Every semester, students lose hours waiting in physical lines outside exam cells, HOD desks, and certificate counters—not knowing how fast the line is moving or whether they can attend class while waiting."*
2. **Traditional Campus Experience (~30s):** *"Paper slips and crowded corridors create wasted time for students, constant interruptions for staff, and zero centralized visibility for administrators."*
3. **QueueCast Solution (~30s):** *"QueueCast replaces physical waiting with verified digital queues: students register, get verified by an admin, join active queues remotely, track live progress, and get alerted when two people remain ahead."*
4. **Student Experience (~60s):** Show registration/verification gate, joining an active queue, unique ticket issuance, live position & currently serving updates, and the two-ahead notification.
5. **Admin & Staff Experience (~60s):** Show Admin approving a student, toggling queue availability, and Staff calling next, completing, marking a no-show skipped, and the student rejoining cleanly at the end.
6. **Technical Highlights (~45s):** Highlight server-authoritative atomic transactions (no duplicate tickets or race conditions), server-side RBAC + database/RLS isolation, WCAG 2.2 AA accessibility targets, and zero PII leakage on public views.
7. **Impact & Future Scope (~30s):** Summarize campus congestion reduction and note planned post-MVP extensions (wait-time estimation, QR check-in, analytics, ERP integration) separately from implemented scope.

---

## 10. Demo Test Scenarios

All scenarios below currently have **Actual Implementation Status: `Not Implemented`** because application code has not been written yet.

| Scenario | User Role | Steps | Target Expected Result *(Once Implemented)* | Actual Implementation Status |
| :--- | :--- | :--- | :--- | :--- |
| **Approved Student Joins Active Queue** | Student (`approved`) | Log in, select an `active` queue, click Join. | Unique ticket issued (`waiting`), accurate `studentsAhead` shown. | **Not Implemented** |
| **Pending Student Blocked from Joining** | Student (`pending`) | Register new account, attempt to join an active queue before admin approval. | Server rejects request (`403`); UI shows pending verification notice. | **Not Implemented** |
| **Duplicate Active Ticket Prevention** | Student (`approved`) | Click Join twice rapidly or submit two concurrent join requests on the same queue. | Only 1 active ticket created; duplicate attempt rejected (`409`). | **Not Implemented** |
| **Joining an Inactive Queue** | Student (`approved`) | Admin deactivates queue; student attempts to join it. | Server rejects request (`409`); UI marks queue closed/inactive. | **Not Implemented** |
| **Admin Approves Student & Opens Queue** | Administrator | Log in as Admin, approve pending student, activate a queue. | Student can now join; queue appears open in real time. | **Not Implemented** |
| **Staff Calls, Completes & Advances Queue** | Office Staff (Assigned) | Open assigned queue, call next ticket, mark `completed`. | `Currently Serving` updates; waiting students' positions decrement; completed ticket never returns to waiting list. | **Not Implemented** |
| **Two-Students-Ahead Notification** | Student (`approved`) | Wait in queue until staff advance queue to 2 waiting students ahead. | Single `two_ahead` notification delivered without duplicates or other students' PII. | **Not Implemented** |
| **Skipped / No-Show & Rejoin at End** | Office Staff & Student | Staff marks `called` ticket `skipped`; student rejoins same queue. | Student receives skipped status; rejoin issues a **new** ticket placed at the end of the queue. | **Not Implemented** |
| **Unassigned Staff Access Denied (Edge Case)** | Office Staff (Unassigned) | Staff attempts to view or call next on an unassigned queue. | Server returns `403 Forbidden`; unassigned queue not actionable. | **Not Implemented** |
| **Concurrent Staff Call-Next (Edge Case)** | Office Staff (2 counters) | Two staff users click Call Next on the same queue simultaneously. | Transactional locking ensures each waiting ticket is called at most once without collision. | **Not Implemented** |

---

## 11. Screenshots and Video

> **Current Status:** **No screenshots or video recordings have been captured yet**, and no dedicated media folder exists in the repository yet.

Once the UI is implemented and verified, store demo media in a dedicated documentation media folder such as `docs/media/demo/` *(to be created when assets are captured)* without committing sensitive student PII or real credentials.

### Recommended Screenshot Naming Conventions
- `01-landing-and-login.png`
- `02-student-registration-pending.png`
- `03-admin-verification-approval.png`
- `04-admin-queue-management.png`
- `05-student-active-queues.png`
- `06-student-live-ticket-position.png`
- `07-student-two-ahead-notification.png`
- `08-staff-queue-dashboard.png`
- `09-staff-skip-noshow-action.png`
- `10-student-rejoin-new-ticket.png`

### Recommended Screen-Recording Sequence
1. Split-screen view showing Student (left), Office Staff (middle), and Administrator (right).
2. Student registration -> Admin approval -> Student login.
3. Student joining active queue -> Live ticket number & position.
4. Staff calling/completing earlier tickets -> Live two-ahead notification appearing on Student screen.
5. Staff marking a student Skipped / No-Show -> Student receiving skipped alert -> Student rejoining with a new ticket at the end of the queue.

---

## 12. Demo Failure and Backup Plan

Once the application is running, handle live demo issues with these safe recovery steps:

| Failure Scenario | Safe Recovery Steps |
| :--- | :--- |
| **Server Startup Failure** | Check terminal output for missing environment variables from [.env.example](../.env.example) or port conflicts (`PORT`); verify dependencies are installed and restart the dev server cleanly. |
| **Database Connection Failure** | Verify local/demo database service is running and `.env.local` connection settings match the demo environment (never switch to a production database as a workaround). |
| **Authentication Failure** | Confirm test account credentials, verify the user's `approval_status` and `role`, clear stale browser cookies/session storage, and sign in again. |
| **Real-Time Connection Problems** | Confirm network/WebSocket connectivity; refresh the page to pull the committed REST snapshot state (per [docs/ARCHITECTURE.md](ARCHITECTURE.md), committed DB state remains authoritative even if live sockets reconnect). |
| **Missing Demo Accounts** | Re-run the isolated development/demo seed script (once implemented) or register a fresh test student and approve it via the pre-seeded demo Admin account. |
| **Network Interruption** | If demonstrating over unstable venue Wi-Fi, run the application and local database entirely on localhost (`http://localhost:3000`) and keep exported architecture diagrams/documentation open as fallback visual aids. |

---

## 13. Demo Limitations

### Verified Current Limitations
- **Application Not Yet Built:** Zero frontend screens, backend APIs, database schemas, authentication flows, real-time channels, or notification services exist in the repository yet.
- **No Seed Data or Media:** No demo database seed script or captured screenshots/videos exist yet.
- **Documentation-Only Walkthrough Today:** At the current repository stage, presentations can cover problem framing, system architecture, API contracts, security controls, and accessibility standards only—not live software execution.

### Planned Features *(Not Available Until Built)*
- Live student registration, ID verification, and admin approval/rejection
- Queue creation, activation/deactivation, and staff assignment
- Atomic ticket generation, live position tracking, and currently serving display
- Real-time synchronization and two-ahead / skipped-turn notifications
- Rejoining active queues with a new ticket at the end of the line

---

## 14. Final Demo Checklist

*All items remain unchecked (`[ ]`) until the application is implemented, seeded in an isolated environment, and verified:*

- [ ] **Application Startup:** Local/demo server starts cleanly with zero runtime or build errors.
- [ ] **Database Connectivity:** Demo database is running with all migrations applied and verified.
- [ ] **Authentication:** Registration, login, and server-side logout work for all demo roles.
- [ ] **Student Verification:** Pending/rejected students are blocked; approved students can join active queues.
- [ ] **Queue Operations:** Ticket issuance, queue ordering, completion, skipping, and rejoining work end-to-end.
- [ ] **Admin Permissions:** Admin approval, queue toggling, and staff assignment work and block non-admins.
- [ ] **Staff Permissions:** Staff can process assigned queues only and cannot access unassigned queues.
- [ ] **Real-Time Updates:** Live position and currently serving changes propagate across windows without manual refresh.
- [ ] **Notifications:** Two-ahead and skipped-turn alerts trigger accurately without duplicates.
- [ ] **Responsive UI:** Student mobile viewport and Staff/Admin desktop views display cleanly without layout breakage.
- [ ] **Demo Account Readiness:** Isolated demo accounts and sample queues are pre-verified immediately before presenting.
- [ ] **Production / Demo Separation:** `.env.local` points strictly to isolated demo/dev infrastructure with zero production data or exposed secrets.
