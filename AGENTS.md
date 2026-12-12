<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# JDI Financial Manager — Master Project Agent Instructions

Welcome to the **JDI Financial Manager** codebase. Every AI agent, subagent, and human engineer operating in this repository MUST adhere strictly to the rules, architecture, and governance outlined below.

---

## 1. Project Purpose & System Overview
JDI Financial Manager is a production financial planning, client intake, and wealth advisory platform built for [JDI Wealth](https://www.jdiwealth.com/).

The system provides:
1. **Client Financial Intake Wizard (`/form`)**: An 11-step structured data collection tool capturing client demographics, family dependents, income streams, living expenses, assets, liabilities, existing investments, financial goals, retirement expectations, and risk parameters.
2. **Advisor & Administration Suite (`/admin`, `/admin/edit`, `/admin/report`, `/superadmin`)**: An authenticated portal allowing wealth advisors and administrators to review submissions, edit client financial records with live recalculations, execute the 38 Core Financial Equations, and print pixel-perfect 2-page A4 advisory reports.

---

## 2. Technology Stack & Servers
- **Frontend**: Next.js 16.4.5 (App Router), React 19.3.0, Tailwind CSS v4, React Hook Form, Zod.
  - Development Server: `http://localhost:3000`
- **Backend**: NestJS 10.4.15, Node.js, Express 5.0.0, TypeScript 5.7.3, Mongoose 8.9.5, bcryptjs, jsonwebtoken.
  - Development Server: `http://localhost:5000/api`
- **Database**: MongoDB Atlas (`cluster0.qsfb2ij.mongodb.net/financial_planning`).
  - Managed via Mongoose in `server/src/app.module.ts`.
- **Architecture**:
  `Browser ──▶ Next.js (Port 3000) ──▶ NestJS REST API (Port 5000) ──▶ MongoDB Atlas`
  **The frontend must NEVER connect directly to MongoDB.**

---

## 3. Repository Directory Structure
```
JDI/
├── frontend/                        # Next.js 16 client application
│   ├── src/
│   │   ├── app/                     # App Router pages (/form, /admin, /admin/edit, /admin/report, /superadmin)
│   │   ├── components/              # Modular UI components (form wizard, admin tables, modals)
│   │   └── lib/                     # Client services, calculation utilities, schemas
│   └── package.json
├── server/                          # NestJS 10 REST API backend
│   ├── src/
│   │   ├── main.ts                  # NestJS bootstrap, CORS, ValidationPipe
│   │   ├── app.module.ts            # Root module & MongoDB Atlas Mongoose connection
│   │   ├── auth/                    # JWT authentication, RBAC, User schema, UserLog schema
│   │   └── submissions/             # Submissions controller, service, schema
│   └── package.json
├── docs/
│   └── project-brain/               # Persistent Project Brain knowledge repository
├── .agents/
│   └── skills/                      # 16 Specialized Antigravity Project Skills
├── AGENTS.md                        # Master project instructions (this file)
└── README.md                        # Project documentation
```

---

## 4. Backend Rules (NestJS)
1. **Modular Architecture**: Features must be encapsulated in domain modules under `server/src/` (`auth`, `submissions`, `users`, `calculations`, `reports`, `audit`, `health`, `common`, `config`).
2. **Thin Controllers**: Controllers only handle routing, guards, and DTO extraction. All business rules and database mutations belong in `@Injectable()` services.
3. **Mandatory DTOs & Validation**:
   - Every request payload must be typed with a dedicated DTO.
   - Global `ValidationPipe({ whitelist: true, transform: true })` must be maintained in `main.ts` to prevent mass-assignment attacks.
4. **Standard Status Codes**: Return standard HTTP status codes (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `500`).
5. **Sanitized Errors**: Never leak raw Mongoose errors, server stack traces, or internal server paths to API consumers.

---

## 5. Frontend Rules (Next.js & React)
1. **The Frontend is Never the Security Boundary**:
   - Hiding or disabling buttons does **NOT** provide security. All permissions must be enforced by backend guards.
   - Client-side routes must be protected using session checks and automatic redirection to `/adminlogin` upon 401 Unauthorized responses.
2. **App Router Conventions**:
   - Use Server Components by default for static layout shells.
   - Mark interactive components with `"use client"` at the top.
   - Extract calculations, formatters, and API wrappers into `frontend/src/lib/`.
3. **Form & State Management**:
   - Validate form steps using Zod schemas (`clientFormSchema.js`).
   - Provide clear visual indicators for loading, autosaving, field errors, and submission states.
4. **Print & A4 Layout**: Maintain exact A4 page breaks and styling in `@media print` for the 2-page report in `/admin/report`.

---

## 6. Database Rules (MongoDB & Mongoose)
1. **Backend-Only Access**: The frontend must never have direct network access, driver access, or credentials to MongoDB Atlas.
2. **NoSQL Injection Defense**:
   - Never pass arbitrary client query objects to Mongoose (`$where`, `$regex`, `$gt`).
   - Validate MongoDB ObjectIds with `isValidObjectId()` before querying by ID.
3. **Indexing & Query Hygiene**:
   - Frequently queried fields (`status`, `createdAt`, `email`) must be indexed.
   - Always paginate collection queries; unbounded `find()` queries are forbidden.
   - Use `.lean()` for read-only query operations to minimize memory consumption.

---

## 7. Security Rules (OWASP Principles)
1. **Authentication**:
   - Never store or log plaintext passwords. Use bcrypt with minimum 10 rounds.
   - Never expose password hashes or sensitive tokens in responses.
   - Immediately reject logins for disabled accounts (`isActive: false`).
2. **Authorization & RBAC**:
   - The system recognizes four roles: `SUPER_ADMIN`, `ADMIN`, `PLANNER`, `STAFF`.
   - Prevent vertical privilege escalation: `ADMIN` cannot create `SUPER_ADMIN`.
   - Prevent horizontal privilege escalation (IDOR): Planners can only access assigned records; clients can only access their own submissions via secure tokens.
   - **Remediation Requirement**: Apply `JwtAuthGuard` and `RolesGuard` to `SubmissionsController`.
3. **Secret Management**:
   - Never commit `.env` or production credentials to Git.
   - Use environment variables for `MONGODB_URI`, `JWT_SECRET`, `PORT`, and `CORS_ORIGIN`.

---

## 8. Financial Calculation Rules
1. **Authoritative Backend Engine**:
   - The backend calculation engine is authoritative.
   - Formulas must never be duplicated across frontend and backend; any calculation must be verified by automated unit tests.
   - Architecture: `Verified Data ──▶ Calculation Engine ──▶ Calculation Results ──▶ Report Generation`.
2. **The 38 Core Equations**:
   - Every financial formula (Income, Surplus, 40/25/30/5 Distribution, Emergency Fund, Net Worth, Life Cover Need, Future Cost FV, Required Monthly SIP, Step-Up SIP, 19-Year Cash Flow, 30-Year Pension Simulation) must be covered by automated unit tests with standard and boundary fixtures.
3. **Formatting & Rounding**:
   - Display monetary values in Indian Rupee format (`₹1,50,000`) using `Intl.NumberFormat('en-IN')`.
   - Round final monetary values to whole rupees. Avoid floating-point rounding artifacts.

---

## 9. Testing & QA Rules
1. **Testing Levels**:
   - Unit tests for services and calculation logic.
   - Integration tests with Supertest and MongoDB.
   - E2E tests with Playwright covering client intake, advisor dashboard, and report printing.
2. **The 7-Dimension QA Matrix**:
   Evaluate every feature across: Positive, Negative, Boundary, Security, Regression, Usability, and Error resilience.
3. **Discipline**:
   - Never delete failing tests to force a build to pass.
   - After code changes, always verify: `npm run lint`, `npm run build`, and `npm test`.

---

## 10. Deployment Rules
1. **Production Topology**: Cloudflare ──▶ Nginx Reverse Proxy ──▶ Next.js (3000) + NestJS (5000) ──▶ MongoDB Atlas (Port 27017, IP-whitelisted).
2. **Traffic Rules**: HTTPS only (Port 443), HSTS headers enabled, restricted CORS origins, no public database ports.
3. **Process Supervision**: Run both frontend and backend using PM2 with automatic restart on crash.

---

## 11. Project Brain & Context Rules
1. **Persistent Knowledge**: AI agents must never rely on conversational memory alone. Authoritative project knowledge is maintained in `docs/project-brain/`.
2. **Consult Before Changing**: Before making major architectural or security changes, consult the relevant `docs/project-brain/*.md` file.
3. **Update After Completing**:
   - Architectural decisions ──▶ Update `docs/project-brain/DECISIONS.md`
   - Bugs or security risks discovered ──▶ Update `docs/project-brain/KNOWN_ISSUES.md`
   - Features completed ──▶ Update `docs/project-brain/CHANGELOG.md`

---

## 12. Development Workflow (Mandatory Sequence)
```
USER REQUIREMENT
       │
       ▼
PROJECT-BRAIN REVIEW
       │
       ▼
CODEBASE INSPECTION & ARCHITECTURE ANALYSIS
       │
       ▼
SECURITY & RBAC ANALYSIS
       │
       ▼
IMPLEMENTATION PLAN
       │
       ▼
IMPLEMENTATION
       │
       ▼
UNIT / INTEGRATION / SECURITY / QA TESTS
       │
       ▼
BUILD & LINT VERIFICATION
       │
       ▼
FINAL CODE REVIEW & PROJECT BRAIN SYNCHRONIZATION
       │
       ▼
COMPLETION REPORT
```
