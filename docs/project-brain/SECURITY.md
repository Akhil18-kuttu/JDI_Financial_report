# Security Architecture & OWASP Compliance

## 1. Security Baseline & Tenets
Financial management platforms demand enterprise-grade defense against common web vulnerabilities (OWASP Top 10) and unauthorized financial disclosure.

---

## 2. Threat Analysis & Mitigations

### 1. Broken Object Level Authorization (BOLA / IDOR)
- **Threat**: Attackers iterating submission IDs (e.g. `GET /api/submissions/67890`) to access other clients' confidential financial statements.
- **Current State**: Submissions controller has no guards! Any anonymous actor can read or alter all client submissions.
- **Required Action**: Immediately apply `JwtAuthGuard` and `RolesGuard` to `SubmissionsController`, with resource-level authorization checks.

### 2. Broken Authentication
- **Threat**: Credential brute forcing, credential stuffing, or stolen JWT tokens.
- **Mitigation**:
  - Passwords hashed using bcrypt (10 rounds).
  - Explicit rate limiting on `/api/auth/login` (NestJS Throttler).
  - Audit logging of all failed and successful login attempts in `user_logs`.
  - Disabling account immediately terminates authentication.

### 3. NoSQL Injection
- **Threat**: Injecting MongoDB query operators (`{ "$gt": "" }`, `$where`) in JSON payloads.
- **Mitigation**:
  - Global `ValidationPipe` with `whitelist: true` strips unexpected keys.
  - Strongly typed DTOs reject operator injection.
  - Parameterized Mongoose queries; zero string concatenation in queries.

### 4. Cross-Site Scripting (XSS)
- **Threat**: Malicious scripts entered in notes, names, or remarks executing in the advisor dashboard or printed PDF.
- **Mitigation**:
  - React automatically escapes values rendered in JSX.
  - Input validation strips control characters and scripts from text fields.
  - Enforce Content Security Policy (CSP) headers.

### 5. Cross-Origin Resource Sharing (CORS)
- **Threat**: Unauthorized domains querying the backend API.
- **Mitigation**:
  - NestJS CORS is restricted to explicit origins specified in `CORS_ORIGIN` (defaults to `http://localhost:3000`). Wildcard `*` is strictly forbidden.

### 6. Mass Assignment
- **Threat**: Injecting privileged fields (`role: 'SUPER_ADMIN'`, `isArchived: false`) inside user or submission update requests.
- **Mitigation**:
  - `ValidationPipe` configured with `whitelist: true, forbidNonWhitelisted: true`.
  - DTOs explicitly define accepted fields only.

---

## 3. Security Checklist for Every Endpoint
Before committing any new or modified API route, verify:
1. Who is permitted to access it?
2. Who must be rejected?
3. What happens if no token is provided? (Must be 401)
4. What happens if a tampered token is provided? (Must be 401)
5. What happens if an expired token is provided? (Must be 401)
6. What happens if a disabled user requests it? (Must be 401/403)
7. Can an attacker manipulate the resource ID parameter? (IDOR test)
8. Can an attacker inject unexpected fields? (Mass assignment test)
9. Can an attacker escalate privileges?
10. Does the response sanitize sensitive internal data?
