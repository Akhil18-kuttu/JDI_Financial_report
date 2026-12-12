---
name: demo-data-seeder
description: >-
  Guide for managing, customizing, and extending demo/mock client financial
  profiles and localStorage seed data in JDI Wealth. Use when adding demo
  personas, updating mock submissions, or resetting prototype storage.
---

# Demo Data Seeder

## Key Files

- `src/lib/services/mockData.js` — Defines `sampleClientData` and mock client submissions.
- `src/lib/services/formStorage.js` — Defines `defaultFormValues`, `STORAGE_KEYS`, `SUBMISSION_STATUSES`, and CRUD helpers for `localStorage`.

## Adding or Updating a Demo Persona

1. Inspect `defaultFormValues` in `src/lib/services/formStorage.js` so all expected fields (`incomes`, `expenses`, `assets`, `liabilities`, `investments`, `goals`, `retirementAge`, etc.) match the schema.
2. Add or update the persona in `src/lib/services/mockData.js` using numeric or INR-parseable string values compatible with `parseINR`.
3. Verify the persona in:
   - `/form` (via **Fill Sample Data** if `sampleClientData` is updated)
   - `/admin/edit?id=<id>` (check Net Worth and Surplus totals)
   - `/admin/report?id=<id>` (check all tables and SVG donut chart render without `NaN` or overflow)
