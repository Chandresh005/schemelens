import type { ApplicantProfile, SchemeVersionRecord } from "./rules";

export interface SuitabilityFactorDetail {
  id:
    | "sector_fit"
    | "project_cost_position"
    | "loan_utilization"
    | "income_comfort"
    | "data_completeness";
  label: string;
  weight: number;
  normalizedRatio: number | null; // null if factor has no applicable range
  weightedPoints: number;
  explanation: string;
}

export interface SuitabilityBreakdown {
  normalizedScore: number; // 0-100
  activeWeightDenominator: number; // up to 85 (15 affirmative points removed for fairness in v3.2)
  weightedSum: number;
  factors: SuitabilityFactorDetail[];
  disclaimer: string;
}

/**
 * SchemeLens v3.2 Fair Suitability Engine (TRD §7)
 * - Sensitive attributes (caste, gender, category) and benefit tiers are strictly excluded.
 * - Active weights total 85 (Sector 20 + Cost 20 + Loan 20 + Income 15 + Completeness 10).
 * - If an input factor has no applicable range, omit it from numerator and denominator
 *   and label 'not applicable'. Never assign an arbitrary 0.5 for missing ranges.
 */
export function computeSuitabilityScore(
  profile: ApplicantProfile,
  scheme: SchemeVersionRecord
): SuitabilityBreakdown {
  const factors: SuitabilityFactorDetail[] = [];

  // 1. Sector / Course Fit (Weight: 20)
  const sectorWeight = 20;
  if (scheme.eligibleSectors && scheme.eligibleSectors.length > 0) {
    const userSector =
      profile.userType === "student" ? profile.courseType : profile.businessSector;
    let ratio: number;
    let explanation: string;
    if (!userSector) {
      ratio = 0.5;
      explanation = "Sector not specified (0.50 baseline).";
    } else if (
      scheme.eligibleSectors.includes(userSector) ||
      scheme.eligibleSectors.includes("All")
    ) {
      ratio = 1.0;
      explanation = `Exact alignment with supported sector (${userSector}).`;
    } else {
      ratio = 0.6;
      explanation = `Related enterprise activity (${userSector}).`;
    }
    factors.push({
      id: "sector_fit",
      label: "Sector / Activity Fit",
      weight: sectorWeight,
      normalizedRatio: ratio,
      weightedPoints: Number((sectorWeight * ratio).toFixed(2)),
      explanation,
    });
  } else {
    factors.push({
      id: "sector_fit",
      label: "Sector / Activity Fit",
      weight: sectorWeight,
      normalizedRatio: null,
      weightedPoints: 0,
      explanation: "Not applicable (no sector restriction configured).",
    });
  }

  // 2. Project-Cost Position (Weight: 20)
  // p = (cost - min)/(max - min); 1.0 when 0.10 <= p <= 0.90; below use p/0.10; above use (1-p)/0.10; clamp 0-1
  const costWeight = 20;
  const minCost = scheme.finance.minProjectCost ?? 0;
  const maxCost = scheme.finance.maxProjectCost;
  const actualCost =
    profile.userType === "student" ? profile.courseFee : profile.projectCost;

  if (
    typeof maxCost === "number" &&
    maxCost > minCost &&
    typeof actualCost === "number" &&
    actualCost > 0
  ) {
    const p = (actualCost - minCost) / (maxCost - minCost);
    let ratio: number;
    if (p >= 0.1 && p <= 0.9) {
      ratio = 1.0;
    } else if (p < 0.1) {
      ratio = Math.max(0, Math.min(1, p / 0.1));
    } else {
      ratio = Math.max(0, Math.min(1, (1 - p) / 0.1));
    }
    factors.push({
      id: "project_cost_position",
      label: "Project-Cost Range Position",
      weight: costWeight,
      normalizedRatio: Number(ratio.toFixed(3)),
      weightedPoints: Number((costWeight * ratio).toFixed(2)),
      explanation: `Project cost sits at ${Math.round(p * 100)}% of scheme cost range (10%–90% sweet spot).`,
    });
  } else {
    factors.push({
      id: "project_cost_position",
      label: "Project-Cost Range Position",
      weight: costWeight,
      normalizedRatio: null,
      weightedPoints: 0,
      explanation: "Not applicable (no bounded project-cost range configured).",
    });
  }

  // 3. Loan Utilization (Weight: 20)
  // u = loan/maxLoan; 1.0 when 0.30 <= u <= 0.95; below = 0.70; above = 0.85
  const loanWeight = 20;
  const maxLoan = scheme.finance.maxLoanAmount;
  const reqLoan = profile.requestedLoan;
  if (typeof maxLoan === "number" && maxLoan > 0 && typeof reqLoan === "number" && reqLoan > 0) {
    const u = reqLoan / maxLoan;
    const ratio = u >= 0.3 && u <= 0.95 ? 1.0 : u < 0.3 ? 0.7 : 0.85;
    factors.push({
      id: "loan_utilization",
      label: "Loan Ceiling Utilization",
      weight: loanWeight,
      normalizedRatio: ratio,
      weightedPoints: Number((loanWeight * ratio).toFixed(2)),
      explanation: `Requested loan utilizes ${Math.round(u * 100)}% of scheme ceiling (30%–95% optimal window).`,
    });
  } else {
    factors.push({
      id: "loan_utilization",
      label: "Loan Ceiling Utilization",
      weight: loanWeight,
      normalizedRatio: null,
      weightedPoints: 0,
      explanation: "Not applicable.",
    });
  }

  // 4. Income Comfort Margin (Weight: 15)
  // m = income/maxIncome; 1.0 when m <= 0.70; 0.85 when m <= 0.90; else 0.65
  const incomeWeight = 15;
  const incomeRule = scheme.rules.find(
    (r) => r.field === "annualIncome" && r.op === "lte" && typeof r.value === "number"
  );
  const maxIncome = incomeRule ? (incomeRule.value as number) : undefined;
  if (
    typeof maxIncome === "number" &&
    maxIncome > 0 &&
    typeof profile.annualIncome === "number" &&
    profile.annualIncome >= 0
  ) {
    const m = profile.annualIncome / maxIncome;
    const ratio = m <= 0.7 ? 1.0 : m <= 0.9 ? 0.85 : 0.65;
    factors.push({
      id: "income_comfort",
      label: "Income Ceiling Comfort Margin",
      weight: incomeWeight,
      normalizedRatio: ratio,
      weightedPoints: Number((incomeWeight * ratio).toFixed(2)),
      explanation: `Annual income is at ${Math.round(m * 100)}% of statutory ceiling.`,
    });
  } else {
    factors.push({
      id: "income_comfort",
      label: "Income Ceiling Comfort Margin",
      weight: incomeWeight,
      normalizedRatio: null,
      weightedPoints: 0,
      explanation: "Not applicable (no statutory income ceiling on this scheme).",
    });
  }

  // 5. Data Completeness (Weight: 10)
  const completenessWeight = 10;
  const optionalFields: Array<keyof ApplicantProfile> = [
    "district",
    "businessStage",
    "existingBusiness",
    "ownContribution",
    "isRural",
  ];
  const suppliedCount = optionalFields.filter(
    (f) => profile[f] !== undefined && profile[f] !== null && profile[f] !== ""
  ).length;
  const completenessRatio = suppliedCount / optionalFields.length;
  factors.push({
    id: "data_completeness",
    label: "Profile Data Completeness",
    weight: completenessWeight,
    normalizedRatio: Number(completenessRatio.toFixed(2)),
    weightedPoints: Number((completenessWeight * completenessRatio).toFixed(2)),
    explanation: `${suppliedCount} of ${optionalFields.length} optional context fields supplied.`,
  });

  // Sum only active applicable factors
  const applicableFactors = factors.filter((f) => f.normalizedRatio !== null);
  const activeWeightDenominator = applicableFactors.reduce((sum, f) => sum + f.weight, 0);
  const weightedSum = applicableFactors.reduce((sum, f) => sum + f.weightedPoints, 0);

  const normalizedScore =
    activeWeightDenominator > 0
      ? Math.round((weightedSum / activeWeightDenominator) * 100)
      : 0;

  return {
    normalizedScore,
    activeWeightDenominator,
    weightedSum: Number(weightedSum.toFixed(2)),
    factors,
    disclaimer:
      "Suitability ranking is an experimental product fit heuristic (excluding sensitive traits) and is not a government criterion or approval probability.",
  };
}
