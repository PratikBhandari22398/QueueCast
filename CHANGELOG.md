# Changelog

All notable changes to QueueCast are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) when releasing tagged versions.

## [Unreleased]

### Added
- `1-Click Evaluator Login` (`#evaluator-login` on `/login` and `/api/v1/auth/demo-login`) supporting server-configured isolated demo accounts for Student, Staff, and Admin with DB-verified role/approval validation (`48305f2`).
- Phase 1 audit state ledger (`docs/AUDIT_STATE.md`), repository hygiene configs (`.editorconfig`, `.nvmrc`, `.markdownlint-cli2.jsonc`, `commitlint.config.mjs`, `CODE_OF_CONDUCT.md`), GitHub templates, and CI workflow foundations.

### Changed
- Auditing and hardening codebase across Code Quality, Security, Efficiency, Accessibility, Testing, and Documentation on branch `audit/hardening`.

### Security
- Enforced server-only env resolution and rate limiting on `/api/v1/auth/demo-login` (`48305f2`).
- Upgraded `vitest` out of critical `<4.1.11` advisory range.
