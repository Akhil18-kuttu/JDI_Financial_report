---
name: jdi-project-dev
description: >-
  Project development guide for the JDI Wealth Client Financial Planning & Advisory
  System (Next.js 16 + React 19 + Tailwind CSS v4 + React Hook Form + Zod). Use
  when developing features, fixing bugs, running lint/build checks, or modifying
  routes, forms, calculations, or printable reports in this repository.
---

# JDI Wealth Project Development Guide

## Tech Stack & Configuration

- **Framework**: Next.js `16.4.5` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true` in `next.config.mjs`).
- **UI**: React `19.3.0`, Tailwind CSS v4 (`@tailwindcss/postcss`, `@tailwindcss/turbopack`), `lucide-react`.
- **Forms & Validation**: `react-hook-form` (`^7.91.0`), `@hookform/resolvers`, `zod` (`^4.6.7`).
- **Path Alias**: `@/*` maps to `./src/*` (`jsconfig.json`).

> [!IMPORTANT]
> Per `AGENTS.md`, this project uses Next.js 16 with breaking changes from older versions. Always consult `node_modules/next/dist/docs/` before writing or refactoring Next.js APIs.

## Directory & Route Map

| Path | Purpose |
| :--- | :--- |
| `src/app/page.jsx` | Redirects `/` to `/form`. |
| `src/app/form/page.jsx` | Renders `ClientFinancialWizard` (`src/components/form/ClientFinancialWizard.jsx`). |
| `src/app/adminlogin/page.jsx` | Advisor/Admin login portal (`admin@jdiwealth.com` / `admin@password123`). |
| `src/app/admin/page.jsx` | Admin dashboard with KPI cards, status filters, and live `BroadcastChannel`/`storage` sync. |
| `src/app/admin/edit/page.jsx` | Full-page advisor editor for all 10 client financial sections (`?id=<submissionId>` or `?id=new`). |
| `src/app/admin/report/page.jsx` | Printable 2-page A4 financial report (`?id=<submissionId>`). |
| `src/lib/services/formStorage.js` | `localStorage` persistence (`jdi_client_form_draft`, `jdi_client_submissions`, `jdi_admin_session`) and `SUBMISSION_STATUSES`. |
| `src/lib/services/mockData.js` | `sampleClientData` and pre-populated mock submissions for testing. |
| `src/lib/utils/calculations.js` | Core financial math helpers (income, expenses, surplus, assets, liabilities, net worth, SIP, future goal cost). |
| `src/lib/utils/reportEngine.js` | `generateClientReportData(submission)` implementing the 38 core financial equations. |
| `src/lib/utils/formatters.js` | INR formatting/parsing (`formatINR`, `parseINR`), date formatting, and `calculateAgeFromDOB`. |
| `src/lib/utils/pdfExport.js` | Print / PDF export helpers for the report view. |
| `src/lib/validations/clientFormSchema.js` | Zod validation schemas (e.g., `personalInfoSchema`). |

## Development Commands & Verification

1. **Start dev server**:
   ```bash
   npm run dev
   ```
2. **Run ESLint**:
   ```bash
   npm run lint
   ```
   - Note: Existing codebase has `react-hooks/set-state-in-effect` and `react/no-unescaped-entities` lint errors in legacy pages/components; verify any files you touch introduce zero new lint errors.
3. **Run production build**:
   ```bash
   npm run build
   ```
   - Note: `src/app/layout.jsx` uses `next/font/google` (`Geist` and `Geist Mono`), which requires network access to `fonts.googleapis.com` during `next build` unless switched to `next/font/local`.
