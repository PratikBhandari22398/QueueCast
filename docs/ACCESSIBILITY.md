# Accessibility Standards & Testing Guide

**QueueCast — Smart Campus Queue Management System**

> **Accessibility & Implementation Status:** An inspection of the QueueCast repository confirms that **no frontend framework, UI components, forms, authentication screens, or dashboards exist yet** (documentation and configuration baseline only). Accordingly, **zero accessibility features are currently implemented or verified in code**, and **QueueCast does not claim WCAG 2.2 compliance at this stage**. All standards below define the **mandatory target requirements** (targeting **WCAG 2.2 Level AA**) that must be built and verified as UI implementation progresses.

---

## 1. Introduction

### Purpose
This document defines the accessibility architecture, interaction standards, and verification procedures for **QueueCast**. Every student, office staff member, and campus administrator must be able to register, verify eligibility, join or manage queues, and receive timely turn updates regardless of disability, assistive technology, or device constraints.

### Why Accessibility Matters Across Roles

- **Students:** Students with visual, motor, cognitive, or hearing disabilities—as well as students checking queue status outdoors on small mobile screens—must be able to read active queues, track live waiting positions, receive two-ahead turn alerts, and rejoin after missed turns independently.
- **Office Staff:** Counter staff operating the staff dashboard for extended shifts rely on predictable keyboard shortcuts/navigation, clear focus states, unambiguous status badges, and accessible controls to call, complete, or skip tickets accurately without fatigue or input errors.
- **Administrators:** Administrators reviewing student registrations, configuring queues, and assigning staff require accessible tables, forms, filters, and confirmation dialogs to prevent administrative errors.

### Scope & Target Standard

- **Scope:** Applies to all future QueueCast web interfaces, including public information pages, authentication/registration flows, Student queue views, Office Staff queue desks, Administrator panels, and notification banners/dialogs.
- **Target Standard:** **WCAG 2.2 Level AA** (Web Content Accessibility Guidelines 2.2, Conformance Level AA).

---

## 2. Accessibility Principles

QueueCast's UI design must satisfy all four WCAG POUR principles:

1. **Perceivable:** Queue positions, currently serving numbers, form errors, and turn notifications must be presented through semantic text and accessible markup—never solely through color, icons without labels, sound cues, or visual layout.
2. **Operable:** All workflows (registration, joining/leaving/rejoining queues, calling the next student, approving accounts, dismissing dialogs) must work completely via keyboard, touch, or assistive input with clear focus visibility and sufficient touch target size.
3. **Understandable:** Labels, queue statuses (`waiting`, `called`, `completed`, `skipped`, `active`, `inactive`), error messages, and instructions must use plain, consistent language and predictable navigation across every role view.
4. **Robust:** Interfaces must use valid, semantic HTML and well-tested ARIA patterns (only where native HTML is insufficient) so browsers, screen readers, voice control, and screen magnifiers interpret QueueCast reliably.

---

## 3. Semantic HTML

*(Status: **Not Yet Implemented** — required for all future UI components).*

- **Heading Hierarchy:** Each page must have one clear `<h1>` describing the primary view, followed by logical nested `<h2>`–`<h4>` headings without skipping levels for visual styling.
- **Semantic Page Structure:** Use native landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`) and a "Skip to main content" link on layouts with persistent navigation.
- **Buttons and Links:**
  - Use `<button type="button">` or `<button type="submit">` for actions (`Join Queue`, `Call Next Student`, `Mark Completed`, `Mark Skipped`, `Approve`, `Reject`).
  - Use `<a href="...">` strictly for navigation between routes/pages. Never attach click handlers to `<div>` or `<span>` elements to mimic buttons or links.
- **Accessible Tables:** Use `<table>`, `<thead>`, `<tbody>`, `<th scope="col">` / `<th scope="row">`, and `<caption>` (or descriptive `aria-label`) for tabular data such as pending student registrations, staff queue lists, or ticket history.
- **Form Labels:** Pair every input (`<input>`, `<select>`, `<textarea>`) with an explicit `<label for="...">`—never rely on placeholder text as a substitute for a visible label.
- **Meaningful Image Alternative Text:** Provide concise, descriptive `alt` text for informative images (e.g., campus logo or uploaded verification preview), and `alt=""` (`aria-hidden="true"`) for purely decorative icons or graphics.
- **Minimal ARIA Rule:** Prefer native HTML elements first. Apply ARIA attributes (`aria-live`, `aria-describedby`, `aria-expanded`, `aria-controls`, `role="dialog"`) only when native semantics do not convey the interaction or dynamic state.

---

## 4. Keyboard Navigation

*(Status: **Not Yet Implemented**).*

- **Full Keyboard Accessibility:** Every interactive element (navigation links, queue cards/actions, staff call/complete/skip buttons, admin approval actions, filters, pagination) must be reachable and operable using keyboard alone (`Tab`, `Shift + Tab`, `Enter`, `Space`, arrow keys where standard).
- **Logical Tab Order:** DOM order must match visual reading order (`top-to-bottom`, `left-to-right` in LTR layouts); avoid positive `tabindex` values (`tabindex > 0`).
- **Visible Focus Indicators:** Every focusable control must display a high-contrast, unmistakable focus ring (`:focus-visible`) that is not clipped or obscured by sticky headers, footers, or modals (aligning with WCAG 2.2 *Focus Not Obscured* and *Focus Appearance* criteria).
- **Enter and Space Interactions:** Native buttons activate on both `Enter` and `Space`; links activate on `Enter`; checkboxes/toggles toggle on `Space`.
- **Escape Key Behavior:** Pressing `Escape` must close open modal dialogs, confirmation popovers, and dropdown menus, returning focus cleanly to the triggering element.
- **No Keyboard Traps:** Users must always be able to move focus into and out of widgets, date/filter controls, and modals without getting stuck. Modals should trap focus *within* the dialog only while open and release it cleanly upon close/Escape.
- **Dashboard Section Navigation:** Provide consistent landmark navigation and clear skip/section headings across Student, Office Staff, and Administrator dashboards so keyboard users do not need to tab through repetitive controls.

---

## 5. Screen Reader Support

*(Status: **Not Yet Implemented**).*

- **Accessible Names & Descriptions:** Ensure icon-only buttons (if any, such as close `×` or refresh icons) have explicit accessible names (`aria-label` or visually hidden text), and complex controls link helper text via `aria-describedby`.
- **Form Instructions:** Associate format hints (e.g., college email domain expectations, password requirements, student ID format) with inputs via `aria-describedby` before submission.
- **Validation Messages:** Link inline field errors directly to their inputs using `aria-invalid="true"` and `aria-describedby`.
- **Status Announcements:** Use dedicated polite status regions (`role="status"` / `aria-live="polite"`) to announce completed actions (e.g., `"Joined Bonafide Certificate Desk queue. Ticket BON-014 issued."`).
- **Dialogs & Dynamic Content:** Modal confirmations (e.g., confirming a `Skipped / No-Show` action or `Deactivate Queue`) must use `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, move initial focus into the dialog, and restore focus on dismissal.
- **ARIA Live Regions Discipline:**
  - Use `aria-live="polite"` for non-urgent status confirmations and key milestone updates.
  - Reserve `role="alert"` / `aria-live="assertive"` strictly for critical urgent errors or immediate `"Your turn is being called now"` / `"You were marked skipped"` alerts where timely user action is required.

---

## 6. Color, Contrast and Visual Design

*(Status: **Not Yet Implemented**).*

- **Text Contrast:** Maintain at least **4.5:1** contrast ratio for normal body text, labels, placeholders, and error text, and **3:1** for large text (`>= 18pt` regular or `>= 14pt` bold).
- **UI Component & Focus Contrast:** Maintain at least **3:1** contrast for input borders, active toggles, status badges/borders, icons conveying meaning, and focus indicators against adjacent backgrounds.
- **Never Rely on Color Alone:** Pair color coding with explicit text labels and/or distinct icons across all QueueCast states:
  - Queue availability: `Active` / `Inactive` text badge (not just green/red dots).
  - Account verification: `Pending`, `Approved`, `Rejected` text labels.
  - Ticket states: `Waiting`, `Called`, `Completed`, `Skipped / No-Show` text labels.
- **Readable Typography:** Use legible sans-serif body typography (`>= 16px` base font size recommended), adequate line height (`~1.5`), and clear visual hierarchy for ticket numbers and positions.
- **Clear Icons & Labels:** Pair action icons with descriptive text labels in dashboards wherever space permits to reduce ambiguity.
- **Dark Mode Considerations *(If Supported Later)*:** If a dark theme is added, verify every text, badge, input border, alert banner, and focus outline meets the exact same 4.5:1 / 3:1 contrast ratios in both light and dark modes.

---

## 7. Forms and Validation

*(Status: **Not Yet Implemented**).*

Applies to student registration, login, student ID submission, admin queue creation/editing, and staff assignment forms:

- **Explicit Labels & Instructions:** Every field has a persistent visible `<label>`, clear format guidance above/below the field, and explicit indication of required fields (both visually and semantically via `required` / `aria-required="true"`).
- **Clear Validation Errors:** Error messages must state *what* went wrong and *how* to fix it (e.g., `"Enter a valid college email address (for example, name@college.edu)"` rather than `"Invalid input"`).
- **Error Summaries:** For multi-field forms (such as student registration or queue creation), render an accessible error summary at the top of the form (`role="alert"` or focused summary region) with links jumping directly to each invalid input.
- **Input Preservation:** Never clear valid user-entered form fields (such as full name, student ID, or queue configuration) when server or client validation fails—only clear sensitive password fields if security policy requires re-entry on login failure.

---

## 8. Queue Dashboard Accessibility

*(Status: **Not Yet Implemented**).*

Queue dashboards present rapidly changing live data and require careful design so assistive technology users stay informed without overload:

| Dashboard Element | Accessibility Requirements |
| :--- | :--- |
| **Queue Position** | Display clearly with text context (e.g., `"Your position: 3rd in line"`), not just a standalone floating number. |
| **Students Ahead** | Label explicitly (e.g., `"Students ahead of you: 2"`). |
| **Currently Serving Number** | Present as a clearly labeled metric card/heading (`"Currently Serving: EXM-036"`). |
| **Waiting Count** | Present with clear label (`"Total waiting: 12 students"`). |
| **Queue Status** | Use explicit text (`"Open / Active"` or `"Closed / Inactive"`) with accessible contrast. |
| **Join / Leave Actions** | Descriptive button labels naming the queue where multiple queues appear on screen (e.g., `"Join Examination Form Queue"` via visible text or `aria-label` context). |
| **Skipped / No-Show Status** | Explain clearly in text why the ticket is no longer active (`"Status: Skipped / No-Show — your turn was missed"`). |
| **Rejoining Instructions** | Provide a clearly labeled action (`"Rejoin Examination Form Queue with New Ticket"`) and state plainly that rejoining places the new ticket at the end of the queue. |

### Preventing Screen Reader Interruption During Real-Time Updates

> **Critical Rule:** Live dashboards must **never** wrap the entire queue table, ticket card, or every counter increment in an `aria-live` region that fires on every background change.

- Do **not** announce routine background updates (e.g., someone joining behind the student, or another queue's waiting count changing by 1) via `aria-live`.
- Update numeric counters silently in the DOM so screen reader users can inspect them on demand, and reserve `aria-live="polite"` announcements strictly for **meaningful state changes relevant to the user**, such as:
  - Joining a queue (`"Ticket EXM-042 issued. 4 students ahead."`)
  - Reaching the **two-students-ahead** threshold (`"Heads up: 2 students ahead of your ticket EXM-042. Please proceed toward the office."`)
  - Being called (`"Now serving your ticket EXM-042."`)
  - Being marked skipped or completed (`"Ticket EXM-042 was marked Skipped / No-Show. You may rejoin for a new ticket."`)
  - Queue closed/deactivated while viewing.

---

## 9. Notifications and Alerts

*(Status: **Not Yet Implemented**).*

- **Two-Students-Ahead Notification:** Render as a persistent, dismissible in-app alert/banner with clear heading/text, announced once via `aria-live="polite"` (or `"assertive"` if configured as urgent), without auto-dismissing before users can read it.
- **Proceed-to-Office / Called Notification:** High-visibility banner/alert clearly displaying the ticket number, office/queue name, and action required.
- **Queue Completion & Skipped / No-Show Notifications:** Clear, non-punitive status banners explaining completion or how to rejoin after a missed turn.
- **Success, Warning, and Error Messages:** Distinguish severity using icon + text prefix (`Success:`, `Warning:`, `Error:`) in addition to color, and place dismiss buttons in logical keyboard order with accessible labels (`"Dismiss notification"`).
- **Alternatives to Sound or Visual-Only Alerts:** If optional browser audio chimes or flashing badges are ever added, they must be accompanied by persistent visible text alerts and ARIA live announcements, and audio must remain optional/mutable.

---

## 10. Responsive Design and Zoom

*(Status: **Not Yet Implemented**).*

- **Mobile, Tablet, and Desktop Support:** Design mobile-first layouts that adapt cleanly across small phones (`320px`–`375px` width), tablets, laptops, and wide desktop screens.
- **Text Resizing & Browser Zoom:** Support up to **200% text/browser zoom** without clipping or overlapping text, and **400% zoom (`320px` CSS viewport equivalent)** with clean vertical **content reflow** and **no horizontal scrolling** for normal content (excluding complex wide data tables only if wrapped in keyboard-scrollable containers).
- **Touch Target Usability:** Meet **WCAG 2.2 Target Size (Minimum)** (`>= 24×24` CSS pixels with spacing) and target **`>= 44×44` CSS pixels** for primary mobile buttons (`Join Queue`, `Call Next`, `Complete`, `Skip`, `Rejoin`).
- **Orientation Support:** Never lock the viewport to portrait or landscape; all Student and Staff views must work cleanly in both orientations.

---

## 11. Motion and Animations

*(Status: **Not Yet Implemented**).*

- **Reduced-Motion Preferences:** Respect `@media (prefers-reduced-motion: reduce)` across CSS transitions, drawer slides, toast entrances, and loading spinners—disabling or replacing motion with instant state transitions or subtle opacity changes.
- **Avoid Unnecessary Animations:** Keep queue cards, ticket numbers, and buttons static and stable (avoid bouncing badges or continuous pulsing animations that distract users with cognitive or vestibular sensitivities).
- **No Flashing Content:** Never flash UI elements more than 3 times in any one-second period.
- **Auto-Updating Content Control:** Because queue state updates dynamically, avoid auto-advancing carousels or auto-hiding critical turn alerts; allow users to read notifications at their own pace and optionally pause/manually refresh if a future ticker view is added.

---

## 12. Authentication Accessibility

*(Status: **Not Yet Implemented**).*

- **Accessible Registration & Login:** Full keyboard and screen-reader support for email, name, student ID, and password fields, with semantic `autocomplete` attributes (`name`, `email`, `new-password`, `current-password`) to support password managers and cognitive accessibility (WCAG 2.2 *Accessible Authentication*).
- **Student Verification Status:** Clearly display `Pending Administrator Approval`, `Approved`, or `Rejected` status in plain text inside an accessible landmark on the Student view.
- **Password Inputs & Recovery *(If Implemented)*:** Any "Show/Hide Password" toggle must be a keyboard-accessible `<button>` with dynamic `aria-label` / `aria-pressed` state, never interfering with form submission. Password reset flows must not force rigid copy-paste blocks.
- **Authentication Error Messages:** Announce login/registration failures cleanly (`role="alert"` or focused summary) without exposing user-enumeration details or clearing valid non-secret inputs unnecessarily.
- **CAPTCHA Alternatives *(If Applicable)*:** Avoid visual/audio puzzle CAPTCHAs if anti-bot controls are needed; rely primarily on server-side rate limiting and accessible verification workflows, or provide accessible multi-modal alternatives if a challenge is ever required.

---

## 13. Accessibility Testing Strategy

*Status: **Planned Testing Process** (no testing tools are installed or executed in the repository yet).*

Once UI components are built, accessibility verification must combine automated checks with manual assistive-technology testing:

| Testing Layer | Scope & Procedure | Example Tools *(Not Yet Installed/Verified)* |
| :--- | :--- | :--- |
| **Automated Accessibility Audits** | Run rule checks on rendered pages and component tests for missing labels, contrast failures, landmark issues, and invalid ARIA. | `axe-core` / `@axe-core/playwright`, Google Lighthouse, WAVE |
| **Manual Keyboard Testing** | Disconnect/ignore mouse and complete every Student, Staff, and Admin flow using `Tab`, `Shift+Tab`, `Enter`, `Space`, and `Escape`. | Browser keyboard navigation |
| **Screen Reader Testing** | Verify headings, form errors, dialogs, and live queue announcements (confirming background updates do not spam speech output). | NVDA (Windows), VoiceOver (macOS/iOS), TalkBack (Android) |
| **Contrast Checking** | Verify 4.5:1 text contrast, 3:1 UI/focus contrast, and status readability without color across light/dark modes. | Browser DevTools Contrast Inspector, Colour Contrast Analyser |
| **Mobile & Touch Testing** | Test touch target sizes (`>= 44×44px` preferred), portrait/landscape orientation, and tap spacing on real/emulated phones. | Browser Device Emulation + physical mobile devices |
| **Browser Zoom & Reflow Testing** | Test at `200%` and `400%` (`320px` width) browser zoom to verify zero clipped text and zero unintended horizontal scroll. | Desktop browser zoom (`Ctrl + +`) |

---

## 14. Accessibility Acceptance Checklist

*All items remain unchecked (`[ ]`) until implemented UI views are built and verified:*

- [ ] **Keyboard Navigation:** All Student, Office Staff, and Administrator flows are 100% operable via keyboard without traps.
- [ ] **Focus Visibility:** All interactive elements show clear, high-contrast `:focus-visible` indicators that are never obscured.
- [ ] **Semantic Structure:** Landmarks (`header`, `nav`, `main`), skip links, valid heading hierarchy, `<button>`/`<a>` semantics, and accessible tables are used consistently.
- [ ] **Form Labels:** Every input has a visible `<label>`, required indicator, accessible format instructions, and proper `autocomplete` tokens.
- [ ] **Error Handling:** Errors are linked via `aria-describedby` / `aria-invalid`, summarized accessibly, and preserve user input.
- [ ] **Screen Reader Announcements:** Meaningful ticket/turn updates announce cleanly without interrupting users on unrelated background updates.
- [ ] **Contrast:** All text (`>= 4.5:1` / `>= 3:1` large) and UI/focus states (`>= 3:1`) pass contrast checks, with no information conveyed by color alone.
- [ ] **Responsive Layouts:** Interfaces reflow cleanly at `320px` (`400%` zoom), support both orientations, and provide accessible touch targets.
- [ ] **Queue Dashboard Updates:** Live position, currently serving number, skipped status, and rejoin instructions remain readable and focus-stable during updates.
- [ ] **Notifications:** Two-ahead, called, completion, and skipped notifications are persistent, readable, keyboard-dismissible, and accessible without audio/color alone.
- [ ] **Reduced Motion:** `prefers-reduced-motion: reduce` disables non-essential motion, and no flashing content exists.

---

## 15. Current Status and Future Improvements

### Implemented and Verified Accessibility Features
- **None yet.** No frontend application code or UI components exist in the repository to verify.

### Partially Implemented Features
- **None yet.**

### Not Yet Implemented Requirements
- Semantic HTML layouts, navigation landmarks, and skip links
- Accessible registration, login, verification, and queue management forms
- Keyboard-navigable Student, Office Staff, and Administrator dashboards
- Throttled/meaningful ARIA live region strategy for real-time queue updates and two-ahead/skipped notifications
- WCAG 2.2 Level AA contrast palette, focus rings, responsive reflow, and `prefers-reduced-motion` support
- Automated (`axe`/Lighthouse) and manual (keyboard/NVDA/VoiceOver) accessibility test suite

### Recommended Future Improvements *(Post-MVP)*
- High-contrast theme toggle or customizable typography density options for long staff counter shifts.
- Accessible public lobby/kiosk display mode with high-contrast large typography and optional multimodal announcements if deployed on physical campus screens.
- Continuous CI integration running automated accessibility checks on every pull request once the frontend test pipeline is established (to be documented in `docs/TESTING.md`).
