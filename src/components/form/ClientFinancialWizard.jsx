"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Send,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  UserRound,
  UsersRound,
  Wallet,
  Landmark,
  Compass,
  Plus,
  Trash2,
  RotateCcw,
  AlertCircle,
  Lock,
} from "lucide-react";
import {
  confidentialIntakeSchema,
  CONFIDENTIAL_GOAL_PRESETS,
} from "@/lib/validations/clientFormSchema";
import {
  submitFinancialForm,
  loadDraftFromStorage,
  saveDraftToStorage,
  clearDraftFromStorage,
} from "@/lib/services/formStorage";
import { sampleClientData } from "@/lib/services/mockData";
import { calculateAgeFromDOB, formatINR } from "@/lib/utils/formatters";
import SubmissionSuccess from "./SubmissionSuccess";

const defaultValues = {
  fullName: "",
  dob: "",
  gender: "",
  mobile: "",
  email: "",
  occupation: "",
  residentialStatus: "Residential",
  address: "",
  city: "",
  state: "",
  pan: "",
  nominee: "",
  clientImage: "",

  familyMembers: [],

  incomeStatement: {
    salaryBusiness: "",
    rentalIncome: "",
    otherIncome: "",
  },
  expenseStatement: {
    householdExpense: "",
    monthlySavings: "",
    loanEMI: "",
  },

  assetStatement: {
    fd: "",
    sb: "",
    shares: "",
    mutualFund: "",
    otherInvestment: "",
    gold: "",
    property: "",
    otherPhysical: "",
  },
  liabilityStatement: {
    housingLoan: "",
    carLoan: "",
    creditCard: "",
    goldLoan: "",
    personalLoan: "",
    otherLoan: "",
  },

  emergencyFund: {
    source: "",
    institution: "",
    amount: "",
  },
  termInsurance: {
    sumAssured: "",
    policyNo: "",
    servicedBy: "",
  },
  healthInsurance: {
    familyCover: "",
    policyNo: "",
    companyName: "",
  },
  taxPlanning: {
    totalIncome: "",
    section80C: "",
    section80D: "",
    taxableIncome: "",
  },

  goalItems: [],
  vacationPlan: {
    enabled: false,
    startYear: "",
    years: "25",
    perYearCost: "",
    sipPerMonth: "",
    singleInvestment: "",
    expectedReturn: "9",
    sipAnnualTopup: "5",
    inflation: "7",
  },
};

function toNum(val) {
  if (val === null || val === undefined || val === "") return 0;
  const n = Number(String(val).replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function preventInvalidNumberKeys(e) {
  if (["e", "E", "+", "-"].includes(e.key)) {
    e.preventDefault();
  }
}

/**
 * Normalizes the intake form into the unified submission schema
 * consumed by /admin, /admin/edit, and /admin/report.
 */
function normalizeSubmissionPayload(data) {
  const computedAge = calculateAgeFromDOB(data.dob) ?? "";

  const incomes = [];
  if (toNum(data.incomeStatement?.salaryBusiness) > 0) {
    incomes.push({
      id: "inc-salary",
      type: "Salary",
      frequency: "monthly",
      amount: String(toNum(data.incomeStatement.salaryBusiness)),
      description: "Salary / Business",
    });
  }
  if (toNum(data.incomeStatement?.rentalIncome) > 0) {
    incomes.push({
      id: "inc-rental",
      type: "Rental",
      frequency: "monthly",
      amount: String(toNum(data.incomeStatement.rentalIncome)),
      description: "Rental Income",
    });
  }
  if (toNum(data.incomeStatement?.otherIncome) > 0) {
    incomes.push({
      id: "inc-other",
      type: "Other",
      frequency: "monthly",
      amount: String(toNum(data.incomeStatement.otherIncome)),
      description: "Other Income",
    });
  }

  const expenses = {
    household: String(toNum(data.expenseStatement?.householdExpense)),
    education: "0",
    medical: "0",
    rent: "0",
    loanEMI: String(toNum(data.expenseStatement?.loanEMI)),
    insurance: "0",
    travel: "0",
    other: String(toNum(data.expenseStatement?.monthlySavings)),
  };

  const assets = [];
  const assetMap = [
    { key: "fd", type: "Fixed Deposit (FD)", label: "Fixed Deposit (FD)" },
    { key: "sb", type: "Savings Account", label: "Savings Bank (SB)" },
    { key: "shares", type: "Stocks", label: "Shares / Direct Equity" },
    { key: "mutualFund", type: "Mutual Funds", label: "Mutual Fund" },
    { key: "otherInvestment", type: "Other", label: "Other Investment" },
    { key: "gold", type: "Gold", label: "Gold (Approximate Value)" },
    { key: "property", type: "Real Estate", label: "Property (Approximate Value)" },
    {
      key: "otherPhysical",
      type: "Other",
      label: "Other Physical Assets (Approximate Value)",
    },
  ];
  assetMap.forEach(({ key, type, label }) => {
    const val = toNum(data.assetStatement?.[key]);
    if (val > 0) {
      assets.push({
        id: `ast-${key}`,
        type,
        institution: label,
        currentValue: String(val),
        description: label,
      });
    }
  });

  const liabilities = [];
  const liabilityMap = [
    { key: "housingLoan", type: "Home Loan", label: "Housing Loan" },
    { key: "carLoan", type: "Car/Vehicle Loan", label: "Car Loan" },
    { key: "creditCard", type: "Credit Card", label: "Credit Card" },
    { key: "goldLoan", type: "Gold Loan", label: "Gold Loan" },
    { key: "personalLoan", type: "Personal Loan", label: "Personal Loan" },
    { key: "otherLoan", type: "Other Loan", label: "Other Loans" },
  ];
  liabilityMap.forEach(({ key, type, label }) => {
    const val = toNum(data.liabilityStatement?.[key]);
    if (val > 0) {
      liabilities.push({
        id: `lia-${key}`,
        type,
        lender: label,
        outstandingAmount: String(val),
        emi: "0",
        interestRate: "0",
        remainingTenureMonths: "0",
      });
    }
  });

  const currentYear = new Date().getFullYear();
  const goals = (data.goalItems || []).map((g, idx) => {
    const targetYear = Number(g.targetYear) || currentYear + 5;
    const yearsRemaining =
      g.tenure !== "" && g.tenure !== undefined
        ? Number(g.tenure)
        : Math.max(1, targetYear - currentYear);
    return {
      id: g.id || `gol-${idx + 1}`,
      category: g.goalName?.toLowerCase().includes("retire")
        ? "Retirement"
        : g.goalName?.toLowerCase().includes("vacation")
        ? "Vacation"
        : g.goalName?.toLowerCase().includes("house")
        ? "Home"
        : g.goalName?.toLowerCase().includes("child")
        ? "Education"
        : "Other",
      goalName: g.goalName,
      beneficiary: "Self / Family",
      currentCost: String(toNum(g.expectedCost)),
      targetYear,
      yearsRemaining,
      inflationRate: 6,
      expectedReturn: 12,
      allocatedInvestment: "0",
      priority: "High",
    };
  });

  const efAmount = toNum(data.emergencyFund?.amount);
  const termCover = toNum(data.termInsurance?.sumAssured);
  const healthCover = toNum(data.healthInsurance?.familyCover);
  const vacationGoal = (data.goalItems || []).find((g) =>
    (g.goalName || "").toLowerCase().includes("vacation")
  );
  const vpPerYearCost = toNum(
    vacationGoal ? vacationGoal.expectedCost : data.vacationPlan?.perYearCost
  );
  const vpStartYear =
    Number(vacationGoal?.targetYear || data.vacationPlan?.startYear) ||
    currentYear + 2;
  const vpYears = Math.min(
    40,
    Math.max(1, Number(data.vacationPlan?.years) || 25)
  );
  const vacationPlan = {
    enabled: Boolean(vacationGoal || data.vacationPlan?.enabled || vpPerYearCost > 0),
    startYear: vpStartYear,
    years: vpYears,
    perYearCost: vpPerYearCost,
    sipPerMonth: data.vacationPlan?.sipPerMonth ? toNum(data.vacationPlan.sipPerMonth) : "",
    singleInvestment: data.vacationPlan?.singleInvestment ? toNum(data.vacationPlan.singleInvestment) : "",
    expectedReturn: Number(data.vacationPlan?.expectedReturn ?? 9),
    sipAnnualTopup: Number(data.vacationPlan?.sipAnnualTopup ?? 5),
    inflation: Number(data.vacationPlan?.inflation ?? 7),
  };

  return {
    fullName: data.fullName,
    dob: data.dob,
    age: computedAge,
    gender: data.gender,
    mobile: data.mobile,
    email: data.email,
    occupation: data.occupation,
    residentialStatus: data.residentialStatus || "Residential",
    address: data.address || "",
    city: data.city,
    state: data.state,
    pan: data.pan || "",
    nominee: data.nominee || "",
    clientImage: data.clientImage || "",
    familyMembers: (data.familyMembers || []).map((m, i) => ({
      id: m.id || `fam-${i + 1}`,
      name: m.name,
      relationship: m.relationship,
      dob: m.dob || "",
      age:
        m.age !== "" && m.age !== undefined
          ? Number(m.age)
          : m.dob
          ? calculateAgeFromDOB(m.dob) || 0
          : 0,
      occupation: m.occupation || "",
      isDependent: true,
    })),
    incomes,
    expenses,
    assets,
    liabilities,
    investments: [],
    goals,
    currentAge: computedAge,
    retirementAge: "60",
    currentRetirementSavings: "0",
    desiredMonthlyIncome: "0",
    existingPension: "0",
    expectedPensionIncrease: "5",
    lifeExpectancy: "85",
    otherRetirementNotes: "",
    lifeInsuranceCover: String(termCover),
    healthInsuranceCover: String(healthCover),
    hasWill: false,
    hasEmergencyFund: efAmount > 0 || Boolean(data.emergencyFund?.source),
    plannerNotes: "",
    documentNames: [],
    emergencyFundDetails: data.emergencyFund,
    termInsuranceDetails: data.termInsurance,
    healthInsuranceDetails: data.healthInsurance,
    taxPlanning: data.taxPlanning,
    vacationPlan,
    confirmationAgreed: true,
  };
}

function AccordionCard({
  title,
  subtitle,
  icon: Icon,
  isOpen,
  onToggle,
  summaryBadge,
  children,
}) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.04)] overflow-hidden transition-shadow hover:shadow-[0_4px_14px_rgba(15,23,42,0.06)]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-5 sm:px-7 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-900/[0.04] text-slate-700 flex items-center justify-center shrink-0 border border-slate-200/70">
            <Icon className="w-[18px] h-[18px]" strokeWidth={1.6} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-sm sm:text-[15px] font-semibold text-slate-900 tracking-tight">
                {title}
              </h3>
              {summaryBadge && (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                  {summaryBadge}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
          </div>
        </div>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 shrink-0">
          {isOpen ? (
            <ChevronUp className="w-4 h-4" strokeWidth={1.8} />
          ) : (
            <ChevronDown className="w-4 h-4" strokeWidth={1.8} />
          )}
        </div>
      </button>

      {isOpen && (
        <div className="px-5 sm:px-7 pb-6 pt-4 border-t border-slate-100">
          {children}
        </div>
      )}
    </section>
  );
}

const inputBaseClass =
  "w-full px-3.5 py-2.5 bg-white border rounded-xl text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2 focus:ring-slate-900/10";

const smallInputClass =
  "w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800";

export default function ClientFinancialWizard() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const [openSections, setOpenSections] = useState({
    family: false,
    incomeExpenses: false,
    assetsLiabilities: false,
    protectionTax: false,
    goals: false,
  });

  const form = useForm({
    resolver: zodResolver(confidentialIntakeSchema),
    defaultValues,
    mode: "onTouched",
  });

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = form;

  const {
    fields: familyFields,
    append: appendFamily,
    remove: removeFamily,
  } = useFieldArray({ control, name: "familyMembers" });

  const {
    fields: goalFields,
    append: appendGoal,
    remove: removeGoal,
  } = useFieldArray({ control, name: "goalItems" });

  const watchedFamily = watch("familyMembers");
  const watchedIncome = watch("incomeStatement");
  const watchedExpense = watch("expenseStatement");
  const watchedAssets = watch("assetStatement");
  const watchedLiabilities = watch("liabilityStatement");
  const watchedGoals = watch("goalItems");

  // Live financial previews
  const totalMonthlyIncome =
    toNum(watchedIncome?.salaryBusiness) +
    toNum(watchedIncome?.rentalIncome) +
    toNum(watchedIncome?.otherIncome);
  const totalMonthlyExpenses =
    toNum(watchedExpense?.householdExpense) +
    toNum(watchedExpense?.monthlySavings) +
    toNum(watchedExpense?.loanEMI);
  const monthlySurplus = totalMonthlyIncome - totalMonthlyExpenses;

  const financialAssetsTotal =
    toNum(watchedAssets?.fd) +
    toNum(watchedAssets?.sb) +
    toNum(watchedAssets?.shares) +
    toNum(watchedAssets?.mutualFund) +
    toNum(watchedAssets?.otherInvestment);
  const physicalAssetsApproxTotal =
    toNum(watchedAssets?.gold) +
    toNum(watchedAssets?.property) +
    toNum(watchedAssets?.otherPhysical);
  const totalAssets = financialAssetsTotal + physicalAssetsApproxTotal;
  const totalLiabilities =
    toNum(watchedLiabilities?.housingLoan) +
    toNum(watchedLiabilities?.carLoan) +
    toNum(watchedLiabilities?.creditCard) +
    toNum(watchedLiabilities?.goldLoan) +
    toNum(watchedLiabilities?.personalLoan) +
    toNum(watchedLiabilities?.otherLoan);
  const netWorth = totalAssets - totalLiabilities;

  // Load draft once on mount
  useEffect(() => {
    const draft = loadDraftFromStorage();
    if (draft?.formData && draft.formData.fullName !== undefined) {
      reset({
        ...defaultValues,
        ...draft.formData,
        assetStatement: {
          ...defaultValues.assetStatement,
          ...(draft.formData.assetStatement || {}),
        },
        liabilityStatement: {
          ...defaultValues.liabilityStatement,
          ...(draft.formData.liabilityStatement || {}),
        },
      });
    }
  }, [reset]);

  // Auto-save draft on form changes
  useEffect(() => {
    const subscription = watch((value) => {
      saveDraftToStorage(value, 1);
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFillSample = () => {
    const currentYear = new Date().getFullYear();
    reset({
      fullName: sampleClientData.fullName,
      dob: sampleClientData.dob,
      gender: sampleClientData.gender,
      mobile: sampleClientData.mobile,
      email: sampleClientData.email,
      occupation: sampleClientData.occupation,
      residentialStatus: sampleClientData.residentialStatus || "Residential",
      address: sampleClientData.address,
      city: sampleClientData.city,
      state: sampleClientData.state,
      pan: "ABCDE1234F",
      nominee: "Pooja Sharma",
      familyMembers: (sampleClientData.familyMembers || []).map((m) => ({
        id: m.id,
        name: m.name,
        relationship: m.relationship,
        dob: "",
        age: m.age,
        occupation: m.occupation || "",
      })),
      incomeStatement: {
        salaryBusiness: "185000",
        rentalIncome: "22000",
        otherIncome: "0",
      },
      expenseStatement: {
        householdExpense: "45000",
        monthlySavings: "25000",
        loanEMI: "38000",
      },
      assetStatement: {
        fd: "500000",
        sb: "350000",
        shares: "850000",
        mutualFund: "1200000",
        otherInvestment: "800000",
        gold: "400000",
        property: "6500000",
        otherPhysical: "0",
      },
      liabilityStatement: {
        housingLoan: "3200000",
        carLoan: "450000",
        creditCard: "0",
        goldLoan: "0",
        personalLoan: "0",
        otherLoan: "0",
      },
      emergencyFund: {
        source: "Liquid Fund",
        institution: "HDFC Bank Ltd",
        amount: "350000",
      },
      termInsurance: {
        sumAssured: "15000000",
        policyNo: "TERM-904521",
        servicedBy: "HDFC Life",
      },
      healthInsurance: {
        familyCover: "1500000",
        policyNo: "HLTH-332198",
        companyName: "HDFC ERGO",
      },
      taxPlanning: {
        totalIncome: "2484000",
        section80C: "150000",
        section80D: "25000",
        taxableIncome: "2234000",
      },
      goalItems: (sampleClientData.goals || []).map((g) => ({
        id: g.id,
        goalName: g.goalName,
        targetYear: g.targetYear,
        tenure: Math.max(1, Number(g.targetYear) - currentYear),
        expectedCost: g.currentCost,
      })),
    });
  };

  const handleClearForm = () => {
    clearDraftFromStorage();
    reset(defaultValues);
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 350));
      const normalized = normalizeSubmissionPayload(data);
      const record = submitFinancialForm(normalized);
      setSubmittedRecord(record);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      alert("Submission error: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onInvalid = () => {
    setOpenSections((prev) => ({
      ...prev,
      family: prev.family || Boolean(errors.familyMembers),
      incomeExpenses:
        prev.incomeExpenses ||
        Boolean(errors.incomeStatement || errors.expenseStatement),
      assetsLiabilities:
        prev.assetsLiabilities ||
        Boolean(errors.assetStatement || errors.liabilityStatement),
      protectionTax:
        prev.protectionTax ||
        Boolean(
          errors.emergencyFund ||
            errors.termInsurance ||
            errors.healthInsurance ||
            errors.taxPlanning
        ),
      goals: prev.goals || Boolean(errors.goalItems),
    }));
  };

  const handleStartNew = () => {
    setSubmittedRecord(null);
    clearDraftFromStorage();
    reset(defaultValues);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (submittedRecord) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
        <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200/80 sticky top-0 z-30">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
            <a
              href="https://www.jdiwealth.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2"
            >
              <div className="relative h-9 w-32 sm:w-36">
                <Image
                  src="/jdi-logo.png"
                  alt="JDI Wealth"
                  fill
                  sizes="150px"
                  className="object-contain object-left"
                  priority
                />
              </div>
            </a>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Submitted</span>
            </div>
          </div>
        </header>

        <main className="flex-1 py-8">
          <SubmissionSuccess
            submission={submittedRecord}
            onStartNew={handleStartNew}
          />
        </main>

        <footer className="border-t border-slate-200/80 bg-white py-4 px-4 sm:px-6 text-center text-xs text-slate-400">
          © 2026 JDI Wealth • Confidential Client Information
        </footer>
      </div>
    );
  }

  const hasAnyErrors = Object.keys(errors).length > 0;
  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col justify-between">
      {/* Premium Sticky Header */}
      <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <a
              href="https://www.jdiwealth.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center"
            >
              <div className="relative h-9 w-32 sm:w-36">
                <Image
                  src="/jdi-logo.png"
                  alt="JDI Wealth"
                  fill
                  sizes="150px"
                  className="object-contain object-left"
                  priority
                />
              </div>
            </a>
            <div className="h-5 w-px bg-slate-200 hidden sm:block" />
            <div className="hidden sm:block">
              <h1
                suppressHydrationWarning
                className="text-sm font-semibold text-slate-900 tracking-tight leading-tight"
              >
                Client Financial Assessment
              </h1>
              <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                <Lock className="w-3 h-3 text-emerald-600" />
                <span>Private &amp; Confidential</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors cursor-pointer"
              title="Clear all form fields"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span className="hidden sm:inline">Clear</span>
            </button>
            <button
              type="button"
              onClick={handleFillSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer"
              title="Populate form with sample data"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" strokeWidth={1.7} />
              <span>Fill Sample</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-10">
        <form
          onSubmit={handleSubmit(onSubmit, onInvalid)}
          noValidate
          className="space-y-4"
        >
          {hasAnyErrors && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>
                Please check the highlighted fields below before submitting.
              </span>
            </div>
          )}

          {/* Personal Details Card */}
          <section className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.04)] space-y-6">
            <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                <UserRound className="w-[18px] h-[18px]" strokeWidth={1.7} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
                  Personal Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Share your basic details to begin your personalized financial
                  plan
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {/* Full Name */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Enter full name"
                  {...register("fullName")}
                  className={`${inputBaseClass} ${
                    errors.fullName
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.fullName && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.fullName.message}
                  </p>
                )}
              </div>

              {/* Date of Birth */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Date of Birth <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().split("T")[0]}
                  {...register("dob")}
                  className={`${inputBaseClass} ${
                    errors.dob
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.dob && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.dob.message}
                  </p>
                )}
              </div>

              {/* Gender */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <select
                  {...register("gender")}
                  className={`${inputBaseClass} ${
                    errors.gender
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {errors.gender && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.gender.message}
                  </p>
                )}
              </div>

              {/* Mobile Number */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <div className="flex">
                  <span className="inline-flex items-center px-3 text-xs font-semibold text-slate-500 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    placeholder="********12"
                    {...register("mobile", {
                      onChange: (e) => {
                        e.target.value = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 10);
                      },
                    })}
                    className={`w-full px-3.5 py-2.5 bg-white border rounded-r-xl text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                      errors.mobile
                        ? "border-rose-300 focus:border-rose-500"
                        : "border-slate-200 focus:border-slate-800"
                    }`}
                  />
                </div>
                {errors.mobile && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.mobile.message}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  maxLength={120}
                  autoComplete="email"
                  placeholder="name@mail.com"
                  {...register("email")}
                  className={`${inputBaseClass} ${
                    errors.email
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.email && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Occupation */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Occupation <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Enter occupation"
                  {...register("occupation")}
                  className={`${inputBaseClass} ${
                    errors.occupation
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.occupation && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.occupation.message}
                  </p>
                )}
              </div>

              {/* Residential Status (NRI / Residential) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Residential Status
                </label>
                <select
                  {...register("residentialStatus")}
                  className={`${inputBaseClass} ${
                    errors.residentialStatus
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                >
                  <option value="Residential">Residential India</option>
                  <option value="NRI">NRI</option>
                </select>
                {errors.residentialStatus && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.residentialStatus.message}
                  </p>
                )}
              </div>

              {/* Residential Address */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Residential Address
                </label>
                <input
                  type="text"
                  maxLength={250}
                  autoComplete="street-address"
                  placeholder="House / Flat No., Street, Locality"
                  {...register("address")}
                  className={`${inputBaseClass} ${
                    errors.address
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.address && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.address.message}
                  </p>
                )}
              </div>

              {/* City */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  City <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Enter city"
                  {...register("city")}
                  className={`${inputBaseClass} ${
                    errors.city
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.city && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.city.message}
                  </p>
                )}
              </div>

              {/* State */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  State <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Enter state"
                  {...register("state")}
                  className={`${inputBaseClass} ${
                    errors.state
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.state && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.state.message}
                  </p>
                )}
              </div>

              {/* PAN */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  PAN Number
                </label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="ABCDE1234F"
                  {...register("pan", {
                    onChange: (e) => {
                      e.target.value = e.target.value
                        .replace(/[^a-zA-Z0-9]/g, "")
                        .toUpperCase()
                        .slice(0, 10);
                    },
                  })}
                  className={`${inputBaseClass} uppercase tracking-wide ${
                    errors.pan
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.pan && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.pan.message}
                  </p>
                )}
              </div>

              {/* Nominee */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nominee Name
                </label>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="Enter nominee name"
                  {...register("nominee")}
                  className={`${inputBaseClass} ${
                    errors.nominee
                      ? "border-rose-300 focus:border-rose-500"
                      : "border-slate-200 focus:border-slate-800"
                  }`}
                />
                {errors.nominee && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.nominee.message}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Family Profile */}
          <AccordionCard
            title="Family Profile"
            subtitle="Spouse, children & dependents"
            icon={UsersRound}
            isOpen={openSections.family}
            onToggle={() => toggleSection("family")}
            summaryBadge={
              watchedFamily?.length > 0
                ? `${watchedFamily.length} added`
                : undefined
            }
          >
            <div className="space-y-3">
              {familyFields.map((field, index) => (
                <div
                  key={field.id}
                  className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 items-start"
                >
                  <div className="sm:col-span-2 md:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      placeholder="Enter name"
                      {...register(`familyMembers.${index}.name`)}
                      className={smallInputClass}
                    />
                    {errors.familyMembers?.[index]?.name && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {errors.familyMembers[index].name.message}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Relationship
                    </label>
                    <select
                      {...register(`familyMembers.${index}.relationship`)}
                      className={smallInputClass}
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Child">Child</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Dependent">Dependent</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      DOB
                    </label>
                    <input
                      type="date"
                      max={new Date().toISOString().split("T")[0]}
                      {...register(`familyMembers.${index}.dob`, {
                        onChange: (e) => {
                          const computed = calculateAgeFromDOB(e.target.value);
                          setValue(
                            `familyMembers.${index}.age`,
                            computed !== null ? String(computed) : "",
                            { shouldValidate: true }
                          );
                        },
                      })}
                      className={smallInputClass}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Age
                    </label>
                    <input
                      type="number"
                      onWheel={(e) => e.currentTarget.blur()}
                      inputMode="numeric"
                      min={0}
                      max={110}
                      onKeyDown={preventInvalidNumberKeys}
                      placeholder="Age"
                      {...register(`familyMembers.${index}.age`)}
                      className={smallInputClass}
                    />
                    {errors.familyMembers?.[index]?.age && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {errors.familyMembers[index].age.message}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Occupation
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="Occupation"
                      {...register(`familyMembers.${index}.occupation`)}
                      className={smallInputClass}
                    />
                  </div>

                  <div className="sm:col-span-2 md:col-span-1 flex justify-end md:pt-5">
                    <button
                      type="button"
                      onClick={() => removeFamily(index)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Remove member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  appendFamily({
                    id: `fam-${Date.now()}`,
                    name: "",
                    relationship: "Spouse",
                    dob: "",
                    age: "",
                    occupation: "",
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Family Member</span>
              </button>
            </div>
          </AccordionCard>

          {/* Monthly Income & Expenditure */}
          <AccordionCard
            title="Monthly Income & Expenditure"
            subtitle="Salary, rental, household expenses, savings & EMIs"
            icon={Wallet}
            isOpen={openSections.incomeExpenses}
            onToggle={() => toggleSection("incomeExpenses")}
            summaryBadge={
              totalMonthlyIncome > 0 || totalMonthlyExpenses > 0
                ? `Surplus: ${formatINR(monthlySurplus)}`
                : undefined
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Monthly Income (₹)
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Salary / Business Income
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("incomeStatement.salaryBusiness")}
                    className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                  />
                  {errors.incomeStatement?.salaryBusiness && (
                    <p className="text-xs text-rose-600 mt-1">
                      {errors.incomeStatement.salaryBusiness.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rental Income
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("incomeStatement.rentalIncome")}
                    className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Other Income
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("incomeStatement.otherIncome")}
                    className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                  Monthly Expenses (₹)
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Household Expense{" "}
                    <span className="font-normal text-slate-500">
                      (Food, Travel, Healthcare, Entertainment)
                    </span>
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("expenseStatement.householdExpense")}
                    className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Monthly Savings{" "}
                    <span className="font-normal text-slate-500">
                      (SIP, Chiti, RD, LIC, etc.)
                    </span>
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("expenseStatement.monthlySavings")}
                    className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Loan-EMI
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("expenseStatement.loanEMI")}
                    className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-5 text-xs text-slate-600">
              <span>
                Total Income:{" "}
                <strong className="text-slate-900">
                  {formatINR(totalMonthlyIncome)}
                </strong>
              </span>
              <span>
                Total Expenses:{" "}
                <strong className="text-slate-900">
                  {formatINR(totalMonthlyExpenses)}
                </strong>
              </span>
              <span>
                Estimated Surplus:{" "}
                <strong
                  className={
                    monthlySurplus >= 0 ? "text-emerald-700" : "text-rose-600"
                  }
                >
                  {formatINR(monthlySurplus)}
                </strong>
              </span>
            </div>
          </AccordionCard>

          {/* Financial Assets & Liabilities */}
          <AccordionCard
            title="Financial Assets & Liabilities"
            subtitle="Deposits, shares, mutual funds & active loans"
            icon={Landmark}
            isOpen={openSections.assetsLiabilities}
            onToggle={() => toggleSection("assetsLiabilities")}
            summaryBadge={
              totalAssets > 0 || totalLiabilities > 0
                ? `Net Worth: ${formatINR(netWorth)}`
                : undefined
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Assets (₹)
                </h4>

                <div className="space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Financial Assets
                  </p>
                  {[
                    { key: "fd", label: "Fixed Deposit (FD)" },
                    { key: "sb", label: "Savings Bank (SB)" },
                    { key: "shares", label: "Shares" },
                    { key: "mutualFund", label: "Mutual Fund" },
                    { key: "otherInvestment", label: "Other Investment" },
                  ].map(({ key, label }) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {label}
                      </label>
                      <input
                        type="number"
                        onWheel={(e) => e.currentTarget.blur()}
                        inputMode="decimal"
                        min={0}
                        onKeyDown={preventInvalidNumberKeys}
                        placeholder="0"
                        {...register(`assetStatement.${key}`)}
                        className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Physical Assets{" "}
                    <span className="font-normal normal-case text-slate-400">
                      (Approximate Value)
                    </span>
                  </p>
                  {[
                    { key: "gold", label: "Gold" },
                    { key: "property", label: "Property" },
                    { key: "otherPhysical", label: "Others" },
                  ].map(({ key, label }) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {label}{" "}
                        <span className="font-normal text-slate-500">
                          (Approximate Value)
                        </span>
                      </label>
                      <input
                        type="number"
                        onWheel={(e) => e.currentTarget.blur()}
                        inputMode="decimal"
                        min={0}
                        onKeyDown={preventInvalidNumberKeys}
                        placeholder="0"
                        {...register(`assetStatement.${key}`)}
                        className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Liabilities (₹)
                </h4>
                {[
                  { key: "housingLoan", label: "Housing Loan" },
                  { key: "carLoan", label: "Car Loan" },
                  { key: "creditCard", label: "Credit Card" },
                  { key: "goldLoan", label: "Gold Loan" },
                  { key: "personalLoan", label: "Personal Loan" },
                  { key: "otherLoan", label: "Other Loans" },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {label}
                    </label>
                    <input
                      type="number"
                      onWheel={(e) => e.currentTarget.blur()}
                      inputMode="decimal"
                      min={0}
                      onKeyDown={preventInvalidNumberKeys}
                      placeholder="0"
                      {...register(`liabilityStatement.${key}`)}
                      className={`${inputBaseClass} border-slate-200 focus:border-slate-800`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-5 text-xs text-slate-600">
              <span>
                Total Assets:{" "}
                <strong className="text-slate-900">
                  {formatINR(totalAssets)}
                </strong>
              </span>
              <span>
                Total Liabilities:{" "}
                <strong className="text-slate-900">
                  {formatINR(totalLiabilities)}
                </strong>
              </span>
              <span>
                Approx. Value:{" "}
                <strong className="text-slate-900">
                  {formatINR(physicalAssetsApproxTotal)}
                </strong>
              </span>
              <span>
                Net Worth:{" "}
                <strong
                  className={netWorth >= 0 ? "text-emerald-700" : "text-rose-600"}
                >
                  {formatINR(netWorth)}
                </strong>
              </span>
            </div>
          </AccordionCard>

          {/* Emergency Fund, Insurance & Tax Planning */}
          <AccordionCard
            title="Emergency Fund, Insurance & Tax Planning"
            subtitle="Liquidity reserve, life & health cover, taxable income"
            icon={ShieldCheck}
            isOpen={openSections.protectionTax}
            onToggle={() => toggleSection("protectionTax")}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3 p-4 rounded-xl bg-slate-50/70 border border-slate-200/70">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Emergency Fund
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Source
                  </label>
                  <select
                    {...register("emergencyFund.source")}
                    className={smallInputClass}
                  >
                    <option value="">Select source</option>
                    <option value="Savings Amount">Savings Amount</option>
                    <option value="FD">FD</option>
                    <option value="Liquid Fund">Liquid Fund</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Institution
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Bank or AMC name"
                    {...register("emergencyFund.institution")}
                    className={smallInputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("emergencyFund.amount")}
                    className={smallInputClass}
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-xl bg-slate-50/70 border border-slate-200/70">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Life Insurance / Term plans
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Sum Assured (₹)
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("termInsurance.sumAssured")}
                    className={smallInputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Serviced By
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Insurer name"
                    {...register("termInsurance.servicedBy")}
                    className={smallInputClass}
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-xl bg-slate-50/70 border border-slate-200/70">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Health Insurance
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Family Insurance Cover (₹)
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("healthInsurance.familyCover")}
                    className={smallInputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Company Name
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Insurance company"
                    {...register("healthInsurance.companyName")}
                    className={smallInputClass}
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-xl bg-slate-50/70 border border-slate-200/70">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Tax Planning
                </h4>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Total Taxable Income (₹)
                  </label>
                  <input
                    type="number"
                    onWheel={(e) => e.currentTarget.blur()}
                    inputMode="decimal"
                    min={0}
                    onKeyDown={preventInvalidNumberKeys}
                    placeholder="0"
                    {...register("taxPlanning.taxableIncome")}
                    className={smallInputClass}
                  />
                </div>
              </div>
            </div>
          </AccordionCard>

          {/* Financial Goal Summary */}
          <AccordionCard
            title="Financial Goal Summary"
            subtitle="Education, marriage, vacations, home, vehicle & retirement"
            icon={Compass}
            isOpen={openSections.goals}
            onToggle={() => toggleSection("goals")}
            summaryBadge={
              watchedGoals?.length > 0
                ? `${watchedGoals.length} goals`
                : undefined
            }
          >
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-600 mb-2">
                  Quick-add a goal:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CONFIDENTIAL_GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        if (
                          preset.toLowerCase() === "vacation" &&
                          (watchedGoals || []).some((g) =>
                            (g.goalName || "").toLowerCase().includes("vacation")
                          )
                        ) {
                          return;
                        }
                        appendGoal({
                          id: `gol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                          goalName: preset,
                          targetYear:
                            preset.toLowerCase() === "vacation"
                              ? currentYear + 2
                              : currentYear + 5,
                          tenure: preset.toLowerCase() === "vacation" ? 2 : 5,
                          expectedCost: "",
                        });
                      }}
                      className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>

              {goalFields.length > 0 && (
                <div className="space-y-3">
                  {goalFields.map((field, index) => {
                    const isVacationGoal = (
                      watchedGoals?.[index]?.goalName || ""
                    )
                      .toLowerCase()
                      .includes("vacation");
                    return (
                    <div
                      key={field.id}
                      className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 items-start"
                    >
                      <div className="sm:col-span-2 md:col-span-5">
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Goal
                        </label>
                        <input
                          type="text"
                          maxLength={100}
                          placeholder="Goal description"
                          {...register(`goalItems.${index}.goalName`)}
                          className={smallInputClass}
                        />
                        {errors.goalItems?.[index]?.goalName && (
                          <p className="text-[11px] text-rose-600 mt-1">
                            {errors.goalItems[index].goalName.message}
                          </p>
                        )}
                      </div>

                      <div className={isVacationGoal ? "md:col-span-3" : "md:col-span-2"}>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          {isVacationGoal ? "Start Year" : "Target Year"}
                        </label>
                        <input
                          type="number"
                          onWheel={(e) => e.currentTarget.blur()}
                          inputMode="numeric"
                          min={currentYear}
                          max={currentYear + 70}
                          onKeyDown={preventInvalidNumberKeys}
                          {...register(`goalItems.${index}.targetYear`, {
                            onChange: (e) => {
                              const yr = Number(e.target.value);
                              if (Number.isFinite(yr) && yr >= currentYear) {
                                setValue(
                                  `goalItems.${index}.tenure`,
                                  yr - currentYear
                                );
                                if (isVacationGoal) {
                                  setValue("vacationPlan.startYear", yr);
                                }
                              }
                            },
                          })}
                          className={smallInputClass}
                        />
                      </div>

                      {!isVacationGoal && (
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Tenure (Yrs)
                          </label>
                          <input
                            type="number"
                            onWheel={(e) => e.currentTarget.blur()}
                            inputMode="numeric"
                            min={0}
                            max={70}
                            onKeyDown={preventInvalidNumberKeys}
                            {...register(`goalItems.${index}.tenure`)}
                            className={smallInputClass}
                          />
                        </div>
                      )}

                      <div className={isVacationGoal ? "md:col-span-3" : "md:col-span-2"}>
                        <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">
                          {isVacationGoal ? "Yearly Approx Cost (₹)" : "Exp Cost (₹)"}
                        </label>
                        <input
                          type="number"
                          onWheel={(e) => e.currentTarget.blur()}
                          inputMode="decimal"
                          min={0}
                          onKeyDown={preventInvalidNumberKeys}
                          placeholder="0"
                          {...register(`goalItems.${index}.expectedCost`, {
                            onChange: (e) => {
                              if (isVacationGoal) {
                                setValue("vacationPlan.perYearCost", e.target.value);
                              }
                            },
                          })}
                          className={smallInputClass}
                        />
                      </div>

                      <div className="sm:col-span-2 md:col-span-1 flex justify-end md:pt-5">
                        <button
                          type="button"
                          onClick={() => removeGoal(index)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove goal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  appendGoal({
                    id: `gol-${Date.now()}`,
                    goalName: "",
                    targetYear: currentYear + 5,
                    tenure: 5,
                    expectedCost: "",
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Custom Goal</span>
              </button>
            </div>
          </AccordionCard>

          {/* Submit Action Bar */}
          <div className="bg-white rounded-2xl p-5 sm:px-7 border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={1.7} />
              <span>
                Your information is encrypted and kept strictly confidential.
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition-colors shadow-xs cursor-pointer disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" strokeWidth={1.7} />
                  <span>Submit Details</span>
                </>
              )}
            </button>
          </div>
        </form>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-4 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            <span>
              © 2026{" "}
              <a
                href="https://www.jdiwealth.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-700 font-medium hover:underline"
              >
                JDI Wealth
              </a>
              . All client information is confidential &amp; securely stored.
            </span>
          </div>

          <div className="text-[11px] text-slate-400">
            <span>AMFI-Registered Mutual Fund Distributor</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
