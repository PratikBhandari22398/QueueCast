# Ethics, Privacy & Safety Standards

**QueueCast — Smart Campus Queue Management System**

> **Implementation & Compliance Status:** An inspection of the QueueCast repository confirms that **no application code, authentication system, database schema, queue engine, or notification pipeline exists yet** (documentation and `.env.example` baseline only).
>
> Accordingly, **zero runtime privacy, fairness, or audit safeguards are currently implemented in code**, and **QueueCast makes no legal or regulatory compliance claims at this stage**. All safeguards in this document are **Planned / Recommended Requirements**—and retention periods or institutional governance rules are explicitly marked where **institutional and legal approval is required** prior to production launch.

---

## 1. Introduction

### Purpose
This document defines the ethical principles, student privacy protections, fairness rules, accountability expectations, and safety/incident response standards governing **QueueCast**.

### Responsibility Toward Students and Campus Staff
QueueCast sits between students seeking essential campus services (admissions, examinations, certificates, departmental inquiries) and the administrative staff who deliver them. Because participation in campus queues involves identity verification, personal records, and fair access to limited counter time, QueueCast carries a duty to:
- Protect student personal data from unnecessary collection, exposure, or misuse.
- Guarantee transparent, deterministic, and unbiased turn ordering.
- Prevent misuse of administrative or staff privileges.
- Ensure equitable access across devices and disabilities.

### Scope
Applies to all technical design, implementation, data handling, administrative review, counter operations, and incident response across QueueCast.

---

## 2. Student Privacy and Data Protection

*(Status: **Planned / Recommended Requirements** — not yet implemented in code).*

- **Student ID Information:** Collect campus student ID numbers (and verification documents only if explicitly required) strictly to confirm student eligibility. Restrict visibility to the owning student, Administrators reviewing registrations, and assigned Office Staff verifying a student at the counter where operationally necessary.
- **Names & Contact Information:** Collect only required identifiers (such as full name and institutional college email). Never display student names, emails, or student IDs on public queue boards, shared real-time topics, or unauthenticated endpoints.
- **Account Credentials:** Passwords must be hashed using strong adaptive hashing (or managed by a vetted auth provider), never stored in plaintext, never logged, and never shared with staff or administrators.
- **Queue Participation Records:** Treat records of which office queues a student joined, when they were served, or whether they were marked no-show as private student activity—never visible to other students.
- **Data Minimization:** Collect only fields strictly required for identity verification, queue execution, and turn notifications. Avoid collecting sensitive demographic, academic-grade, or financial fields unrelated to queue operations.
- **Purpose Limitation:** Use student registration and queue data solely for campus queue verification, service delivery, authorized operational monitoring, and security auditing—never for unrelated profiling, marketing, or third-party sharing.
- **Secure Storage and Transmission:** Enforce HTTPS/TLS in transit and host-level encryption at rest ([SECURITY.md](../SECURITY.md)).
- **Restricted Access:** Enforce server-side RBAC and least-privilege database access controls (including Row Level Security if PostgreSQL/Supabase is used).
- **Data Retention and Deletion:** Retain student and ticket records only for approved institutional periods (see [Section 10](#10-data-retention-and-deletion)) and provide secure deletion/anonymization workflows once approved.
- **Protection Against Unauthorized Disclosure:** Prevent IDOR access, sanitize error responses, exclude private dashboards from search indexing (`noindex`), and redact PII from server logs.

---

## 3. Consent and Transparency

*(Status: **Planned / Recommended Requirements**).*

- **What Information Students Provide:** During registration, students should be clearly informed of every required field (name, college email, student ID number, password) and any optional fields.
- **Why Information Is Collected:** Registration UI must explain plainly in student-friendly language why details are needed (verifying campus eligibility, preventing duplicate queue abuse, and delivering turn alerts).
- **How Queue Information Is Used:** Clearly explain that ticket numbers and queue status updates are visible to assigned counter staff and administrators to process requests and audit fairness, while other students see only anonymized queue counts and currently serving ticket codes.
- **What Students Should Know Before Joining a Queue:** Before clicking **Join Queue**, students should see:
  - Which office/service the queue belongs to and whether it is `Active`.
  - Current queue load (waiting count / currently serving number).
  - That arriving promptly after the two-ahead alert prevents missing a turn, and that a **Skipped / No-Show** turn requires rejoining with a new ticket at the end of the queue.
- **Understanding Queue Status:** Present unambiguous plain-language statuses (`Pending Verification`, `Approved`, `Rejected`, `Waiting`, `Called`, `Completed`, `Skipped / No-Show`) rather than opaque codes.
- **Handling Privacy Questions and Complaints:** Publish an institutional privacy/support contact *(to be assigned by the deploying institution)* and establish a clear process for students to request corrections, ask about rejected verifications, or report privacy concerns.

---

## 4. Fair Queue Management

*(Status: **Planned Requirements** — enforced by trusted backend logic in [docs/ARCHITECTURE.md](ARCHITECTURE.md)).*

QueueCast's operational integrity depends on strict fairness across all students:

- **First-Come, First-Served (FIFO) Default:** Waiting tickets are ordered strictly by server-assigned `sequence_number` at join time.
- **Transparent Queue Numbering:** Issue sequential, predictable, server-generated ticket codes so students and staff can verify turn order against the currently serving number.
- **No Unauthorized Ticket Manipulation:** Clients cannot supply ticket numbers, reorder waiting entries, or create duplicate active tickets in the same queue.
- **Consistent Handling of Simultaneous Requests:** Database transactions and row-level locking serialize concurrent join requests cleanly so requests are ordered atomically without ties or collisions.
- **No Unfair Priority Changes:** Staff and administrators must not arbitrarily jump friends or favored students ahead of waiting students.
- **Auditable Administrative Actions:** Any queue configuration change, activation/deactivation, approval/rejection, or exceptional administrative intervention must be logged with actor ID, timestamp, and reason.
- **Clear Communication of Queue Rules:** Publish office queue rules (joining limits, no-show policy, office cutoff times) visibly inside the student queue view.

### Future Priority or Accessibility Accommodations *(If Introduced Later)*

If an institution later introduces priority lanes (for example, disability accommodations, medical emergencies, or scheduled appointments), those rules **must**:
1. Be formally approved by campus leadership and documented visibly to students.
2. Operate through explicit, server-enforced queue categories or documented reason codes—**never** arbitrary unlogged manual overrides.
3. Be recorded in the audit log for institutional review.

---

## 5. Skipped and No-Show Handling

*(Status: **Planned Workflow**).*

- **When a Student Misses Their Turn:** If a student's ticket is `called` at the counter and the student does not appear within the office's defined grace window *(to be set by institutional policy)*, assigned Office Staff may mark the ticket as **Skipped / No-Show**.
- **How Staff Record Skipped / No-Show:** Staff select the active `called` ticket in their assigned queue dashboard and confirm the `Skipped / No-Show` transition (requiring an explicit confirmation step to reduce accidental clicks).
- **Student Explanation & Notification:** QueueCast sends a clear status update notifying the student that their ticket was marked **Skipped / No-Show**, explaining why the queue advanced and how to rejoin if service is still needed.
- **How Rejoining Works:** Skipped tickets remain in terminal `skipped` status. The student clicks **Rejoin Queue** on an `active` queue to receive a **newly generated ticket**.
- **Why Rejoining Places the Ticket at the End:** Restoring a skipped ticket ahead of other waiting students would unfairly delay students who arrived on time and encourage premature joining before actually reaching campus. Issuing a new ticket at the end of the active queue protects fairness for everyone waiting.
- **Preventing Unfair Staff Use:**
  - Record timestamp and `staff_id` on every `skipped` transition in audit logs.
  - Require a brief wait/grace policy before marking no-show *(institutional operational standard)*.
  - Monitor abnormal skip rates per staff/queue so potential abuse or hasty skipping can be reviewed by Administrators.
- **Reviewing Disputes:** If a student believes they were skipped in error (e.g., while standing at the counter or due to a system issue), Administrators can inspect the ticket's `called_at` and `skipped_at` timestamps in audit logs and address the complaint per campus office policy.

---

## 6. Admin and Staff Accountability

*(Status: **Planned Governance & Audit Controls**).*

- **Role-Based Permissions & Least Privilege:**
  - `Office Staff` can view and process **only** queues explicitly assigned to them.
  - `Administrator` manages registrations, queues, and assignments—without exposing raw password hashes or bypassing audit trails.
- **Authorized Queue Operations:** All ticket calls, completions, skips, and queue toggles execute through authenticated server endpoints verifying role and assignment.
- **Student Verification Responsibilities:** Administrators reviewing `pending` registrations must verify student IDs accurately and consistently against institutional records, recording clear rejection reasons (e.g., mismatched student ID or invalid college email) without discriminatory bias.
- **Audit Logging *(Planned)*:** Log security and governance events (`approve_student`, `reject_student`, `assign_staff`, `activate_queue`, `deactivate_queue`, `call_next`, `complete_ticket`, `skip_ticket`) with actor ID, target ID, action, and timestamp—without sensitive PII or credentials.
- **Misuse of Administrative Privileges:** Institutional policy must prohibit staff or admins from sharing accounts, approving unauthorized/fake accounts, artificially inflating/deactivating queues without cause, or looking up student records outside official duties.
- **Accountability for Manual Changes & Complaints:** Any exceptional administrative change (such as emergency queue closure) must be traceable to an individual admin account, and campuses should maintain an escalation channel for student fairness or staff-conduct complaints.

---

## 7. Notification Ethics

*(Status: **Planned Requirements** — no notification delivery system exists yet).*

- **Relevant and Timely Alerts:** Send notifications strictly for meaningful queue milestones—primarily when **two waiting students remain ahead** (`two_ahead`), when called, or when marked `skipped` / no-show.
- **Clear Notification Wording:** Use concise, respectful, action-oriented wording (e.g., `"2 students remain ahead of your ticket BON-014 for Bonafide Certificate Desk. Please proceed toward the office."`).
- **Avoiding Unnecessary Repeated Alerts:** Enforce database deduplication (unique constraint on `(ticket_id, type)`) so students are never spammed with duplicate two-ahead alerts during rapid queue updates.
- **Respecting Notification Preferences *(Where Supported)*:** If optional external channels (email/push) are added later, allow users to opt in or manage channel preferences while keeping essential in-app queue status visible.
- **Zero Sensitive Student Data in Notifications:** Notification payloads and lock-screen previews must **never** include student ID numbers, college emails, or another student's name/ticket details.
- **Accessible Alternatives:** Deliver persistent visual text banners and polite ARIA live announcements in-app so users who miss audio or visual-only cues receive equivalent notice ([docs/ACCESSIBILITY.md](ACCESSIBILITY.md)).

---

## 8. Accessibility and Inclusion

*(Aligned with [docs/ACCESSIBILITY.md](ACCESSIBILITY.md) — **Not Yet Implemented**).*

- **Accessible Queue Information:** Present live ticket numbers, waiting counts, and queue statuses using semantic HTML and non-interruptive `aria-live` milestone updates.
- **Screen Reader & Keyboard Support:** Ensure registration, queue joining, staff counter actions, and admin reviews are fully operable via keyboard and screen readers.
- **Color-Independent Indicators:** Never rely on red/green/amber colors alone; always pair colors with explicit text badges (`Active`, `Inactive`, `Waiting`, `Called`, `Completed`, `Skipped`).
- **Mobile Usability & Clear Language:** Prioritize mobile-first, low-bandwidth-friendly layouts using plain English so students on budget devices or older campus connections are not excluded.
- **Inclusive Design:** Provide offline/non-smartphone fallback guidance at physical campus offices (e.g., assisted desk check-in by office staff if an institution adopts a hybrid counter policy) so students without personal devices are not excluded from campus services.

---

## 9. Security and Misuse Prevention

*(Detailed technical controls are defined in [SECURITY.md](../SECURITY.md) — **Not Yet Implemented in Code**).*

- **Unauthorized Queue Joining:** Block unauthenticated, `pending`, and `rejected` accounts on the server from joining queues.
- **Fake Student Accounts & Student ID Misuse:** Enforce college email validation, uniqueness constraints on student IDs/emails, and mandatory Administrator verification before queue access.
- **Queue Number Manipulation:** Generate ticket codes and sequence numbers solely inside trusted server database transactions.
- **Unauthorized Admin/Staff Access:** Enforce server-side RBAC and queue-assignment checks; enforce database RLS if Supabase/PostgreSQL is used.
- **Automated Abuse & Excessive Requests:** Apply server-side rate limiting on registration, login, and ticket join/rejoin endpoints to stop bots or flooding.
- **Session Security & Database Permissions:** Protect session cookies/tokens (`HttpOnly`, `Secure`, `SameSite`), invalidate sessions on server logout, and keep database/service-role credentials strictly server-side.
- **Incident Reporting:** Maintain the private vulnerability disclosure channel in [SECURITY.md](../SECURITY.md).

---

## 10. Data Retention and Deletion

> **Institutional Approval Required:** QueueCast does **not** invent statutory or legal retention durations. Every retention window below is a **recommended operational starting point requiring formal review and approval by the deploying college's legal, registrar, and IT governance teams**.

| Data Category | Recommended Handling & Retention Principle *(Requires Institutional Approval)* |
| :--- | :--- |
| **Student Account Data** | Retain while the student remains active at the institution; delete or anonymize upon verified graduation, withdrawal, or account deletion request per institutional policy. |
| **Verification Records** | Retain approval/rejection audit metadata as required for institutional accountability; purge uploaded ID documents (if uploads are used) promptly after verification or within an institution-approved retention window. |
| **Completed Queue Tickets** | Anonymize or purge student identifiers after an institution-approved operational reporting period, retaining only aggregate counts if needed. |
| **Skipped / No-Show Records** | Retain only as long as operationally needed for short-term dispute review and abuse prevention, then purge or anonymize per approved policy. |
| **Audit Logs** | Retain security and admin-action logs for an institution-approved security audit window with strict access restrictions and zero secret/password data. |
| **Backups** | Configure automatic backup expiration/rotation windows aligned with the institution's disaster recovery and privacy deletion policies. |

---

## 11. Risks and Mitigation

*(All technical prevention/detection controls below are **Planned / Recommended** and not yet implemented in code).*

| Risk | Potential Impact | Prevention *(Planned)* | Detection *(Planned)* | Response |
| :--- | :--- | :--- | :--- | :--- |
| **Student Privacy Leak** | Exposure of student names, emails, IDs, or private queue history (IDOR, log leak, public feed). | Server-side RBAC, DB RLS, data minimization, PII-free logs, private storage buckets. | Automated security/IDOR tests, log audits, error/access anomaly monitoring. | Revoke exposed tokens/URLs, patch authorization gap, notify institutional privacy lead, audit access logs. |
| **Queue Manipulation / Duplicate Tickets** | Students jumping the line or holding multiple active slots, undermining campus trust. | Atomic DB transactions, row locking, partial unique index on active tickets, rate limiting. | Concurrency tests, database constraint logs, duplicate-attempt rate monitoring. | Invalidate illegitimate duplicate tickets via admin audit, patch race/validation bug, deploy fix. |
| **Unfair Skipping by Staff** | Eligible students wrongly lose their place and must wait again from the end. | Explicit UI confirmation, institutional grace-window policy, audit logging with `staff_id` & timestamps. | Monitoring unusually high skip ratios, student dispute reports. | Admin reviews ticket timestamps/audit logs, remedies per campus office policy, retrains/adjusts staff access if abused. |
| **Incorrect or Missing Notifications** | Students miss their turn due to missing two-ahead alerts or receive confusing false alerts. | Trigger strictly from committed DB state; unique `(ticket_id, type)` deduplication; accessible UI banners. | Integration tests on threshold logic; monitoring notification dispatch failures. | Fall back to live position display on dashboard, log/fix trigger defect, inspect affected queues. |
| **Unauthorized Access to Admin / Staff Tools** | Unapproved students, external users, or unassigned staff altering queues or approving accounts. | Strong auth, server-side RBAC, queue-assignment scoping, `401`/`403` fail-closed design. | Monitoring `401`/`403` bursts, failed logins, and audit logs of role/approval changes. | Lock compromised account, rotate secrets/sessions, audit and revert unauthorized changes, patch vulnerability. |
| **Service Outage During Peak Hours** | Campus offices cannot process digital queues during registration or exam deadlines. | Connection pooling, indexed queries, real-time reconnect fallback to REST, staged load testing. | Health check alerts, DB/error rate monitoring. | Execute rollback/recovery per [docs/DEPLOYMENT.md](DEPLOYMENT.md); offices switch temporarily to manual fallback counter protocol until restored. |

---

## 12. Incident Response

*(Status: **Recommended Operational Procedure** — institutional contacts and escalation owners must be assigned before production launch).*

1. **Report:** Contributors, staff, or students report suspected security, privacy, or fairness incidents privately through the designated institutional/security contact in [SECURITY.md](../SECURITY.md).
2. **Initial Containment:** Limit ongoing exposure immediately (disable compromised accounts/sessions, pause affected queues if data integrity is at risk, revoke exposed keys/tokens).
3. **Investigation:** Preserve relevant audit logs (without altering evidence), identify root cause, affected endpoints/tables, and timeline.
4. **Impact Assessment:** Determine whether student PII, authentication credentials, or live queue fairness were affected, and identify affected user accounts.
5. **Responsible Escalation:** Notify project maintainers, campus IT security, and institutional privacy/administrative leadership per college policy.
6. **Recovery:** Apply verified security/code patches, restore clean data if needed ([docs/DEPLOYMENT.md](DEPLOYMENT.md)), rotate secrets, and re-verify tests before resuming operations.
7. **Documentation & Follow-Up:** Record a post-incident summary documenting root cause, corrective actions, and preventive controls added.

---

## 13. Limitations and Future Improvements

### Existing Verified Safeguards
- **Documentation & Governance Baseline Only:** Clear ethical, security, accessibility, and engineering rules are established across [SECURITY.md](../SECURITY.md), [AGENTS.md](../AGENTS.md), [docs/ACCESSIBILITY.md](ACCESSIBILITY.md), and this document.
- **Zero Runtime Safeguards Implemented Yet:** No authentication, RBAC, database constraints/RLS, audit logs, or rate limits exist in executable code yet.

### Current Limitations
- Technical enforcement of privacy, fairness, and accessibility depends on future backend, database, and UI implementation.
- Retention windows, no-show grace periods, dispute-resolution owners, and institutional privacy contacts require campus governance approval.

### Recommended Ethical Safeguards *(Prior to Launch)*
- Implement full server-side RBAC, transactional queue integrity, and audit logging before any campus pilot.
- Complete institutional privacy/legal review of student data fields and retention schedules.
- Conduct accessibility and usability testing with diverse student/staff participants before full rollout.

### Future Improvements *(Post-MVP)*
- User-configurable notification channel preferences (where multiple channels are supported).
- Automated anonymization/retention cleanup jobs approved by institutional policy.
- Formal accessibility/accommodations priority ruleset if requested by campus administration.

---

## 14. Responsible Use Checklist

*All items remain unchecked (`[ ]`) until implemented, reviewed with institutional stakeholders, and verified before launch:*

### For Developers
- [ ] Collect only minimal student fields required for verification and queue operations.
- [ ] Enforce authentication, approval checks, RBAC, and queue ownership on the server (and DB/RLS where applicable).
- [ ] Ensure ticket generation, ordering, skipping, and rejoining execute safely inside atomic backend transactions.
- [ ] Keep student PII out of public displays, cross-student feeds, notifications, and application logs.
- [ ] Verify WCAG 2.2 Level AA accessibility requirements ([docs/ACCESSIBILITY.md](ACCESSIBILITY.md)).

### For Administrators
- [ ] Verify student registrations accurately and consistently using institutional criteria.
- [ ] Assign Office Staff strictly to the queues they are authorized to operate.
- [ ] Obtain institutional/legal approval for student data retention windows, no-show grace periods, and privacy contact details.
- [ ] Review audit logs and student fairness/privacy complaints promptly and transparently.

### For Office Staff
- [ ] Access and process only assigned campus queues using individual authenticated accounts (never share credentials).
- [ ] Follow the institution's grace-window policy before marking a called student as **Skipped / No-Show**.
- [ ] Never manually bypass queue order or misuse student contact/ID details outside official counter duties.
- [ ] Report suspected unauthorized access, technical errors, or data exposure immediately.
