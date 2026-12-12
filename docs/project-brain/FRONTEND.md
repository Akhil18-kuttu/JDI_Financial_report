# Frontend: Next.js 16 Architecture & Conventions

## 1. Directory Structure
```
frontend/
├── src/
│   ├── app/                         # Next.js App Router
│   │   ├── layout.jsx               # Root HTML shell, fonts, global metadata
│   │   ├── globals.css              # Tailwind CSS v4 directives & print styles
│   │   ├── page.jsx                 # Root redirect to /form
│   │   ├── form/page.jsx            # Multi-step intake wizard page
│   │   ├── adminlogin/page.jsx      # Advisor login screen
│   │   ├── admin/
│   │   │   ├── page.jsx             # Admin submissions dashboard
│   │   │   ├── edit/page.jsx        # Full client profile editor
│   │   │   └── report/page.jsx      # 2-Page printable advisory report
│   │   └── superadmin/page.jsx      # Super admin user management & logs
│   ├── components/
│   │   ├── admin/                   # Admin modals (ShareReportModal, etc.)
│   │   └── form/                    # Form wizard step components (Steps 1-11)
│   └── lib/
│       ├── services/                # authService, formStorage, mockData
│       ├── utils/                   # calculations, formatters, reportEngine, pdfExport
│       └── validations/             # clientFormSchema (Zod schemas)
├── public/                          # Static assets (logos, icons)
├── package.json                     # Dependencies and scripts
└── next.config.mjs                  # Next.js configuration
```

---

## 2. Key Components & Implementation Details

### Multi-Step Wizard (`frontend/src/components/form/ClientFinancialWizard.jsx`)
- 11-step interactive stepper with step completion indicators (`StepIndicator.jsx`).
- Uses `react-hook-form` coupled with `zod` via `@hookform/resolvers/zod`.
- Supports "Fill Mock Data" button for instantaneous testing of complete client profiles.
- Autosaves draft changes to browser `localStorage` to prevent client data loss.

### Client Data Editor (`frontend/src/app/admin/edit/page.jsx`)
- Provides advisors with an interface to add, remove, and update line items across all 10 financial sections.
- Dynamically recalculates:
  - Total Monthly Income
  - Total Monthly Expenses
  - Monthly Surplus
  - Total Assets
  - Total Liabilities
  - Net Worth

### 2-Page Advisory Report (`frontend/src/app/admin/report/page.jsx`)
- Designed specifically to match the official JDI Wealth advisory document.
- Page 1:
  - Header with JDI Wealth logo and client metadata.
  - Client & Family Profile Table.
  - Monthly Income & Expenditure Table.
  - Recommended Monthly Income Distribution with high-contrast SVG Donut Chart.
  - Current Asset & Liability Breakdown with Net Worth calculation.
  - Emergency Fund & Risk Cover analysis.
- Page 2:
  - Financial Goals & Required SIP Schedule.
  - Step-Up SIP Projections.
  - Retirement Corpus & 30-Year Pension Plan Simulation.
  - 19-Year Cash Flow Statement.
  - Actionable Financial Recommendations and Advisor Signature Block.
- Print CSS (`@media print` in `globals.css`):
  - Forces standard A4 portrait sizing (`size: A4 portrait; margin: 8mm 10mm;`).
  - Strict page break controls (`break-after: page;` on page 1).

---

## 3. Current State & Known Gaps in Frontend
- **Dual-State Storage**: The frontend currently reads submissions from `localStorage` in `formStorage.js`, while `authService.js` makes live REST calls to NestJS. The submissions workflow needs to be fully migrated to call NestJS `/api/submissions`.
- **Token Security**: Tokens are currently stored in `localStorage` and client cookies (`document.cookie`). Transition to HTTP-only secure cookies is recommended for production.
