# Authentication: JDI Financial Manager

## 1. Authentication Architecture

The system uses standard JSON Web Tokens (JWT) for stateless session authentication between the Next.js frontend and NestJS API backend.

```
Client (Browser)                           NestJS Backend
   │                                             │
   │─── POST /api/auth/login ───────────────────▶│
   │    { usernameOrEmail, password }            │
   │                                             │ Verify credentials via bcrypt
   │                                             │ Create JWT with role & userId
   │◀── 200 OK { accessToken, user } ───────────│ Record login in user_logs
   │                                             │
   │─── GET /api/auth/me ───────────────────────▶│
   │    Header: Authorization: Bearer <token>    │ JwtAuthGuard validates token
   │◀── 200 OK { authenticated: true, user } ───│
```

---

## 2. Token Details & Lifecycle
- **Algorithm**: HMAC SHA-256 (`HS256`).
- **Secret**: Loaded from `JWT_SECRET` in `server/.env`.
- **Expiration**: 24 Hours (`24h`).
- **Payload**:
  ```json
  {
    "id": "6735c0...",
    "username": "superadmin@123",
    "email": "superadmin@123@gmail.com",
    "role": "SUPER_ADMIN",
    "iat": 1731570000,
    "exp": 1731656400
  }
  ```

---

## 3. Account Status & Invalidation Rules
- **Disabled Accounts**: The login handler in `auth.service.ts` verifies `user.isActive`. If `false`, login is aborted with `401 Unauthorized` and an audit entry is created.
- **Session Timeout Handling**: In `frontend/src/lib/services/authService.js`, the client proactively inspects token expiration timestamp (`exp`). If expired or if the server returns 401, the client automatically clears all storage tokens and redirects to `/adminlogin?reason=session_timeout`.

---

## 4. Current Implementation Gaps
1. **Refresh Token Flow**: The system currently relies on a single 24-hour access token without a refresh token mechanism.
2. **Client Token Storage**: Tokens are saved in browser `localStorage` and `document.cookie`. Moving to HTTP-only, `SameSite=Strict` cookies would mitigate XSS token-stealing risks.
3. **MFA**: Multi-factor authentication is not yet implemented for privileged roles (`SUPER_ADMIN`).
