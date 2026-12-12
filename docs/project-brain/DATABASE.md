# Database: MongoDB Atlas & Mongoose Schemas

## 1. Database Configuration
- **Host**: MongoDB Atlas Cluster (`cluster0.qsfb2ij.mongodb.net`)
- **Database Name**: `financial_planning`
- **Connection**: Managed via `@nestjs/mongoose` using Mongoose 8.9.5.
- **Connection String**: Loaded dynamically from `MONGODB_URI` in `server/.env`.
- **Connectivity Testing**: Verified by `node test-db.js`.

---

## 2. Collections & Schemas

### Collection 1: `users`
Defined in `server/src/auth/schemas/user.schema.ts`.

| Field | Type | Modifiers / Attributes | Description |
|---|---|---|---|
| `_id` | ObjectId | Auto-generated | Document identifier |
| `username` | String | required, unique, trim, lowercase | System login handle |
| `email` | String | required, unique, trim, lowercase | Registered email address |
| `password` | String | required | Bcrypt-hashed password |
| `role` | String (Enum) | default: `STAFF` | One of `SUPER_ADMIN`, `ADMIN`, `PLANNER`, `STAFF` |
| `isActive` | Boolean | default: `true` | Account active flag |
| `lastLoginAt` | Date | default: `null` | Timestamp of most recent successful login |
| `createdBy` | String | default: `null` | Username of creator or `SYSTEM_SEED` |
| `createdAt` | Date | auto (timestamps) | Document creation time |
| `updatedAt` | Date | auto (timestamps) | Document modification time |

### Collection 2: `user_logs`
Defined in `server/src/auth/schemas/user-log.schema.ts`.

| Field | Type | Modifiers | Description |
|---|---|---|---|
| `_id` | ObjectId | Auto-generated | Document identifier |
| `userId` | String | default: `null` | ID of associated user |
| `username` | String | default: `null` | Handle of associated user |
| `action` | String | required | `LOGIN`, `LOGOUT`, `CREATE_USER`, `DELETE_USER` |
| `status` | String | required | `SUCCESS` or `FAILED` |
| `ipAddress` | String | default: `null` | Client IP address |
| `userAgent` | String | default: `null` | Client browser User-Agent string |
| `details` | Mixed | default: `{}` | Context metadata (e.g. failure reason) |
| `createdAt` | Date | auto (timestamps) | Log event timestamp |

### Collection 3: `submissions`
Defined in `server/src/submissions/schemas/submission.schema.ts`.

| Field | Type | Modifiers | Description |
|---|---|---|---|
| `_id` | ObjectId | Auto-generated | Document identifier |
| `fullName` | String | required, trim | Client's full name |
| `email` | String | optional, trim | Client's email address |
| `mobile` | String | optional, trim | Client's 10-digit mobile number |
| `dob` | String | optional | Client date of birth |
| `gender` | String | optional | Client gender |
| `city` | String | optional | Client city of residence |
| `occupation` | String | optional | Client occupation / profession |
| `status` | String (Enum) | default: `NEW` | `NEW`, `UNDER REVIEW`, `INFORMATION REQUIRED`, `VERIFIED`, `CALCULATING`, `REPORT READY`, `SENT` |
| `formData` | Mixed | default: `{}` | Complete 11-step client intake payload |
| `reportData` | Mixed | default: `{}` | Calculated financial results and projections |
| `isArchived` | Boolean | default: `false` | Soft-deletion flag |
| `createdAt` | Date | auto (timestamps) | Intake submission timestamp |
| `updatedAt` | Date | auto (timestamps) | Last edit timestamp |

---

## 3. Database Architecture Gaps & Optimization Needs
1. **Index Optimization**:
   - `users.email` and `users.username` have unique indexes.
   - `submissions` currently lacks secondary indexes on `{ status: 1 }` and `{ createdAt: -1 }`.
2. **Schema Strong Typing**:
   - `submissions.formData` is currently defined as `Schema.Types.Mixed`. It should be refactored into typed embedded sub-schemas for Incomes, Expenses, Assets, Liabilities, Investments, Goals, and Retirement.
3. **Data Protection**:
   - Sensitive financial fields should be evaluated for application-level encryption at rest where required by banking/wealth compliance.
