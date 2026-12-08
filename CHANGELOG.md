# Changelog

All notable changes to QueueCast are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) when releasing tagged versions.

## [Unreleased]

### Added

- `1-Click Evaluator Login` (`#evaluator-login` on `/login` and `/api/v1/auth/demo-login`) supporting server-configured isolated demo accounts for Student, Staff, and Admin with DB-verified role/approval validation (`48305f2`).
- Public anonymized **Live Campus Queues** board on `/` (`src/components/marketing/live-campus-queues.tsx`, `src/services/queue-public.service.ts`) surfacing open/paused counters, queue descriptions, serving codes, and waiting totals cleanly when `SUPABASE_SECRET_KEY` is configured.
- Shared lightweight Account page (`/account`) across Student, Staff, and Admin portals, plus `StudentOverviewSummary` live status tiles on `/student`.
- Traditional working demo seeds: standalone PostgreSQL SQL seed ([supabase/seed.sql](supabase/seed.sql)) for Supabase SQL Editor and dual-dotenv ESM script ([scripts/seed-dev.mjs](scripts/seed-dev.mjs) via `npm run seed`) with Bonafide Certificate (`BON`), Exam Form (`EXM`), HOD Office (`HOD`), and Admission (`ADM`) sample queues + active running tickets.
- Comprehensive `README.md` with Mermaid system architecture, ticket lifecycle state machine, and RBAC sequence diagrams.
- Phase 1 audit state ledger (`docs/AUDIT_STATE.md`), repository hygiene configs (`.editorconfig`, `.nvmrc`, `.markdownlint-cli2.jsonc`, `commitlint.config.mjs`, `CODE_OF_CONDUCT.md`), GitHub templates, and CI workflow foundations.

### Changed

- Decomposed large domain services, Student/Staff/Admin dashboards, landing sections, and navigation shells into small, focused hooks and UI modules across `quality/final-pass`.
- Updated `npm run seed` (`scripts/seed-dev.mjs`) to load both `.env` and `.env.local` seamlessly and accept either `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`.

### Security
- Enforced server-only env resolution and rate limiting on `/api/v1/auth/demo-login` (`48305f2`).
- Upgraded `vitest` out of critical `<4.1.11` advisory range.
