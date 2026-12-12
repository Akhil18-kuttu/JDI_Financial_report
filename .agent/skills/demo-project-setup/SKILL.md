---
name: demo-project-setup
description: >-
  Step-by-step runbook to set up, run, verify, and reset the JDI Wealth demo
  project locally or prepare it for Vercel deployment. Use when onboarding,
  setting up a demo environment, or verifying end-to-end client and admin flows.
---

# Demo Project Setup & Verification Runbook

## 1. Local Environment Setup

1. Ensure Node.js (v18+ / v20+ LTS) and npm are installed.
2. Install dependencies from the repository root:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` (redirects automatically to `/form`).

## 2. End-to-End Demo Walkthrough

Verify all primary demo flows in order:

1. **Client Intake (`/form`)**:
   - Click **Fill Sample Data** (loads `sampleClientData` from `src/lib/services/mockData.js`) or enter client details manually.
   - Submit the form and confirm the submission success state appears.
2. **Advisor Login (`/adminlogin`)**:
   - Sign in with demo credentials:
     - Username: `admin@jdiwealth.com` (or `admin`)
     - Password: `admin@password123`
   - Alternatively, use the **Fill Demo Credentials** button on the login card.
3. **Admin Dashboard (`/admin`)**:
   - Confirm the newly submitted client appears in the submissions list (synced via `localStorage` and `BroadcastChannel`).
   - Test search, status filtering (`NEW`, `UNDER REVIEW`, `VERIFIED`, `REPORT READY`, etc.), and the client profile drawer.
4. **Advisor Data Editor (`/admin/edit?id=<submissionId>`)**:
   - Edit client income, expenses, assets, liabilities, goals, or retirement fields and verify live Net Worth / Surplus recalculation.
   - Test creating a client directly via `/admin/edit?id=new`.
5. **Printable 2-Page Report (`/admin/report?id=<submissionId>`)**:
   - Verify the 2-page A4 report renders financial projections, SVG donut chart, and cash-flow/pension tables.
   - Test print preview (`Ctrl+P`) to confirm `@media print` A4 portrait formatting.

## 3. Resetting Demo State

All demo data is stored client-side in `localStorage` (defined in `src/lib/services/formStorage.js`):
- `jdi_client_form_draft` — in-progress client form draft
- `jdi_client_submissions` — submitted client records
- `jdi_admin_session` — active admin login session

To reset the demo to a clean state, clear those three keys in browser DevTools → Application → Local Storage and reload.

## 4. Production Build & Deployment Check

1. Run `npm run build` in an environment with internet access (required for `next/font/google` to fetch `Geist` and `Geist Mono`).
2. For Vercel deployment, use default Next.js settings (`npm install`, `npm run build`, output `.next`) or run `npx vercel`.
