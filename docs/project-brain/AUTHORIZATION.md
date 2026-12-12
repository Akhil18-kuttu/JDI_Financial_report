# Authorization & RBAC: JDI Financial Manager

## 1. Role-Based Access Control (RBAC) Hierarchy

The platform implements four distinct organizational roles:

```
SUPER_ADMIN  ──▶ Full system access, user creation/deletion, full audit logs
      │
    ADMIN    ──▶ Operational administration, user creation (non-superadmin), full client management
      │
   PLANNER   ──▶ Financial analysis, calculation adjustments, report generation
      │
    STAFF    ──▶ Client onboarding, data entry completeness check
```

---

## 2. Guard Implementation

### `JwtAuthGuard` (`server/src/auth/guards/jwt-auth.guard.ts`)
- Extracts the Bearer token from the `Authorization` request header.
- Decodes and validates signature and expiration against `JWT_SECRET`.
- Attaches the verified user payload to the Express `req.user` object.

### `RolesGuard` (`server/src/auth/guards/roles.guard.ts`)
- Reads the `@Roles(...)` metadata using NestJS `Reflector`.
- Validates whether `req.user.role` matches the allowed roles.
- Returns `403 Forbidden` if unauthorized.

---

## 3. RBAC Permissions Matrix

| Endpoint | Allowed Roles | Description |
|---|---|---|
| `POST /api/auth/login` | Public | Authentication |
| `GET /api/auth/me` | Authenticated (All Roles) | Current user profile |
| `POST /api/auth/logout` | Authenticated (All Roles) | Logout audit logging |
| `POST /api/auth/create-user` | `SUPER_ADMIN`, `ADMIN` | Create staff/admin users |
| `GET /api/auth/users` | `SUPER_ADMIN`, `ADMIN` | List system users |
| `DELETE /api/auth/users/:id` | `SUPER_ADMIN` | Remove user account |
| `GET /api/auth/logs` | `SUPER_ADMIN` | View security audit logs |
| `POST /api/submissions` | Public / Client | Submit intake questionnaire |
| `GET /api/submissions` | `ADMIN`, `PLANNER`, `STAFF` | List client submissions *(Gap: Currently Public!)* |
| `GET /api/submissions/:id` | `ADMIN`, `PLANNER`, `STAFF` | Fetch single submission *(Gap: Currently Public!)* |
| `PATCH /api/submissions/:id` | `ADMIN`, `PLANNER` | Edit submission or status *(Gap: Currently Public!)* |
| `DELETE /api/submissions/:id` | `SUPER_ADMIN`, `ADMIN` | Delete submission *(Gap: Currently Public!)* |

---

## 4. Privilege Escalation Defenses
1. **Vertical Privilege Escalation**:
   - `ADMIN` role is blocked from creating or promoting accounts to `SUPER_ADMIN` in `AuthService.createUser()`:
     ```typescript
     if (currentUser.role !== UserRole.SUPER_ADMIN && createUserDto.role === UserRole.SUPER_ADMIN) {
       throw new ForbiddenException('Only Super Admins can create Super Admin accounts');
     }
     ```
   - Regular users cannot alter their own role via any update endpoint.
2. **Horizontal Privilege Escalation (IDOR)**:
   - Resource-level ownership checks must be added to `SubmissionsService` so that planners can only access submissions assigned to them, while clients can only view their own submissions via secure tokens.
