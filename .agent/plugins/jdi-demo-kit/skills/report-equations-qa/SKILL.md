---
name: report-equations-qa
description: >-
  Verification checklist for the 38 core financial equations and printable 2-page
  A4 report in JDI Wealth. Use when modifying calculations.js, reportEngine.js,
  or the report view at /admin/report.
---

# Report Equations & Print QA

## Key Files

- `src/lib/utils/calculations.js` — Base financial formulas (income, expenses, surplus, assets, liabilities, net worth, future goal cost, required monthly SIP).
- `src/lib/utils/reportEngine.js` — `generateClientReportData(submission)` implementing the 38 core equations (income distribution 40/25-55/30/5%, goal projections, 19-year cash flow, 30-year pension plan).
- `src/app/admin/report/page.jsx` — 2-page A4 report UI and `@media print` styles.
- `src/lib/utils/pdfExport.js` — PDF/print export utilities.

## Verification Checklist

1. **Zero `NaN` / `Infinity` Guards**: Test with empty arrays (`assets: []`, `liabilities: []`, `goals: []`) and zero income/expenses.
2. **Housing Loan Branching**: Verify recommended income distribution switches cleanly between `hasHousingLoan === true` (25% investment, 30% housing loan) and `false` (55% investment, 0% housing loan).
3. **Print Layout**: Open `/admin/report?id=<submissionId>` and check Print Preview (`A4` portrait) to ensure Page 1 and Page 2 do not spill onto a third page.
