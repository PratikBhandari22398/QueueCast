# Problem Statement & System Specification

**QueueCast — Smart Campus Queue Management System**

> **Document Status:** QueueCast is currently in its initial specification and documentation phase (with root governance and configuration templates in [README.md](../README.md), [SECURITY.md](../SECURITY.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [DISCLOSURE.md](../DISCLOSURE.md), [AGENTS.md](../AGENTS.md), and [.env.example](../.env.example)). All workflows, requirements, and capabilities described in this document represent **proposed system requirements**—no application features are implemented yet.

---

## 1. Project Information

| Attribute | Details |
| :--- | :--- |
| **Project Name** | QueueCast |
| **Project Category** | Campus Technology / Smart Campus Management |
| **Project Type** | Web-Based Digital Queue Management System |
| **Primary Users** | College Students, College Administrators, Office Staff |

---

## 2. Problem Background

In many college campuses, routine administrative and academic support workflows still rely on physical queues, paper token slips, or manual sign-in registers. Students regularly need in-person assistance from administrative offices and departmental desks for services such as:

- **Examination form submission** and exam-related verifications
- **HOD (Head of Department) office inquiries** and approvals
- **Admission form submission** and enrollment document checks
- **Bonafide certificate requests** and official letter issuances
- **Other administrative services** (such as fee inquiries, scholarship documentation, ID card issues, or registrar requests)

Because these services are typically handled sequentially at physical counters during fixed office hours, students must travel to the office in person simply to hold a spot in line. When demand rises—such as near registration deadlines, examination periods, or semester openings—students often wait in crowded hallways with little clarity on how fast the queue is moving or when their turn will arrive.

---

## 3. Problem Identification

Depending on institutional size, staffing, and office workflows, traditional physical queuing in college administrative offices commonly introduces the following operational challenges (without assuming every institution experiences each issue to the same degree):

1. **Unnecessary physical waiting:** Students must remain physically near an office counter simply to preserve their turn order.
2. **Long and unpredictable queues:** Line lengths fluctuate sharply during peak periods, making it difficult to judge how long service will take.
3. **Lack of real-time queue information:** Students outside the immediate waiting area have no visibility into the currently served number or total active queue size.
4. **Students repeatedly checking their positions:** Without live updates, students frequently walk back to the counter or interrupt staff to ask how many people remain ahead of them.
5. **Wasted academic and productive time:** Standing in physical lines takes time away from classes, labs, coursework, and faculty/staff productivity.
6. **Overcrowding near administrative offices:** Concentrated waiting groups create congestion, noise, and discomfort in corridors and office entrances.
7. **Difficulty managing multiple queues:** Offices handling multiple service counters or separate departmental workflows struggle to coordinate separate physical lines smoothly.
8. **Lack of centralized queue monitoring:** Administrators lack a unified, live view of which campus queues are open, paused, overloaded, or idle.
9. **Inefficient communication between students and office staff:** Verbal announcements and paper lists do not reliably alert students who step away briefly before their turn.
10. **Difficulty handling missed turns and skipped students:** Without structured digital state tracking, handling absent students and re-entry order often causes confusion or disputes at the counter.

---

## 4. Stakeholder Analysis

### Students

- **Uncertainty about waiting time:** Students cannot easily estimate when they will be served before arriving at an office.
- **Repeated physical visits:** Students often visit an office multiple times just to check whether a line has shortened.
- **Difficulty planning their schedules:** Unpredictable waits make it hard to fit administrative tasks between lectures, labs, and exams.
- **Missing their turn:** Stepping away briefly to attend a class or errand can result in missing a verbal call at the counter.
- **Lack of queue transparency:** Paper registers or unnumbered lines offer poor visibility into fairness and turn ordering.

### Administrators

- **Difficulty managing multiple queues:** Coordinating separate queues across admissions, examination cells, departments, and general offices manually is error-prone.
- **Manual queue monitoring:** Administrators must physically check offices or rely on informal updates to understand service bottlenecks.
- **Limited visibility into queue activity:** Without structured queue state records, it is difficult to track active queue volume and operational status across offices.
- **Difficulty controlling queue availability:** Opening, closing, or pausing intake cleanly during lunch breaks, capacity limits, or end-of-day cutoffs is difficult with physical lines.

### Office Staff

- **Difficulty identifying the next eligible student:** Manual lists or crowding make it harder to confirm who is legitimately next in sequence.
- **Manual tracking of completed requests:** Logging served vs. pending requests on paper adds administrative overhead during busy hours.
- **Handling skipped students:** Staff lack a clean, auditable workflow to mark no-shows and move smoothly to the next waiting student without disputes.
- **Managing interruptions and overcrowding:** Staff frequently lose service time answering "whose turn is next?" inquiries and managing crowded counters.

---

## 5. Proposed Solution

**QueueCast** is proposed as a centralized, web-based digital queue management platform tailored to college campuses.

Instead of standing physically outside administrative offices, verified students can view active campus queues from any internet-connected device, join an eligible queue digitally, receive a unique server-generated ticket, and monitor both the **currently serving number** and their **live queue position** in real time. When only **two students remain ahead**, QueueCast notifies the waiting student so they can arrive at the office right before their turn.

For **Office Staff**, QueueCast provides a dedicated queue management dashboard to view eligible waiting tickets for their assigned queues, call the next student in order, mark requests as **completed** or **skipped / no-show**, and keep queue progress synchronized automatically. For **Administrators**, QueueCast provides centralized control over student registration verification/approval, staff queue assignments, and queue creation, activation, and deactivation.

---

## 6. Complete Proposed Workflow

The target end-to-end operational workflow for QueueCast is defined below *(proposed; not yet implemented)*:

1. **Student registration:** A student registers on QueueCast using valid personal and campus contact details.
2. **Student ID submission:** During registration, the student submits their campus identification information for verification.
3. **Administrator verification:** An Administrator reviews the pending registration and verifies the submitted student details.
4. **Approval or rejection:** The Administrator either **approves** or **rejects** the student account (`pending` and `rejected` accounts remain blocked from joining queues).
5. **Access to available queues:** Once approved, the student signs in and views available campus queues and their active/inactive status.
6. **Queue activation by administrator:** An Administrator creates, configures, and activates relevant campus queues (and can deactivate queues when an office closes or reaches capacity).
7. **Student joins an active queue:** An approved student selects an active queue and submits a join request (subject to duplicate-active-ticket prevention).
8. **Unique ticket number generation:** Trusted backend logic atomically generates a unique ticket identifier and assigns the student's position in queue order.
9. **Real-time queue position tracking:** The student tracks their live position and the queue's currently serving number in real time without refreshing manually.
10. **Staff processes students in order:** Assigned Office Staff use the staff dashboard to call the next eligible waiting student in strict queue order.
11. **Two-ahead notification:** When **two students remain ahead** of a waiting student, QueueCast sends a turn notification based on committed queue state so the student can proceed to the office.
12. **Staff marks request completed or skipped:** After calling the ticket, Office Staff mark the ticket either **Completed** (once served) or **Skipped / No-Show** (if the student is absent).
13. **Skipped student receives a notification:** If marked as skipped/no-show, the affected student receives an accurate status update reflecting that their turn was missed.
14. **Rejoining at the end of the queue:** If the skipped student still needs service, they must rejoin an active queue to obtain a **new ticket** placed at the end of the active queue (never restoring the prior skipped position).

---

## 7. Project Objectives

QueueCast is designed to achieve the following practical objectives:

- **Reduce unnecessary physical waiting:** Allow students to wait remotely until their turn approaches.
- **Improve transparency:** Give students and staff a single, accurate view of active queues, currently serving numbers, and turn order.
- **Provide real-time queue information:** Synchronize queue changes immediately across student and staff interfaces.
- **Improve administrative efficiency:** Replace manual paper token handling with structured digital state transitions.
- **Reduce overcrowding:** Minimize corridor congestion around administrative counters during peak campus periods.
- **Simplify queue management:** Enable administrators to open, close, and assign multiple campus queues from one control panel.
- **Improve communication:** Alert students automatically when two students remain ahead and when a ticket is skipped or completed.
- **Provide a better campus experience:** Help students manage academic schedules more predictably while helping staff focus on service delivery.

---

## 8. Project Scope

### Included (Initial Planned Scope)

The initial QueueCast release is scoped to deliver the core digital queuing and governance workflow:

- **Student registration** with required campus details and ID information
- **Student verification** with Administrator review (approve / reject)
- **Role-based access control** across `Student`, `Office Staff` (assigned queues), and `Administrator`
- **Multiple campus queues** supporting distinct administrative offices/services
- **Queue activation and deactivation** controlled by Administrators
- **Unique ticket generation** via trusted, concurrency-safe backend logic
- **Live queue position tracking** and currently serving number visibility
- **Staff queue management dashboard** for calling, completing, and skipping tickets
- **Real-time queue updates** synchronized with committed backend state
- **Notifications** when two students remain ahead (and on missed-turn status changes)
- **Completed and skipped ticket management** enforcing valid state transitions
- **Rejoining queues** by issuing a new ticket placed at the end of the active queue

### Future Enhancements *(Out of Initial Scope — Not Implemented)*

The following capabilities are potential future extensions and are **not** part of the initial scope or current implementation:

- Estimated waiting time predictions derived from historical service duration data
- QR-code-based physical desk check-in or counter display pairing
- Advanced administrative analytics and historical throughput reporting
- Multi-campus or multi-institution tenant support
- Integration with external college ERP or student information systems (SIS)
- Multi-channel notification preferences (e.g., SMS or native mobile push beyond web notifications)

---

## 9. Functional Requirements

All functional requirements below are **proposed specifications** to be implemented and verified through trusted backend logic and automated tests.

| ID | Requirement | Description |
| :--- | :--- | :--- |
| **FR-01** | **Student Registration** | The system shall allow students to register with required personal details, college email address, credentials, and student ID information, placing new accounts in a `pending` state. |
| **FR-02** | **Student Verification** | The system shall allow Administrators to review pending student registrations, inspect submitted verification details, and either `approve` or `reject` accounts, blocking unapproved/rejected accounts from queue access on the server. |
| **FR-03** | **Role-Based Access** | The system shall enforce server-side Role-Based Access Control across `Student` (own profile/tickets), `Office Staff` (assigned queues only), and `Administrator` (system/user/queue management). |
| **FR-04** | **Queue Listing** | The system shall display campus queues to authenticated users, clearly distinguishing `active` and `inactive` queues and showing non-sensitive live status (such as currently serving number). |
| **FR-05** | **Queue Management** | The system shall allow Administrators to create and configure campus queues, activate or deactivate queues, and assign Office Staff to specific queues. |
| **FR-06** | **Queue Joining** | The system shall allow only authenticated, `approved` students to join `active` queues, rejecting requests for inactive queues or duplicate active tickets for the same student and queue. |
| **FR-07** | **Unique Ticket Generation** | Upon a valid join request, trusted backend logic shall atomically generate a unique ticket identifier and assign deterministic queue ordering without accepting client-supplied ticket numbers or positions. |
| **FR-08** | **Queue Position Tracking** | The system shall calculate and display a student's live queue position (number of waiting students ahead) and the queue's currently serving ticket number without exposing other students' PII. |
| **FR-09** | **Queue Processing** | The system shall allow Office Staff assigned to a queue (and authorized Administrators where permitted) to call the next eligible waiting student in order and mark the active ticket as `completed`. |
| **FR-10** | **Real-Time Updates** | The system shall propagate committed queue state changes (currently serving number, waiting count, ticket status, queue active state) to authorized connected clients in real time. |
| **FR-11** | **Notifications** | The system shall notify a waiting student when **two students remain ahead** of their ticket based on committed queue state, preventing duplicate alerts for the same threshold event. |
| **FR-12** | **Skipped Ticket Management** | The system shall allow assigned Office Staff to mark an absent called student as `skipped` / no-show, advance the queue cleanly, and notify the affected student of the status update. |
| **FR-13** | **Queue Rejoining** | The system shall allow a student whose previous ticket was `skipped` (or completed) to join an active queue again, generating a **new ticket** placed at the end of the active queue. |

---

## 10. Non-Functional Requirements

Because implementation and infrastructure benchmarking have not begun yet, qualitative requirements are defined below without fabricating unverified numerical performance SLAs:

- **Security:** Enforce server-side authentication, RBAC, input validation, parameterized database access, protection against IDOR/XSS/CSRF/SQLi, and strict protection of student PII and credentials as specified in [SECURITY.md](../SECURITY.md).
- **Performance:** Design queries and real-time subscriptions to avoid N+1 query patterns, paginate large administrative lists, and keep frontend bundles and network payloads lightweight.
- **Scalability:** Support concurrent queue joins, staff counter updates, and simultaneous client subscriptions across multiple campus queues without lock contention bottlenecks or duplicate ticket races.
- **Reliability:** Execute critical queue state transitions inside atomic database transactions so concurrent operations preserve deterministic ordering and consistent ticket states.
- **Accessibility:** Build semantic HTML interfaces supporting keyboard navigation, visible focus states, screen-reader-friendly live status updates, proper form labels, and accessible color contrast.
- **Maintainability:** Follow modular, feature-oriented separation of concerns (UI, business logic, services, API handlers, validation schemas, database migrations, and tests) in accordance with [AGENTS.md](../AGENTS.md).
- **Usability:** Provide clear, role-appropriate navigation and complete UI states (loading, empty, error, disabled, and confirmation feedback) so students and staff can complete actions with minimal training.
- **Data Privacy:** Apply data minimization so public queue displays and cross-student feeds never expose student names, emails, IDs, or private ticket histories.
- **Responsive Design:** Deliver a mobile-first responsive web interface usable across smartphones, tablets, laptops, and desktop displays.

---

## 11. Success Criteria

QueueCast's implementation will be evaluated against the following verifiable functional and security criteria during automated and manual testing *(none are claimed as achieved until tested against implemented code)*:

1. **Successful student verification:** Pending and rejected student accounts are blocked on the server from joining queues; approved students gain access immediately after approval.
2. **Correct queue ordering:** Tickets generated for a queue are ordered deterministically without gaps, inversions, or client-supplied overrides.
3. **Prevention of duplicate active tickets:** Concurrent or repeated join attempts by the same student on the same active queue cannot produce multiple active tickets.
4. **Accurate waiting position:** A student's displayed position and "students ahead" count match committed database state across joins, completions, and skips.
5. **Correct next-student processing:** Assigned staff consistently advance to the next eligible waiting student, and completed tickets never return to the active waiting list.
6. **Reliable real-time updates:** Connected student and staff views reflect committed queue transitions accurately without requiring manual page reloads.
7. **Correct notification triggering:** Two-ahead notifications trigger accurately when two waiting students remain ahead, without duplicate firing for the same event or leaking another student's PII.
8. **Correct skipped-ticket handling:** Skipped/no-show students receive updated status notifications and, upon rejoining, receive a new ticket placed at the end of the queue.
9. **Secure role-based access:** Automated authorization tests confirm Students cannot access staff/admin actions, Office Staff cannot process unassigned queues, and unauthenticated callers are denied access.

---

## 12. Assumptions and Constraints

### Assumptions *(Unverified Operational Conditions)*

- **Device & connectivity access:** Students have access to a smartphone, tablet, or computer with a modern web browser and campus/mobile internet connectivity.
- **Staff dashboard adoption:** Assigned Office Staff actively operate the QueueCast staff dashboard during counter hours and update ticket statuses promptly (calling, completing, skipping).
- **Administrative oversight:** Designated College Administrators are available to review pending student registrations and configure/activate queues.
- **Notification channel availability:** Timely delivery of two-ahead and skipped-turn alerts depends on the availability and user permission settings of the configured notification channel (e.g., in-app real-time alerts, browser/email notifications once selected).

### Constraints & Current Project Boundaries

- **No implemented application yet:** QueueCast is currently at the documentation stage; no backend, frontend, database, or notification service exists on disk yet.
- **Queue accuracy depends on staff state updates:** Digital queue progress reflects real-world counter progress only as accurately as staff record completions and skips in the dashboard.
- **Strict privacy & security compliance:** Student identity data cannot be exposed on public screens or client bundles, constraining what data can be broadcast unauthenticated.

---

## 13. Expected Impact

Assuming successful implementation, adoption by office staff, and institutional deployment, QueueCast is expected to deliver the following practical benefits *(presented as intended outcomes rather than measured results)*:

- **For Students:** Greater predictability around administrative visits, reduced time spent physically waiting in corridors, and clearer communication before their turn arrives.
- **For College Administrators:** Centralized oversight of queue availability, structured onboarding verification for student accounts, and clearer operational control during peak campus periods.
- **For Office Staff:** Cleaner counter workflows, fewer repetitive status inquiries, deterministic next-student ordering, and a structured process for handling no-shows.
- **For Overall Campus Operations:** Reduced physical congestion near administrative offices and a more organized, transparent campus service experience.

---

## 14. Conclusion

Physical queues in college administrative offices create avoidable waiting, corridor congestion, and communication gaps for students, office staff, and administrators alike. By replacing informal physical lines with verified digital check-in, concurrency-safe ticket issuance, real-time queue visibility, two-ahead turn alerts, and role-based staff/admin controls, **QueueCast** establishes a clear architectural and functional foundation for modernizing campus queue management.

This problem statement defines the baseline scope, functional and non-functional requirements, and verifiable success criteria that will guide QueueCast's implementation, security controls, and testing as development proceeds.
