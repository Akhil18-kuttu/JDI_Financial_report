# Changelog: JDI Financial Manager

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/), and this project adheres to Semantic Versioning.

---

## [Unreleased] - 2026-11-14

### Added
- Comprehensive Antigravity Skill System in `.agents/skills/` containing 16 specialized development skills:
  - `frontend-nextjs`: Next.js 16, React 19, Tailwind v4, and UI/UX conventions.
  - `backend-nestjs`: NestJS 10 modular patterns, DTOs, pipes, and dependency injection.
  - `mongodb`: MongoDB Atlas and Mongoose schema design, indexing, and NoSQL injection security.
  - `api-development`: REST standards, HTTP codes, and response envelopes.
  - `authentication-security`: JWT lifecycle, bcrypt hashing, session expiration.
  - `authorization-rbac`: Multi-role access control, guard enforcement, and IDOR prevention.
  - `testing`: Unit, integration, Supertest, and test coverage standards.
  - `qa`: 7-dimension QA test matrix and boundary evaluation.
  - `e2e-testing`: Playwright end-to-end user journeys for intake and reporting.
  - `code-review`: Pre-commit security, architecture, and quality review checklist.
  - `debugging`: 8-step root cause analysis and minimal regression-free fix methodology.
  - `performance`: Latency targets, query indexing, bundle optimization, and lean queries.
  - `devops-deployment`: Production Nginx topology, Cloudflare, HTTPS, and PM2 supervision.
  - `documentation`: Standards for documentation and ADRs.
  - `financial-domain`: Authoritative financial calculation rules and the 38 equations.
  - `project-context`: Long-term project memory preservation and change management.
- Complete Project Brain repository knowledge base in `docs/project-brain/` with 17 foundational documents.
- Master project instructions in `AGENTS.md` preserving Next.js rules while establishing full engineering governance.
- Modernized and synchronized `.gitignore` files across root, `frontend/`, and `server/` to protect secrets (`.env*`, `*.pem`, `*.key`), build outputs (`.next/`, `dist/`, `build/`, `out/`), caches (`.turbo/`, `.eslintcache`), and test reports, while preserving template examples (`!.env.example`).
- Added `.agents/` and `.skills/` to root `.gitignore` to ensure all local AI agents and skill files remain local and are excluded from Git commits and pushes.

### Identified
- Critical security gap: `SubmissionsController` lacks JWT and RBAC guards.
- Architecture gap: Frontend form storage relies on `localStorage` rather than backend API.
- Testing gap: Absence of automated unit/integration test frameworks in `server/` and `frontend/`.
