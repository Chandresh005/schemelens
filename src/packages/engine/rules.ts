export type VerificationStatus = "verified" | "self_reviewed_demo" | "unverified";

export type RuleOperator = "eq" | "neq" | "lte" | "gte" | "in" | "between" | "boolean";

export interface RuleSourceMetadata {
  url: string;
  title: string;
  clause: string;
  effectiveFrom: string;
  lastVerified: string;
}

export interface SchemeRule {
  id: string;
  field: keyof ApplicantProfile;
  op: RuleOperator;
  value: number | string | boolean | (string | number)[];
  type: "hard" | "soft";
  required: boolean;
  message: {
    en: string;
    hi: string;
  };
  source: RuleSourceMetadata;
}

export interface BenefitTierRule {
  id: string;
  appliesWhen: Array<{
    field: keyof ApplicantProfile;
    op: "in" | "eq";
    value: string | boolean | string[];
  }>;
  benefit: {
    kind: "subsidy_rate" | "interest_rate" | "margin_money" | "moratorium_months";
    value: number;
    unit: "percent" | "months" | "inr";
    label: {
      en: string;
      hi: string;
    };
  };
  source: {
    url: string;
    title: string;
    clause: string;
  };
  verificationStatus: VerificationStatus;
}

export interface SchemeFinanceConfig {
  minProjectCost?: number;
  maxProjectCost?: number;
  minLoanAmount?: number;
  maxLoanAmount: number;
  annualInterestRate: number;
  interestRateByChannel?: Array<{ channel: string; rate: number }>;
  benchmarkCommercialRate: number;
  maxTenureYears: number;
  repaymentFrequency: "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY";
  moratoriumMonths: number;
  moratoriumInterestCapitalized: boolean;
  subsidyMechanism: "upfront_principal_reduction" | "back_ended_credit" | "none";
  defaultSubsidyPercent: number;
  courseFeeCoveragePercent?: number;
}

export interface RequiredDocumentItem {
  id: string;
  category: "identity" | "address" | "financial" | "business" | "education" | "caste";
  mandatory: boolean;
  name: {
    en: string;
    hi: string;
  };
}

export interface SchemeVersionRecord {
  id: string;
  schemeId: string;
  slug: string;
  ministry: string;
  nodalAgency: string;
  jurisdiction: "central" | "state";
  beneficiaryType: "entrepreneur" | "student";
  version: number;
  status: "draft" | "review" | "approved" | "published" | "retired";
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceUrl: string;
  sourceTitle: string;
  sourceClause: string;
  lastVerified: string;
  verificationStatus: VerificationStatus;
  title: {
    en: string;
    hi: string;
  };
  summary: {
    en: string;
    hi: string;
  };
  eligibleSectors: string[];
  rules: SchemeRule[];
  benefitTiers: BenefitTierRule[];
  finance: SchemeFinanceConfig;
  documents: RequiredDocumentItem[];
  reviewer: string;
}

export interface ApplicantProfile {
  fullName?: string;
  age?: number;
  state?: string;
  district?: string;
  isRural?: boolean;
  userType?: "entrepreneur" | "student";
  category?: "SC" | "ST" | "OBC" | "General" | "EWS";
  gender?: "Female" | "Male" | "Other";
  hasCasteCertificate?: boolean;
  annualIncome?: number;
  requestedLoan?: number;
  existingBusiness?: boolean;
  businessSector?: string;
  projectCost?: number;
  businessStage?: "startup" | "expansion";
  courseType?: string;
  fullTimeCourse?: boolean;
  recognizedCourse?: boolean;
  courseFee?: number;
  ownContribution?: number;
  preferredLanguage?: "en" | "hi" | "mr" | "ta" | "te";
  isSamplePersona?: boolean;
  samplePersonaId?: string;
}
