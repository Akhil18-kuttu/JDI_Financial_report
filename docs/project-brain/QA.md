# Quality Assurance (QA) Guidelines & Acceptance Criteria

## 1. QA Philosophy
A feature is never marked complete merely because compilation passes or the "happy path" works once. QA evaluates the system through the lens of a critical end-user and a malicious external attacker.

---

## 2. Standard Feature Acceptance Criteria

Before signing off on any user story or bug fix, verify:

### 1. Happy Path Acceptance
- Workflow completes smoothly without console errors or layout shifting.
- Data successfully persists to MongoDB Atlas and survives page reload.

### 2. Form & Boundary Validation
- All required inputs highlight missing fields with human-readable error labels.
- Number fields reject non-numeric inputs and negative figures where inappropriate.
- Long text fields enforce character limits without layout overflow.
- Currency fields maintain consistent `₹` formatting.

### 3. State & Error Resilience
- If backend is offline or network fails, user receives a clean, non-technical notification with a retry option.
- Submitting a form twice in rapid succession is blocked (debounce/disable submit button).
- Autosaved drafts restore cleanly upon browser refresh.

### 4. RBAC & Access Verification
- Non-logged-in users attempting to access `/admin` or `/superadmin` are redirected to `/adminlogin`.
- Session expiration automatically clears tokens and logs out user cleanly.
- `STAFF` users cannot access user management or deletion features.

### 5. Multi-Device & Print Fidelity
- Tested across standard viewports (375px mobile, 768px tablet, 1440px desktop).
- The 2-page report prints on exactly two sheets of A4 paper without stray blank pages.
