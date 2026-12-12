# Architecture Decision Records (ADR)

## ADR-001: Separation into Next.js Frontend and NestJS Backend
- **Date**: 2026-11-14
- **Status**: Accepted
- **Context**: The project began as a monolithic Next.js prototype with client-side `localStorage`. To support enterprise RBAC, multi-user concurrency, authoritative financial calculations, and secure database persistence, the architecture was bifurcated into a standalone Next.js frontend (`frontend/`) and a NestJS REST API backend (`server/`).
- **Decision**: Maintain distinct `frontend/` (Next.js 16) and `server/` (NestJS 10) directories.
- **Alternatives Considered**: Next.js Server Actions with direct Mongoose connection. Rejected because client requirements specify a dedicated backend API with strict separation of concerns, independent scaling, and multi-client support (web, mobile, third-party integrations).
- **Security Impact**: Isolates database credentials strictly to the backend application server.
- **Consequences**: Requires explicit CORS configuration and consistent DTO contract management.

---

## ADR-002: Use MongoDB Atlas as Primary Persistence Store
- **Date**: 2026-11-14
- **Status**: Accepted
- **Context**: JDI Wealth client intake involves polymorphic, highly dynamic data structures (variable numbers of income streams, family members, assets, liabilities, and customized financial goals).
- **Decision**: Deploy MongoDB Atlas using Mongoose ODM in NestJS.
- **Reason**: Document-oriented model matches the multi-section financial intake hierarchy naturally without rigid relational join overhead.
- **Alternatives Considered**: PostgreSQL, MySQL. Rejected due to dynamic nesting of client-provided assets and goals.
- **Security Impact**: MongoDB connection is restricted via IP whitelisting; database port is not exposed to public traffic.
- **Consequences**: Demands strict Mongoose schema validation and NoSQL injection safeguards.

---

## ADR-003: Single Authoritative Backend Calculation Engine
- **Date**: 2026-11-14
- **Status**: Accepted (In Progress)
- **Context**: Calculations currently exist primarily in frontend utilities (`frontend/src/lib/utils/calculations.js`). This risks mathematical inconsistency between UI previews, stored database records, and generated advisory PDF reports.
- **Decision**: Centralize all 38 core financial equations into an authoritative NestJS backend calculation engine (`server/src/calculations/`). The frontend will consume computed figures from the API for authoritative reporting, keeping client-side calculations solely for instantaneous UI slider feedback.
- **Security Impact**: Prevents client-side manipulation of advisory figures.
- **Consequences**: Backend must expose calculation simulation endpoints for interactive draft editing.
