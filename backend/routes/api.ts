/**
 * SchemeLens REST API Router & Controller Handlers
 * Exposes HTTP endpoints for Gate 1 Eligibility, Gate 2 Finance Amortization,
 * Gate 3 Haversine Partner Routing, Bilingual Voice Extraction, Scheme Sync,
 * and DPDP Act 2023 Consent/Profile Vault operations.
 */

import { evaluateAllSchemes, evaluateScheme } from "../../src/packages/engine/eligibility";
import { calculateFinanceScenario, type RepaymentFrequency } from "../../src/packages/engine/finance";
import { sortPartnersByDistance } from "../../src/packages/engine/geo";
import { syncWithGovernmentOpenDataApi } from "../../src/packages/engine/schemeSyncEngine";
import { extractWithFallbacks } from "../../src/packages/voice/fallbackChain";
import { fetchFromWisprFlowMcp, WISPR_FLOW_MCP_URL } from "../../src/packages/voice/wisprMcpClient";
import { SCHEME_VERSIONS_SEED, PARTNERS_SEED } from "../../src/data/seedData";
import type { ApplicantProfile } from "../../src/packages/engine/rules";

export interface ApiConsentRecord {
  id: string;
  ownerUid: string;
  purpose: "profile_storage" | "partner_referral";
  policyVersion: string;
  language: string;
  grantedAt: string;
  revokedAt: string | null;
}

export interface ApiProfileRecord {
  id: string;
  ownerUid: string;
  consentId: string;
  profile: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
}

export interface ApiReferralRecord {
  id: string;
  refCode: string;
  ownerUid: string;
  profileId: string;
  schemeSlug: string;
  schemeTitle: string;
  applicantName: string;
  requestedAmount: number;
  partnerId: string | null;
  partnerName: string;
  platformStatus: "draft" | "prepared" | "referral_sent" | "partner_received" | "closed";
  events: Array<{
    oldStatus: string | null;
    newStatus: string;
    source: string;
    reason: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

// In-memory store when running standalone without external Postgres connection
const memoryConsents = new Map<string, ApiConsentRecord[]>();
const memoryProfiles = new Map<string, ApiProfileRecord>();
const memoryReferrals = new Map<string, ApiReferralRecord[]>();
let activeCatalog = [...SCHEME_VERSIONS_SEED];

export function handleHealthCheck() {
  return {
    status: "ok",
    service: "schemelens-backend-api",
    version: "3.2.0",
    timestamp: new Date().toISOString(),
    catalogCount: activeCatalog.length,
    dpdpCompliance: {
      purposeSpecificConsent: true,
      rawImageRetention: false,
      aadhaarMasking: true,
      ttlDays: 30,
    },
  };
}

export function handleListSchemes(query: {
  userType?: string;
  category?: string;
  state?: string;
  search?: string;
}) {
  let results = [...activeCatalog];

  if (query.userType && query.userType !== "all") {
    results = results.filter(
      (s) => s.beneficiaryType === query.userType || s.beneficiaryType === "both"
    );
  }

  if (query.state && query.state !== "all") {
    results = results.filter(
      (s) =>
        s.jurisdiction === "central" ||
        s.stateSpecific?.toLowerCase() === query.state?.toLowerCase()
    );
  }

  if (query.search && query.search.trim()) {
    const q = query.search.trim().toLowerCase();
    results = results.filter(
      (s) =>
        s.title.en.toLowerCase().includes(q) ||
        s.title.hi.toLowerCase().includes(q) ||
        s.summary.en.toLowerCase().includes(q) ||
        s.ministry.toLowerCase().includes(q) ||
        s.nodalAgency.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q)
    );
  }

  return {
    count: results.length,
    schemes: results,
  };
}

export function handleGetSchemeBySlug(slug: string) {
  const scheme = activeCatalog.find((s) => s.slug === slug);
  if (!scheme) {
    return { error: "SCHEME_NOT_FOUND", message: `No scheme found with slug '${slug}'` };
  }
  return { scheme };
}

export async function handleSyncGovernmentSchemes() {
  const syncResult = await syncWithGovernmentOpenDataApi(activeCatalog);
  activeCatalog = syncResult.mergedSchemes;
  return {
    status: "synced",
    report: syncResult.result,
    totalSchemes: activeCatalog.length,
  };
}

export function handleEvaluateEligibility(body: {
  profile: ApplicantProfile;
  schemeSlug?: string;
}) {
  if (!body || !body.profile) {
    throw new Error("VALIDATION_ERROR: Missing 'profile' payload in request body.");
  }

  if (body.schemeSlug) {
    const scheme = activeCatalog.find((s) => s.slug === body.schemeSlug);
    if (!scheme) {
      throw new Error(`SCHEME_NOT_FOUND: Unknown scheme slug '${body.schemeSlug}'.`);
    }
    return {
      result: evaluateScheme(body.profile, scheme),
    };
  }

  const evaluations = evaluateAllSchemes(body.profile, activeCatalog);
  return {
    summary: {
      totalEvaluated: evaluations.length,
      matched: evaluations.filter((e) => e.status === "MATCHED").length,
      partialMatch: evaluations.filter((e) => e.status === "PARTIAL_MATCH").length,
      needsInformation: evaluations.filter((e) => e.status === "NEEDS_INFORMATION").length,
      notMatched: evaluations.filter((e) => e.status === "NOT_MATCHED").length,
    },
    evaluations,
  };
}

export function handleSimulateFinance(body: {
  principal: number;
  annualInterestRate: number;
  tenureYears: number;
  frequency?: RepaymentFrequency;
  moratoriumMonths?: number;
  moratoriumInterestCapitalized?: boolean;
  subsidyMechanism?: "upfront_principal_reduction" | "back_ended_credit" | "none";
  subsidyPercent?: number;
  annualHouseholdIncome?: number;
  benchmarkCommercialRate?: number;
}) {
  return calculateFinanceScenario({
    principal: Number(body.principal ?? 500000),
    annualInterestRate: Number(body.annualInterestRate ?? 6.0),
    tenureYears: Number(body.tenureYears ?? 5),
    repaymentFrequency: body.frequency ?? "MONTHLY",
    moratoriumMonths: Number(body.moratoriumMonths ?? 6),
    moratoriumInterestCapitalized: Boolean(body.moratoriumInterestCapitalized ?? false),
    subsidyMechanism: body.subsidyMechanism ?? "upfront_principal_reduction",
    subsidyPercent: Number(body.subsidyPercent ?? 25),
    annualHouseholdIncome: Number(body.annualHouseholdIncome ?? 240000),
    benchmarkCommercialRate: Number(body.benchmarkCommercialRate ?? 13.5),
  });
}

export function handleExtractVoiceTranscript(body: {
  transcript?: string;
  alternatives?: string[];
}) {
  const candidates =
    Array.isArray(body?.alternatives) && body.alternatives.length > 0
      ? body.alternatives
      : typeof body?.transcript === "string"
      ? [body.transcript]
      : [];

  if (candidates.length === 0) {
    throw new Error("VALIDATION_ERROR: 'transcript' string or 'alternatives' array is required.");
  }

  const fallbackResult = extractWithFallbacks(candidates);
  return {
    requiresMandatoryConfirmCard: true,
    extraction: fallbackResult.output,
    fallbackChain: {
      primaryEngine: fallbackResult.primaryEngine,
      secondaryEngine: fallbackResult.secondaryEngine,
      wisprMcpEndpoint: WISPR_FLOW_MCP_URL,
      usedWisprFallback: fallbackResult.usedWisprFallback,
      strategiesUsed: fallbackResult.strategiesUsed,
      inferredFields: fallbackResult.inferredFields,
      missingKeyFields: fallbackResult.missingKeyFields,
      filledKeyFieldCount: fallbackResult.filledKeyFieldCount,
      totalKeyFieldCount: fallbackResult.totalKeyFieldCount,
    },
  };
}

export async function handleWisprFlowMcpSync(body: {
  bearerToken?: string;
  fallbackTranscript?: string;
}) {
  return fetchFromWisprFlowMcp({
    bearerToken: body?.bearerToken || process.env.WISPR_FLOW_API_KEY,
    fallbackTranscript: body?.fallbackTranscript,
  });
}

export function handleLocatePartners(query: {
  lat?: number;
  lng?: number;
  state?: string;
  district?: string;
  schemeSlug?: string;
}) {
  let partners = [...PARTNERS_SEED];

  if (query.state && query.state !== "all") {
    partners = partners.filter((p) => p.state.toLowerCase() === query.state?.toLowerCase());
  }
  if (query.district && query.district !== "all") {
    partners = partners.filter((p) => p.district.toLowerCase() === query.district?.toLowerCase());
  }
  if (query.schemeSlug && query.schemeSlug !== "all") {
    partners = partners.filter((p) => p.schemeSlugs.includes(query.schemeSlug!));
  }

  if (typeof query.lat === "number" && !Number.isNaN(query.lat) && typeof query.lng === "number" && !Number.isNaN(query.lng)) {
    const sorted = sortPartnersByDistance(partners, { lat: query.lat, lng: query.lng });
    return {
      sortedByGps: true,
      count: sorted.length,
      partners: sorted,
    };
  }

  return {
    sortedByGps: false,
    count: partners.length,
    partners,
  };
}

export function handleGrantDpdpConsent(body: {
  ownerUid: string;
  purpose: "profile_storage" | "partner_referral";
  language?: string;
  policyVersion?: string;
}) {
  if (!body.ownerUid) {
    throw new Error("RLS_AUTH_REQUIRED: 'ownerUid' is required.");
  }
  const record: ApiConsentRecord = {
    id: `consent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ownerUid: body.ownerUid,
    purpose: body.purpose,
    policyVersion: body.policyVersion || "v3.2-DPDP-2026-11",
    language: body.language || "en",
    grantedAt: new Date().toISOString(),
    revokedAt: null,
  };

  const existing = memoryConsents.get(body.ownerUid) || [];
  existing.push(record);
  memoryConsents.set(body.ownerUid, existing);
  return { consent: record };
}

export function handleSaveConsentedProfile(body: {
  ownerUid: string;
  consentId: string;
  profile: Record<string, unknown>;
}) {
  if (!body.ownerUid) {
    throw new Error("RLS_AUTH_REQUIRED: 'ownerUid' is required.");
  }
  const userConsents = memoryConsents.get(body.ownerUid) || [];
  const activeConsent = userConsents.find(
    (c) =>
      c.id === body.consentId &&
      c.ownerUid === body.ownerUid &&
      c.purpose === "profile_storage" &&
      c.revokedAt === null
  );

  if (!activeConsent) {
    throw new Error(
      "RLS_CONSENT_REQUIRED: Active non-revoked 'profile_storage' consent is required before saving a citizen profile."
    );
  }

  // Sanitize sensitive fields (never persist raw Aadhaar or raw image buffers)
  const sanitized = { ...body.profile };
  delete sanitized.rawAadhaarNumber;
  delete sanitized.rawDocumentImage;
  if (
    typeof sanitized.idNumber === "string" &&
    /^\d{12}$/.test(sanitized.idNumber.replace(/\D/g, ""))
  ) {
    const digits = sanitized.idNumber.replace(/\D/g, "");
    sanitized.idNumber = `XXXX-XXXX-${digits.slice(-4)}`;
  }

  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const record: ApiProfileRecord = {
    id: `prof-${Date.now()}`,
    ownerUid: body.ownerUid,
    consentId: body.consentId,
    profile: sanitized,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };

  memoryProfiles.set(body.ownerUid, record);
  return { profileRecord: record };
}

export function handleEraseCitizenData(ownerUid: string) {
  if (!ownerUid) {
    throw new Error("RLS_AUTH_REQUIRED: 'ownerUid' is required.");
  }
  const now = new Date().toISOString();
  const consents = (memoryConsents.get(ownerUid) || []).map((c) => ({
    ...c,
    revokedAt: now,
  }));
  memoryConsents.set(ownerUid, consents);
  memoryProfiles.delete(ownerUid);
  memoryReferrals.delete(ownerUid);

  return {
    erased: true,
    ownerUid,
    revokedConsentsCount: consents.length,
    erasedAt: now,
  };
}
