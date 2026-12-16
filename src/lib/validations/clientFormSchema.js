import { z } from "zod";

// Regex for valid Indian 10-digit mobile numbers (starting with 6, 7, 8, or 9)
const indianMobileRegex = /^[6-9]\d{9}$/;

// Regex for valid Indian PAN (5 uppercase letters, 4 digits, 1 uppercase letter)
const indianPanRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

// Upper bound for monetary inputs (₹1 Lakh Crore) to prevent overflow
const MAX_MONETARY_AMOUNT = 1_000_000_000_000;

/**
 * Sanitizes text input by stripping HTML angle brackets and control characters
 * to protect against XSS and malformed payloads.
 */
export function sanitizeText(val) {
  if (typeof val !== "string") return "";
  return val
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim();
}

const sanitizedOptionalText = (maxLen = 120, label = "Field") =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => sanitizeText(val ?? ""))
    .pipe(z.string().max(maxLen, `${label} must be under ${maxLen} characters`))
    .optional()
    .default("");

// Helper for numeric inputs that can be numbers or strings
const nonNegativeNumber = (fieldName = "Amount", max = MAX_MONETARY_AMOUNT) =>
  z
    .union([z.number(), z.string()])
    .transform((val) => {
      if (typeof val === "number") return val;
      if (!val) return 0;
      const cleaned = String(val).replace(/,/g, "").trim();
      if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return NaN;
      return parseFloat(cleaned);
    })
    .pipe(
      z
        .number({ invalid_type_error: `${fieldName} must be a valid number` })
        .finite(`${fieldName} must be a finite number`)
        .min(0, `${fieldName} cannot be negative`)
        .max(max, `${fieldName} exceeds maximum allowed limit`)
    )
    .optional()
    .default(0);

const optionalNonNegativeNumber = (fieldName = "Amount", max = MAX_MONETARY_AMOUNT) =>
  z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || String(val).trim() === "") return 0;
      if (typeof val === "number") return val;
      const cleaned = String(val).replace(/,/g, "").trim();
      if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return NaN;
      return parseFloat(cleaned);
    })
    .pipe(
      z
        .number({ invalid_type_error: `${fieldName} must be a valid number` })
        .finite(`${fieldName} must be a finite number`)
        .min(0, `${fieldName} cannot be negative`)
        .max(max, `${fieldName} exceeds maximum allowed limit`)
    )
    .optional()
    .default(0);

/**
 * Step 1: Primary Personal Information Schema (Mandatory Core + Optional PAN/Nominee)
 */
export const personalInfoSchema = z.object({
  fullName: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(2, "Full name is required (at least 2 characters)")
        .max(100, "Full name must be under 100 characters")
    ),
  dob: z
    .string()
    .min(1, "Date of birth is required")
    .refine((val) => {
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return false;
      return d <= new Date();
    }, "Date of birth cannot be in the future")
    .refine((val) => {
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return false;
      const today = new Date();
      let age = today.getFullYear() - d.getFullYear();
      const m = today.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
      return age >= 18 && age <= 100;
    }, "Client must be between 18 and 100 years old"),
  age: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((val) => {
      if (val === null || val === undefined || val === "") return undefined;
      const n = Number(val);
      return Number.isFinite(n) ? n : undefined;
    }),
  gender: z.enum(["Male", "Female", "Other"], {
    error: "Please select a gender",
  }),
  mobile: z
    .string()
    .transform((val) => val.replace(/\D/g, "").slice(0, 10))
    .pipe(
      z
        .string()
        .regex(
          indianMobileRegex,
          "Enter a valid 10-digit Indian mobile number starting with 6-9"
        )
    ),
  email: z
    .string()
    .transform((val) => sanitizeText(val).toLowerCase())
    .pipe(
      z
        .string()
        .email("Please enter a valid email address")
        .max(120, "Email must be under 120 characters")
    ),
  address: sanitizedOptionalText(250, "Address"),
  city: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(2, "City is required")
        .max(80, "City must be under 80 characters")
    ),
  state: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(2, "State is required")
        .max(80, "State must be under 80 characters")
    ),
  occupation: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(2, "Occupation is required")
        .max(80, "Occupation must be under 80 characters")
    ),
  residentialStatus: z
    .enum(["Residential", "NRI"], {
      error: "Please select residential status",
    })
    .optional()
    .default("Residential"),
  pan: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => sanitizeText(val ?? "").toUpperCase())
    .refine(
      (val) => val === "" || indianPanRegex.test(val),
      "Enter a valid 10-character PAN (e.g. ABCDE1234F)"
    ),
  nominee: sanitizedOptionalText(100, "Nominee name"),
  clientImage: z
    .union([z.string(), z.null(), z.undefined()])
    .optional()
    .default("")
    .transform((val) => (typeof val === "string" ? val : ""))
    .refine(
      (val) =>
        val === "" ||
        (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val) &&
          val.length <= 1_500_000),
      "Invalid image format or file too large"
    ),
  familyImage: z
    .union([z.string(), z.null(), z.undefined()])
    .optional()
    .default("")
    .transform((val) => (typeof val === "string" ? val : ""))
    .refine(
      (val) =>
        val === "" ||
        (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val) &&
          val.length <= 1_500_000),
      "Invalid image format or file too large"
    ),
});

/**
 * Step 2: Family Information Schema
 */
export const familyMemberSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Family member name is required"),
  relationship: z.string().trim().min(1, "Relationship is required"),
  dob: z.string().optional(),
  age: z.coerce.number().min(0, "Age cannot be negative").max(110, "Valid age required"),
  occupation: z.string().trim().optional(),
  isDependent: z.boolean().default(true),
});

export const familyInfoSchema = z.object({
  familyMembers: z.array(familyMemberSchema).default([]),
});

/**
 * Step 3: Income Schema
 */
export const incomeItemSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["Salary", "Business", "Rental", "Pension", "Investments", "Other"], {
    errorMap: () => ({ message: "Select income type" }),
  }).default("Salary"),
  frequency: z.enum(["monthly", "annual"]).default("monthly"),
  amount: optionalNonNegativeNumber("Income amount"),
  description: z.string().trim().optional(),
});

export const incomeSchema = z.object({
  incomes: z.array(incomeItemSchema).default([]),
});

/**
 * Step 4: Expenses Schema
 */
export const expensesSchema = z.object({
  expenses: z.object({
    household: optionalNonNegativeNumber("Household expense"),
    education: optionalNonNegativeNumber("Education expense"),
    medical: optionalNonNegativeNumber("Medical expense"),
    rent: optionalNonNegativeNumber("Rent expense"),
    loanEMI: optionalNonNegativeNumber("Loan EMI"),
    insurance: optionalNonNegativeNumber("Insurance premium"),
    travel: optionalNonNegativeNumber("Travel & Leisure"),
    other: optionalNonNegativeNumber("Other expense"),
  }),
});

/**
 * Step 5: Assets Schema
 */
export const assetItemSchema = z.object({
  id: z.string().optional(),
  type: z.enum(
    ["Savings Account", "Fixed Deposit (FD)", "PPF", "Mutual Funds", "Real Estate", "Gold", "EPF / PF", "Stocks", "Other"],
    { errorMap: () => ({ message: "Select asset type" }) }
  ),
  institution: z.string().trim().min(1, "Institution/asset name is required"),
  currentValue: nonNegativeNumber("Asset value"),
  description: z.string().trim().optional(),
});

export const assetsSchema = z.object({
  assets: z.array(assetItemSchema).default([]),
});

/**
 * Step 6: Liabilities Schema
 */
export const liabilityItemSchema = z.object({
  id: z.string().optional(),
  type: z.enum(
    ["Home Loan", "Car/Vehicle Loan", "Personal Loan", "Gold Loan", "Credit Card", "Education Loan", "Other Loan"],
    { errorMap: () => ({ message: "Select liability type" }) }
  ),
  lender: z.string().trim().optional(),
  outstandingAmount: nonNegativeNumber("Outstanding amount"),
  emi: nonNegativeNumber("Monthly EMI"),
  interestRate: optionalNonNegativeNumber("Interest rate").refine(
    (val) => val >= 0 && val <= 100,
    { message: "Interest rate must be between 0% and 100%" }
  ),
  remainingTenureMonths: optionalNonNegativeNumber("Remaining tenure"),
});

export const liabilitiesSchema = z.object({
  liabilities: z.array(liabilityItemSchema).default([]),
});

/**
 * Step 7: Existing Investments Schema
 */
export const investmentItemSchema = z.object({
  id: z.string().optional(),
  type: z.enum(
    ["Mutual Funds", "Direct Equity", "PPF/EPF", "NPS", "Fixed Deposits / Bonds", "Real Estate", "Gold / Sovereign Gold Bonds", "Cryptocurrency / Alternative", "Other"],
    { errorMap: () => ({ message: "Select investment type" }) }
  ),
  name: z.string().trim().min(1, "Investment scheme/name is required"),
  currentValue: nonNegativeNumber("Current value"),
  monthlySIP: optionalNonNegativeNumber("Monthly SIP"),
  initialInvestment: optionalNonNegativeNumber("Initial lump sum"),
  expectedReturn: optionalNonNegativeNumber("Expected return").refine(
    (val) => val >= 0 && val <= 50,
    { message: "Expected return must be between 0% and 50%" }
  ),
  linkedGoal: z.string().trim().optional(),
  maturityDate: z.string().optional(),
});

export const investmentsSchema = z.object({
  investments: z.array(investmentItemSchema).default([]),
});

/**
 * Step 8: Financial Goals Schema
 */
export const financialGoalItemSchema = z.object({
  id: z.string().optional(),
  category: z.string().default("Other"),
  goalName: z.string().trim().default("Milestone Goal"),
  beneficiary: z.string().trim().default("Self"),
  currentCost: optionalNonNegativeNumber("Current estimated cost"),
  targetYear: z.coerce.number().default(2030),
  yearsRemaining: z.coerce.number().default(5),
  inflationRate: optionalNonNegativeNumber("Inflation rate"),
  expectedReturn: optionalNonNegativeNumber("Expected return"),
  allocatedInvestment: optionalNonNegativeNumber("Allocated existing investment"),
  priority: z.enum(["High", "Medium", "Low"]).default("High"),
});

export const financialGoalsSchema = z.object({
  goals: z.array(financialGoalItemSchema).default([]),
});

/**
 * Step 9: Retirement & Pension Schema
 */
export const retirementBaseSchema = z.object({
  currentAge: z.coerce.number().min(18, "Age must be at least 18").max(90, "Enter valid age").optional().or(z.literal("")),
  retirementAge: z.coerce
    .number()
    .min(40, "Retirement age must be at least 40")
    .max(90, "Retirement age must be under 90")
    .optional()
    .or(z.literal("")),
  currentRetirementSavings: optionalNonNegativeNumber("Retirement savings"),
  desiredMonthlyIncome: optionalNonNegativeNumber("Desired retirement income"),
  existingPension: optionalNonNegativeNumber("Existing pension"),
  expectedPensionIncrease: optionalNonNegativeNumber("Expected pension increase %").refine(
    (val) => val >= 0 && val <= 20,
    { message: "Pension increase rate must be between 0% and 20%" }
  ),
  lifeExpectancy: z.coerce
    .number()
    .min(60, "Life expectancy must be at least 60")
    .max(120, "Enter valid life expectancy")
    .optional()
    .or(z.literal("")),
  otherRetirementNotes: z.string().trim().optional(),
});

export const retirementSchema = retirementBaseSchema
  .refine((data) => !data.currentAge || !data.retirementAge || Number(data.retirementAge) > Number(data.currentAge), {
    message: "Retirement age must be greater than current age",
    path: ["retirementAge"],
  })
  .refine((data) => !data.lifeExpectancy || !data.retirementAge || Number(data.lifeExpectancy) > Number(data.retirementAge), {
    message: "Life expectancy must be greater than retirement age",
    path: ["lifeExpectancy"],
  });

/**
 * Step 10: Additional Information Schema
 */
export const additionalInfoSchema = z.object({
  lifeInsuranceCover: optionalNonNegativeNumber("Life insurance cover"),
  healthInsuranceCover: optionalNonNegativeNumber("Health insurance cover"),
  hasWill: z.boolean().default(false),
  hasEmergencyFund: z.boolean().default(false),
  plannerNotes: z.string().trim().optional(),
  documentNames: z.array(z.string()).default([]),
});

/**
 * Step 11: Review & Confirmation Schema
 */
export const reviewConfirmationSchema = z.object({
  confirmationAgreed: z.literal(true, {
    errorMap: () => ({
      message: "You must confirm that the provided information is accurate before submitting.",
    }),
  }),
});

/**
 * Combined Complete Client Financial Form Schema
 */
export const clientFinancialFormSchema = z
  .object({
    ...personalInfoSchema.shape,
    ...familyInfoSchema.shape,
    ...incomeSchema.shape,
    ...expensesSchema.shape,
    ...assetsSchema.shape,
    ...liabilitiesSchema.shape,
    ...investmentsSchema.shape,
    ...financialGoalsSchema.shape,
    ...retirementBaseSchema.shape,
    ...additionalInfoSchema.shape,
    ...reviewConfirmationSchema.shape,
  })
  .refine((data) => !data.currentAge || !data.retirementAge || Number(data.retirementAge) > Number(data.currentAge), {
    message: "Retirement age must be greater than current age",
    path: ["retirementAge"],
  })
  .refine((data) => !data.lifeExpectancy || !data.retirementAge || Number(data.lifeExpectancy) > Number(data.retirementAge), {
    message: "Life expectancy must be greater than retirement age",
    path: ["lifeExpectancy"],
  });

/**
 * Maps step number (1 - 11) to field keys for scoped step validation
 */
export const STEP_FIELDS = {
  1: ["fullName", "dob", "age", "gender", "mobile", "email", "address", "city", "state", "occupation", "residentialStatus"],
  2: ["familyMembers"],
  3: ["incomes"],
  4: [
    "expenses.household",
    "expenses.education",
    "expenses.medical",
    "expenses.rent",
    "expenses.loanEMI",
    "expenses.insurance",
    "expenses.travel",
    "expenses.other",
  ],
  5: ["assets"],
  6: ["liabilities"],
  7: ["investments"],
  8: ["goals"],
  9: [
    "currentAge",
    "retirementAge",
    "currentRetirementSavings",
    "desiredMonthlyIncome",
    "existingPension",
    "expectedPensionIncrease",
    "lifeExpectancy",
    "otherRetirementNotes",
  ],
  10: ["lifeInsuranceCover", "healthInsuranceCover", "hasWill", "hasEmergencyFund", "plannerNotes"],
  11: ["confirmationAgreed"],
};

/**
 * Step configuration metadata
 */
export const WIZARD_STEPS = [
  { id: 1, key: "personal", label: "Personal", title: "Personal Information", description: "Your basic contact & professional details" },
  { id: 2, key: "family", label: "Family", title: "Family Details", description: "Spouse, children & other dependents" },
  { id: 3, key: "income", label: "Income", title: "Income Sources", description: "Salary, business, rental & other earnings" },
  { id: 4, key: "expenses", label: "Expenses", title: "Monthly Expenses", description: "Living, household & debt obligations" },
  { id: 5, key: "assets", label: "Assets", title: "Assets & Holdings", description: "Real estate, gold, savings & accounts" },
  { id: 6, key: "liabilities", label: "Liabilities", title: "Liabilities & Loans", description: "Home, auto, personal loans & cards" },
  { id: 7, key: "investments", label: "Investments", title: "Existing Investments", description: "Mutual funds, equity, PF & SIPs" },
  { id: 8, key: "goals", label: "Goals", title: "Financial Goals", description: "Milestones you want to achieve" },
  { id: 9, key: "retirement", label: "Retirement", title: "Retirement & Pension", description: "Retirement corpus & golden years" },
  { id: 10, key: "additional", label: "Additional", title: "Additional Information", description: "Insurance, documents & notes" },
  { id: 11, key: "review", label: "Review", title: "Review & Submit", description: "Verify all details & submit for review" },
];

/**
 * Indian States & Union Territories for state recommendation datalist
 */
export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

/**
 * Goal presets matching Confidential Data.docx Financial Goal Summary
 */
export const CONFIDENTIAL_GOAL_PRESETS = [
  "Child-1 Graduation",
  "Child-1 Post Graduation",
  "Child-1 Marriage",
  "Child-2 Graduation",
  "Child-2 Post Graduation",
  "Child-2 Marriage",
  "Child-3 Graduation",
  "Child-3 Post Graduation",
  "Child-3 Marriage",
  "Vacation",
  "Buy / build a house",
  "Buy a car & bike",
  "Other Goals",
  "Retirement",
];

const optionalYearSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || String(val).trim() === "") return "";
    const n = Number(val);
    return Number.isFinite(n) ? Math.trunc(n) : NaN;
  })
  .refine((val) => {
    if (val === "") return true;
    const yr = new Date().getFullYear();
    return Number.isInteger(val) && val >= yr && val <= yr + 70;
  }, "Target year must be between current year and +70 years");

const optionalTenureSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || String(val).trim() === "") return "";
    const n = Number(val);
    return Number.isFinite(n) ? n : NaN;
  })
  .refine((val) => val === "" || (typeof val === "number" && val >= 0 && val <= 70), "Tenure must be between 0 and 70 years");

/**
 * Confidential Data Worksheet Intake Schema
 * - Primary personal details are mandatory.
 * - All financial worksheet sections (Family, Income/Expenses, Assets/Liabilities,
 *   Emergency/Insurance/Tax, Goals) are optional ("user choice") with strict validation when filled.
 */
export const confidentialIntakeSchema = personalInfoSchema.extend({
  // Optional Family Profile
  familyMembers: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z
          .string()
          .transform(sanitizeText)
          .pipe(z.string().min(2, "Please enter family member name").max(100)),
        relationship: z
          .string()
          .transform(sanitizeText)
          .pipe(z.string().min(1, "Relationship is required").max(50)),
        dob: sanitizedOptionalText(20, "DOB"),
        age: z.coerce
          .number({ invalid_type_error: "Age must be a number" })
          .min(0, "Age cannot be negative")
          .max(110, "Age must be 110 or less"),
        occupation: sanitizedOptionalText(80, "Occupation"),
      })
    )
    .max(15, "Maximum 15 family members allowed")
    .default([]),

  // Optional Monthly Income & Expenditure Statement
  incomeStatement: z
    .object({
      salaryBusiness: optionalNonNegativeNumber("Salary / Business income"),
      rentalIncome: optionalNonNegativeNumber("Rental income"),
      otherIncome: optionalNonNegativeNumber("Other income"),
    })
    .default({ salaryBusiness: 0, rentalIncome: 0, otherIncome: 0 }),

  expenseStatement: z
    .object({
      householdExpense: optionalNonNegativeNumber("Household expense"),
      monthlySavings: optionalNonNegativeNumber("Monthly savings"),
      loanEMI: optionalNonNegativeNumber("Loan EMI"),
    })
    .default({ householdExpense: 0, monthlySavings: 0, loanEMI: 0 }),

  // Optional Financial Assets & Liabilities
  assetStatement: z
    .object({
      fd: optionalNonNegativeNumber("Fixed Deposit (FD)"),
      sb: optionalNonNegativeNumber("Savings Bank (SB)"),
      shares: optionalNonNegativeNumber("Shares"),
      mutualFund: optionalNonNegativeNumber("Mutual Fund"),
      otherInvestment: optionalNonNegativeNumber("Other Investment"),
      gold: optionalNonNegativeNumber("Gold"),
      property: optionalNonNegativeNumber("Property"),
      otherPhysical: optionalNonNegativeNumber("Other Physical Assets"),
    })
    .default({
      fd: 0,
      sb: 0,
      shares: 0,
      mutualFund: 0,
      otherInvestment: 0,
      gold: 0,
      property: 0,
      otherPhysical: 0,
    }),

  liabilityStatement: z
    .object({
      housingLoan: optionalNonNegativeNumber("Housing Loan"),
      carLoan: optionalNonNegativeNumber("Car Loan"),
      creditCard: optionalNonNegativeNumber("Credit Card"),
      goldLoan: optionalNonNegativeNumber("Gold Loan"),
      personalLoan: optionalNonNegativeNumber("Personal Loan"),
      otherLoan: optionalNonNegativeNumber("Other Loans"),
    })
    .default({
      housingLoan: 0,
      carLoan: 0,
      creditCard: 0,
      goldLoan: 0,
      personalLoan: 0,
      otherLoan: 0,
    }),

  // Optional Emergency Fund, Insurance & Tax Planning
  emergencyFund: z
    .object({
      source: sanitizedOptionalText(100, "Emergency fund source"),
      institution: sanitizedOptionalText(100, "Institution"),
      amount: optionalNonNegativeNumber("Emergency fund amount"),
    })
    .default({ source: "", institution: "", amount: 0 }),

  termInsurance: z
    .object({
      sumAssured: optionalNonNegativeNumber("Term insurance sum assured"),
      policyNo: sanitizedOptionalText(60, "Policy number"),
      servicedBy: sanitizedOptionalText(100, "Serviced by"),
    })
    .default({ sumAssured: 0, policyNo: "", servicedBy: "" }),

  healthInsurance: z
    .object({
      familyCover: optionalNonNegativeNumber("Family health insurance cover"),
      policyNo: sanitizedOptionalText(60, "Policy number"),
      companyName: sanitizedOptionalText(100, "Company name"),
    })
    .default({ familyCover: 0, policyNo: "", companyName: "" }),

  taxPlanning: z
    .object({
      totalIncome: optionalNonNegativeNumber("Total income"),
      section80C: optionalNonNegativeNumber("Section 80(C)"),
      section80D: optionalNonNegativeNumber("Section 80(D)"),
      taxableIncome: optionalNonNegativeNumber("Taxable income"),
    })
    .default({ totalIncome: 0, section80C: 0, section80D: 0, taxableIncome: 0 }),

  // Optional Financial Goal Summary
  goalItems: z
    .array(
      z.object({
        id: z.string().optional(),
        goalName: z
          .string()
          .transform(sanitizeText)
          .pipe(z.string().min(2, "Goal name is required").max(100)),
        targetYear: optionalYearSchema,
        tenure: optionalTenureSchema,
        expectedCost: optionalNonNegativeNumber("Expected cost"),
      })
    )
    .max(25, "Maximum 25 goals allowed")
    .default([]),

  // Optional Yearly Vacation Plan (Excel cash flow model)
  vacationPlan: z
    .object({
      enabled: z.boolean().optional().default(false),
      startYear: optionalYearSchema,
      years: optionalTenureSchema,
      perYearCost: optionalNonNegativeNumber("Per year vacation cost"),
      sipPerMonth: optionalNonNegativeNumber("Vacation SIP/Month"),
      singleInvestment: optionalNonNegativeNumber("Vacation single investment"),
      expectedReturn: optionalNonNegativeNumber("Expected return", 100),
      sipAnnualTopup: optionalNonNegativeNumber("SIP annual topup", 100),
      inflation: optionalNonNegativeNumber("Vacation inflation", 100),
    })
    .optional()
    .default({
      enabled: false,
      startYear: "",
      years: 25,
      perYearCost: 0,
      sipPerMonth: 0,
      singleInvestment: 0,
      expectedReturn: 9,
      sipAnnualTopup: 5,
      inflation: 7,
    }),
});
