/**
 * JDI Wealth Financial Report Engine
 * Implements the 38 Core Equations from the Specification
 * Aligned with JDI_Report_Review_and_Fix_Guide.pdf:
 * - Reconciled totals (Total = sum of displayed lines)
 * - Expense-based emergency fund target (6x monthly expenses)
 * - Old vs New Tax Regime comparison
 * - Single consistent assumptions object (12% return, 6% inflation, 9% retirement return, 10% step-up)
 * - Unified metric status thresholds
 */

import { formatINR, parseINR, formatDate, calculateAgeFromDOB } from "./formatters";
import { calculateNetWorth, generateVacationPlanSchedule } from "./calculations";

/**
 * Unified status evaluator (one threshold table across all pages)
 * @param {string} metricKey
 * @param {number} value
 * @returns {"On track" | "Needs attention" | "Action needed"}
 */
export function evaluateMetricStatus(metricKey, value) {
  switch (metricKey) {
    case "householdRatio": // <= 40% On track, 40-50% Needs attention, >50% Action needed
      if (value <= 0.4) return "On track";
      if (value <= 0.5) return "Needs attention";
      return "Action needed";
    case "savingsRatio": // >= 25% On track, 15-25% Needs attention, <15% Action needed
      if (value >= 0.25) return "On track";
      if (value >= 0.15) return "Needs attention";
      return "Action needed";
    case "emiRatio": // <= 30% On track, 30-40% Needs attention, >40% Action needed
      if (value <= 0.3) return "On track";
      if (value <= 0.4) return "Needs attention";
      return "Action needed";
    case "monthlySurplus": // >= 0 On track, <0 Action needed
      return value >= 0 ? "On track" : "Action needed";
    case "debtToAsset": // <= 50% On track, 50-75% Needs attention, >75% Action needed
      if (value <= 0.5) return "On track";
      if (value <= 0.75) return "Needs attention";
      return "Action needed";
    case "netWorthRatio": // > 10% On track, 0-10% Needs attention, <= 0 Action needed
      if (value > 0.1) return "On track";
      if (value > 0) return "Needs attention";
      return "Action needed";
    case "emergencyMonths": // >= 6 On track, 3-6 Needs attention, < 3 Action needed
      if (value >= 6) return "On track";
      if (value >= 3) return "Needs attention";
      return "Action needed";
    case "coverageRatio": // >= 100% On track, 75-100% Needs attention, < 75% Action needed
      if (value >= 1) return "On track";
      if (value >= 0.75) return "Needs attention";
      return "Action needed";
    default:
      return "Needs attention";
  }
}

function cleanRelationshipLabel(rel) {
  if (!rel) return "Family member";
  return String(rel)
    .replace(/^Child\s*\/\s*/i, "")
    .trim();
}

function computeNewRegimeTax(grossIncome) {
  const stdDed = 75000;
  const taxable = Math.max(0, grossIncome - stdDed);
  if (taxable <= 1200000) {
    return { taxable, deductions: stdDed, tax: 0, deductionText: "Standard Deduction ₹75,000" };
  }
  const slabs = [
    [400000, 0],
    [400000, 0.05],
    [400000, 0.1],
    [400000, 0.15],
    [400000, 0.2],
    [400000, 0.25],
    [Infinity, 0.3],
  ];
  let rem = taxable;
  let baseTax = 0;
  for (const [cap, rate] of slabs) {
    if (rem <= 0) break;
    const chunk = Math.min(rem, cap);
    baseTax += chunk * rate;
    rem -= chunk;
  }
  const totalTax = Math.round(baseTax * 1.04);
  return {
    taxable,
    deductions: stdDed,
    tax: totalTax,
    deductionText: "Standard Deduction ₹75,000 (80C/80D not applicable)",
  };
}

function computeOldRegimeTax(grossIncome, sec80C, sec80D) {
  const stdDed = 50000;
  const totalDed = stdDed + sec80C + sec80D;
  const taxable = Math.max(0, grossIncome - totalDed);
  if (taxable <= 500000) {
    return {
      taxable,
      deductions: totalDed,
      tax: 0,
      deductionText: `Standard ₹50,000 + 80(C) ${formatINR(sec80C)} + 80(D) ${formatINR(sec80D)}`,
    };
  }
  const slabs = [
    [250000, 0],
    [250000, 0.05],
    [500000, 0.2],
    [Infinity, 0.3],
  ];
  let rem = taxable;
  let baseTax = 0;
  for (const [cap, rate] of slabs) {
    if (rem <= 0) break;
    const chunk = Math.min(rem, cap);
    baseTax += chunk * rate;
    rem -= chunk;
  }
  const totalTax = Math.round(baseTax * 1.04);
  return {
    taxable,
    deductions: totalDed,
    tax: totalTax,
    deductionText: `Standard ₹50,000 + 80(C) ${formatINR(sec80C)} + 80(D) ${formatINR(sec80D)}`,
  };
}

/**
 * Generates the full mathematical report data model from raw submission data
 * @param {object} submission
 * @returns {object} structured report model
 */
export function generateClientReportData(submission) {
  const d = submission?.data || {};
  const currentYear = new Date().getFullYear();

  // 1. Client & Family Profile
  const rawDOB = d.dob || "";
  const derivedAge = rawDOB ? calculateAgeFromDOB(rawDOB) : null;
  const clientAge = Number(d.age || derivedAge || 37);
  const clientDOB = rawDOB ? formatDate(rawDOB) : "Not provided";
  const clientName = d.fullName || submission?.clientName || "Valued Client";
  const contact = d.mobile ? `+91 ${d.mobile}` : "Not provided";
  const email = d.email || "Not provided";
  const location = [d.city, d.state].filter(Boolean).join(", ") || d.address || "Not provided";
  const pan = d.pan || "";
  const reportDate = formatDate(submission?.lastModifiedByAdmin || submission?.submittedAt || new Date());

  // Family profile table: Include client as Row 1, followed by family members
  const familyProfile = [
    {
      no: 1,
      name: clientName,
      age: clientAge,
      dob: clientDOB,
      occupation: d.occupation || "Professional",
      relationship: "Primary client",
    },
  ];

  (d.familyMembers || []).forEach((m, idx) => {
    const memberDOB = m.dob ? formatDate(m.dob) : "Not provided";
    const memberAge =
      m.age !== undefined && m.age !== ""
        ? m.age
        : m.dob
        ? calculateAgeFromDOB(m.dob) ?? "Not provided"
        : "Not provided";
    familyProfile.push({
      no: idx + 2,
      name: m.name || `Family Member ${idx + 1}`,
      age: memberAge,
      dob: memberDOB,
      occupation: m.occupation || (Number(memberAge) < 20 ? "Student" : "Homemaker"),
      relationship: cleanRelationshipLabel(m.relationship),
    });
  });

  // 2. Monthly Income & Expenditure (Reconciled: Total = sum of lines)
  let salaryBusiness = 0;
  let rentalIncome = 0;
  let otherIncome = 0;

  (d.incomes || []).forEach((inc) => {
    const amt = parseINR(inc.amount);
    const m = Math.round(inc.frequency === "annual" ? amt / 12 : amt);
    const type = (inc.type || "").toLowerCase();
    if (type.includes("salary") || type.includes("business") || type.includes("professional")) {
      salaryBusiness += m;
    } else if (type.includes("rental") || type.includes("rent")) {
      rentalIncome += m;
    } else {
      otherIncome += m;
    }
  });

  const totalMonthlyIncome = salaryBusiness + rentalIncome + otherIncome;
  const annualIncome = totalMonthlyIncome * 12;

  const exp = d.expenses || {};
  const householdExpense =
    parseINR(exp.household) +
    parseINR(exp.education) +
    parseINR(exp.medical) +
    parseINR(exp.rent) +
    parseINR(exp.travel);
  const investmentsMonthlySIP = (d.investments || []).reduce(
    (sum, inv) => sum + parseINR(inv.monthlySIP),
    0
  );
  const monthlySavings = investmentsMonthlySIP + parseINR(exp.insurance);
  const loanEMI = parseINR(exp.loanEMI);
  const otherExpenses = parseINR(exp.other);

  // Exact sum of displayed expense lines
  const totalMonthlyExpenses = householdExpense + monthlySavings + loanEMI + otherExpenses;
  const monthlySurplus = totalMonthlyIncome - totalMonthlyExpenses;
  const annualSurplus = monthlySurplus * 12;

  // Check if client has a housing loan
  const hasHousingLoan =
    loanEMI > 0 ||
    (d.liabilities || []).some(
      (l) => (l.type || "").toLowerCase().includes("home") || (l.type || "").toLowerCase().includes("housing")
    );

  // Recommended Monthly Income Distribution
  const recExpense = Math.round(totalMonthlyIncome * 0.4);
  const recInvestmentPct = hasHousingLoan ? 0.25 : 0.55;
  const recInvestment = Math.round(totalMonthlyIncome * recInvestmentPct);
  const recHousingLoan = hasHousingLoan ? Math.round(totalMonthlyIncome * 0.3) : 0;
  const recEmergencyFund = Math.round(totalMonthlyIncome * 0.05);

  const distribution = [
    { label: "Monthly Expense", pct: "40%", amount: recExpense },
    {
      label: "Investment for Goals",
      pct: hasHousingLoan ? "25%" : "55%",
      amount: recInvestment,
    },
    {
      label: "Housing Loan EMI*",
      pct: hasHousingLoan ? "30%" : "0%",
      amount: recHousingLoan,
    },
    { label: "Emergency Fund", pct: "5%", amount: recEmergencyFund },
  ];

  // 3. Assets, Liabilities & Net Worth (Reconciled: Total = sum of lines)
  let savingsAccount = 0;
  let fdAmount = 0;
  let ppfAmount = 0;
  let realEstate = 0;
  let mutualFundAmount = 0;
  let otherAssets = 0;

  (d.assets || []).forEach((ast) => {
    const val = parseINR(ast.currentValue);
    const type = (ast.type || "").toLowerCase();
    if (type.includes("savings") || type.includes("bank") || type.includes("cash")) {
      savingsAccount += val;
    } else if (type.includes("fixed deposit") || type.includes("fd")) {
      fdAmount += val;
    } else if (type.includes("ppf") || type.includes("provident") || type.includes("epf") || type.includes("pf")) {
      ppfAmount += val;
    } else if (type.includes("real estate") || type.includes("property") || type.includes("land") || type.includes("apartment")) {
      realEstate += val;
    } else if (type.includes("mutual fund") || type.includes("equity") || type.includes("share") || type.includes("stocks")) {
      mutualFundAmount += val;
    } else {
      otherAssets += val;
    }
  });

  const totalAssets =
    savingsAccount + fdAmount + ppfAmount + realEstate + mutualFundAmount + otherAssets;

  let housingLoanAmount = 0;
  let carLoanAmount = 0;
  let creditCardAmount = 0;
  let goldLoanAmount = 0;
  let personalLoanAmount = 0;
  let otherLoanAmount = 0;

  (d.liabilities || []).forEach((lia) => {
    const val = parseINR(lia.outstandingAmount);
    const type = (lia.type || "").toLowerCase();
    if (type.includes("home") || type.includes("housing")) {
      housingLoanAmount += val;
    } else if (type.includes("car") || type.includes("vehicle") || type.includes("auto")) {
      carLoanAmount += val;
    } else if (type.includes("card")) {
      creditCardAmount += val;
    } else if (type.includes("gold")) {
      goldLoanAmount += val;
    } else if (type.includes("personal")) {
      personalLoanAmount += val;
    } else {
      otherLoanAmount += val;
    }
  });

  const totalLiabilities =
    housingLoanAmount +
    carLoanAmount +
    creditCardAmount +
    goldLoanAmount +
    personalLoanAmount +
    otherLoanAmount;
  const netWorth = calculateNetWorth(totalAssets, totalLiabilities);

  // 4. Emergency Fund (Built consistently on 6 months of EXPENSES)
  const expenseBasis = totalMonthlyExpenses > 0 ? totalMonthlyExpenses : totalMonthlyIncome;
  const requiredEmergencyFund = expenseBasis * 6;
  const declaredEmergencyAmount = parseINR(d.emergencyFundDetails?.amount);
  const existingLiquidFunds =
    declaredEmergencyAmount > 0
      ? declaredEmergencyAmount
      : savingsAccount + (fdAmount > 0 ? Math.round(fdAmount * 0.5) : 0);
  const emergencyShortfall = Math.max(0, requiredEmergencyFund - existingLiquidFunds);
  const emergencyMonths =
    expenseBasis > 0 ? Number((existingLiquidFunds / expenseBasis).toFixed(1)) : 0;

  // 5. Insurance Requirements
  const requiredLifeInsurance = annualIncome * 20;
  const currentLifeInsurance =
    parseINR(d.lifeInsuranceCover) || parseINR(d.termInsuranceDetails?.sumAssured);
  const requiredHealthInsurance = annualIncome * 5;
  const currentHealthInsurance =
    parseINR(d.healthInsuranceCover) || parseINR(d.healthInsuranceDetails?.familyCover);

  // 6. Tax Comparison (Old vs New Regime)
  const taxGrossIncome =
    parseINR(d.taxPlanning?.totalIncome) > 0 ? parseINR(d.taxPlanning.totalIncome) : annualIncome;
  const sec80C = Math.min(150000, parseINR(d.taxPlanning?.section80C));
  const sec80D = Math.min(75000, parseINR(d.taxPlanning?.section80D));
  const newRegime = computeNewRegimeTax(taxGrossIncome);
  const oldRegime = computeOldRegimeTax(taxGrossIncome, sec80C, sec80D);
  const recommendedRegime =
    newRegime.tax <= oldRegime.tax ? "New Tax Regime" : "Old Tax Regime";
  const chosenTaxDetails = newRegime.tax <= oldRegime.tax ? newRegime : oldRegime;
  const taxSavings = Math.abs(oldRegime.tax - newRegime.tax);

  // 7. Single Consistent Assumptions Object
  const inflationRate = 0.06; // 6%
  const expectedReturn = 0.12; // 12% (used for goals, lumpsums, SIPs, roadmap)
  const retirementPeriodReturn = 0.09; // 9% (used consistently for retirement & pension)
  const pensionInflationRate = 0.06; // 6% (matches inflation assumption)
  const annualSIPStepUpRate = 0.10; // 10% (realistic & affordable step-up)
  const retirementAge = Math.max(clientAge + 1, Number(d.retirementAge || 60));
  const retirementYears = Math.max(1, retirementAge - clientAge);
  const retirementYr = currentYear + retirementYears;

  // Affordable starting SIP: min of 25% income or positive surplus + existing savings, or fallback
  const twentyFivePctIncome = Math.round(totalMonthlyIncome * 0.25);
  const affordableCapacity = Math.max(0, Math.round(monthlySurplus + monthlySavings));
  const baseMonthlySIP =
    twentyFivePctIncome > 0 && affordableCapacity > 0
      ? Math.min(twentyFivePctIncome, affordableCapacity)
      : affordableCapacity > 0
      ? affordableCapacity
      : twentyFivePctIncome;

  // 8. Financial Goals Summary (sorted chronologically by year)
  let goalsList = (d.goals || []).map((g) => {
    const targetYr = Number(g.targetYear || currentYear + 5);
    const tenure = Math.max(1, targetYr - currentYear);
    const curCost = parseINR(g.currentCost || 1000000);
    const inf = (parseFloat(g.inflationRate) || inflationRate * 100) / 100;
    const ret = (parseFloat(g.expectedReturn) || expectedReturn * 100) / 100;

    const target = Math.round(curCost * Math.pow(1 + inf, tenure));
    const lumpsum = Math.round(target / Math.pow(1 + ret, tenure));

    const monthlyRate = ret / 12;
    const months = tenure * 12;
    const sipFactor = ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate);
    const sip = Math.round(target / sipFactor);
    const yearly = sip * 12;

    return {
      goal: g.goalName || g.category || "Goal",
      year: targetYr,
      tenure,
      curCost,
      target,
      lumpsum,
      yearly,
      sip,
    };
  });

  if (goalsList.length === 0) {
    const desiredMonthlyRet =
      parseINR(d.desiredMonthlyIncome) > 0 ? parseINR(d.desiredMonthlyIncome) : 50000;
    const retMonthlyExpAtRet = desiredMonthlyRet * Math.pow(1 + inflationRate, retirementYears);
    const retCorpusTarget = Math.round(retMonthlyExpAtRet * 12 * 18);

    const calcGoal = (name, yrs, costToday) => {
      const target = Math.round(costToday * Math.pow(1 + inflationRate, yrs));
      const lumpsum = Math.round(target / Math.pow(1 + expectedReturn, yrs));
      const mr = expectedReturn / 12;
      const m = yrs * 12;
      const sip = Math.round(target / (((Math.pow(1 + mr, m) - 1) / mr) * (1 + mr)));
      return {
        goal: name,
        year: currentYear + yrs,
        tenure: yrs,
        curCost: costToday,
        target,
        lumpsum,
        yearly: sip * 12,
        sip,
      };
    };

    const retLumpsum = Math.round(retCorpusTarget / Math.pow(1 + expectedReturn, retirementYears));
    const mrRet = expectedReturn / 12;
    const mRet = retirementYears * 12;
    const retSip = Math.round(
      retCorpusTarget / (((Math.pow(1 + mrRet, mRet) - 1) / mrRet) * (1 + mrRet))
    );

    goalsList = [
      calcGoal("Child-1 Graduation", 1, 1000000),
      calcGoal("Child-2 Graduation", 9, 1500000),
      calcGoal("Child-2 Post Graduation", 13, 1000000),
      calcGoal("Child-2 Marriage", 15, 1500000),
      {
        goal: "Retirement Corpus",
        year: retirementYr,
        tenure: retirementYears,
        curCost: desiredMonthlyRet,
        target: retCorpusTarget,
        lumpsum: retLumpsum,
        yearly: retSip * 12,
        sip: retSip,
      },
    ];
  }

  // Sort goals chronologically
  goalsList.sort((a, b) => a.year - b.year);

  const totalTargetCost = goalsList.reduce((acc, g) => acc + g.target, 0);
  const totalGoalSIP = goalsList.reduce((acc, g) => acc + g.sip, 0);
  const retirementGoal = goalsList.find((g) => g.goal.toLowerCase().includes("retirement"));
  const retirementCorpus =
    retirementGoal?.target ||
    Math.round(
      (parseINR(d.desiredMonthlyIncome) || 50000) *
        Math.pow(1 + inflationRate, retirementYears) *
        12 *
        18
    );

  // 9. Investment Roadmap (Ends at retirementYr, max 22 rows for clean A4 print)
  const cashFlowStatement = [];
  let prevBal = parseINR(d.currentRetirementSavings || 0);
  const roadmapYears = Math.min(21, retirementYears);

  for (let t = 0; t <= roadmapYears; t++) {
    const yr = currentYear + t;
    const age = clientAge + t;
    const sip = Math.round(baseMonthlySIP * Math.pow(1 + annualSIPStepUpRate, t));
    const annualContribution = sip * 12;
    const projectedIncomeAtYear = totalMonthlyIncome * Math.pow(1 + 0.08, t);
    const sipPctOfIncome =
      projectedIncomeAtYear > 0 ? Math.round((sip / projectedIncomeAtYear) * 100) : 0;

    const growth = Math.round(prevBal * expectedReturn);
    const matchingGoals = goalsList.filter(
      (g) => g.year === yr && !g.goal.toLowerCase().includes("retirement")
    );
    const withdraw = matchingGoals.reduce((sum, g) => sum + g.target, 0);

    const eoyFundGoal = prevBal + annualContribution + growth;
    const eoyFundBal = Math.max(0, eoyFundGoal - withdraw);

    cashFlowStatement.push({
      year: yr,
      age,
      tenure: t,
      sip,
      sipPctOfIncome,
      totalCost: annualContribution,
      eoyFundGoal,
      withdraw: withdraw > 0 ? withdraw : null,
      eoyFundBal,
    });

    prevBal = eoyFundBal;
  }

  // 10. 30-Year Retirement Pension Plan (Starts at retirementAge, uses 9% return & 6% inflation)
  const pensionPlan = [];
  const startPensionAge = retirementAge;
  const desiredMonthlyRet =
    parseINR(d.desiredMonthlyIncome) > 0 ? parseINR(d.desiredMonthlyIncome) : 50000;
  // Inflation-adjusted first monthly pension at retirement, capped to realistic ~5.5% withdrawal if corpus is smaller
  const inflationAdjustedPension = Math.round(
    desiredMonthlyRet * Math.pow(1 + inflationRate, Math.min(retirementYears, 20))
  );
  const initialMonthlyPension =
    retirementCorpus > 0
      ? Math.min(inflationAdjustedPension, Math.round((retirementCorpus * 0.065) / 12))
      : inflationAdjustedPension;

  let pensionCorpus = retirementCorpus;
  let cumPensionReceived = 0;

  for (let yearIdx = 1; yearIdx <= 30; yearIdx++) {
    const age = startPensionAge + yearIdx - 1;
    const monthlyPension = Math.round(
      initialMonthlyPension * Math.pow(1 + pensionInflationRate, yearIdx - 1)
    );
    const annualPension = monthlyPension * 12;
    cumPensionReceived += annualPension;

    const growth = Math.round(pensionCorpus * retirementPeriodReturn);
    const closingCorpus = Math.max(0, pensionCorpus + growth - annualPension);

    pensionPlan.push({
      age,
      years: yearIdx,
      monthlyPension,
      totalPensionReceived: cumPensionReceived,
      valueOfCorpus: closingCorpus,
    });

    pensionCorpus = closingCorpus;
  }

  const firstYearWithdrawalRate =
    retirementCorpus > 0
      ? Number((((initialMonthlyPension * 12) / retirementCorpus) * 100).toFixed(1))
      : 0;

  const vacationGoalInput = (d.goals || []).find((g) =>
    (g.goalName || g.category || "").toLowerCase().includes("vacation")
  );
  const hasVacationPlan = Boolean(d.vacationPlan?.enabled || vacationGoalInput);
  const vacationPlanSchedule = hasVacationPlan
    ? generateVacationPlanSchedule(
        {
          ...(d.vacationPlan || {}),
          startYear: d.vacationPlan?.startYear || vacationGoalInput?.targetYear,
          perYearCost:
            d.vacationPlan?.perYearCost ??
            (vacationGoalInput ? parseINR(vacationGoalInput.currentCost) : 100000),
        },
        clientAge,
        currentYear
      )
    : null;

  return {
    clientProfile: {
      name: clientName,
      age: clientAge,
      dob: clientDOB,
      gender: d.gender || "Not provided",
      occupation: d.occupation || "Not provided",
      residentialStatus: d.residentialStatus || "Residential",
      address: d.address || "",
      pan,
      nominee: d.nominee || "Not provided",
      clientImage: d.clientImage || "",
      familyImage: d.familyImage || "",
      contact,
      email,
      location,
      reportDate,
      familyProfile,
    },
    incomeStatement: {
      salaryBusiness,
      rentalIncome,
      otherIncome,
      totalMonthlyIncome,
      annualIncome,
      householdExpense,
      monthlySavings,
      loanEMI,
      otherExpenses,
      totalMonthlyExpenses,
      monthlySurplus,
      annualSurplus,
    },
    recommendedDistribution: {
      distribution,
      hasHousingLoan,
    },
    balanceSheet: {
      savingsAccount,
      fdAmount,
      ppfAmount,
      realEstate,
      mutualFundAmount,
      otherAssets,
      totalAssets,
      housingLoanAmount,
      carLoanAmount,
      creditCardAmount,
      goldLoanAmount,
      personalLoanAmount,
      otherLoanAmount,
      totalLiabilities,
      netWorth,
    },
    insuranceAndEmergency: {
      emergencyFund: {
        required: requiredEmergencyFund,
        available: existingLiquidFunds,
        shortfall: emergencyShortfall,
        monthsCovered: emergencyMonths,
        source:
          d.emergencyFundDetails?.source ||
          (savingsAccount > 0 ? "Bank savings and liquid assets" : "Liquid fund"),
        institution: d.emergencyFundDetails?.institution || "",
        remarks:
          emergencyShortfall === 0
            ? `Target met (${emergencyMonths.toFixed(1)} months covered).`
            : `${emergencyMonths.toFixed(1)} months covered against 6-month target.`,
      },
      termInsurance: {
        required: requiredLifeInsurance,
        available: currentLifeInsurance,
        insurer: d.termInsuranceDetails?.servicedBy || "Recommended Life Insurer",
        policyNo: d.termInsuranceDetails?.policyNo || "",
        remarks:
          currentLifeInsurance >= requiredLifeInsurance
            ? "Adequate cover in place."
            : "Additional term cover recommended.",
      },
      healthInsurance: {
        required: requiredHealthInsurance,
        available: currentHealthInsurance,
        insurer: d.healthInsuranceDetails?.companyName || "Comprehensive Health Insurer",
        policyNo: d.healthInsuranceDetails?.policyNo || "",
        remarks:
          currentHealthInsurance >= requiredHealthInsurance
            ? "Adequate cover in place."
            : "Top-up cover recommended to reach target.",
      },
      taxPlan: {
        grossIncome: taxGrossIncome,
        recommendedRegime,
        taxSavings,
        newRegime,
        oldRegime,
        taxableIncome: formatINR(chosenTaxDetails.taxable),
        regime: `${recommendedRegime} (Lower estimated tax)`,
        deductions: chosenTaxDetails.deductionText,
        remarks:
          taxSavings > 0
            ? `Saves ${formatINR(taxSavings)} per year compared to the alternative regime.`
            : "Both regimes yield an identical tax outgo.",
      },
    },
    financialGoals: {
      goals: goalsList,
      totalTargetCost,
      totalGoalSIP,
    },
    vacationPlan: hasVacationPlan ? { enabled: true, ...vacationPlanSchedule } : null,
    assumptions: {
      inflation: `${Math.round(inflationRate * 100)}%`,
      retirementPeriodExpectedReturn: `${Math.round(retirementPeriodReturn * 100)}%`,
      sipPerMonth: formatINR(baseMonthlySIP),
      baseMonthlySIP,
      singleInvestment: formatINR(d.currentRetirementSavings || 0),
      expectedReturn: `${Math.round(expectedReturn * 100)}%`,
      annualSIPStepUp: `${Math.round(annualSIPStepUpRate * 100)}%`,
      retirementAge,
      retirementYear: retirementYr,
    },
    cashFlowStatement,
    pensionPlan: {
      investment: "0",
      retirementFund: retirementCorpus,
      inflationPensionRate: `${Math.round(pensionInflationRate * 100)}%`,
      returnRate: `${Math.round(retirementPeriodReturn * 100)}%`,
      firstYearWithdrawalRate,
      schedule: pensionPlan,
    },
    recommendations: {
      plannerNotes: d.plannerNotes || "",
      summary: `Start a disciplined monthly SIP of ${formatINR(
        baseMonthlySIP
      )} with an annual step-up of ${Math.round(
        annualSIPStepUpRate * 100
      )}% to fund your milestone goals and build a retirement corpus of ${formatINR(
        retirementCorpus
      )}.`,
    },
  };
}
