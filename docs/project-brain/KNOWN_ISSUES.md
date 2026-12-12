# Known Issues & Security Vulnerabilities

## Active Issues & Security Risks

### SEC-001: Unprotected Submissions Controller (High Severity)
- **Status**: Open (Critical)
- **Location**: `server/src/submissions/submissions.controller.ts`
- **Description**: `SubmissionsController` currently has no `@UseGuards(JwtAuthGuard, RolesGuard)` applied to its routes (`GET /api/submissions`, `GET /api/submissions/:id`, `PATCH /api/submissions/:id`, `DELETE /api/submissions/:id`).
- **Impact**: Any unauthenticated public client can view, modify, or delete any client's confidential financial data, including income, assets, liabilities, and identity information.
- **Remediation Plan**: Apply `JwtAuthGuard` and `RolesGuard` immediately to `SubmissionsController`, allowing public access only to `POST /api/submissions` for initial client intake.

---

### SEC-002: Insecure Direct Object Reference (IDOR) on Submissions (High Severity)
- **Status**: Open (High)
- **Location**: `server/src/submissions/submissions.service.ts`
- **Description**: Finding and updating submissions uses MongoDB `_id` directly without verifying whether the requesting user owns or is assigned to the record.
- **Impact**: Any authenticated planner or staff member can access or update any other client's record by modifying the ID parameter in the URL.
- **Remediation Plan**: Introduce resource ownership and planner assignment validation in `SubmissionsService`.

---

### ARCH-001: Frontend Submissions Still Bound to LocalStorage (Medium Severity)
- **Status**: Open (Medium)
- **Location**: `frontend/src/lib/services/formStorage.js`
- **Description**: The Next.js frontend currently stores submissions in browser `localStorage` (`jdi_client_submissions`) instead of synchronizing with NestJS `/api/submissions`. Only user auth is connected to the backend.
- **Impact**: Submissions submitted on one device or browser do not appear on an advisor's machine; data is lost if browser storage is cleared.
- **Remediation Plan**: Wire `formStorage.js` or replace with an API submission client calling `/api/submissions`.

---

### ARCH-002: Untyped `Mixed` Schema for Client Financial Data (Low-Medium Severity)
- **Status**: Open (Medium)
- **Location**: `server/src/submissions/schemas/submission.schema.ts`
- **Description**: `formData` and `reportData` are defined as `MongooseSchema.Types.Mixed`, permitting arbitrary unvalidated JSON objects to be stored in the database.
- **Impact**: Missing schema-level data validation; potential data corruption or schema drift.
- **Remediation Plan**: Define structured Mongoose sub-schemas for Incomes, Expenses, Assets, Liabilities, Investments, Goals, and Retirement profiles.

---

### TEST-001: Zero Automated Tests in Repository (Medium Severity)
- **Status**: Open (Medium)
- **Location**: `server/` and `frontend/`
- **Description**: Neither the frontend nor the server currently has an automated test suite configured (no Jest, Vitest, Supertest, or Playwright dependencies).
- **Impact**: High risk of regression when refactoring or modifying financial calculations.
- **Remediation Plan**: Install and configure Jest in `server/` for calculation engine unit tests and Supertest for API integration tests.

---

### BUILD-001: Next.js 16 Turbopack PostCSS Panic during `next build` on Windows (Medium Severity)
- **Status**: Open (Medium)
- **Location**: `frontend/`
- **Description**: Running `npm run build` (`next build`) in `frontend` triggers a Turbopack internal process exit error during PostCSS evaluation of `globals.css` (`node process exited before we could connect to it with exit code: 0`).
- **Impact**: Production build fails under default Turbopack build pipeline on Windows.
- **Remediation Plan**: Configure build script or `next.config.mjs` to bypass Turbopack for production builds (`next build --webpack` or `@tailwindcss/postcss` alignment) or update Next.js patch release.
