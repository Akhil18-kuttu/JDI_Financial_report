# Testing Strategy & Automated Test Suite

## 1. Current Test State & Inventory

| Tier | Existing Test Capabilities | Framework | Status / Gap |
|---|---|---|---|
| **Database** | `server/test-db.js` | Node.js script | Functional connectivity test for MongoDB Atlas |
| **Server Unit/Integration** | None | Jest (not yet configured) | Critical Gap: Need Jest setup in `server/package.json` |
| **Frontend Unit** | None | Jest / Vitest (not yet configured) | Critical Gap: Need test suite for calculations and forms |
| **E2E Automation** | None | Playwright (planned) | Critical Gap: Need Playwright test scripts |

---

## 2. Target Test Architecture

```
Testing Pipeline
   ├── 1. Unit Tests: Jest
   │      ├── Financial calculation engine (100% coverage target)
   │      ├── Validation schema parsing
   │      └── Auth password hashing and token generation
   ├── 2. Integration Tests: Supertest + In-Memory Mongo
   │      ├── /api/auth/* routes (login, me, users, logs)
   │      └── /api/submissions/* CRUD with RBAC enforcement
   ├── 3. E2E Tests: Playwright
   │      ├── Client form submission flow (/form)
   │      ├── Admin login & dashboard verification (/admin)
   │      ├── Client editor recalculation (/admin/edit)
   │      └── Report rendering and print formatting (/admin/report)
   └── 4. Security Tests: Automated OWASP Suites
          ├── BOLA / IDOR tests
          ├── Privilege escalation verification
          └── NoSQL injection payload resistance
```

---

## 3. Mandatory Testing Commands (To Be Configured)
- `npm run test`: Executes unit tests.
- `npm run test:e2e`: Runs Playwright end-to-end browser journeys.
- `npm run test:cov`: Generates test coverage reports.
- `npm run test:db`: Verifies live MongoDB Atlas connectivity (`server/test-db.js`).

---

## 4. Test Discipline Rules
1. Never delete or disable a failing test to force a build to pass.
2. Every bug fix must be accompanied by a regression unit or integration test recreating the bug condition.
3. Every financial equation update must be verified against predefined mathematical benchmark fixtures.
