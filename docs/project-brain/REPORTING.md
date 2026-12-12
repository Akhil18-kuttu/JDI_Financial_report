# Reporting: Advisory Report Engine & PDF Generation

## 1. Overview
The JDI Wealth Advisory Report is a 2-page financial health assessment and strategic roadmap provided to clients following advisory review.

- **Frontend Route**: `/admin/report?id=<submissionId>`
- **Print Optimization**: Configured in `frontend/src/app/globals.css` with `@media print` rules enforcing A4 dimensions (210mm x 297mm).
- **Export Capabilities**: Browser native print to PDF and programmatic client download via `pdfExport.js`.

---

## 2. Report Layout Structure

### Page 1: Financial Assessment & Net Worth
1. **Header**: Official JDI Wealth logo, report date, confidentiality notice, client reference ID.
2. **Client & Family Profile**: Table listing client, age, DOB, occupation, and family dependents.
3. **Monthly Cash Flow**:
   - Monthly Income breakdown (Salary/Business, Rental, Other).
   - Monthly Expenses breakdown (Living costs, Loan EMIs, Savings).
   - Net Monthly Surplus and Annual Surplus.
4. **Recommended Monthly Income Allocation**:
   - High-contrast SVG Donut Chart with color-coded legend:
     - 40% Living Expenses
     - 25% or 55% Investments
     - 30% Housing Loan (if applicable)
     - 5% Emergency Fund
5. **Assets & Liabilities Grid**:
   - Liquid Assets (Savings, FDs)
   - Long-Term Assets (PPF/EPF, Real Estate, Mutual Funds)
   - Liabilities (Home, Car, Credit Cards, Personal Loans)
   - Calculated Net Worth
6. **Risk Management & Emergency Readiness**:
   - Emergency Fund target vs current liquid funds.
   - Life Insurance need vs current active cover.
   - Health Insurance adequacy assessment.

### Page 2: Goal Roadmap, Projections & Retirement
1. **Financial Goals Roadmap**:
   - Priority-ordered goals (e.g. Child Education, Home Purchase, Wealth Creation).
   - Present Cost, Inflation Rate, Future Cost (FV), and Required Monthly SIP.
2. **Step-Up SIP Projection Table**:
   - Visualizes annual SIP increments (e.g., 10% annual step-up) showing compounding impact.
3. **Retirement & 30-Year Pension Plan Simulation**:
   - Retirement horizon (current age to retirement age).
   - Inflation-adjusted post-retirement monthly living expenses.
   - Required retirement corpus vs existing retirement savings gap.
   - 30-Year drawdown projection table modeling inflation adjustments and residual capital.
4. **19-Year Cash Flow Statement**:
   - Year-by-year modeling of income growth, recurring expenses, goal expenditures, and net surplus.
5. **Action Plan & Advisor Endorsement**:
   - Bulleted recommendations by priority.
   - Certified Financial Planner signature block and disclaimer.

---

## 3. Print & Rendering Optimization
- Print styling forces page breaks between Page 1 and Page 2:
  ```css
  @media print {
    .page-break-after {
      page-break-after: always;
      break-after: page;
    }
    body {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
  }
  ```
- Interactive buttons (Back, Print, Download, Share) are wrapped in `.no-print` classes and hidden during print generation.
