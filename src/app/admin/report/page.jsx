"use client";

import React, { useState, useEffect, Suspense, useMemo } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Printer,
  Download,
  ArrowLeft,
  Share2,
  Pencil,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  getSubmissionById,
  getAdminSession,
  updateSubmissionStatus,
  SUBMISSION_STATUSES,
} from "@/lib/services/formStorage";
import {
  generateClientReportData,
  evaluateMetricStatus,
} from "@/lib/utils/reportEngine";
import { formatINR } from "@/lib/utils/formatters";
import { directDownloadReportDocument } from "@/lib/utils/pdfExport";
import ShareReportModal from "@/components/admin/ShareReportModal";

const PALETTE = {
  ink: "#262A48",
  brandBlue: "#234A9B",
  taupe: "#A58B74",
  taupeDark: "#7B6350",
  taupeTint: "#F4EFEA",
  body: "#2B2F40",
  grey: "#5F6476",
  rule: "#D9DCE3",
  positive: "#2F7D4F",
  caution: "#9A6410",
  negative: "#B0382E",
};

const MIX_COLORS = ["#262A48", "#234A9B", "#A58B74", "#5F6476", "#7B6350", "#9CA3AF"];

function safeDiv(num, den) {
  if (!den || !isFinite(num) || !isFinite(den)) return 0;
  return num / den;
}

/**
 * Guide #18: No "K" unit.
 * Under ₹1 lakh: full Indian grouping (₹99,000)
 * 1 lakh to 1 crore: ₹2.07 L
 * 1 crore+: ₹8.02 Cr
 * Negative: true minus sign (−₹...)
 */
function formatReportKPI(amount) {
  const n = Number(amount);
  if (!isFinite(n) || n === 0) return "₹0";
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  if (abs >= 1e7) {
    const cr = abs / 1e7;
    return `${sign}₹${cr >= 100 ? cr.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : cr.toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    const l = abs / 1e5;
    return `${sign}₹${l.toFixed(2)} L`;
  }
  return `${sign}${formatINR(abs)}`;
}

function formatSignedINR(amount) {
  const n = Number(amount);
  if (!isFinite(n) || n === 0) return "₹0";
  if (n < 0) return `−${formatINR(Math.abs(n))}`;
  return formatINR(n);
}

function formatTableCellINR(amount) {
  const n = Number(amount);
  if (!isFinite(n) || n === 0) return "0";
  if (n < 0) return `−${formatINR(Math.abs(n), false)}`;
  return formatINR(n, false);
}

function formatPct(ratio) {
  if (!isFinite(ratio) || ratio <= 0) return "0.0%";
  const pct = ratio * 100;
  if (pct < 0.01) return "<0.01%";
  if (pct >= 100) return `${Math.round(pct).toLocaleString("en-IN")}%`;
  return `${pct.toFixed(1)}%`;
}

function maskPAN(pan, reveal) {
  if (!pan || pan === "—") return "Not provided";
  if (reveal) return pan;
  if (pan.length >= 10) {
    return `${pan.slice(0, 5)}••••${pan.slice(-1)}`;
  }
  return pan;
}

function pluralizeVerb(count, singular, plural) {
  return count === 1 ? singular : plural;
}

function niceAxisMax(maxVal) {
  if (maxVal <= 0) return 100000;
  const pow = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const norm = maxVal / pow;
  let niceNorm = 10;
  if (norm <= 1.2) niceNorm = 1.2;
  else if (norm <= 1.6) niceNorm = 1.6;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 4) niceNorm = 4;
  else if (norm <= 6) niceNorm = 6;
  else if (norm <= 8) niceNorm = 8;
  return Math.ceil(niceNorm * pow);
}

function DefaultFamilyIllustration() {
  return (
    <svg
      viewBox="0 0 160 200"
      className="w-full h-full"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Default Family Portrait"
    >
      <rect width="160" height="200" fill="#F4EFEA" />
      <circle cx="80" cy="100" r="64" fill="#EAE2D8" />
      <circle cx="56" cy="70" r="15" fill="#262A48" opacity="0.82" />
      <path d="M31 168c0-18 11.2-32 25-32s25 14 25 32" fill="#262A48" opacity="0.82" />
      <circle cx="104" cy="74" r="14" fill="#7B6350" opacity="0.88" />
      <path d="M80 168c0-17 10.7-30 24-30s24 13 24 30" fill="#7B6350" opacity="0.88" />
      <circle cx="34" cy="108" r="10" fill="#234A9B" opacity="0.82" />
      <path d="M18 168c0-12 7.2-22 16-22s16 10 16 22" fill="#234A9B" opacity="0.82" />
      <circle cx="80" cy="112" r="9.5" fill="#262A48" opacity="0.62" />
      <path d="M64 168c0-11 7.2-20 16-20s16 9 16 20" fill="#262A48" opacity="0.62" />
    </svg>
  );
}

function SmallMemberAvatar({ name }) {
  const initial = (name || "M").trim().charAt(0).toUpperCase();
  return (
    <div className="w-7 h-7 rounded-full bg-[#F4EFEA] border border-[#D9DCE3] flex items-center justify-center text-[10.5px] font-semibold text-[#7B6350] shrink-0">
      {initial}
    </div>
  );
}

function StatusDot({ status }) {
  const map = {
    "On track": { dot: "bg-[#2F7D4F]", text: "text-[#2F7D4F]" },
    "Needs attention": { dot: "bg-[#9A6410]", text: "text-[#9A6410]" },
    "Action needed": { dot: "bg-[#B0382E]", text: "text-[#B0382E]" },
  };
  const cfg = map[status] || map["Needs attention"];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10.5px] font-semibold ${cfg.text}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dot}`} />
      <span>{status}</span>
    </span>
  );
}

function KeyTakeawayBox({ children }) {
  return (
    <div className="report-takeaway bg-[#F4EFEA] border-l-[3px] border-[#A58B74] px-4 py-2.5 mb-4">
      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#7B6350] mb-0.5">
        Key Takeaway
      </p>
      <p className="text-[11.5px] leading-[1.45] text-[#2B2F40]">{children}</p>
    </div>
  );
}

function SectionHeading({ number, title, subtitle }) {
  return (
    <div className="border-b-[1.5px] border-[#262A48] pb-2 mb-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
      <div className="flex items-baseline gap-2.5">
        {number && (
          <span className="report-serif text-xl sm:text-[22px] font-semibold text-[#7B6350] leading-none">
            {number}
          </span>
        )}
        <h2 className="report-serif text-xl sm:text-[24px] font-semibold text-[#262A48] tracking-tight leading-none">
          {title}
        </h2>
      </div>
      {subtitle && <span className="text-[10.5px] text-[#5F6476] shrink-0">{subtitle}</span>}
    </div>
  );
}

function PageRunningHeader({ clientName }) {
  return (
    <div className="flex items-center justify-between pb-2.5 mb-5 border-b border-[#D9DCE3]">
      <div className="relative h-6 w-28">
        <Image
          src="/jdi-logo.png"
          alt="JDI Wealth"
          fill
          className="object-contain object-left"
          priority
        />
      </div>
      <div className="text-[10px] text-[#5F6476]">
        <span>Financial Report</span>
        <span className="mx-1.5">·</span>
        <span className="font-semibold text-[#262A48]">{clientName}</span>
      </div>
    </div>
  );
}

function PageFooter({ pageNumber, totalPages, clientName }) {
  return (
    <div className="report-footer pt-2.5 border-t border-[#D9DCE3] flex items-center justify-between text-[9.5px] text-[#5F6476]">
      <span>
        JDI Wealth · Confidential · Prepared for {clientName}
      </span>
      <span className="font-semibold text-[#262A48] shrink-0 ml-4">
        Page {pageNumber} of {totalPages}
      </span>
    </div>
  );
}

function StackedMixBar({ items }) {
  const total = items.reduce((s, x) => s + Math.max(0, x.amount), 0);
  const visibleItems = items.filter((x) => x.amount > 0).slice(0, 6);
  if (total <= 0 || visibleItems.length === 0) {
    return (
      <div className="text-[10.5px] text-[#5F6476] italic py-2">
        No data recorded for this breakdown.
      </div>
    );
  }
  return (
    <div>
      <div className="w-full h-3.5 flex overflow-hidden bg-[#F4EFEA] gap-[1px]">
        {visibleItems.map((item, idx) => {
          const pct = (item.amount / total) * 100;
          if (pct <= 0) return null;
          return (
            <div
              key={item.label}
              style={{
                width: `${Math.max(pct, 0.8)}%`,
                backgroundColor: item.color || MIX_COLORS[idx % MIX_COLORS.length],
              }}
              title={`${item.label}: ${formatPct(item.amount / total)}`}
            />
          );
        })}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
        {visibleItems.map((item, idx) => {
          const share = item.amount / total;
          return (
            <div key={item.label} className="flex items-start gap-2">
              <span
                className="w-2.5 h-2.5 mt-0.5 shrink-0"
                style={{ backgroundColor: item.color || MIX_COLORS[idx % MIX_COLORS.length] }}
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-[#262A48] truncate">
                  {item.label}
                </p>
                <p className="text-[10px] text-[#5F6476]">
                  {formatPct(share)} · {formatReportKPI(item.amount)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RoadmapBarChart({ rows }) {
  if (!rows || rows.length === 0) return null;
  const maxFund = Math.max(
    ...rows.map((r) => Math.max(r.eoyFundBal || 0, r.eoyFundGoal || 0)),
    1
  );
  const yMax = niceAxisMax(maxFund);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yMax * t));

  const W = 680;
  const H = 165;
  const padL = 50;
  const padR = 16;
  const padT = 22;
  const padB = 24;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const barStep = chartW / rows.length;
  const barW = Math.max(8, Math.min(18, barStep * 0.62));

  return (
    <div className="mb-3">
      <div className="flex items-center justify-center gap-5 text-[10px] text-[#5F6476] mb-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#262A48] inline-block" />
          <span>Fund value at year end</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-[#234A9B] inline-block" />
          <span>Goal payout year (label shows payout)</span>
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
        {ticks.map((val, i) => {
          const y = padT + chartH - (val / yMax) * chartH;
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={i === 0 ? "#5F6476" : "#D9DCE3"}
                strokeWidth={i === 0 ? 1 : 0.7}
              />
              <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill="#5F6476">
                {val === 0 ? "0" : formatReportKPI(val).replace("₹", "")}
              </text>
            </g>
          );
        })}

        {rows.map((r, idx) => {
          const cx = padL + idx * barStep + barStep / 2;
          const x = cx - barW / 2;
          const balH = Math.max(0, ((r.eoyFundBal || 0) / yMax) * chartH);
          const y = padT + chartH - balH;
          const hasPayout = (r.withdraw || 0) > 0;
          const safeTextX = Math.max(padL + 34, Math.min(W - padR - 34, cx));

          return (
            <g key={r.year}>
              {hasPayout && (
                <>
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={padT + chartH}
                    stroke="#234A9B"
                    strokeWidth={0.9}
                    strokeDasharray="2,2"
                  />
                  <text
                    x={safeTextX}
                    y={idx % 2 === 0 ? padT - 4 : padT + 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#234A9B"
                  >
                    {r.year}: {formatReportKPI(r.withdraw)}
                  </text>
                </>
              )}
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(balH, r.eoyFundBal > 0 ? 1.5 : 0)}
                fill={hasPayout ? "#234A9B" : "#262A48"}
              />
              {(idx % 2 === 0 || idx === rows.length - 1) && (
                <text
                  x={cx}
                  y={padT + chartH + 14}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#2B2F40"
                >
                  {r.year}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function PensionBarChart({ schedule }) {
  if (!schedule || schedule.length === 0) return null;
  const maxCorpus = Math.max(...schedule.map((s) => s.valueOfCorpus || 0), 1);
  const yMax = niceAxisMax(maxCorpus);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yMax * t));

  const peakRow = schedule.reduce(
    (best, cur) => ((cur.valueOfCorpus || 0) > (best.valueOfCorpus || 0) ? cur : best),
    schedule[0]
  );
  const exhaustedRow = schedule.find((s) => (s.valueOfCorpus || 0) <= 0);

  const W = 680;
  const H = 152;
  const padL = 50;
  const padR = 16;
  const padT = 20;
  const padB = 22;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const barStep = chartW / schedule.length;
  const barW = Math.max(7, Math.min(15, barStep * 0.62));

  return (
    <div className="mb-3">
      <div className="flex items-center gap-2 text-[10px] text-[#5F6476] mb-1 pl-12">
        <span className="w-2.5 h-2.5 bg-[#262A48] inline-block" />
        <span>Corpus value at year end (by age)</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
        {ticks.map((val, i) => {
          const y = padT + chartH - (val / yMax) * chartH;
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={i === 0 ? "#5F6476" : "#D9DCE3"}
                strokeWidth={i === 0 ? 1 : 0.7}
              />
              <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill="#5F6476">
                {val === 0 ? "0" : formatReportKPI(val).replace("₹", "")}
              </text>
            </g>
          );
        })}

        {schedule.map((s, idx) => {
          const cx = padL + idx * barStep + barStep / 2;
          const x = cx - barW / 2;
          const h = Math.max(0, ((s.valueOfCorpus || 0) / yMax) * chartH);
          const y = padT + chartH - h;
          const isPeak = peakRow && s.age === peakRow.age && peakRow.valueOfCorpus > 0;
          const isExhausted = exhaustedRow && s.age === exhaustedRow.age;
          const safeTextX = Math.max(padL + 38, Math.min(W - padR - 42, cx));

          return (
            <g key={s.age}>
              <rect x={x} y={y} width={barW} height={h} fill={isPeak ? "#234A9B" : "#262A48"} />
              {isPeak && (
                <text
                  x={safeTextX}
                  y={Math.max(12, y - 5)}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#234A9B"
                >
                  Peak {formatReportKPI(s.valueOfCorpus)}
                </text>
              )}
              {isExhausted && (
                <text
                  x={safeTextX}
                  y={padT + chartH - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#262A48"
                >
                  Used up at {s.age}
                </text>
              )}
              {idx % 2 === 0 && (
                <text
                  x={cx}
                  y={padT + chartH + 14}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#2B2F40"
                >
                  {s.age}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ReportContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const submissionId = searchParams.get("id");

  const [isLoading, setIsLoading] = useState(true);
  const [submission, setSubmission] = useState(null);
  const [status, setStatus] = useState("NEW");
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showFullPAN, setShowFullPAN] = useState(false);

  useEffect(() => {
    const session = getAdminSession();
    if (!session) {
      router.replace("/adminlogin");
      return;
    }
    if (!submissionId) {
      router.replace("/admin");
      return;
    }
    const sub = getSubmissionById(submissionId);
    if (!sub) {
      alert("Submission not found.");
      router.replace("/admin");
      return;
    }
    queueMicrotask(() => {
      setSubmission(sub);
      setStatus(sub.status || SUBMISSION_STATUSES.REPORT_READY);
      setIsLoading(false);
    });

    const refreshSubmission = () => {
      const latest = getSubmissionById(submissionId);
      if (latest) {
        setSubmission(latest);
        setStatus(latest.status || SUBMISSION_STATUSES.REPORT_READY);
      }
    };

    const handleStorage = (e) => {
      if (e.key === "jdi_client_submissions") refreshSubmission();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshSubmission();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", refreshSubmission);
    window.addEventListener("jdi_submission_updated", refreshSubmission);
    document.addEventListener("visibilitychange", handleVisibility);

    let channel = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("jdi_submissions_channel");
      channel.onmessage = (event) => {
        if (
          event?.data?.type === "SUBMISSION_UPDATED" &&
          event?.data?.submissionId === submissionId
        ) {
          refreshSubmission();
        }
      };
    }

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", refreshSubmission);
      window.removeEventListener("jdi_submission_updated", refreshSubmission);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (channel) channel.close();
    };
  }, [submissionId, router]);

  const report = useMemo(() => {
    if (!submission) return null;
    return generateClientReportData(submission);
  }, [submission]);

  const handleStatusChange = (newStatus) => {
    setStatus(newStatus);
    updateSubmissionStatus(submission.submissionId, newStatus);
  };

  const handlePrint = () => {
    if (
      status === SUBMISSION_STATUSES.NEW ||
      status === SUBMISSION_STATUSES.UNDER_REVIEW
    ) {
      handleStatusChange(SUBMISSION_STATUSES.REPORT_READY);
    }
    window.print();
  };

  const handleDirectDownload = async () => {
    setIsDownloading(true);
    try {
      if (
        status === SUBMISSION_STATUSES.NEW ||
        status === SUBMISSION_STATUSES.UNDER_REVIEW
      ) {
        handleStatusChange(SUBMISSION_STATUSES.REPORT_READY);
      }
      await directDownloadReportDocument(submission, "printable-report-content");
    } finally {
      setTimeout(() => setIsDownloading(false), 1200);
    }
  };

  useEffect(() => {
    if (!isLoading && report && searchParams.get("auto") === "download") {
      const timer = setTimeout(() => {
        directDownloadReportDocument(submission, "printable-report-content");
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [isLoading, report, searchParams, submission]);

  if (isLoading || !report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9]">
        <div className="text-center">
          <div className="w-9 h-9 border-4 border-[#262A48] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold text-[#5F6476]">
            Generating JDI Wealth Financial Report...
          </p>
        </div>
      </div>
    );
  }

  const {
    clientProfile,
    incomeStatement,
    recommendedDistribution,
    balanceSheet,
    insuranceAndEmergency,
    financialGoals,
    vacationPlan,
    assumptions,
    cashFlowStatement,
    pensionPlan,
    recommendations,
  } = report;

  const hasVacationPage = Boolean(vacationPlan?.enabled);
  const totalPages = hasVacationPage ? 12 : 11;

  // Derived Financial Health Metrics using unified status evaluator
  const monthlyInc = incomeStatement.totalMonthlyIncome || 0;
  const monthlyExp = incomeStatement.totalMonthlyExpenses || 0;
  const householdExpRatio = safeDiv(incomeStatement.householdExpense, monthlyInc);
  const savingsRatio = safeDiv(incomeStatement.monthlySavings, monthlyInc);
  const emiRatio = safeDiv(incomeStatement.loanEMI, monthlyInc);
  const expenseToIncomeRatio = safeDiv(monthlyExp, monthlyInc);

  const debtToAssetRatio = safeDiv(balanceSheet.totalLiabilities, balanceSheet.totalAssets);
  const netWorthRatio = safeDiv(balanceSheet.netWorth, balanceSheet.totalAssets);
  const emergencyMonths = insuranceAndEmergency.emergencyFund.monthsCovered || 0;
  const termCoverRatio = safeDiv(
    insuranceAndEmergency.termInsurance.available,
    insuranceAndEmergency.termInsurance.required
  );
  const healthCoverRatio = safeDiv(
    insuranceAndEmergency.healthInsurance.available,
    insuranceAndEmergency.healthInsurance.required
  );

  const totalMonthlySIPNeeded = financialGoals.totalGoalSIP || 0;
  const plannedSIP = assumptions.baseMonthlySIP || 0;
  const sipCoverageRatio = totalMonthlySIPNeeded > 0 ? safeDiv(plannedSIP, totalMonthlySIPNeeded) : 1;

  const healthChecks = [
    {
      group: "CASH FLOW",
      items: [
        {
          measure: "Household expenses ÷ income",
          figure: monthlyInc > 0 ? formatPct(householdExpRatio) : "—",
          pctVal: householdExpRatio * 100,
          guideline: "≤ 40%",
          status:
            monthlyInc === 0
              ? "Needs attention"
              : evaluateMetricStatus("householdRatio", householdExpRatio),
        },
        {
          measure: "Monthly savings ÷ income",
          figure: monthlyInc > 0 ? formatPct(savingsRatio) : "—",
          pctVal: savingsRatio * 100,
          guideline: "≥ 25%",
          status:
            monthlyInc === 0
              ? "Needs attention"
              : evaluateMetricStatus("savingsRatio", savingsRatio),
        },
        {
          measure: "Loan EMI ÷ income",
          figure: monthlyInc > 0 ? formatPct(emiRatio) : "—",
          pctVal: emiRatio * 100,
          guideline: "≤ 30%",
          status: evaluateMetricStatus("emiRatio", emiRatio),
        },
        {
          measure: "Monthly surplus / (deficit)",
          figure: formatReportKPI(incomeStatement.monthlySurplus),
          pctVal: null,
          guideline: "≥ ₹0",
          status: evaluateMetricStatus("monthlySurplus", incomeStatement.monthlySurplus),
        },
      ],
    },
    {
      group: "BALANCE SHEET",
      items: [
        {
          measure: "Liabilities ÷ assets",
          figure: balanceSheet.totalAssets > 0 ? formatPct(debtToAssetRatio) : "—",
          pctVal: debtToAssetRatio * 100,
          guideline: "≤ 50%",
          status:
            balanceSheet.totalLiabilities === 0
              ? "On track"
              : evaluateMetricStatus("debtToAsset", debtToAssetRatio),
        },
        {
          measure: "Net worth",
          figure: formatReportKPI(balanceSheet.netWorth),
          pctVal: null,
          guideline: "> 10% of assets",
          status: evaluateMetricStatus("netWorthRatio", netWorthRatio),
        },
      ],
    },
    {
      group: "PROTECTION",
      items: [
        {
          measure: "Emergency fund cover",
          figure: `${emergencyMonths.toFixed(1)} months`,
          pctVal: null,
          guideline: "≥ 6 months",
          status: evaluateMetricStatus("emergencyMonths", emergencyMonths),
        },
        {
          measure: "Term life cover ÷ required",
          figure: formatPct(termCoverRatio),
          pctVal: termCoverRatio * 100,
          guideline: "100%",
          status: evaluateMetricStatus("coverageRatio", termCoverRatio),
        },
        {
          measure: "Health cover ÷ required",
          figure: formatPct(healthCoverRatio),
          pctVal: healthCoverRatio * 100,
          guideline: "100%",
          status: evaluateMetricStatus("coverageRatio", healthCoverRatio),
        },
      ],
    },
    {
      group: "GOALS",
      items: [
        {
          measure: "Planned SIP ÷ SIP needed",
          figure: totalMonthlySIPNeeded > 0 ? formatPct(sipCoverageRatio) : "100%",
          pctVal: sipCoverageRatio * 100,
          guideline: "100%",
          status:
            totalMonthlySIPNeeded === 0
              ? "On track"
              : evaluateMetricStatus("coverageRatio", sipCoverageRatio),
        },
      ],
    },
  ];

  const flatChecks = healthChecks.flatMap((g) => g.items);
  const onTrackCount = flatChecks.filter((c) => c.status === "On track").length;
  const attentionCount = flatChecks.filter((c) => c.status === "Needs attention").length;
  const actionCount = flatChecks.filter((c) => c.status === "Action needed").length;

  // Affordability check on Page 4 & 5
  const totalAvailableForGoals = Math.max(
    0,
    incomeStatement.monthlySurplus + incomeStatement.monthlySavings
  );
  const sipShortfall = Math.max(0, totalMonthlySIPNeeded - totalAvailableForGoals);

  // Asset & Liability Mix
  const assetMixItems = [
    { label: "Savings Account", amount: balanceSheet.savingsAccount, color: MIX_COLORS[0] },
    { label: "Fixed Deposit", amount: balanceSheet.fdAmount, color: MIX_COLORS[1] },
    { label: "Public Provident Fund", amount: balanceSheet.ppfAmount, color: MIX_COLORS[2] },
    { label: "Real Estate", amount: balanceSheet.realEstate, color: MIX_COLORS[3] },
    { label: "Mutual Funds", amount: balanceSheet.mutualFundAmount, color: MIX_COLORS[4] },
    { label: "Other Assets", amount: balanceSheet.otherAssets, color: MIX_COLORS[5] },
  ];

  const liabilityMixItems = [
    { label: "Housing Loan", amount: balanceSheet.housingLoanAmount, color: MIX_COLORS[0] },
    { label: "Car Loan", amount: balanceSheet.carLoanAmount, color: MIX_COLORS[1] },
    { label: "Credit Card", amount: balanceSheet.creditCardAmount, color: "#B0382E" },
    { label: "Gold Loan", amount: balanceSheet.goldLoanAmount, color: MIX_COLORS[2] },
    { label: "Personal Loan", amount: balanceSheet.personalLoanAmount, color: MIX_COLORS[3] },
    { label: "Other Loans", amount: balanceSheet.otherLoanAmount, color: MIX_COLORS[5] },
  ];

  // Recommended vs Current comparison rows + Unallocated surplus
  const recSplit = recommendedDistribution.distribution;
  const currentMap = {
    "Monthly Expense": incomeStatement.householdExpense,
    "Investment for Goals": incomeStatement.monthlySavings,
    "Housing Loan EMI*": incomeStatement.loanEMI,
    "Emergency Fund": 0,
  };
  const allocatedCurrent =
    incomeStatement.householdExpense +
    incomeStatement.monthlySavings +
    incomeStatement.loanEMI;
  const unallocatedSurplus = monthlyInc - allocatedCurrent;

  // Roadmap & Pension derived highlights
  const roadmapRows = cashFlowStatement || [];
  const lastRoadmapRow = roadmapRows[roadmapRows.length - 1];
  const goalPayoutCount = roadmapRows.filter((r) => (r.withdraw || 0) > 0).length;

  const pensionRows = pensionPlan.schedule || [];
  const firstPension = pensionRows[0]?.monthlyPension || 0;
  const startPensionAge = pensionRows[0]?.age || assumptions.retirementAge || 60;
  const peakCorpusRow = pensionRows.reduce(
    (best, cur) => ((cur.valueOfCorpus || 0) > (best?.valueOfCorpus || 0) ? cur : best),
    pensionRows[0] || { valueOfCorpus: 0, age: startPensionAge }
  );
  const exhaustedRow = pensionRows.find((r) => (r.valueOfCorpus || 0) <= 0);
  const leftPensionRows = pensionRows.slice(0, 15);
  const rightPensionRows = pensionRows.slice(15, 30);

  // Timeline calculations (Proportional by year, sorted chronologically)
  const timelineStart = new Date().getFullYear();
  const timelineEnd = Math.max(
    timelineStart + 1,
    ...(financialGoals.goals.map((g) => g.year) || [timelineStart + 10])
  );
  const timelinePoints = financialGoals.goals.map((g, idx) => {
    const rawPct = ((g.year - timelineStart) / (timelineEnd - timelineStart)) * 100;
    const clampedPct = Math.max(6, Math.min(94, rawPct));
    return { ...g, pct: clampedPct, idx };
  });

  // Valid-until date (+90 days from report date)
  const validUntilDate = new Date();
  validUntilDate.setDate(validUntilDate.getDate() + 90);
  const validUntilStr = validUntilDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-[#E2E8F0] print:bg-white">
      {/* Top Action Toolbar (Hidden when printing) */}
      <header className="bg-white border-b border-[#D9DCE3] sticky top-0 z-40 shadow-xs print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => router.push("/admin")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2B2F40] hover:text-[#262A48] bg-[#F4EFEA] hover:bg-[#EAE2D8] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] sm:text-xs font-bold text-[#262A48] bg-[#F4EFEA] px-2 py-0.5 border border-[#A58B74]/40 shrink-0">
                {submission.submissionId}
              </span>
              <span className="text-[#D9DCE3] hidden sm:inline">•</span>
              <span className="font-bold text-[#262A48] text-xs sm:text-sm truncate">
                {clientProfile.name}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowFullPAN((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-[#F8FAFC] text-[#5F6476] border border-[#D9DCE3] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              title="Toggle PAN masking for advisor vs client copy"
            >
              {showFullPAN ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showFullPAN ? "Mask PAN" : "Show PAN"}</span>
            </button>

            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-[#D9DCE3] bg-white text-[#262A48] focus:outline-none focus:border-[#262A48] cursor-pointer"
            >
              {Object.values(SUBMISSION_STATUSES).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => router.push(`/admin/edit?id=${submission.submissionId}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#F8FAFC] text-[#2B2F40] border border-[#D9DCE3] text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[#7B6350]" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#F8FAFC] text-[#2B2F40] border border-[#D9DCE3] text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#262A48]" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={handleDirectDownload}
                disabled={isDownloading}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 bg-[#262A48] hover:bg-[#1C1F36] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloading ? "Preparing..." : "Download PDF"}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2F7D4F] hover:bg-[#25663F] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Printable A4 11-Page Document */}
      <main className="py-6 sm:py-8 px-2 sm:px-4 print:p-0 print:m-0">
        <div className="max-w-[210mm] mx-auto">
          <div id="printable-report-content" className="report-document space-y-6 print:space-y-0">
            {/* ==================== PAGE 1: COVER PAGE ==================== */}
            <section className="report-page report-cover shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0 overflow-hidden flex flex-col justify-between sm:block print:block">
              {/* Subtle geometric brand watermark on right */}
              <svg
                viewBox="0 0 260 320"
                className="pointer-events-none absolute right-0 top-[24%] w-[46%] opacity-[0.06]"
                aria-hidden="true"
              >
                <path d="M160 20L250 72V250L215 270V92L125 40Z" fill="#A58B74" />
                <path d="M105 55L195 107V280L160 300V127L70 75Z" fill="#A58B74" />
                <path d="M50 90L140 142V290L105 310V162L15 110Z" fill="#A58B74" />
              </svg>

              {/* Top Brand Header */}
              <div className="px-6 sm:px-[15mm] pt-8 sm:pt-[15mm]">
                <div className="relative h-10 sm:h-11 w-40 sm:w-44">
                  <Image
                    src="/jdi-logo.png"
                    alt="JDI Wealth"
                    fill
                    className="object-contain object-left"
                    priority
                  />
                </div>
              </div>

              {/* Center Hero Title (kept left of watermark per #29) */}
              <div className="px-6 sm:px-[15mm] py-12 sm:py-0 sm:pt-[34mm] relative z-10 max-w-[115mm]">
                <div className="w-12 h-[2.5px] bg-[#A58B74] mb-5 sm:mb-6" />
                <h1 className="report-serif text-4xl sm:text-[52px] font-bold text-[#262A48] leading-[1.06] tracking-tight">
                  Financial
                  <br />
                  Report
                </h1>
                <p className="text-[15px] sm:text-[16px] text-[#2B2F40] mt-3 sm:mt-4 font-normal">
                  Personal financial plan and analysis
                </p>
                <p className="text-[11.5px] text-[#5F6476] mt-3 leading-relaxed">
                  JDI Wealth helps individuals and families turn their goals into clear,
                  achievable financial plans.
                </p>
              </div>

              {/* Full-bleed Bottom Navy Band (#7) */}
              <div className="sm:absolute sm:left-0 sm:right-0 sm:bottom-0 sm:h-[72mm] print:absolute print:left-0 print:right-0 print:bottom-0 print:h-[72mm] bg-[#262A48] border-t-[3px] border-[#A58B74] px-6 sm:px-[15mm] py-7 sm:py-[11mm] text-white flex flex-col justify-between">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6 pb-5 sm:pb-6 border-b border-white/15">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#A58B74]">
                      Prepared For
                    </p>
                    <p className="text-[15px] font-semibold text-white mt-1.5">
                      {clientProfile.name}
                    </p>
                    <p className="text-[10.5px] text-slate-300 mt-0.5">
                      Confidential client report
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#A58B74]">
                      Prepared By
                    </p>
                    <p className="text-[15px] font-semibold text-white mt-1.5">
                      JDI Wealth Management
                    </p>
                    <p className="text-[10.5px] text-slate-300 mt-0.5">
                      www.jdiwealth.com
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#A58B74]">
                      Report Date
                    </p>
                    <p className="text-[15px] font-semibold text-white mt-1.5">
                      {clientProfile.reportDate}
                    </p>
                    <p className="text-[10.5px] text-slate-300 mt-0.5">
                      Ref: {submission.submissionId}
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-slate-300/85">
                  Strictly private and confidential. Prepared exclusively for the named client.
                </p>
              </div>
            </section>

            {/* ==================== PAGE 2: ABOUT US ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#7B6350] mb-1">
                  About Us
                </p>
                <h2 className="report-serif text-[25px] font-semibold text-[#262A48] tracking-tight mb-5">
                  Introducing JDI Wealth
                </h2>

                {/* Principles Left + Narrative Right (#25: no unverified placeholder stats) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 sm:gap-7 pb-5 border-b border-[#D9DCE3]">
                  <div className="sm:col-span-4 divide-y divide-[#D9DCE3]">
                    {[
                      { title: "Holistic View", desc: "Cash flow, tax, protection and goals together" },
                      { title: "Clear Assumptions", desc: "Every rate stated openly alongside results" },
                      { title: "Goal-First Plan", desc: "Every rupee mapped to a dated milestone" },
                      { title: "Annual Reviews", desc: "Updated as your income and family evolve" },
                    ].map((p, idx) => (
                      <div key={p.title} className={idx === 0 ? "pb-3" : "py-3"}>
                        <p className="report-serif text-[14px] font-semibold text-[#262A48]">
                          {p.title}
                        </p>
                        <p className="text-[10px] text-[#5F6476] mt-0.5 leading-snug">{p.desc}</p>
                      </div>
                    ))}
                  </div>

                  <div className="sm:col-span-8 space-y-3 text-[11.5px] text-[#2B2F40] leading-[1.55]">
                    <p className="report-serif text-[13px] text-[#262A48] leading-relaxed">
                      JDI Wealth is a financial planning and wealth advisory practice dedicated to
                      helping individuals and families make confident, informed decisions about
                      money. We combine disciplined planning with clear, jargon-free guidance, so
                      that every goal, from a child&apos;s education to a comfortable retirement, has
                      a plan behind it.
                    </p>
                    <p>
                      Our advisors bring hands-on experience across banking, insurance, mutual
                      funds, tax planning and retirement solutions. This breadth lets us look at
                      your finances as a whole rather than as separate products.
                    </p>
                    <p>
                      Every recommendation in this report is built on your own numbers: your
                      income, expenses, assets, liabilities and goals, and on transparent, stated
                      assumptions that you can review and question at any time.
                    </p>
                  </div>
                </div>

                {/* What we do */}
                <div className="py-5 border-b border-[#D9DCE3]">
                  <h3 className="text-[12px] font-semibold text-[#262A48] mb-3">What we do</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5">
                    {[
                      {
                        num: "01",
                        title: "Goal-based Planning",
                        desc: "Education, marriage, home and every milestone mapped to a clear savings plan.",
                      },
                      {
                        num: "02",
                        title: "Investment Advisory",
                        desc: "Disciplined, diversified portfolios matched to your goals and risk comfort.",
                      },
                      {
                        num: "03",
                        title: "Insurance & Protection",
                        desc: "Right-sized life and health cover so your family stays financially secure.",
                      },
                      {
                        num: "04",
                        title: "Tax Planning",
                        desc: "Structuring income and investments to keep your tax outgo efficient.",
                      },
                      {
                        num: "05",
                        title: "Retirement Planning",
                        desc: "A corpus and pension plan designed to support the lifestyle you want.",
                      },
                      {
                        num: "06",
                        title: "Cash-flow & Debt",
                        desc: "Better control over monthly spending, EMIs and the emergency reserve.",
                      },
                    ].map((item) => (
                      <div key={item.num} className="pt-2 border-t border-[#D9DCE3]">
                        <div className="flex items-baseline gap-2 mb-0.5">
                          <span className="report-serif text-[13px] font-semibold text-[#7B6350]">
                            {item.num}
                          </span>
                          <span className="text-[11.5px] font-semibold text-[#262A48]">
                            {item.title}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-[#5F6476] leading-snug pl-6">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* How we work with you */}
                <div className="pt-5">
                  <h3 className="text-[12px] font-semibold text-[#262A48] mb-3">
                    How we work with you
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
                    {[
                      {
                        step: "1",
                        title: "Understand",
                        desc: "We listen to your goals, family situation and concerns.",
                      },
                      {
                        step: "2",
                        title: "Analyse",
                        desc: "We review income, expenses, assets, liabilities and protection.",
                      },
                      {
                        step: "3",
                        title: "Plan",
                        desc: "We build a goal-wise roadmap with clear numbers and timelines.",
                      },
                      {
                        step: "4",
                        title: "Review",
                        desc: "We track progress and update the plan as your life changes.",
                      },
                    ].map((s) => (
                      <div key={s.step}>
                        <p className="report-serif text-[18px] font-semibold text-[#7B6350] leading-none mb-1">
                          {s.step}
                        </p>
                        <p className="text-[11px] font-semibold text-[#262A48] mb-1">
                          {s.title}
                        </p>
                        <p className="text-[10px] text-[#5F6476] leading-snug">{s.desc}</p>
                      </div>
                    ))}
                  </div>

                  <p className="report-serif italic text-[12.5px] text-[#262A48] text-center mt-6">
                    Clear numbers, honest advice, and a plan you can understand.
                  </p>
                </div>
              </div>

              <PageFooter pageNumber={2} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 3: CLIENT PROFILE & CONTENTS ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#7B6350] mb-1">
                  Confidential
                </p>
                <SectionHeading
                  title="Client Profile"
                  subtitle="Personal details provided by the client"
                />

                {/* Family Photo + Profile Grid (#26: 4:5 frame, no caption) */}
                <div className="flex flex-col sm:flex-row gap-5 sm:gap-6 items-start pb-4 border-b border-[#D9DCE3]">
                  <div className="w-[32mm] h-[40mm] shrink-0 mx-auto sm:mx-0 border border-[#D9DCE3] bg-[#F4EFEA] overflow-hidden">
                    {clientProfile.familyImage || clientProfile.clientImage ? (
                      <img
                        src={clientProfile.familyImage || clientProfile.clientImage}
                        alt={`${clientProfile.name} Family`}
                        className="w-full h-full object-cover object-center"
                      />
                    ) : (
                      <DefaultFamilyIllustration />
                    )}
                  </div>

                  <div className="flex-1">
                    <h3 className="report-serif text-[21px] font-semibold text-[#262A48] leading-tight">
                      {clientProfile.name}
                    </h3>
                    <p className="text-[11px] text-[#5F6476] mt-0.5 mb-3">
                      Primary client · {clientProfile.age} years · {clientProfile.occupation}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 border-t border-[#D9DCE3] pt-2.5 text-[11px]">
                      <div className="pb-1.5 border-b border-[#D9DCE3]">
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                          PAN
                        </p>
                        <p className="font-semibold text-[#262A48] mt-0.5">
                          {maskPAN(clientProfile.pan, showFullPAN)}
                        </p>
                      </div>
                      <div className="pb-1.5 border-b border-[#D9DCE3]">
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                          Date of Birth
                        </p>
                        <p className="font-semibold text-[#262A48] mt-0.5">{clientProfile.dob}</p>
                      </div>
                      <div className="pb-1.5 border-b border-[#D9DCE3]">
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                          Contact
                        </p>
                        <p className="font-semibold text-[#262A48] mt-0.5">
                          {clientProfile.contact}
                        </p>
                      </div>
                      <div className="pb-1.5 border-b border-[#D9DCE3]">
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                          Email
                        </p>
                        <p className="font-semibold text-[#262A48] mt-0.5 break-all">
                          {clientProfile.email}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                          Location
                        </p>
                        <p className="font-semibold text-[#262A48] mt-0.5">
                          {clientProfile.location}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                          Report Date
                        </p>
                        <p className="font-semibold text-[#262A48] mt-0.5">
                          {clientProfile.reportDate}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-[10px] italic text-[#5F6476] mt-2 mb-4">
                  This page contains personal information supplied by you. It is shared only with
                  you and your advisor at JDI Wealth.
                </p>

                {/* Family Details */}
                <div className="mb-4 overflow-x-auto">
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-1.5">
                    Family details
                  </h3>
                  <table className="w-full min-w-[440px] border-collapse text-[10.5px]">
                    <thead>
                      <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                        <th className="py-1.5 text-left font-semibold">Member</th>
                        <th className="py-1.5 text-left font-semibold">Age</th>
                        <th className="py-1.5 text-left font-semibold">Date of Birth</th>
                        <th className="py-1.5 text-left font-semibold">Occupation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      {clientProfile.familyProfile.slice(0, 5).map((m) => (
                        <tr key={m.no}>
                          <td className="py-1.5 pr-3">
                            <div className="flex items-center gap-2">
                              <SmallMemberAvatar name={m.name} />
                              <div>
                                <p className="font-semibold text-[#262A48] leading-tight">
                                  {m.name}
                                </p>
                                <p className="text-[9.5px] text-[#5F6476]">{m.relationship}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-1.5 text-[#2B2F40]">
                            {m.age !== "Not provided" ? `${m.age} yrs` : "Not provided"}
                          </td>
                          <td className="py-1.5 text-[#2B2F40]">{m.dob}</td>
                          <td className="py-1.5 text-[#2B2F40]">{m.occupation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Table of Contents */}
                <div className="overflow-x-auto">
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-1.5">
                    Table of Contents
                  </h3>
                  <table className="w-full min-w-[440px] border-collapse text-[10.5px]">
                    <thead>
                      <tr className="bg-[#F4EFEA] border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#262A48]">
                        <th className="py-1.5 px-2 text-left font-semibold w-10">No.</th>
                        <th className="py-1.5 px-2 text-left font-semibold">Section</th>
                        <th className="py-1.5 px-2 text-left font-semibold">What is Covered</th>
                        <th className="py-1.5 px-2 text-right font-semibold w-14">Page</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      {[
                        { num: "01", title: "Financial Summary", desc: "Scorecard, findings and priority actions", pg: 4 },
                        { num: "02", title: "Monthly Cash Flow", desc: "Income, expenses and recommended allocation", pg: 5 },
                        { num: "03", title: "Net Worth", desc: "Assets, liabilities and asset mix", pg: 6 },
                        { num: "04", title: "Protection", desc: "Emergency fund, term life and health cover", pg: 7 },
                        { num: "05", title: "Tax Plan", desc: "Old vs New regime comparison and deductions", pg: 7 },
                        { num: "06", title: "Financial Goals", desc: "Goal-wise targets, SIPs and assumptions", pg: 8 },
                        ...(hasVacationPage
                          ? [{ num: "06B", title: "Vacation Plan", desc: "Yearly vacation cash flow & withdrawals", pg: 9 }]
                          : []),
                        { num: "07", title: "Investment Roadmap", desc: "Year-by-year projection to retirement", pg: hasVacationPage ? 10 : 9 },
                        { num: "08", title: "Retirement & Pension", desc: "Corpus, pension and sustainability", pg: hasVacationPage ? 11 : 10 },
                        { num: "09", title: "Recommendations", desc: "Priority action plan, glossary and sign-off", pg: hasVacationPage ? 12 : 11 },
                      ].map((row) => (
                        <tr key={row.num}>
                          <td className="py-1.5 px-2 report-serif font-semibold text-[#7B6350]">
                            {row.num}
                          </td>
                          <td className="py-1.5 px-2 font-semibold text-[#262A48]">
                            {row.title}
                          </td>
                          <td className="py-1.5 px-2 text-[#5F6476]">{row.desc}</td>
                          <td className="py-1.5 px-2 text-right font-semibold text-[#262A48]">
                            {row.pg}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <PageFooter pageNumber={3} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 4: 01 FINANCIAL SUMMARY ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="01"
                  title="Financial Summary"
                  subtitle="Your position at a glance"
                />

                <KeyTakeawayBox>
                  Of {flatChecks.length} health checks,{" "}
                  <strong>
                    {onTrackCount} {pluralizeVerb(onTrackCount, "is", "are")} on track
                  </strong>
                  ,{" "}
                  <strong>
                    {attentionCount} {pluralizeVerb(attentionCount, "needs", "need")} attention
                  </strong>{" "}
                  and{" "}
                  <strong>
                    {actionCount} {pluralizeVerb(actionCount, "needs", "need")} action
                  </strong>
                  .
                </KeyTakeawayBox>

                {/* Health Scorecard Table with mini progress bar (#23) */}
                <div className="overflow-x-auto mb-4">
                <table className="w-full min-w-[460px] border-collapse text-[10.5px]">
                  <thead>
                    <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                      <th className="py-1.5 text-left font-semibold">Measure</th>
                      <th className="py-1.5 text-right font-semibold">Your Figure</th>
                      <th className="py-1.5 text-right font-semibold pr-4">Guideline</th>
                      <th className="py-1.5 text-left font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {healthChecks.map((grp) => (
                      <React.Fragment key={grp.group}>
                        <tr className="bg-[#F4EFEA]/60 border-b border-[#D9DCE3]">
                          <td
                            colSpan={4}
                            className="py-1 px-1 text-[8.5px] font-semibold uppercase tracking-widest text-[#7B6350]"
                          >
                            {grp.group}
                          </td>
                        </tr>
                        {grp.items.map((item) => (
                          <tr key={item.measure} className="border-b border-[#D9DCE3]">
                            <td className="py-1.5 text-[#2B2F40]">{item.measure}</td>
                            <td className="py-1.5 text-right font-semibold text-[#262A48]">
                              <div className="inline-flex items-center justify-end gap-2">
                                {item.pctVal !== null && (
                                  <span className="w-12 h-1.5 bg-[#D9DCE3] overflow-hidden inline-block">
                                    <span
                                      className="block h-full bg-[#234A9B]"
                                      style={{
                                        width: `${Math.min(100, Math.max(2, item.pctVal))}%`,
                                      }}
                                    />
                                  </span>
                                )}
                                <span>{item.figure}</span>
                              </div>
                            </td>
                            <td className="py-1.5 text-right text-[#5F6476] pr-4">
                              {item.guideline}
                            </td>
                            <td className="py-1.5">
                              <StatusDot status={item.status} />
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
                </div>

                {/* Affordability line (#5 & #23) */}
                <div className="bg-[#F4EFEA] px-3.5 py-2 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10.5px] border-l-[3px] border-[#262A48]">
                  <span className="font-semibold text-[#262A48]">Goal SIP affordability check:</span>
                  <span className="text-[#2B2F40]">
                    Available monthly capacity{" "}
                    <strong>{formatINR(totalAvailableForGoals)}</strong> (surplus + savings) vs{" "}
                    <strong>{formatINR(totalMonthlySIPNeeded)}</strong> needed today
                    {sipShortfall > 0
                      ? ` · Shortfall of ${formatINR(sipShortfall)}/mo`
                      : " · Fully affordable"}
                  </span>
                </div>

                {/* What the numbers show (risks first #23) & What to do first */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-7 mb-3">
                  <div>
                    <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-2">
                      What the numbers show
                    </h3>
                    <ul className="space-y-1.5 text-[10.5px] text-[#2B2F40] leading-snug list-disc pl-4">
                      {incomeStatement.monthlySurplus < 0 && (
                        <li>
                          Monthly expenses exceed income by{" "}
                          {formatReportKPI(Math.abs(incomeStatement.monthlySurplus))}.
                        </li>
                      )}
                      {termCoverRatio < 1 && (
                        <li>
                          Term life cover is {formatPct(termCoverRatio)} of the recommended{" "}
                          {formatReportKPI(insuranceAndEmergency.termInsurance.required)}.
                        </li>
                      )}
                      {healthCoverRatio < 1 && (
                        <li>
                          Health cover is {formatPct(healthCoverRatio)} of the recommended{" "}
                          {formatReportKPI(insuranceAndEmergency.healthInsurance.required)}.
                        </li>
                      )}
                      {emergencyMonths < 6 && (
                        <li>
                          Emergency fund covers {emergencyMonths.toFixed(1)} months against the
                          6-month target.
                        </li>
                      )}
                      {totalMonthlySIPNeeded > 0 && (
                        <li>
                          Planned SIP of {assumptions.sipPerMonth} covers{" "}
                          {formatPct(sipCoverageRatio)} of the {formatINR(totalMonthlySIPNeeded)}/mo
                          required by goals.
                        </li>
                      )}
                      {incomeStatement.monthlySurplus >= 0 && (
                        <li>
                          Monthly surplus is {formatReportKPI(incomeStatement.monthlySurplus)} after
                          all expenses.
                        </li>
                      )}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-2">
                      What to do first
                    </h3>
                    <ol className="space-y-1.5 text-[10.5px] text-[#2B2F40] leading-snug list-decimal pl-4">
                      <li>
                        {incomeStatement.monthlySurplus < 0
                          ? "Bring monthly outgo within income by reviewing loan EMIs and household spending."
                          : "Direct monthly surplus into goal-linked SIPs before discretionary spending."}
                      </li>
                      <li>
                        {termCoverRatio < 1
                          ? `Raise term life cover to ${formatReportKPI(insuranceAndEmergency.termInsurance.required)} (20× annual income).`
                          : "Maintain term life cover and review policy nominees annually."}
                      </li>
                      <li>
                        {healthCoverRatio < 1
                          ? `Add a health top-up to reach ${formatReportKPI(insuranceAndEmergency.healthInsurance.required)} (5× annual income).`
                          : "Keep your family health cover active with timely renewals."}
                      </li>
                      <li>
                        Start a monthly SIP of {assumptions.sipPerMonth} with a{" "}
                        {assumptions.annualSIPStepUp} yearly step-up.
                      </li>
                    </ol>
                  </div>
                </div>

                <p className="text-[9.5px] italic text-[#5F6476] border-t border-[#D9DCE3] pt-2">
                  All amounts are in Indian rupees (₹). 1 Lakh (L) = 1,00,000 · 1 Crore (Cr) =
                  1,00,00,000. <span className="text-[#2F7D4F]">● On track</span>{" "}
                  <span className="text-[#9A6410]">● Needs attention</span>{" "}
                  <span className="text-[#B0382E]">● Action needed</span>.
                </p>
              </div>

              <PageFooter pageNumber={4} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 5: 02 MONTHLY CASH FLOW ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="02"
                  title="Monthly Cash Flow"
                  subtitle="Income, spending and recommended allocation"
                />

                {/* 4-Col KPI Strip */}
                <div className="report-kpi-strip grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[#D9DCE3] py-3 mb-4">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Monthly Income
                    </p>
                    <p className="text-[19px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {formatReportKPI(monthlyInc)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">{formatINR(monthlyInc)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Monthly Expenses
                    </p>
                    <p className="text-[19px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {formatReportKPI(monthlyExp)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">{formatINR(monthlyExp)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Surplus / (Deficit)
                    </p>
                    <p
                      className={`text-[19px] font-semibold mt-0.5 leading-tight ${
                        incomeStatement.monthlySurplus < 0 ? "text-[#B0382E]" : "text-[#2F7D4F]"
                      }`}
                    >
                      {formatReportKPI(incomeStatement.monthlySurplus)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">
                      {formatSignedINR(incomeStatement.monthlySurplus)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Expenses ÷ Income
                    </p>
                    <p
                      className={`text-[19px] font-semibold mt-0.5 leading-tight ${
                        expenseToIncomeRatio > 1 ? "text-[#B0382E]" : "text-[#262A48]"
                      }`}
                    >
                      {monthlyInc > 0 ? formatPct(expenseToIncomeRatio) : "—"}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">Guideline: below 100%</p>
                  </div>
                </div>

                <KeyTakeawayBox>
                  {incomeStatement.monthlySurplus < 0
                    ? `Monthly expenses of ${formatReportKPI(monthlyExp)} exceed your income of ${formatReportKPI(monthlyInc)} by ${formatReportKPI(Math.abs(incomeStatement.monthlySurplus))}.`
                    : `Monthly expenses of ${formatReportKPI(monthlyExp)} leave a monthly surplus of ${formatReportKPI(incomeStatement.monthlySurplus)} (${formatPct(safeDiv(incomeStatement.monthlySurplus, monthlyInc))} of income).`}
                </KeyTakeawayBox>

                {/* Reconciled Income vs Expenses Side-by-Side (#2) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-7 mb-2.5">
                  <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                      <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                        <th className="py-1.5 text-left font-semibold">Income</th>
                        <th className="py-1.5 text-right font-semibold">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      <tr>
                        <td className="py-1.5 text-[#2B2F40]">Salary / Business</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(incomeStatement.salaryBusiness)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 text-[#2B2F40]">Rental Income</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(incomeStatement.rentalIncome)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 text-[#2B2F40]">Other Income</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(incomeStatement.otherIncome)}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr className="border-y-[1.2px] border-[#262A48] font-semibold text-[#262A48]">
                        <td className="py-1.5">Total income</td>
                        <td className="py-1.5 text-right">{formatTableCellINR(monthlyInc)}</td>
                      </tr>
                    </tfoot>
                  </table>

                  <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                      <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                        <th className="py-1.5 text-left font-semibold">Expenses</th>
                        <th className="py-1.5 text-right font-semibold">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      <tr>
                        <td className="py-1.5 text-[#2B2F40]">Household Expense</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(incomeStatement.householdExpense)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 text-[#2B2F40]">Monthly Savings</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(incomeStatement.monthlySavings)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 text-[#2B2F40]">Loan EMI</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(incomeStatement.loanEMI)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 text-[#2B2F40]">Other Expenses</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(incomeStatement.otherExpenses)}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr className="border-y-[1.2px] border-[#262A48] font-semibold text-[#262A48]">
                        <td className="py-1.5">Total expenses</td>
                        <td className="py-1.5 text-right">{formatTableCellINR(monthlyExp)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Surplus bar */}
                <div className="bg-[#F4EFEA] px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold mb-4">
                  <span className="text-[#262A48]">Monthly surplus / (deficit)</span>
                  <span
                    className={
                      incomeStatement.monthlySurplus < 0 ? "text-[#B0382E]" : "text-[#2F7D4F]"
                    }
                  >
                    {formatSignedINR(incomeStatement.monthlySurplus)}
                  </span>
                </div>

                {/* Recommended split (#21: no duplicate %) */}
                <div className="mb-4">
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-2">
                    Recommended split of monthly income
                  </h3>
                  <StackedMixBar
                    items={recSplit.map((d, i) => ({
                      label: d.label,
                      amount: d.amount,
                      color: MIX_COLORS[i],
                    }))}
                  />
                  <p className="text-[9.5px] italic text-[#5F6476] mt-1.5">
                    *If the client does not have a housing loan, this amount should be shifted to
                    investments.
                  </p>
                </div>

                {/* Recommended vs Current with Unallocated Surplus & word labels (#21, #27) */}
                <div className="overflow-x-auto">
                  <div className="flex items-baseline justify-between mb-1">
                    <h3 className="text-[11.5px] font-semibold text-[#262A48]">
                      Recommended vs current
                    </h3>
                    <span className="text-[9.5px] text-[#5F6476]">Current figures as reported</span>
                  </div>
                  <table className="w-full min-w-[500px] border-collapse text-[10px]">
                    <thead>
                      <tr className="border-b-[1.2px] border-[#262A48] text-[8.5px] uppercase tracking-wider text-[#5F6476]">
                        <th className="py-1.5 text-left font-semibold">Category</th>
                        <th className="py-1.5 text-right font-semibold">Rec. %</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Rec. (₹)</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Current (₹)</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Share</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Difference (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      {recSplit.map((item) => {
                        const cur = currentMap[item.label] ?? 0;
                        const diff = cur - item.amount;
                        const isInv = item.label.includes("Investment");
                        const isGood = isInv ? diff >= 0 : diff <= 0;
                        const note = isInv
                          ? diff >= 0
                            ? "on target"
                            : "below target"
                          : diff <= 0
                          ? "under limit"
                          : "over limit";

                        return (
                          <tr key={item.label}>
                            <td className="py-1.5 text-[#2B2F40]">{item.label.replace("*", "")}</td>
                            <td className="py-1.5 text-right">{item.pct}</td>
                            <td className="py-1.5 text-right pl-3">
                              {formatTableCellINR(item.amount)}
                            </td>
                            <td className="py-1.5 text-right pl-3">{formatTableCellINR(cur)}</td>
                            <td className="py-1.5 text-right pl-3">
                              {monthlyInc > 0 ? formatPct(cur / monthlyInc) : "—"}
                            </td>
                            <td
                              className={`py-1.5 text-right pl-3 font-semibold ${
                                isGood ? "text-[#2F7D4F]" : "text-[#B0382E]"
                              }`}
                            >
                              {diff > 0 ? "+" : diff < 0 ? "−" : ""}
                              {formatTableCellINR(Math.abs(diff))}{" "}
                              <span className="font-normal text-[9px]">({note})</span>
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#F4EFEA]/50 font-semibold">
                        <td className="py-1.5 text-[#262A48]">Unallocated surplus</td>
                        <td className="py-1.5 text-right">—</td>
                        <td className="py-1.5 text-right pl-3">—</td>
                        <td className="py-1.5 text-right pl-3">
                          {formatTableCellINR(unallocatedSurplus)}
                        </td>
                        <td className="py-1.5 text-right pl-3">
                          {monthlyInc > 0 ? formatPct(Math.max(0, unallocatedSurplus) / monthlyInc) : "—"}
                        </td>
                        <td className="py-1.5 text-right pl-3 text-[#5F6476] font-normal">
                          Available for SIPs
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <PageFooter pageNumber={5} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 6: 03 NET WORTH ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="03"
                  title="Net Worth"
                  subtitle="What you own and what you owe"
                />

                {/* 4-Col KPI Strip */}
                <div className="report-kpi-strip grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[#D9DCE3] py-3 mb-4">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Total Assets
                    </p>
                    <p className="text-[19px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {formatReportKPI(balanceSheet.totalAssets)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">
                      {formatINR(balanceSheet.totalAssets)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Total Liabilities
                    </p>
                    <p className="text-[19px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {formatReportKPI(balanceSheet.totalLiabilities)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">
                      {formatINR(balanceSheet.totalLiabilities)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Net Worth
                    </p>
                    <p
                      className={`text-[19px] font-semibold mt-0.5 leading-tight ${
                        balanceSheet.netWorth <= 0
                          ? "text-[#B0382E]"
                          : netWorthRatio <= 0.1
                          ? "text-[#9A6410]"
                          : "text-[#2F7D4F]"
                      }`}
                    >
                      {formatReportKPI(balanceSheet.netWorth)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">
                      {formatSignedINR(balanceSheet.netWorth)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Liabilities ÷ Assets
                    </p>
                    <p
                      className={`text-[19px] font-semibold mt-0.5 leading-tight ${
                        debtToAssetRatio > 0.75
                          ? "text-[#B0382E]"
                          : debtToAssetRatio > 0.5
                          ? "text-[#9A6410]"
                          : "text-[#262A48]"
                      }`}
                    >
                      {balanceSheet.totalAssets > 0 ? formatPct(debtToAssetRatio) : "—"}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">Guideline: 50% or less</p>
                  </div>
                </div>

                <KeyTakeawayBox>
                  {balanceSheet.netWorth <= 0
                    ? `Liabilities of ${formatReportKPI(balanceSheet.totalLiabilities)} exceed assets of ${formatReportKPI(balanceSheet.totalAssets)}, leaving net worth at ${formatReportKPI(balanceSheet.netWorth)}.`
                    : netWorthRatio <= 0.1
                    ? `Net worth is ${formatReportKPI(balanceSheet.netWorth)} (${formatPct(netWorthRatio)} of assets)—a thin buffer against ${formatReportKPI(balanceSheet.totalLiabilities)} in liabilities.`
                    : `Total assets of ${formatReportKPI(balanceSheet.totalAssets)} exceed liabilities of ${formatReportKPI(balanceSheet.totalLiabilities)}, giving a net worth of ${formatReportKPI(balanceSheet.netWorth)}.`}
                </KeyTakeawayBox>

                {/* Assets & Liabilities Side-by-Side */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-7 mb-2.5">
                  <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                      <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                        <th className="py-1.5 text-left font-semibold">Assets</th>
                        <th className="py-1.5 text-right font-semibold">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      {[
                        ["Savings Account", balanceSheet.savingsAccount],
                        ["Fixed Deposit", balanceSheet.fdAmount],
                        ["Public Provident Fund", balanceSheet.ppfAmount],
                        ["Real Estate", balanceSheet.realEstate],
                        ["Mutual Funds", balanceSheet.mutualFundAmount],
                        ["Other Assets", balanceSheet.otherAssets],
                      ].map(([label, val]) => (
                        <tr key={label}>
                          <td className="py-1.5 text-[#2B2F40]">{label}</td>
                          <td className="py-1.5 text-right">{formatTableCellINR(val)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-y-[1.2px] border-[#262A48] font-semibold text-[#262A48]">
                        <td className="py-1.5">Total assets</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(balanceSheet.totalAssets)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>

                  <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                      <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                        <th className="py-1.5 text-left font-semibold">Liabilities</th>
                        <th className="py-1.5 text-right font-semibold">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      {[
                        ["Housing Loan", balanceSheet.housingLoanAmount],
                        ["Car Loan", balanceSheet.carLoanAmount],
                        ["Credit Card", balanceSheet.creditCardAmount],
                        ["Gold Loan", balanceSheet.goldLoanAmount],
                        ["Personal Loan", balanceSheet.personalLoanAmount],
                        ["Other Loans", balanceSheet.otherLoanAmount],
                      ].map(([label, val]) => (
                        <tr key={label}>
                          <td className="py-1.5 text-[#2B2F40]">{label}</td>
                          <td className="py-1.5 text-right">{formatTableCellINR(val)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-y-[1.2px] border-[#262A48] font-semibold text-[#262A48]">
                        <td className="py-1.5">Total liabilities</td>
                        <td className="py-1.5 text-right">
                          {formatTableCellINR(balanceSheet.totalLiabilities)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Net Worth summary bar */}
                <div className="bg-[#F4EFEA] px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold mb-5">
                  <span className="text-[#262A48]">Net worth</span>
                  <span
                    className={
                      balanceSheet.netWorth <= 0
                        ? "text-[#B0382E]"
                        : netWorthRatio <= 0.1
                        ? "text-[#9A6410]"
                        : "text-[#2F7D4F]"
                    }
                  >
                    {formatSignedINR(balanceSheet.netWorth)}
                  </span>
                </div>

                {/* Asset mix */}
                <div className="mb-5">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <h3 className="text-[11.5px] font-semibold text-[#262A48]">Asset mix</h3>
                    <span className="text-[9.5px] text-[#5F6476]">Share of total assets</span>
                  </div>
                  <StackedMixBar items={assetMixItems} />
                </div>

                {/* Liability mix */}
                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <h3 className="text-[11.5px] font-semibold text-[#262A48]">Liability mix</h3>
                    <span className="text-[9.5px] text-[#5F6476]">Share of total liabilities</span>
                  </div>
                  <StackedMixBar items={liabilityMixItems} />
                </div>
              </div>

              <PageFooter pageNumber={6} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 7: 04 PROTECTION & 05 TAX PLAN ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="04"
                  title="Protection"
                  subtitle="Keeping you and your family secure"
                />

                <KeyTakeawayBox>
                  Your emergency fund covers{" "}
                  <strong>{emergencyMonths.toFixed(1)} months</strong> of expenses against a
                  6-month target; term life cover is at{" "}
                  <strong>{formatPct(termCoverRatio)}</strong> and health cover is at{" "}
                  <strong>{formatPct(healthCoverRatio)}</strong>.
                </KeyTakeawayBox>

                {/* Protection Table (#3, #12, #22) */}
                <div className="overflow-x-auto mb-4">
                <table className="w-full min-w-[500px] border-collapse text-[10.5px]">
                  <thead>
                    <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                      <th className="py-1.5 text-left font-semibold">Protection</th>
                      <th className="py-1.5 text-left font-semibold">Recommended Basis</th>
                      <th className="py-1.5 text-right font-semibold">Required (₹)</th>
                      <th className="py-1.5 text-right font-semibold pl-3">Current (₹)</th>
                      <th className="py-1.5 text-right font-semibold pl-3 pr-4">Shortfall (₹)</th>
                      <th className="py-1.5 text-left font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9DCE3]">
                    {[
                      {
                        label: "Emergency fund",
                        basis: "6 months expenses",
                        req: insuranceAndEmergency.emergencyFund.required,
                        cur: insuranceAndEmergency.emergencyFund.available,
                        shortfall: insuranceAndEmergency.emergencyFund.shortfall,
                        status: evaluateMetricStatus("emergencyMonths", emergencyMonths),
                      },
                      {
                        label: "Term life cover",
                        basis: "20× annual income",
                        req: insuranceAndEmergency.termInsurance.required,
                        cur: insuranceAndEmergency.termInsurance.available,
                        shortfall: Math.max(
                          0,
                          insuranceAndEmergency.termInsurance.required -
                            insuranceAndEmergency.termInsurance.available
                        ),
                        status: evaluateMetricStatus("coverageRatio", termCoverRatio),
                      },
                      {
                        label: "Health cover",
                        basis: "5× annual income",
                        req: insuranceAndEmergency.healthInsurance.required,
                        cur: insuranceAndEmergency.healthInsurance.available,
                        shortfall: Math.max(
                          0,
                          insuranceAndEmergency.healthInsurance.required -
                            insuranceAndEmergency.healthInsurance.available
                        ),
                        status: evaluateMetricStatus("coverageRatio", healthCoverRatio),
                      },
                    ].map((row) => (
                      <tr key={row.label}>
                        <td className="py-2 font-semibold text-[#262A48]">{row.label}</td>
                        <td className="py-2 text-[#5F6476]">{row.basis}</td>
                        <td className="py-2 text-right">{formatTableCellINR(row.req)}</td>
                        <td className="py-2 text-right pl-3">{formatTableCellINR(row.cur)}</td>
                        <td className="py-2 text-right pl-3 pr-4 font-semibold">
                          {row.shortfall > 0 ? formatTableCellINR(row.shortfall) : "None"}
                        </td>
                        <td className="py-2">
                          <StatusDot status={row.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                {/* Protection Details (#22: no duplicate shortfall, clear minimum acceptable floor) */}
                <div className="mb-6">
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-1.5">Details</h3>
                  <div className="border-y border-[#D9DCE3] divide-y divide-[#D9DCE3] text-[10px]">
                    <div className="py-2 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3">
                      <span className="sm:col-span-3 font-semibold text-[#262A48]">
                        Emergency fund
                      </span>
                      <span className="sm:col-span-9 text-[#2B2F40]">
                        Source: {insuranceAndEmergency.emergencyFund.source}.{" "}
                        {insuranceAndEmergency.emergencyFund.remarks}
                      </span>
                    </div>
                    <div className="py-2 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3">
                      <span className="sm:col-span-3 font-semibold text-[#262A48]">
                        Term life cover
                      </span>
                      <span className="sm:col-span-9 text-[#2B2F40]">
                        Insurer: {insuranceAndEmergency.termInsurance.insurer}.{" "}
                        {insuranceAndEmergency.termInsurance.remarks} Minimum acceptable floor: ₹2
                        Cr.
                      </span>
                    </div>
                    <div className="py-2 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3">
                      <span className="sm:col-span-3 font-semibold text-[#262A48]">Health cover</span>
                      <span className="sm:col-span-9 text-[#2B2F40]">
                        Insurer: {insuranceAndEmergency.healthInsurance.insurer}.{" "}
                        {insuranceAndEmergency.healthInsurance.remarks} Minimum acceptable floor:
                        ₹20 L.
                      </span>
                    </div>
                  </div>
                </div>

                {/* 05 Tax Plan (#4: Old vs New Comparison Table) */}
                <SectionHeading
                  number="05"
                  title="Tax Plan"
                  subtitle="Old vs New regime comparison"
                />

                <div className="overflow-x-auto mb-3">
                <table className="w-full min-w-[480px] border-collapse text-[10.5px]">
                  <thead>
                    <tr className="border-b-[1.2px] border-[#262A48] text-[9px] uppercase tracking-wider text-[#5F6476]">
                      <th className="py-1.5 text-left font-semibold">Regime</th>
                      <th className="py-1.5 text-right font-semibold">Gross Income (₹)</th>
                      <th className="py-1.5 text-right font-semibold pl-3">Deductions (₹)</th>
                      <th className="py-1.5 text-right font-semibold pl-3">Taxable Income (₹)</th>
                      <th className="py-1.5 text-right font-semibold pl-3">Estimated Tax (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9DCE3]">
                    {[
                      {
                        name: "New Tax Regime",
                        data: insuranceAndEmergency.taxPlan.newRegime,
                        rec: insuranceAndEmergency.taxPlan.recommendedRegime === "New Tax Regime",
                      },
                      {
                        name: "Old Tax Regime",
                        data: insuranceAndEmergency.taxPlan.oldRegime,
                        rec: insuranceAndEmergency.taxPlan.recommendedRegime === "Old Tax Regime",
                      },
                    ].map((r) => (
                      <tr key={r.name} className={r.rec ? "bg-[#F4EFEA]/70 font-semibold" : ""}>
                        <td className="py-2 text-[#262A48]">
                          {r.name}{" "}
                          {r.rec && (
                            <span className="text-[9px] text-[#2F7D4F] font-semibold ml-1">
                              (Recommended)
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-right">
                          {formatTableCellINR(insuranceAndEmergency.taxPlan.grossIncome)}
                        </td>
                        <td className="py-2 text-right pl-3">
                          {formatTableCellINR(r.data.deductions)}
                        </td>
                        <td className="py-2 text-right pl-3">
                          {formatTableCellINR(r.data.taxable)}
                        </td>
                        <td className="py-2 text-right pl-3 text-[#262A48]">
                          {formatTableCellINR(r.data.tax)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                <div className="border-y border-[#D9DCE3] divide-y divide-[#D9DCE3] text-[10px] mb-2">
                  <div className="py-1.5 grid grid-cols-12 gap-3">
                    <span className="col-span-4 text-[#5F6476]">Eligible deductions (chosen)</span>
                    <span className="col-span-8 font-semibold text-[#262A48]">
                      {insuranceAndEmergency.taxPlan.deductions}
                    </span>
                  </div>
                  <div className="py-1.5 grid grid-cols-12 gap-3">
                    <span className="col-span-4 text-[#5F6476]">Remarks</span>
                    <span className="col-span-8 font-semibold text-[#262A48]">
                      {insuranceAndEmergency.taxPlan.remarks}
                    </span>
                  </div>
                </div>
                <p className="text-[9.5px] italic text-[#5F6476]">
                  Tax rules change from time to time. Please confirm your final tax position with
                  your tax advisor before filing.
                </p>
              </div>

              <PageFooter pageNumber={7} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 8: 06 FINANCIAL GOALS ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="06"
                  title="Financial Goals"
                  subtitle="What you are saving for and how to reach it"
                />

                <KeyTakeawayBox>
                  Your {financialGoals.goals.length} goals need a combined future corpus of{" "}
                  <strong>{formatReportKPI(financialGoals.totalTargetCost)}</strong>, requiring{" "}
                  <strong>{formatINR(totalMonthlySIPNeeded)}</strong>/month today; the plan starts
                  at <strong>{assumptions.sipPerMonth}</strong> with a{" "}
                  {assumptions.annualSIPStepUp} annual step-up.
                </KeyTakeawayBox>

                {/* Goal Timeline (#8: sorted by year, proportional positioning, 2-line wrapped labels) */}
                <div className="mb-6">
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-3">
                    Goal timeline
                  </h3>
                  {timelinePoints.length > 0 ? (
                    <div className="overflow-x-auto">
                      <div className="relative h-24 mx-6 min-w-[480px]">
                      <div className="absolute left-0 right-0 top-1/2 h-[1.5px] bg-[#A58B74] -translate-y-1/2" />
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center">
                        <span className="w-2.5 h-2.5 rounded-full bg-white border-2 border-[#A58B74]" />
                        <span className="text-[9.5px] text-[#5F6476] mt-1.5">{timelineStart}</span>
                      </div>
                      {timelinePoints.map((g, i) => {
                        const isTop = i % 2 === 0;
                        const isLast = i === timelinePoints.length - 1;
                        return (
                          <div
                            key={`${g.goal}-${i}`}
                            style={{ left: `${g.pct}%` }}
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center"
                          >
                            <div
                              className={`absolute ${
                                isTop ? "bottom-3.5" : "top-3.5"
                              } w-24 text-center leading-tight`}
                            >
                              <p className="text-[9.5px] font-semibold text-[#262A48]">{g.year}</p>
                              <p className="text-[9px] text-[#5F6476] line-clamp-2">{g.goal}</p>
                            </div>
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                isLast ? "bg-[#262A48]" : "bg-[#A58B74]"
                              }`}
                            />
                          </div>
                        );
                      })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10.5px] text-[#5F6476] italic">No financial goals added.</p>
                  )}
                </div>

                {/* Goal-wise Plan Table (#9: sorted by year, >=12px column gutters, no mixed Cost Today total) */}
                <div className="mb-5">
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-1.5">
                    Goal-wise plan
                  </h3>
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-[10px]">
                    <thead>
                      <tr className="border-b-[1.2px] border-[#262A48] text-[8.5px] uppercase tracking-wider text-[#5F6476]">
                        <th className="py-1.5 text-left font-semibold">Goal</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Year</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Yrs</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Cost Today (₹)</th>
                        <th className="py-1.5 text-right font-semibold pl-3">Future Cost (₹)</th>
                        <th className="py-1.5 text-right font-semibold pl-4">Lumpsum Now (₹)</th>
                        <th className="py-1.5 text-right font-semibold pl-4">Yearly (₹)</th>
                        <th className="py-1.5 text-right font-semibold pl-4">Monthly SIP (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D9DCE3]">
                      {financialGoals.goals.map((g, idx) => {
                        const isRet = g.goal.toLowerCase().includes("retirement");
                        return (
                          <tr key={`${g.goal}-${idx}`}>
                            <td className="py-1.5 font-semibold text-[#262A48]">{g.goal}</td>
                            <td className="py-1.5 text-right pl-3">{g.year}</td>
                            <td className="py-1.5 text-right pl-3">{g.tenure}</td>
                            <td className="py-1.5 text-right pl-3">
                              {formatTableCellINR(g.curCost)}
                              {isRet ? "*" : ""}
                            </td>
                            <td className="py-1.5 text-right pl-3 font-semibold text-[#262A48]">
                              {formatTableCellINR(g.target)}
                            </td>
                            <td className="py-1.5 text-right pl-4">
                              {formatTableCellINR(g.lumpsum)}
                            </td>
                            <td className="py-1.5 text-right pl-4">
                              {formatTableCellINR(g.yearly)}
                            </td>
                            <td className="py-1.5 text-right pl-4 font-semibold text-[#262A48]">
                              {formatTableCellINR(g.sip)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-y-[1.2px] border-[#262A48] font-semibold text-[#262A48]">
                        <td className="py-1.5" colSpan={4}>
                          Total future corpus &amp; monthly SIP
                        </td>
                        <td className="py-1.5 text-right pl-3">
                          {formatTableCellINR(financialGoals.totalTargetCost)}
                        </td>
                        <td className="py-1.5 text-right" colSpan={2} />
                        <td className="py-1.5 text-right pl-4">
                          {formatTableCellINR(totalMonthlySIPNeeded)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                  </div>
                  <p className="text-[9.5px] italic text-[#5F6476] mt-1.5">
                    *Retirement cost today is the monthly living expense needed in today&apos;s
                    rupees; one-off goals show lump-sum cost today.
                  </p>
                </div>

                {/* Planning Assumptions (Single source of truth #13) */}
                <div>
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-1.5">
                    Planning assumptions
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 border-t-[1.2px] border-[#262A48]">
                    {[
                      { label: "Inflation", value: assumptions.inflation },
                      {
                        label: "Return During Retirement",
                        value: assumptions.retirementPeriodExpectedReturn,
                      },
                      { label: "Starting Monthly SIP", value: assumptions.sipPerMonth },
                      { label: "Existing Savings", value: assumptions.singleInvestment },
                      { label: "Expected Return (Goals)", value: assumptions.expectedReturn },
                      { label: "Annual SIP Step-Up", value: assumptions.annualSIPStepUp },
                    ].map((a) => (
                      <div key={a.label} className="py-2.5 pr-4 border-b border-[#D9DCE3]">
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                          {a.label}
                        </p>
                        <p className="text-[16px] font-semibold text-[#262A48] mt-0.5">{a.value}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[9.5px] italic text-[#5F6476] mt-1.5">
                    Returns and inflation are planning assumptions, not guarantees. Actual results
                    will vary.
                  </p>
                </div>
              </div>

              <PageFooter pageNumber={8} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 9 (OPTIONAL): 06B VACATION PLAN ==================== */}
            {hasVacationPage && vacationPlan && (
              <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
                <PageRunningHeader clientName={clientProfile.name} />

                <div>
                  <SectionHeading
                    number="06B"
                    title="Vacation Plan"
                    subtitle="Future cash flow statement for annual vacation withdrawals"
                  />

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border-y-[1.2px] border-[#262A48] py-2 mb-3 text-[9px]">
                    <div>
                      <span className="uppercase tracking-wider text-[#5F6476] block">SIP / Month</span>
                      <span className="font-semibold text-[#262A48]">
                        {formatTableCellINR(vacationPlan.assumptions.sipPerMonth)}
                      </span>
                    </div>
                    <div>
                      <span className="uppercase tracking-wider text-[#5F6476] block">Single Investment</span>
                      <span className="font-semibold text-[#262A48]">
                        {formatTableCellINR(vacationPlan.assumptions.singleInvestment)}
                      </span>
                    </div>
                    <div>
                      <span className="uppercase tracking-wider text-[#5F6476] block">Per Year Exp</span>
                      <span className="font-semibold text-[#262A48]">
                        {formatTableCellINR(vacationPlan.assumptions.perYearCost)}
                      </span>
                    </div>
                    <div>
                      <span className="uppercase tracking-wider text-[#5F6476] block">Expected Return</span>
                      <span className="font-semibold text-[#262A48]">
                        {vacationPlan.assumptions.expectedReturn}%
                      </span>
                    </div>
                    <div>
                      <span className="uppercase tracking-wider text-[#5F6476] block">SIP Top-Up</span>
                      <span className="font-semibold text-[#262A48]">
                        {vacationPlan.assumptions.sipAnnualTopup}%
                      </span>
                    </div>
                    <div>
                      <span className="uppercase tracking-wider text-[#5F6476] block">Travel Inflation</span>
                      <span className="font-semibold text-[#262A48]">
                        {vacationPlan.assumptions.inflation}%
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] border-collapse text-[8.8px]">
                      <thead>
                        <tr className="border-b-[1.2px] border-[#262A48] text-[7.8px] uppercase tracking-wider text-[#5F6476]">
                          <th className="py-1 text-left font-semibold">Year</th>
                          <th className="py-1 text-right font-semibold pl-2">EOY Forecasted Fund</th>
                          <th className="py-1 text-left font-semibold pl-3">Purpose of Withdrawal</th>
                          <th className="py-1 text-right font-semibold pl-2">Travel Exp</th>
                          <th className="py-1 text-right font-semibold pl-2">EOY Balance Fund</th>
                          <th className="py-1 text-right font-semibold pl-2">Your Age</th>
                          <th className="py-1 text-right font-semibold pl-2">yr</th>
                          <th className="py-1 text-right font-semibold pl-2">Monthly Savings</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D9DCE3]">
                        {vacationPlan.rows.slice(0, 26).map((r) => (
                          <tr key={r.year}>
                            <td className="py-1 font-semibold text-[#262A48]">{r.year}</td>
                            <td className="py-1 text-right pl-2">{formatTableCellINR(r.eoyForecastedFund)}</td>
                            <td className="py-1 pl-3 text-[#5F6476]">{r.purpose}</td>
                            <td className="py-1 text-right pl-2 text-[#7B6350] font-medium">
                              {formatTableCellINR(r.travelExp)}
                            </td>
                            <td className="py-1 text-right pl-2 font-semibold text-[#262A48]">
                              {formatTableCellINR(r.eoyBalanceFund)}
                            </td>
                            <td className="py-1 text-right pl-2">{r.age}</td>
                            <td className="py-1 text-right pl-2">{r.yr}</td>
                            <td className="py-1 text-right pl-2">{formatTableCellINR(r.monthlySavings)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-y-[1.2px] border-[#262A48] font-semibold text-[#262A48]">
                          <td className="py-1" colSpan={3}>
                            Total Travel Withdrawals &amp; Ending Balance
                          </td>
                          <td className="py-1 text-right pl-2">
                            {formatTableCellINR(vacationPlan.totalTravelExp)}
                          </td>
                          <td className="py-1 text-right pl-2">
                            {formatTableCellINR(vacationPlan.endingBalance)}
                          </td>
                          <td colSpan={3} />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <PageFooter pageNumber={9} totalPages={totalPages} clientName={clientProfile.name} />
              </section>
            )}

            {/* ==================== PAGE 9: 07 INVESTMENT ROADMAP ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="07"
                  title="Investment Roadmap"
                  subtitle={`Projection to retirement (${assumptions.expectedReturn} return, ${assumptions.annualSIPStepUp} step-up)`}
                />

                <KeyTakeawayBox>
                  Starting at <strong>{assumptions.sipPerMonth}</strong>/month and stepping up{" "}
                  {assumptions.annualSIPStepUp} yearly reaches{" "}
                  <strong>{formatINR(lastRoadmapRow?.sip || 0)}</strong>/month by{" "}
                  {lastRoadmapRow?.year || ""} ({lastRoadmapRow?.sipPctOfIncome || 0}% of projected
                  income), funding {goalPayoutCount}{" "}
                  {pluralizeVerb(goalPayoutCount, "goal payout", "goal payouts")}.
                </KeyTakeawayBox>

                <RoadmapBarChart rows={roadmapRows} />

                <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-[9.5px]">
                  <thead>
                    <tr className="border-b-[1.2px] border-[#262A48] text-[8.5px] uppercase tracking-wider text-[#5F6476]">
                      <th className="py-1 text-left font-semibold">Year</th>
                      <th className="py-1 text-center font-semibold px-2">Age</th>
                      <th className="py-1 text-right font-semibold pl-2">Monthly SIP (₹)</th>
                      <th className="py-1 text-right font-semibold pl-2">SIP % Inc</th>
                      <th className="py-1 text-right font-semibold pl-2">Yearly Inv (₹)</th>
                      <th className="py-1 text-right font-semibold pl-2">Fund Pre-Payout (₹)</th>
                      <th className="py-1 text-right font-semibold pl-2">Goal Payout (₹)</th>
                      <th className="py-1 text-right font-semibold pl-2">Year-End Bal (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9DCE3]">
                    {roadmapRows.map((row) => {
                      const hasPayout = (row.withdraw || 0) > 0;
                      return (
                        <tr
                          key={row.year}
                          className={
                            hasPayout
                              ? "bg-[#F4EFEA] font-semibold text-[#262A48]"
                              : "text-[#2B2F40]"
                          }
                        >
                          <td className="py-1 text-left">{row.year}</td>
                          <td className="py-1 text-center px-2">{row.age}</td>
                          <td className="py-1 text-right pl-2">{formatTableCellINR(row.sip)}</td>
                          <td
                            className={`py-1 text-right pl-2 ${
                              row.sipPctOfIncome > 40 ? "text-[#9A6410] font-semibold" : ""
                            }`}
                          >
                            {row.sipPctOfIncome}%
                          </td>
                          <td className="py-1 text-right pl-2">
                            {formatTableCellINR(row.totalCost)}
                          </td>
                          <td className="py-1 text-right pl-2">
                            {formatTableCellINR(row.eoyFundGoal)}
                          </td>
                          <td className="py-1 text-right pl-2 text-[#234A9B]">
                            {hasPayout ? formatTableCellINR(row.withdraw) : "—"}
                          </td>
                          <td className="py-1 text-right pl-2 font-semibold text-[#262A48]">
                            {formatTableCellINR(row.eoyFundBal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </div>

              <PageFooter pageNumber={hasVacationPage ? 10 : 9} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 10: 08 RETIREMENT & PENSION ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="08"
                  title="Retirement & Pension"
                  subtitle={`Corpus at age ${startPensionAge} (${pensionPlan.returnRate} return, ${pensionPlan.inflationPensionRate} inflation)`}
                />

                {/* 4-Col KPI Strip */}
                <div className="report-kpi-strip grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[#D9DCE3] py-3 mb-4">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Retirement Fund
                    </p>
                    <p className="text-[18px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {formatReportKPI(pensionPlan.retirementFund)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">
                      {formatINR(pensionPlan.retirementFund)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      First Monthly Pension
                    </p>
                    <p className="text-[18px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {formatReportKPI(firstPension)}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">
                      At age {startPensionAge} ({pensionPlan.firstYearWithdrawalRate}%/yr)
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Yearly Pension Increase
                    </p>
                    <p className="text-[18px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {pensionPlan.inflationPensionRate}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">Matches inflation</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-[#5F6476]">
                      Return on Corpus
                    </p>
                    <p className="text-[18px] font-semibold text-[#262A48] mt-0.5 leading-tight">
                      {pensionPlan.returnRate}
                    </p>
                    <p className="text-[9.5px] text-[#5F6476]">Per year</p>
                  </div>
                </div>

                <KeyTakeawayBox>
                  At a <strong>{pensionPlan.firstYearWithdrawalRate}%</strong> initial withdrawal rate
                  ({formatINR(firstPension)}/month rising {pensionPlan.inflationPensionRate} yearly),
                  {exhaustedRow
                    ? ` the corpus peaks at ${formatReportKPI(peakCorpusRow.valueOfCorpus)} and lasts until age ${exhaustedRow.age}.`
                    : ` the corpus sustains all 30 years of retirement through age ${pensionRows[pensionRows.length - 1]?.age || 89}.`}
                </KeyTakeawayBox>

                <PensionBarChart schedule={pensionRows} />

                {/* 2-Column 30-Year Pension Schedule (#28: two-line headers, 14px+ gutter) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {[leftPensionRows, rightPensionRows].map((slice, colIdx) => (
                    <table key={colIdx} className="w-full border-collapse text-[9.5px]">
                      <thead>
                        <tr className="border-b-[1.2px] border-[#262A48] text-[8.5px] uppercase tracking-wider text-[#5F6476]">
                          <th className="py-1 text-left font-semibold align-bottom">Age</th>
                          <th className="py-1 text-right font-semibold pl-2 leading-tight">
                            Monthly
                            <br />
                            Pension (₹)
                          </th>
                          <th className="py-1 text-right font-semibold pl-2 leading-tight">
                            Total
                            <br />
                            Received (₹)
                          </th>
                          <th className="py-1 text-right font-semibold pl-2 leading-tight">
                            Corpus
                            <br />
                            Value (₹)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D9DCE3]">
                        {slice.map((p) => {
                          const isZero = (p.valueOfCorpus || 0) <= 0;
                          return (
                            <tr
                              key={p.age}
                              className={
                                isZero ? "bg-[#F4EFEA]/50 text-[#5F6476]" : "text-[#2B2F40]"
                              }
                            >
                              <td className="py-1 text-left font-semibold">{p.age}</td>
                              <td className="py-1 text-right pl-2">
                                {formatTableCellINR(p.monthlyPension)}
                              </td>
                              <td className="py-1 text-right pl-2">
                                {formatTableCellINR(p.totalPensionReceived)}
                              </td>
                              <td className="py-1 text-right pl-2 font-semibold text-[#262A48]">
                                {p.valueOfCorpus > 0 ? formatTableCellINR(p.valueOfCorpus) : "0"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ))}
                </div>

                {exhaustedRow && (
                  <p className="text-[9.5px] italic text-[#5F6476] mt-2">
                    Shaded rows show payouts after the corpus is exhausted at age{" "}
                    {exhaustedRow.age}. Additional retirement savings would be needed beyond that
                    age.
                  </p>
                )}
              </div>

              <PageFooter pageNumber={hasVacationPage ? 11 : 10} totalPages={totalPages} clientName={clientProfile.name} />
            </section>

            {/* ==================== PAGE 11: 09 RECOMMENDATIONS ==================== */}
            <section className="report-page report-page-body shadow-lg print:shadow-none border border-[#D9DCE3] print:border-0">
              <PageRunningHeader clientName={clientProfile.name} />

              <div>
                <SectionHeading
                  number="09"
                  title="Recommendations"
                  subtitle="Priority action plan and sign-off"
                />

                {/* Priority Recommendations Table (#24) */}
                <div className="overflow-x-auto mb-4">
                <table className="w-full min-w-[520px] border-collapse text-[10px]">
                  <thead>
                    <tr className="border-b-[1.2px] border-[#262A48] text-[8.5px] uppercase tracking-wider text-[#5F6476]">
                      <th className="py-1.5 text-left font-semibold w-7">#</th>
                      <th className="py-1.5 text-left font-semibold">Action</th>
                      <th className="py-1.5 text-left font-semibold pl-2">Priority</th>
                      <th className="py-1.5 text-left font-semibold pl-2">By When</th>
                      <th className="py-1.5 text-left font-semibold pl-2">Section</th>
                      <th className="py-1.5 text-right font-semibold pl-2">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9DCE3]">
                    {[
                      {
                        num: "1",
                        title: "Start a disciplined monthly SIP",
                        desc: `Invest ${assumptions.sipPerMonth}/mo with a ${assumptions.annualSIPStepUp} yearly step-up.`,
                        priority: "High",
                        byWhen: "This month",
                        sec: "Sec 06–07",
                        value: formatReportKPI(pensionPlan.retirementFund),
                      },
                      {
                        num: "2",
                        title: "Complete emergency fund",
                        desc: "Hold 6 months of expenses in liquid funds or sweep FDs.",
                        priority: "High",
                        byWhen: "Within 90 days",
                        sec: "Sec 04",
                        value: formatReportKPI(insuranceAndEmergency.emergencyFund.required),
                      },
                      {
                        num: "3",
                        title: "Secure term life insurance",
                        desc: "Take pure term cover of 20× annual income.",
                        priority: "High",
                        byWhen: "Within 30 days",
                        sec: "Sec 04",
                        value: formatReportKPI(insuranceAndEmergency.termInsurance.required),
                      },
                      {
                        num: "4",
                        title: "Strengthen family health cover",
                        desc: "Add a super top-up to bridge the health cover gap.",
                        priority: "Medium",
                        byWhen: "Within 60 days",
                        sec: "Sec 04",
                        value: formatReportKPI(insuranceAndEmergency.healthInsurance.required),
                      },
                      {
                        num: "5",
                        title: "Optimise tax regime",
                        desc: `File under the ${insuranceAndEmergency.taxPlan.recommendedRegime}.`,
                        priority: "Medium",
                        byWhen: "Next filing",
                        sec: "Sec 05",
                        value: insuranceAndEmergency.taxPlan.recommendedRegime,
                      },
                    ].map((rec) => (
                      <tr key={rec.num}>
                        <td className="py-2 align-top report-serif font-semibold text-[#7B6350]">
                          {rec.num}
                        </td>
                        <td className="py-2 align-top">
                          <p className="font-semibold text-[#262A48]">{rec.title}</p>
                          <p className="text-[9.5px] text-[#5F6476] mt-0.5">{rec.desc}</p>
                        </td>
                        <td className="py-2 align-top pl-2">
                          <span
                            className={`font-semibold ${
                              rec.priority === "High" ? "text-[#B0382E]" : "text-[#9A6410]"
                            }`}
                          >
                            {rec.priority}
                          </span>
                        </td>
                        <td className="py-2 align-top pl-2 text-[#2B2F40]">{rec.byWhen}</td>
                        <td className="py-2 align-top pl-2 text-[#5F6476]">{rec.sec}</td>
                        <td className="py-2 align-top pl-2 text-right font-semibold text-[#262A48]">
                          {rec.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                {/* Advisor Notes (if entered in Edit Section 10) */}
                {recommendations?.plannerNotes && (
                  <div className="bg-[#F4EFEA] border-l-[3px] border-[#A58B74] px-3.5 py-2 mb-4">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#7B6350] mb-0.5">
                      Advisor Notes
                    </p>
                    <p className="text-[10.5px] leading-snug text-[#2B2F40] whitespace-pre-line">
                      {recommendations.plannerNotes}
                    </p>
                  </div>
                )}

                {/* Next Steps */}
                <div className="mb-4">
                  <h3 className="text-[11.5px] font-semibold text-[#262A48] mb-1.5">Next steps</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 text-[10px] text-[#2B2F40]">
                    <div>
                      <span className="font-semibold text-[#7B6350]">1. </span>
                      Review this report with your advisor and confirm all figures.
                    </div>
                    <div>
                      <span className="font-semibold text-[#7B6350]">2. </span>
                      Start the recommended SIPs and close any insurance shortfalls.
                    </div>
                    <div>
                      <span className="font-semibold text-[#7B6350]">3. </span>
                      Meet annually, or after any major life event, to update the plan.
                    </div>
                  </div>
                </div>

                {/* Glossary */}
                <div className="border-t border-[#D9DCE3] pt-3 mb-4">
                  <h3 className="text-[11px] font-semibold text-[#262A48] mb-2">
                    Terms used in this report
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[9.5px] text-[#5F6476] leading-snug">
                    <p>
                      <strong className="text-[#262A48]">SIP</strong> Systematic Investment Plan: a
                      fixed amount invested regularly every month.
                    </p>
                    <p>
                      <strong className="text-[#262A48]">Step-up</strong> A yearly percentage
                      increase in the monthly SIP amount.
                    </p>
                    <p>
                      <strong className="text-[#262A48]">Corpus</strong> Total money accumulated for
                      a goal such as retirement.
                    </p>
                    <p>
                      <strong className="text-[#262A48]">Future cost</strong> Today&apos;s goal
                      cost grown by inflation to the target year.
                    </p>
                    <p>
                      <strong className="text-[#262A48]">Term insurance</strong> Pure life cover
                      that protects your family during the policy term.
                    </p>
                    <p>
                      <strong className="text-[#262A48]">Emergency fund</strong> Liquid savings
                      covering essential expenses if income stops.
                    </p>
                  </div>
                </div>

                {/* Advisor Sign-Off & Contact Card (#24) */}
                <div className="bg-[#262A48] border-t-[3px] border-[#A58B74] px-5 py-3.5 text-white grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-3">
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-[#A58B74]">
                      Prepared &amp; Reviewed By
                    </p>
                    <p className="text-[12px] font-semibold text-white mt-0.5">
                      JDI Wealth Advisory Desk
                    </p>
                    <p className="text-[9.5px] text-slate-300 mt-0.5">
                      AMFI-Registered Mutual Fund Distributor (ARN: Pending Verification)
                    </p>
                    <p className="text-[9.5px] text-slate-300">
                      Plan valid until: {validUntilStr}
                    </p>
                  </div>
                  <div className="text-left sm:text-right text-[9.5px] text-slate-200 space-y-0.5">
                    <p>Phone: +91 00000 00000</p>
                    <p>Email: advisory@jdiwealth.com</p>
                    <p>Grievance: grievance@jdiwealth.com</p>
                    <p>Web: www.jdiwealth.com</p>
                  </div>
                </div>

                {/* Concise Important Information (#17) */}
                <p className="text-[9px] text-[#5F6476] leading-snug">
                  <strong className="text-[#262A48]">Important information:</strong> Prepared for{" "}
                  {clientProfile.name} from client-supplied figures and stated assumptions.
                  Projections are illustrative and not guaranteed; mutual fund investments are
                  subject to market risks. Confirm tax positions with a qualified tax advisor
                  before filing.
                </p>
              </div>

              <PageFooter pageNumber={hasVacationPage ? 12 : 11} totalPages={totalPages} clientName={clientProfile.name} />
            </section>
          </div>
        </div>
      </main>

      <ShareReportModal
        submission={submission}
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}

export default function AdminReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9]">
          <div className="w-8 h-8 border-4 border-[#262A48] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ReportContent />
    </Suspense>
  );
}
