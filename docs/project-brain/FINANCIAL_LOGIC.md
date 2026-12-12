# Financial Domain & Calculation Engine

## 1. Mathematical Architecture & Principles
The financial planning engine in JDI Financial Manager converts raw client financial entries into actionable advisory recommendations, portfolio allocations, insurance recommendations, and long-term cash flow models.

### Golden Architecture Rule
```
Verified Client Data  ──▶  Authoritative Calculation Engine  ──▶  Calculation Results  ──▶  Report Generation
```
- Financial formulas must **never** be duplicated across frontend and backend.
- The backend calculation engine must be authoritative.
- Every financial equation must be covered by automated unit tests with boundary and edge case assertions.

---

## 2. Core Equations Reference (Selected Key Equations)

### Equation 1: Annual Income
$$\text{Annual Income} = \text{Total Monthly Income} \times 12$$

### Equation 2 & 3: Total Monthly Income & Expenses
- Incomes are normalized to monthly values (annual income divided by 12).
- Expenses encompass household, education, medical, rent, travel, loan EMIs, insurance, and miscellaneous.

### Equation 4 & 5: Monthly and Annual Surplus
$$\text{Monthly Surplus} = \text{Total Monthly Income} - \text{Total Monthly Expenses}$$
$$\text{Annual Surplus} = \text{Monthly Surplus} \times 12$$

### Equations 6–10: Recommended Income Distribution
- **Living Expenses**: $40\%$ of Monthly Income
- **Housing Loan EMI**: $30\%$ of Monthly Income (if housing loan exists, else $0\%$)
- **Emergency Fund**: $5\%$ of Monthly Income
- **Investments for Goals**: $25\%$ of Monthly Income (if housing loan exists) or $55\%$ (if no housing loan)

### Equations 11 & 12: Emergency Fund
- **Target Emergency Fund**: $6 \times \text{Total Monthly Income}$
- **Additional Fund Required**: $\max(0, \text{Target} - \text{Existing Liquid Funds})$

### Equations 13–15: Net Worth
$$\text{Net Worth} = \sum \text{Assets} - \sum \text{Liabilities}$$

### Equation 16 & 17: Life Insurance Need (Human Life Value Approach)
$$\text{Required Life Cover} = (\text{Annual Income} \times 10) + \text{Total Liabilities} - \text{Liquid Assets}$$
$$\text{Additional Cover Needed} = \max(0, \text{Required Life Cover} - \text{Existing Life Cover})$$

### Equation 19: Future Value of Goal
$$\text{FV} = \text{PV} \times (1 + r)^n$$
- $\text{PV}$: Present cost of goal
- $r$: Expected inflation rate (e.g. $6\%$ for general goals, $8-10\%$ for education)
- $n$: Years remaining to goal

### Equation 20: Required Monthly SIP for Goal
$$\text{SIP} = \frac{\text{Net Target FV}}{\left[\frac{(1 + i)^m - 1}{i}\right] \times (1 + i)}$$
- $i = r / 12$ (Monthly expected rate of return)
- $m = n \times 12$ (Total compounding months)
- $\text{Net Target FV} = \text{FV} - \left(\text{Existing Allocation} \times (1 + r)^n\right)$

---

## 3. Formatting Standards
- **Currency**: Indian Rupee (`INR` / `₹`) formatted via `Intl.NumberFormat('en-IN')` (e.g. `₹1,50,000`).
- **Rounding**: All final monetary figures are rounded to whole numbers.
- **Negative Balances**: Displayed cleanly with minus signs or parentheses (`-₹25,000`).
