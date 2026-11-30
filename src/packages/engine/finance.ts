export type RepaymentFrequency = "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY";

export type AffordabilityVerdict = "AFFORDABLE" | "REVIEW_REQUIRED" | "NOT_AFFORDABLE";

export interface AmortizationRow {
  period: number;
  openingBalance: number;
  interest: number;
  principal: number;
  payment: number;
  closingBalance: number;
}

export interface FinanceScenarioInput {
  principal: number;
  annualInterestRate: number;
  tenureYears: number;
  repaymentFrequency: RepaymentFrequency;
  moratoriumMonths?: number;
  moratoriumInterestCapitalized?: boolean;
  subsidyMechanism?: "upfront_principal_reduction" | "back_ended_credit" | "none";
  subsidyPercent?: number;
  benchmarkCommercialRate?: number;
  annualHouseholdIncome?: number;
}

export interface FinanceScenarioOutput {
  grossPrincipal: number;
  subsidyAmount: number;
  netAmortizedPrincipal: number;
  backEndedSubsidyCredit: number;
  moratoriumAccruedInterest: number;
  effectiveStartingPrincipal: number;
  annualInterestRate: number;
  tenureYears: number;
  repaymentFrequency: RepaymentFrequency;
  periodsPerYear: number;
  totalPeriods: number;
  periodicEMI: number;
  monthlyEquivalentEMI: number;
  totalInterest: number;
  totalRepayment: number;
  totalPrincipalRepaid: number;
  principalReconciliationDelta: number; // Guaranteed <= 1 INR
  commercialComparison: {
    benchmarkRate: number;
    commercialPeriodicEMI: number;
    commercialTotalInterest: number;
    commercialTotalRepayment: number;
    interestSavedVsBenchmark: number;
    totalBenefitIncludingSubsidy: number;
  };
  affordability: {
    verdict: AffordabilityVerdict | "INSUFFICIENT_INCOME_DATA";
    emiToMonthlyIncomeRatio: number | null;
    thresholdsLabel: string;
    disclosure: string;
  };
  assumptions: string[];
  schedule: AmortizationRow[];
}

export function getPeriodsPerYear(freq: RepaymentFrequency): number {
  switch (freq) {
    case "MONTHLY":
      return 12;
    case "QUARTERLY":
      return 4;
    case "HALF_YEARLY":
      return 2;
    case "YEARLY":
      return 1;
    default:
      return 12;
  }
}

/**
 * SchemeLens v3.2 Finance & Amortization Engine (TRD §8)
 * - Supports MONTHLY, QUARTERLY, HALF_YEARLY, YEARLY frequencies and zero-interest loans.
 * - Explicitly distinguishes upfront_principal_reduction from back_ended_credit.
 * - Explicitly handles moratorium interest capitalization vs non-capitalization.
 * - Guarantees totalPrincipalRepaid reconciles with effectiveStartingPrincipal within ₹1.
 * - Applies v3.2 educational affordability traffic light (<=0.30 AFFORDABLE, <=0.50 REVIEW_REQUIRED, >0.50 NOT_AFFORDABLE).
 */
export function calculateFinanceScenario(input: FinanceScenarioInput): FinanceScenarioOutput {
  const grossPrincipal = Math.max(0, Number(input.principal) || 0);
  const annualRate = Math.max(0, Number(input.annualInterestRate) || 0);
  const tenureYears = Math.max(1, Number(input.tenureYears) || 1);
  const freq = input.repaymentFrequency || "MONTHLY";
  const k = getPeriodsPerYear(freq);
  const n = Math.max(1, Math.round(tenureYears * k));

  const subsidyPct = Math.max(0, Math.min(90, Number(input.subsidyPercent) || 0));
  const rawSubsidy = Math.round((grossPrincipal * subsidyPct) / 100);
  const mechanism = input.subsidyMechanism || "none";

  const netAmortizedPrincipal =
    mechanism === "upfront_principal_reduction"
      ? Math.max(0, grossPrincipal - rawSubsidy)
      : grossPrincipal;

  const backEndedSubsidyCredit = mechanism === "back_ended_credit" ? rawSubsidy : 0;
  const subsidyAmount = mechanism === "none" ? 0 : rawSubsidy;

  const moratoriumMonths = Math.max(0, Number(input.moratoriumMonths) || 0);
  const moratoriumAccruedInterest =
    moratoriumMonths > 0
      ? Number(((netAmortizedPrincipal * (annualRate / 100) * moratoriumMonths) / 12).toFixed(2))
      : 0;

  const effectiveStartingPrincipal =
    input.moratoriumInterestCapitalized && moratoriumMonths > 0
      ? Number((netAmortizedPrincipal + moratoriumAccruedInterest).toFixed(2))
      : netAmortizedPrincipal;

  const periodicRate = annualRate / (100 * k);

  let rawPeriodicEMI = 0;
  if (effectiveStartingPrincipal > 0) {
    if (periodicRate === 0) {
      rawPeriodicEMI = effectiveStartingPrincipal / n;
    } else {
      const factor = Math.pow(1 + periodicRate, n);
      rawPeriodicEMI = (effectiveStartingPrincipal * periodicRate * factor) / (factor - 1);
    }
  }
  const periodicEMI = Number(rawPeriodicEMI.toFixed(2));

  // Build period-by-period schedule with strict final-period principal reconciliation
  const schedule: AmortizationRow[] = [];
  let balance = effectiveStartingPrincipal;

  for (let period = 1; period <= n; period++) {
    const openingBalance = Number(balance.toFixed(2));
    const interest = Number((openingBalance * periodicRate).toFixed(2));
    let principalPart = Number((periodicEMI - interest).toFixed(2));

    if (period === n || principalPart > openingBalance) {
      principalPart = openingBalance;
    }

    const payment = Number((principalPart + interest).toFixed(2));
    const closingBalance = Number(Math.max(0, openingBalance - principalPart).toFixed(2));
    balance = closingBalance;

    schedule.push({
      period,
      openingBalance,
      interest,
      principal: principalPart,
      payment,
      closingBalance,
    });
  }

  const totalPrincipalRepaid = Number(
    schedule.reduce((acc, row) => acc + row.principal, 0).toFixed(2)
  );
  const totalInterest = Number(
    schedule.reduce((acc, row) => acc + row.interest, 0).toFixed(2)
  );
  const totalRepayment = Number((totalPrincipalRepaid + totalInterest).toFixed(2));
  const principalReconciliationDelta = Math.abs(
    totalPrincipalRepaid - effectiveStartingPrincipal
  );

  // Commercial Benchmark Comparison
  const benchmarkRate = Math.max(annualRate, Number(input.benchmarkCommercialRate) || 13.0);
  const benchPeriodicRate = benchmarkRate / (100 * k);
  let commercialPeriodicEMI = 0;
  if (grossPrincipal > 0) {
    if (benchPeriodicRate === 0) {
      commercialPeriodicEMI = grossPrincipal / n;
    } else {
      const f = Math.pow(1 + benchPeriodicRate, n);
      commercialPeriodicEMI = Number(((grossPrincipal * benchPeriodicRate * f) / (f - 1)).toFixed(2));
    }
  }
  const commercialTotalRepayment = Number((commercialPeriodicEMI * n).toFixed(2));
  const commercialTotalInterest = Number(Math.max(0, commercialTotalRepayment - grossPrincipal).toFixed(2));
  const interestSavedVsBenchmark = Number(Math.max(0, commercialTotalInterest - totalInterest).toFixed(2));
  const totalBenefitIncludingSubsidy = Number((interestSavedVsBenchmark + subsidyAmount).toFixed(2));

  // Monthly equivalent EMI for traffic-light ratio
  const monthlyEquivalentEMI = Number(((periodicEMI * k) / 12).toFixed(2));
  const monthlyIncome =
    input.annualHouseholdIncome && input.annualHouseholdIncome > 0
      ? input.annualHouseholdIncome / 12
      : null;

  let verdict: AffordabilityVerdict | "INSUFFICIENT_INCOME_DATA" = "INSUFFICIENT_INCOME_DATA";
  let emiToMonthlyIncomeRatio: number | null = null;

  if (monthlyIncome && monthlyIncome > 0) {
    emiToMonthlyIncomeRatio = Number((monthlyEquivalentEMI / monthlyIncome).toFixed(3));
    if (emiToMonthlyIncomeRatio <= 0.3) {
      verdict = "AFFORDABLE";
    } else if (emiToMonthlyIncomeRatio <= 0.5) {
      verdict = "REVIEW_REQUIRED";
    } else {
      verdict = "NOT_AFFORDABLE";
    }
  }

  const assumptions: string[] = [
    `Repayment calculated on ${freq.toLowerCase().replace("_", "-")} frequency (${k} installments/year for ${tenureYears} years = ${n} periods).`,
    mechanism === "upfront_principal_reduction"
      ? `Upfront subsidy/margin grant of ${subsidyPct}% (₹${subsidyAmount.toLocaleString("en-IN")}) reduces amortized principal from ₹${grossPrincipal.toLocaleString("en-IN")} to ₹${netAmortizedPrincipal.toLocaleString("en-IN")}.`
      : mechanism === "back_ended_credit"
      ? `Back-ended subsidy of ${subsidyPct}% (₹${backEndedSubsidyCredit.toLocaleString("en-IN")}) is shown as a later lock-in credit and does not reduce initial contractual principal.`
      : "No capital subsidy reduction applied to principal.",
    moratoriumMonths > 0
      ? input.moratoriumInterestCapitalized
        ? `Moratorium of ${moratoriumMonths} months accrues ₹${moratoriumAccruedInterest.toLocaleString("en-IN")} interest which is capitalized into starting principal.`
        : `Moratorium of ${moratoriumMonths} months indicated (simple interest of ₹${moratoriumAccruedInterest.toLocaleString("en-IN")} not capitalized into principal).`
      : "No moratorium period applied.",
    `Benchmark comparator uses an illustrative configurable commercial rate of ${benchmarkRate}% p.a. Processing fees, CGTMSE guarantee fees, and insurance charges are not included.`,
  ];

  return {
    grossPrincipal,
    subsidyAmount,
    netAmortizedPrincipal,
    backEndedSubsidyCredit,
    moratoriumAccruedInterest,
    effectiveStartingPrincipal,
    annualInterestRate: annualRate,
    tenureYears,
    repaymentFrequency: freq,
    periodsPerYear: k,
    totalPeriods: n,
    periodicEMI,
    monthlyEquivalentEMI,
    totalInterest,
    totalRepayment,
    totalPrincipalRepaid,
    principalReconciliationDelta,
    commercialComparison: {
      benchmarkRate,
      commercialPeriodicEMI,
      commercialTotalInterest,
      commercialTotalRepayment,
      interestSavedVsBenchmark,
      totalBenefitIncludingSubsidy,
    },
    affordability: {
      verdict,
      emiToMonthlyIncomeRatio,
      thresholdsLabel: "Educational Heuristic: ≤30% Affordable • 30–50% Review Required • >50% High Burden",
      disclosure:
        "This estimate uses household income only. Entrepreneur affordability also depends on business cash-flow; this is not a lender underwriting decision or loan approval.",
    },
    assumptions,
    schedule,
  };
}
