# QueueCast Code Quality State (`quality/final-pass`)

- **Branch:** `quality/final-pass`
- **Baseline Safety-Net Tag:** `pre-quality-pass` @ `f4a58b7`
- **Last Updated:** 2026-12-08
- **Target:** Raise **Code Quality** from `86` -> `100` while maintaining `Security >= 99`, `Efficiency = 100`, `Testing >= 98`, `Accessibility >= 99`, and `Problem Statement Alignment = 100`.

---

## 1. Phase 1 Baseline Metrics (at `pre-quality-pass` / `f4a58b7`)

| Metric / Gate | Command | Observed Baseline |
| :--- | :--- | :--- |
| TypeScript strict check | `npm run typecheck` (`tsc --noEmit`) | **0 errors** (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`) |
| ESLint check | `npm run lint` (`eslint . --max-warnings 0`) | **0 errors, 0 warnings** |
| Prettier check | `npm run format:check` | **PASS** (100% formatted) |
| Markdown lint | `npm run docs:lint` (`markdownlint-cli2`) | **0 errors, 0 warnings** |
| Vitest unit + security | `npm run test:coverage` | **15 files passed, 65 tests passed** (`0` failed) |
| Baseline Coverage (`src/`) | V8 coverage (`vitest run --coverage tests/unit tests/security`) | **31.28% Stmts · 26.12% Branch · 36.14% Funcs · 31.83% Lines** |
| Playwright E2E (Staging public + guards) | `playwright test tests/e2e/public-and-auth-guards.spec.ts tests/e2e/evaluator-demo-login.spec.ts` | **6 passed** (`public-and-auth-guards` desktop+mobile), **8 skipped** (`evaluator-demo-login` requires `DEMO_LOGIN_ENABLED=true` + isolated `DEMO_*` vars) |
| Axe accessibility check | Baseline `axe-core` scan (5 public routes × desktop + mobile) | **0 violations** across 10 runs |
| Production build | `npm run build` (`next build` w/ Staging env) | **PASS** (`38/38` static pages, shared First Load JS `103 kB`, `/` `125 kB`, `/student` `207 kB`, `/staff` `206 kB`, Middleware `110 kB`, 3 Webpack `PackFileCacheStrategy` `<w>` warnings) |
| Circular dependencies | `npx madge --circular --extensions ts,tsx src` | **0 cycles** (`139` files scanned) |
| Code duplication | `npx jscpd@3.5.10 src --min-lines 6 --min-tokens 60` | **11 clones**, `136` lines (**0.8%**) across `193` blocks |
| `any` / `@ts-ignore` / `@ts-nocheck` / `eslint-disable` | Pattern scan across `src/` | **0** |
| `console.log`/`debug`/`info` in `src/` | Pattern scan across `src/` | **0** outside `src/lib/logger.ts` (`3` structured JSON emitters inside `logger.ts`) |
| `TODO`/`FIXME`/`HACK`/`XXX` | Pattern scan across `*.ts`, `*.tsx`, `*.md` | **0** genuine TODOs (`1` synthetic fixture string `"HACK-999"` in `schema-and-rls.test.ts:449`) |
| Non-generated `src/` files `> 300` LOC | LOC inventory (`git ls-files`) | **5 files** (`student-queue-dashboard.tsx` `746`, `queue.service.ts` `522`, `page.tsx` `488`, `staff.service.ts` `358`, `ticket.service.ts` `357`; `src/types/database.ts` `396` is generated) |
| Unused internal exports | Compiler AST scan (`audit-ast.cjs`) | **6 unused non-page exports** |
| Temporary strict ESLint (`3.1`) | `strict-eslint-measure.mjs` on `src/` | **482 messages** (`no-magic-numbers: 248`, `explicit-module-boundary-types: 109`, `max-lines-per-function: 62`, `complexity: 24`, `curly: 18`, `no-nested-ternary: 13`, `max-lines: 6`, `import/order: 1`, `max-depth: 1`) |

---

## 2. Phase 2 Smell Register (Prioritized by Visibility × Effort)

| ID | File / Area | Line(s) | Pillar | Smell | Planned Fix | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SM-01` | `src/components/student/student-queue-dashboard.tsx` | 89–746 | Readable / Well-Structured | 746 LOC, 657-line root component (`CC=65`), inline alert/list/ticket/queue rendering | Extract `useStudentDashboard` + 5 section subcomponents | Resolved (Batch 2) |
| `SM-02` | `src/services/queue.service.ts` | 1–522 | Well-Structured / Clean | 522 LOC, `listAdminQueues` `CC=22`, `listActiveQueuesForApprovedStudent` `CC=21`, unused `ADMIN_QUEUE_PROJECTION` export | Extract `queue-admin.service.ts`, `queue-staff-assignment.service.ts` & small mappers | Resolved (Batch 1) |
| `SM-03` | `src/app/page.tsx` | 186–488 | Readable / Clean | 488 LOC, `HomePage` 282-line JSX function + magic `jsonLd`/stats | Extract landing sections (`landing-hero.tsx`, `landing-workflow-section.tsx`, `landing-features-section.tsx`, `landing-about-section.tsx`, `landing-data.ts`) | Open |
| `SM-04` | `src/services/staff.service.ts` & `src/services/ticket.service.ts` | 1–358 | Clean / Readable | 358 & 357 LOC, `getStaffQueueDetail` `CC=17`, `mapQueueRpcError` `CC=19`, `as Record<string, unknown>` / row mappers duplicated | Split query vs mutation helpers (`staff-queries.service.ts`, `ticket-history.service.ts`, lookup error map) | Resolved (Batch 1) |
| `SM-05` | `src/app/admin/*`, `src/app/student/*`, `src/app/(auth)/*`, `src/components/**` | Multi | Readable | `62` functions `>50` lines and `24` functions with `complexity > 10` (`QueueManager`, `UserRoleManager`, `QueueAdminCard`, `NotificationCenter`, `VerificationManager`, `TicketHistoryView`, `DashboardShell`, `Navbar`, etc.) | Split large TSX render trees & extract named helper hooks/subcomponents until `max-lines-per-function: 50` and `complexity: 10` pass as errors | Open |
| `SM-06` | `src/` modules (`no-magic-numbers`, `no-nested-ternary`, `curly`, `max-depth`, `import/order`) | Multi | Clean / Readable | `248` magic numbers (HTTP statuses/limits/delays), `13` nested ternaries, `18` single-line `if`s without braces, `1` `max-depth: 4` (`auth.service.ts:266`), `1` `import/order` (`use-managed-realtime-sync.ts:6`) | Centralize HTTP/domain constants, flatten conditionals with early returns/helpers, add braces, fix import order | Open |
| `SM-07` | Exported functions/components/types across `src/` | Multi | Clean / Readable | `109` exports missing explicit return types (`explicit-module-boundary-types`) & sparse TSDoc; `6` unused internal exports | Add explicit return types + concise TSDoc across exports; internalize/prune the `6` unused exports | Open |
| `SM-08` | Route & form duplication (`11` remaining `jscpd` clones, `0.8%`) | Multi | Clean | Repeated query list route scaffolding (`registrations`/`tickets`/`notifications`/`users`) & repeated auth alert/submit wrapper | Consolidate list pagination/query helper and shared form alert patterns cleanly (keep < 1% duplication) | Open |
| `SM-09` | Repo root, `eslint.config.mjs`, `package.json` | Root | Clean / Enforced | Strict quality rules from Section 3.1 not yet promoted to permanent ESLint errors; `validate` script missing final `npm run build` | Promote strict rules to permanent `error` in `eslint.config.mjs`, include `build` in `validate`, tidy scripts | Open |
| `SM-10` | `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/ARCHITECTURE.md` | Docs | Truthful Docs | Project structure trees & enforced code-quality conventions need synchronization after file splits/moves | Update docs & record `Move/Rename Map` cleanly in `docs/QUALITY_REPORT.md` & `CHANGELOG.md` | Open |

---

## 3. Batches Tracker

| Batch | Scope (<= ~10 files) | Gate Status | Commit |
| :--- | :--- | :--- | :--- |
| **Phase 1–2** | Safety net branch `quality/final-pass`, tag `pre-quality-pass`, baseline & smell register | Baseline verified (`ts=0`, `eslint=0`, `65/65` tests `31.28%`, build PASS) | `db17498` |
| **Batch 1** | Services Tier 1 split (`queue`, `ticket`, `staff`, `auth` depth) + prune 6 unused exports | PASS (`tsc=0`, `eslint=0`, `prettier=0`, `65/65` tests, `0` cycles) | `c5e64c6` |
| **Batch 2** | Student Dashboard split (`student-queue-dashboard.tsx` `746 -> 76` LOC + `use-student-dashboard` + 5 section subcomponents, 0 strict ESLint violations on new files) | PASS (`tsc=0`, `eslint=0`, `prettier=0`, `65/65` tests `33.72%`) | `248ab0f` |
| **Batch 3** | Homepage split (`src/app/page.tsx` `487 -> 76` LOC + `landing-{data,hero,overview-sections,faq-and-cta}`, 0 strict ESLint violations on touched files) | PASS (`tsc=0`, `eslint=0`, `prettier=0`, `65/65` tests, `next build` PASS `38/38`) | `82aae79` |
| **Batch 4** | Admin & Staff components cleanup (`queue-manager`, `queue-admin-card`, `queue-edit-form`, `create-queue-card`, `user-role-manager`, `verification-manager`, `verification-item-card`, `staff-*`, + `use-admin-queues`, `use-verification-queue`, `use-user-roles`) | PASS (`tsc=0`, `eslint=0`, `prettier=0`, `65/65` tests) | Pending commit |
| **Batch 5** | Remaining UI components, pages, hooks & layout (`navbar`, `dashboard-shell`, `footer`, `homepage-preview`, `notification-center`, `ticket-history-view`, `evaluator-demo-login`, auth forms/pages, `role-walkthrough`, `walkthrough-preview-panel`, portal pages) | In progress | — |
| **Batch 6** | Magic constants, `curly`, `import/order`, `no-nested-ternary`, `explicit-module-boundary-types`, TSDoc, strict permanent ESLint config | Pending | — |
| **Batch 7** | Unit test additions for new pure modules/components (raise coverage), Docs sync (`README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md`), Prettier isolation commit & `QUALITY_REPORT.md` | Pending | — |

---

## 4. Rubric Target Self-Score Tracker

| ID | Criterion | Max | Baseline | Current Target |
| :--- | :--- | :---: | :---: | :---: |
| `Q1` | Folder/module structure, tidy root, 0 cycles | 12 | 9 | 12 |
| `Q2` | No oversized files, short low-CC functions, shallow nesting | 12 | 7 | 12 |
| `Q3` | Precise naming & consistent conventions | 10 | 9 | 10 |
| `Q4` | Strict TypeScript, 0 `any`/escapes, explicit return types | 10 | 8 | 10 |
| `Q5` | 0 dead code, duplicates, stray logs/TODOs/junk | 10 | 9 | 10 |
| `Q6` | Single consistent pattern per concern | 10 | 9 | 10 |
| `Q7` | Clear separation UI/logic/data/config & thin routes | 10 | 9 | 10 |
| `Q8` | TSDoc on exports, concise why comments | 8 | 5 | 8 |
| `Q9` | Strict ESLint/TS/Prettier/Husky/CI/package scripts enforced | 8 | 6 | 8 |
| `Q10` | Docs/README/AGENTS match code, centralized errors/env | 10 | 8 | 10 |
| **Total** | | **100** | **86** *(grader baseline)* / **80** *(raw sum before Phase 3 completion)* | **100** |
