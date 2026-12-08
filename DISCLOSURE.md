# Third-Party, Dependency & Transparency Disclosure

**QueueCast — Smart Campus Queue Management System**

> **Repository Status:** As of this document's creation, the QueueCast repository contains documentation files only ([README.md](README.md), [SECURITY.md](SECURITY.md), [CONTRIBUTING.md](CONTRIBUTING.md), and `DISCLOSURE.md`). No application source code, package manifests, lockfiles, asset directories, external service configurations, or `LICENSE` file exist in the repository yet.

---

## 1. Project Transparency

This document provides a transparent record of the third-party software, open-source dependencies, external services, data-processing considerations, licensing status, and AI-assisted development tools associated with **QueueCast**.

QueueCast aims to maintain clear, verifiable transparency regarding every third-party component, dependency, external service, and development tool used to build and operate the system. All entries in this document are synchronized strictly with verified repository files—no unverified technologies, services, or licenses are claimed as active.

---

## 2. Third-Party Technologies

*Inspection Result: **None configured yet.***

An inspection of the project root confirms that no frontend, backend, database, testing, build, or deployment configuration files exist yet. Accordingly, **no third-party technologies are currently installed or configured in the repository**.

Once technologies are selected and added to the codebase, each verified technology across the following categories will be documented here with its **Name**, **Purpose**, **Version**, **Official Website**, and **Applicable License**:

- **Frontend Framework:** *(None configured yet)*
- **Backend / API Framework:** *(None configured yet)*
- **Database Service:** *(None configured yet)*
- **Authentication Provider:** *(None configured yet)*
- **Real-Time Communication Service:** *(None configured yet)*
- **Notification Provider:** *(None configured yet)*
- **UI Component Library:** *(None configured yet)*
- **Testing Framework:** *(None configured yet)*
- **Build Tools:** *(None configured yet)*
- **Deployment Platform:** *(None configured yet)*

### Technology Entry Template (For Future Updates)

| Category | Name | Purpose | Version | Official Website | Applicable License |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *(Example category)* | *(Pending)* | *(Pending)* | *(From manifest/lockfile)* | *(Verified official URL)* | *(Verified SPDX / license)* |

---

## 3. Open-Source Dependencies

QueueCast is expected to rely on open-source packages and libraries once application development begins.

*Inspection Result: **No package manager configuration or dependency manifest (such as a `package.json`, lockfile, or equivalent manifest) currently exists in the repository.***

Once a package manager and dependency manifest are initialized, contributors must follow and document the concrete commands for this lifecycle:

- **Identifying Dependencies:** Track direct and transitive dependencies strictly through the repository's committed dependency manifest and lockfile rather than undocumented global installs.
- **Reviewing Licenses:** Inspect the verified license of every new dependency (and its transitive tree) before adoption to confirm compatibility with the project's chosen license and institutional requirements.
- **Monitoring Security Vulnerabilities:** Run the package manager's vulnerability audit command and/or automated dependency scanning regularly and prior to releases.
- **Updating Outdated Packages:** Review changelogs and security advisories, update packages intentionally via pull requests, and re-run the full test suite after upgrades.
- **Removing Unnecessary Dependencies:** Periodically audit the manifest to remove unused, redundant, or unmaintained packages to reduce attack surface and bundle overhead.

---

## 4. External APIs and Services

*Inspection Result: **None integrated.***

QueueCast currently has **zero external APIs or third-party cloud services integrated** in the repository.

When any external API or managed service (such as authentication, managed database, email/SMS/push notifications, error monitoring, or file storage) is verified and integrated, this section must document:

- **Service Name**
- **Purpose** (what role it serves in QueueCast)
- **Data Exchanged** (exact fields sent to and received from the service)
- **Authentication Requirements** (API keys, OAuth, service tokens, server-only vs. client access)
- **Relevant Privacy Considerations** (PII exposure, encryption, retention, regional processing)
- **External Service Limitations** (rate limits, quotas, SLA boundaries, single points of failure)

---

## 5. AI-Assisted Development Disclosure

QueueCast is developed with the assistance of AI coding tools, including **Google Antigravity** (used during initial project documentation and available for ongoing development).

Where used, AI-assisted development tools may support:

- Code generation
- Code review
- Debugging
- Documentation
- Test creation
- Architecture planning

**Mandatory Validation & Responsibility Statement:**

- All AI-generated code, configurations, queries, security rules, and documentation **must be reviewed, tested, and validated by the project developer(s)** before being accepted into the repository.
- **AI-generated code is not automatically secure, accurate, or production-ready.** Contributors remain fully responsible for verifying correctness, security, licensing compliance, and adherence to [SECURITY.md](SECURITY.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

---

## 6. Third-Party Assets and Attribution

*Inspection Result: **No third-party assets or external code snippets exist in the repository yet.***

Whenever third-party assets or external snippets are introduced into QueueCast, contributors must track and satisfy all licensing and attribution requirements for:

- **Icons** (icon packs, SVG sets)
- **Fonts** (web fonts and self-hosted font files)
- **Images** (photographs, campus/placeholder media)
- **Illustrations** (empty-state or onboarding graphics)
- **UI Assets** (themes, CSS utilities, design kits)
- **External Code Snippets** (adapted algorithms, utilities, or open-source examples)

Required practices:

- Verify the asset's license permits commercial/institutional/academic use as intended by QueueCast.
- Preserve original copyright notices, license files, and required attribution text in the repository (or an `ATTRIBUTION` / `NOTICE` record if required).
- Do not copy unverified snippets or copyrighted assets without clear licensing rights.

---

## 7. Data and Privacy Disclosure

### Implementation Distinction

- **Implemented Data Flows:** **None.** The repository currently contains documentation only; no user registration, database storage, API endpoints, or third-party data transmission is active.
- **Planned Data Flows:** Described below based on QueueCast's system specification in [README.md](README.md) and [SECURITY.md](SECURITY.md).

### Planned Student Information Categories & Purpose

Once implemented, QueueCast is designed to process only the information necessary for campus queue functionality:

| Data Category | Why It Is Collected (Planned) | Current Third-Party Processors |
| :--- | :--- | :--- |
| **Student Names** | Identity verification by Administrators and counter identification by assigned Office Staff. | *None currently integrated (pending stack selection).* |
| **College Email Addresses** | Account registration, login authentication, campus eligibility verification, and notifications. | *None currently integrated (pending stack selection).* |
| **Student ID Information** | Verifying student status during registration approval and counter service. | *None currently integrated (pending stack selection).* |
| **Registration & Approval Records** | Tracking `pending`, `approved`, and `rejected` account states. | *None currently integrated (pending stack selection).* |
| **Queue Participation & Ticket Records** | Issuing unique tickets, tracking live queue position, managing completed/skipped/rejoin states, and triggering two-ahead turn alerts. | *None currently integrated (pending stack selection).* |

### Planned Protection Standards

All sensitive student information must be protected in accordance with [SECURITY.md](SECURITY.md), including server-side authorization, data minimization (no student PII on public queue displays), encrypted transport (HTTPS/TLS), protected environment secrets, and least-privilege database access.

---

## 8. License Information

*Inspection Result: **No project license established yet.***

- No `LICENSE` file exists in the QueueCast repository at this time. The project's own software license will be documented here **only after** a license is formally selected and committed to the repository.
- QueueCast does **not** claim ownership over any third-party open-source libraries, frameworks, fonts, icons, external APIs, or developer tools used during development; each third-party component remains governed by its respective original license and terms.

---

## 9. Known Limitations

### Verified Current Repository Gaps

- **No implemented technology stack or dependency manifests:** Technology choices, package versions, and dependency licenses cannot be audited until the application is initialized.
- **No external service integrations verified:** Hosting, database, authentication, real-time, and notification providers have not yet been selected or configured.
- **No project license established:** Redistribution and usage terms for QueueCast itself remain undefined until a `LICENSE` file is added.
- **No established vulnerability contact or operational SLAs:** [SECURITY.md](SECURITY.md) currently uses a `[SECURITY CONTACT EMAIL]` placeholder.

### Items Requiring Future Investigation

- **Third-Party Data Residency & Compliance:** Once database, auth, hosting, and notification vendors are selected, verify their privacy policies, data-processing terms, and institutional compliance suitability for student records.
- **Service Quotas & Real-Time Limits:** Evaluate concurrent connection limits, notification delivery quotas, and API rate caps on any chosen real-time or notification service under peak campus enrollment loads.
- **Dependency License Compatibility:** Audit all direct and transitive package licenses once dependencies are installed and a project license is chosen.
- **Accessibility & Asset Licensing Audit:** Verify licenses and accessibility compliance for any future UI component library, icon set, or font package.

---

## 10. Updating This Document

`DISCLOSURE.md` must be updated in the same pull request whenever any of the following occur:

- Adding, upgrading, or removing a significant dependency or package manager manifest
- Integrating or modifying an external API, managed database, auth provider, or notification service
- Adding third-party icons, fonts, images, illustrations, UI assets, or external code snippets
- Changing the frontend, backend, database, testing, build, or deployment stack
- Changing what student or staff data is collected, stored, or transmitted to third parties
- Establishing or updating QueueCast's own project license or third-party attribution notices
