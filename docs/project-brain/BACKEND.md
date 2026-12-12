# Backend: NestJS Architecture & Conventions

## 1. Directory Structure
```
server/
├── src/
│   ├── main.ts                      # NestFactory bootstrap, CORS, ValidationPipe, port
│   ├── app.module.ts                # Root module, MongooseModule, ConfigModule
│   ├── app.controller.ts            # Basic root health controller
│   ├── app.service.ts               # Basic root health service
│   ├── auth/                        # Authentication & RBAC Module
│   │   ├── auth.controller.ts       # /api/auth routes (login, me, users, logs)
│   │   ├── auth.service.ts          # Auth business logic, bcrypt, JWT, UserLog
│   │   ├── auth.module.ts           # Imports Mongoose schemas for User & UserLog
│   │   ├── dto/
│   │   │   ├── login.dto.ts         # Validation for login payload
│   │   │   └── create-user.dto.ts   # Validation for user creation payload
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts    # Bearer token verification guard
│   │   │   └── roles.guard.ts       # RBAC role verification guard
│   │   ├── decorators/
│   │   │   ├── roles.decorator.ts   # @Roles(...) metadata decorator
│   │   │   └── current-user.decorator.ts # @CurrentUser() request extractor
│   │   └── schemas/
│   │       ├── user.schema.ts       # User Mongoose schema & UserRole enum
│   │       └── user-log.schema.ts   # Audit logging Mongoose schema
│   └── submissions/                 # Submissions Module
│       ├── submissions.controller.ts # /api/submissions endpoints
│       ├── submissions.service.ts    # Submission database CRUD logic
│       ├── submissions.module.ts     # Mongoose registration for Submission
│       ├── dto/
│       │   ├── create-submission.dto.ts # Submission creation DTO
│       │   └── update-submission.dto.ts # Submission update DTO
│       └── schemas/
│           └── submission.schema.ts     # Submission Mongoose schema & status enum
├── seed-users.js                    # Database user seeding utility
├── test-db.js                       # Standalone MongoDB Atlas connectivity script
├── package.json                     # Dependencies, scripts
└── tsconfig.json                    # TypeScript compiler configuration
```

---

## 2. Server Configuration (`main.ts`)
- **Port**: Configurable via `PORT` environment variable (defaults to 5000).
- **CORS**: Configured using `CORS_ORIGIN` (defaults to `http://localhost:3000`), supporting comma-separated origins and credentials (`credentials: true`).
- **Global Prefix**: All routes are mounted under `/api` (`app.setGlobalPrefix('api')`).
- **Validation**: Global `ValidationPipe` enabled with `whitelist: true` and `transform: true`.

---

## 3. Key Services & Logic

### `AuthService`
- **Password Hashing**: Employs `bcryptjs` with salt round 10.
- **Token Generation**: Uses `jsonwebtoken` with 24-hour expiration. Payload: `{ id, username, email, role }`.
- **User Creation Guarding**: Enforces that only `SUPER_ADMIN` can create other `SUPER_ADMIN` accounts.
- **Audit Logging**: Inserts immutable log records in `user_logs` capturing action, status, user ID, IP address, and User-Agent.

### `SubmissionsService`
- Handles storing raw client intake profiles, querying non-archived submissions, updating profiles, and deleting submissions.
- **CRITICAL IDENTIFIED GAP**: `SubmissionsController` currently lacks `@UseGuards(JwtAuthGuard, RolesGuard)`! It is currently accessible publicly without authentication. This must be prioritized for remediation.
