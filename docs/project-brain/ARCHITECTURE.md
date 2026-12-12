# Architecture: JDI Financial Manager

## 1. System Topology

```
Browser Client
   │
   ├── HTTP/HTTPS (Port 3000)
   ▼
Next.js 16 (App Router) — Frontend UI Tier
   │
   ├── REST API Calls (CORS: http://localhost:3000 -> http://localhost:5000)
   ├── Headers: Authorization: Bearer <JWT>
   ▼
NestJS 10 — Application & API Tier (Port 5000)
   │
   ├── Mongoose ODM (Encrypted TLS Connection)
   ▼
MongoDB Atlas — Data Storage Tier (Cloud)
```

---

## 2. Tier Boundaries & Responsibilities

### Tier 1: Client & Presentation Tier (`frontend/`)
- **App Router Pages**:
  - `/`: Automatic redirect to `/form`.
  - `/form`: Client intake wizard (11 interactive steps).
  - `/adminlogin`: Advisor authentication portal.
  - `/admin`: Real-time submission queue, KPI metrics, client search and filtering.
  - `/admin/edit?id=...`: Interactive client profile editor with instant Net Worth and Surplus updates.
  - `/admin/report?id=...`: Advisory report preview and A4 print view.
  - `/superadmin`: System user management and security audit log inspection.
- **Service Layer (`frontend/src/lib/services/`)**:
  - `authService.js`: Manages login requests, JWT decoding, local session timeout, and authenticated fetch requests (`authFetch`).
  - `formStorage.js`: Handles draft persistence and submission processing.
  - `mockData.js`: Generates mock financial client profiles for testing.
- **Rules**:
  - **Zero Direct Database Access**: The frontend must never communicate directly with MongoDB.
  - **No Security Reliance**: The frontend cannot enforce security; UI hiding is cosmetic only.

### Tier 2: Application & API Tier (`server/`)
- Built with NestJS modular architecture.
- **`AppModule`**: Bootstraps application, imports `ConfigModule`, connects to MongoDB Atlas using `MongooseModule.forRootAsync`, and registers feature modules.
- **`AuthModule`**: Handles user authentication, bcrypt password hashing, JWT issuance, `JwtAuthGuard`, `RolesGuard`, and access logging in `user_logs`.
- **`SubmissionsModule`**: Exposes CRUD endpoints for client submissions in `submissions` collection.
- **Target Planned Modules**:
  - `UsersModule`: Dedicated user administration.
  - `CalculationsModule`: Authoritative backend financial calculation engine.
  - `ReportsModule`: Report generation and PDF compilation.
  - `AuditModule`: Centralized compliance logging.
  - `HealthModule`: Uptime and system health checks.

### Tier 3: Persistence Tier (MongoDB Atlas)
- Managed cloud MongoDB Atlas cluster (`cluster0.qsfb2ij.mongodb.net/financial_planning`).
- Two active collections:
  - `users`: Credentials, assigned roles, active status, and audit stamps.
  - `user_logs`: Security audit log entries (logins, logouts, user creations).
  - `submissions`: Raw client financial intake datasets, status tracking, and report snapshots.
