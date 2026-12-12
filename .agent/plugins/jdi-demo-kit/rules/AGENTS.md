# JDI Wealth Demo Kit Rules

- **Next.js 16 Compliance**: Always verify Next.js 16 APIs in `node_modules/next/dist/docs/` before modifying routing, caching, or metadata in `src/app/`.
- **Storage Key Consistency**: Keep `STORAGE_KEYS` in `src/lib/services/formStorage.js` (`jdi_client_form_draft`, `jdi_client_submissions`, `jdi_admin_session`) consistent across form, admin, and report views.
- **Separation of Concerns**: Keep form input/validation in `src/components/form/` and `src/lib/validations/clientFormSchema.js`, and keep financial formulas in `src/lib/utils/calculations.js` and `src/lib/utils/reportEngine.js`.
- **Print & Currency Formatting**: Use `formatINR` / `parseINR` from `src/lib/utils/formatters.js` for all monetary values and preserve `@media print` A4 portrait rules when editing `src/app/admin/report/page.jsx`.
