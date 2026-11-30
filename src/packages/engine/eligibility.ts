import type {
  ApplicantProfile,
  BenefitTierRule,
  RuleOperator,
  SchemeRule,
  SchemeVersionRecord,
  VerificationStatus,
} from "./rules";
import { computeSuitabilityScore, type SuitabilityBreakdown } from "./suitability";

export type EligibilityOutcomeStatus =
  | "MATCHED"
  | "PARTIAL_MATCH"
  | "NEEDS_INFORMATION"
  | "NOT_MATCHED";

export interface EvaluatedRuleDetail {
  rule: SchemeRule;
  status: "pass" | "fail" | "missing";
  actualValue: unknown;
}

export interface EvaluatedSchemeResult {
  scheme: SchemeVersionRecord;
  status: EligibilityOutcomeStatus;
  /**
   * Per SchemeLens v3.2 TRD §6:
   * Any hard failure -> NOT_MATCHED and score = null.
   * Any missing required field -> NEEDS_INFORMATION and score = null.
   * Only MATCHED / PARTIAL_MATCH receive a suitability score when ranking is enabled.
   */
  score: number | null;
  suitability: SuitabilityBreakdown | null;
  evaluatedRules: EvaluatedRuleDetail[];
  passedRules: EvaluatedRuleDetail[];
  failedHardRules: EvaluatedRuleDetail[];
  failedSoftRules: EvaluatedRuleDetail[];
  missingRequiredRules: EvaluatedRuleDetail[];
  applicableBenefitTiers: BenefitTierRule[];
  isVerifiedClaimAllowed: boolean;
}

export function evaluateRuleOperator(
  actual: unknown,
  op: RuleOperator,
  expected: SchemeRule["value"]
): boolean {
  if (actual === undefined || actual === null || actual === "") return false;

  switch (op) {
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "boolean":
      return Boolean(actual) === Boolean(expected);
    case "lte":
      return typeof actual === "number" && typeof expected === "number" && actual <= expected;
    case "gte":
      return typeof actual === "number" && typeof expected === "number" && actual >= expected;
    case "in":
      if (Array.isArray(expected)) {
        return expected.map(String).includes(String(actual));
      }
      return false;
    case "between":
      if (
        typeof actual === "number" &&
        Array.isArray(expected) &&
        expected.length === 2 &&
        typeof expected[0] === "number" &&
        typeof expected[1] === "number"
      ) {
        return actual >= expected[0] && actual <= expected[1];
      }
      return false;
    default:
      return false;
  }
}

export function isSchemeVersionCurrentlyActive(
  scheme: SchemeVersionRecord,
  referenceDateISO = new Date().toISOString().slice(0, 10)
): boolean {
  if (scheme.status !== "published") return false;
  if (scheme.effectiveFrom > referenceDateISO) return false;
  if (scheme.effectiveTo && scheme.effectiveTo < referenceDateISO) return false;
  return true;
}

export function evaluateBenefitTiers(
  profile: ApplicantProfile,
  tiers: BenefitTierRule[]
): BenefitTierRule[] {
  return tiers.filter((tier) =>
    tier.appliesWhen.every((cond) => {
      const actual = profile[cond.field];
      if (actual === undefined || actual === null || actual === "") return false;
      if (cond.op === "eq") return actual === cond.value;
      if (cond.op === "in" && Array.isArray(cond.value)) {
        return cond.value.map(String).includes(String(actual));
      }
      return false;
    })
  );
}

/**
 * SchemeLens v3.2 Deterministic Eligibility Gate Algorithm (TRD §6)
 */
export function evaluateScheme(
  profile: ApplicantProfile,
  scheme: SchemeVersionRecord,
  options: { enableSuitabilityRanking?: boolean; allowDemoSchemes?: boolean } = {
    enableSuitabilityRanking: true,
    allowDemoSchemes: true,
  }
): EvaluatedSchemeResult {
  const evaluatedRules: EvaluatedRuleDetail[] = scheme.rules.map((rule) => {
    const actualValue = profile[rule.field];
    const isMissing =
      actualValue === undefined ||
      actualValue === null ||
      actualValue === "" ||
      (typeof actualValue === "number" && Number.isNaN(actualValue));

    if (isMissing) {
      return {
        rule,
        status: rule.required ? "missing" : "pass",
        actualValue,
      };
    }

    const passed = evaluateRuleOperator(actualValue, rule.op, rule.value);
    return {
      rule,
      status: passed ? "pass" : "fail",
      actualValue,
    };
  });

  const passedRules = evaluatedRules.filter((r) => r.status === "pass");
  const failedHardRules = evaluatedRules.filter(
    (r) => r.status === "fail" && r.rule.type === "hard"
  );
  const failedSoftRules = evaluatedRules.filter(
    (r) => r.status === "fail" && r.rule.type === "soft"
  );
  const missingRequiredRules = evaluatedRules.filter(
    (r) => r.status === "missing" && r.rule.required
  );

  // Status Precedence Table (TRD §6):
  // 1. Any hard failure -> NOT_MATCHED; score = null
  // 2. No hard failure, required field missing -> NEEDS_INFORMATION; score = null
  // 3. No hard failure/missing, soft failure -> PARTIAL_MATCH
  // 4. All applicable hard/required/soft checks pass -> MATCHED
  let status: EligibilityOutcomeStatus;
  if (failedHardRules.length > 0) {
    status = "NOT_MATCHED";
  } else if (missingRequiredRules.length > 0) {
    status = "NEEDS_INFORMATION";
  } else if (failedSoftRules.length > 0) {
    status = "PARTIAL_MATCH";
  } else {
    status = "MATCHED";
  }

  const isEligibleForSuitability =
    (status === "MATCHED" || status === "PARTIAL_MATCH") &&
    options.enableSuitabilityRanking !== false;

  const suitability = isEligibleForSuitability
    ? computeSuitabilityScore(profile, scheme)
    : null;

  const score = suitability ? suitability.normalizedScore : null;

  // Separately evaluate sourced benefit tiers; never add them to suitability score
  const applicableBenefitTiers = evaluateBenefitTiers(profile, scheme.benefitTiers || []);

  // Only verified data may produce a 'verified' claim
  const isVerifiedClaimAllowed =
    scheme.verificationStatus === "verified" && !profile.isSamplePersona;

  return {
    scheme,
    status,
    score,
    suitability,
    evaluatedRules,
    passedRules,
    failedHardRules,
    failedSoftRules,
    missingRequiredRules,
    applicableBenefitTiers,
    isVerifiedClaimAllowed,
  };
}

const STATUS_ORDER: Record<EligibilityOutcomeStatus, number> = {
  MATCHED: 0,
  PARTIAL_MATCH: 1,
  NEEDS_INFORMATION: 2,
  NOT_MATCHED: 3,
};

export function evaluateAllSchemes(
  profile: ApplicantProfile,
  schemes: SchemeVersionRecord[],
  options: { enableSuitabilityRanking?: boolean; includeDemoSeeds?: boolean } = {
    enableSuitabilityRanking: true,
    includeDemoSeeds: true,
  }
): EvaluatedSchemeResult[] {
  const activeSchemes = schemes.filter((s) => {
    if (!isSchemeVersionCurrentlyActive(s)) return false;
    if (!options.includeDemoSeeds && s.verificationStatus !== "verified") return false;
    return true;
  });

  return activeSchemes
    .map((scheme) => evaluateScheme(profile, scheme, options))
    .sort((a, b) => {
      const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      if (a.score !== null && b.score !== null && b.score !== a.score) {
        return b.score - a.score;
      }
      return a.scheme.title.en.localeCompare(b.scheme.title.en);
    });
}
