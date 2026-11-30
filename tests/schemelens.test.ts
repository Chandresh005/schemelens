import { describe, it, expect, beforeEach } from "vitest";
import { evaluateScheme } from "../src/packages/engine/eligibility";
import { computeSuitabilityScore } from "../src/packages/engine/suitability";
import { calculateFinanceScenario } from "../src/packages/engine/finance";
import { calculateHaversineDistanceKm } from "../src/packages/engine/geo";
import { parseSpokenIndianNumber } from "../src/packages/voice/numbers";
import { cleanVoiceTranscript } from "../src/packages/voice/cleanup";
import { extractProfileFromUtterance } from "../src/packages/voice/extract";
import { evaluateScannedDocument } from "../src/packages/ocr/documentScanner";
import { SCHEME_VERSIONS_SEED, SAMPLE_PERSONAS } from "../src/data/seedData";
import {
  grantPurposeConsent,
  saveConsentedProfile,
  readOwnProfile,
  withdrawConsentAndDeleteMyData,
  resetLocalVaultForTests,
} from "../src/lib/supabaseAdapter";

describe("1. Gate 1: Rule Engine, Eligibility Gate & Zero Sensitive-Attribute Suitability", () => {
  const msyScheme = SCHEME_VERSIONS_SEED.find(
    (s) => s.slug === "mahila-samriddhi-yojana"
  )!;
  const pmegpScheme = SCHEME_VERSIONS_SEED.find(
    (s) => s.slug === "pmegp-credit-linked-subsidy"
  )!;

  it("returns MATCHED and a non-null suitability score when all hard and soft rules pass", () => {
    const sunita = SAMPLE_PERSONAS[0].profile;
    const res = evaluateScheme(sunita, msyScheme);
    expect(res.status).toBe("MATCHED");
    expect(res.score).not.toBeNull();
    expect(res.score!).toBeGreaterThanOrEqual(75);
    expect(res.failedHardRules).toHaveLength(0);
  });

  it("returns NOT_MATCHED and strictly score = null when any hard rule fails", () => {
    const highIncomeProfile = {
      ...SAMPLE_PERSONAS[0].profile,
      annualIncome: 450000, // Exceeds NSFDC ₹3,00,000 hard limit
    };
    const res = evaluateScheme(highIncomeProfile, msyScheme);
    expect(res.status).toBe("NOT_MATCHED");
    expect(res.score).toBeNull();
    expect(res.failedHardRules.length).toBeGreaterThan(0);
  });

  it("returns NEEDS_INFORMATION and score = null when a required hard field is missing (never red/NOT_MATCHED)", () => {
    const incompleteProfile = {
      ...SAMPLE_PERSONAS[0].profile,
      annualIncome: undefined,
    };
    const res = evaluateScheme(incompleteProfile, msyScheme);
    expect(res.status).toBe("NEEDS_INFORMATION");
    expect(res.score).toBeNull();
    expect(res.missingRequiredRules.length).toBeGreaterThan(0);
  });

  it("returns PARTIAL_MATCH when all hard rules pass but a soft rule fails", () => {
    const softFailProfile = {
      ...SAMPLE_PERSONAS[0].profile,
      existingBusiness: true, // Fails PMEGP soft new-project preference rule
    };
    const res = evaluateScheme(softFailProfile, pmegpScheme);
    expect(res.status).toBe("PARTIAL_MATCH");
    expect(res.score).not.toBeNull();
    expect(res.failedSoftRules.length).toBeGreaterThan(0);
  });

  it("never awards suitability points for sensitive attributes (caste, gender, category) and evaluates benefitTiers separately", () => {
    const baseProfile = {
      ...SAMPLE_PERSONAS[0].profile,
      category: "General" as const,
      gender: "Male" as const,
    };
    const scFemaleProfile = {
      ...SAMPLE_PERSONAS[0].profile,
      category: "SC" as const,
      gender: "Female" as const,
    };

    const scoreGeneralMale = computeSuitabilityScore(baseProfile, pmegpScheme);
    const scoreScFemale = computeSuitabilityScore(scFemaleProfile, pmegpScheme);

    // Identical non-sensitive profile inputs must produce identical suitability scores
    expect(scoreGeneralMale.normalizedScore).toBe(scoreScFemale.normalizedScore);

    // Sourced benefit tiers are evaluated separately
    const evalScFemale = evaluateScheme(scFemaleProfile, pmegpScheme);
    expect(
      evalScFemale.applicableBenefitTiers.some(
        (t) => t.id === "pmegp-special-rural-35"
      )
    ).toBe(true);
  });
});

describe("2. Gate 2: Finance Engine (Zero-Rate, Multi-Frequency, Subsidy & ₹1 Reconciliation)", () => {
  it("handles 0% interest rate without division by zero and reconciles principal within ₹1", () => {
    const res = calculateFinanceScenario({
      principal: 120000,
      annualInterestRate: 0,
      tenureYears: 3,
      repaymentFrequency: "MONTHLY",
      moratoriumMonths: 0,
      moratoriumInterestCapitalized: false,
      subsidyMechanism: "none",
      subsidyPercent: 0,
      annualHouseholdIncome: 180000,
      benchmarkCommercialRate: 14,
    });

    expect(res.totalInterest).toBe(0);
    expect(res.totalRepayment).toBe(120000);
    expect(res.principalReconciliationDelta).toBeLessThanOrEqual(1);
    expect(res.schedule[res.schedule.length - 1].closingBalance).toBe(0);
  });

  it("supports MONTHLY, QUARTERLY, HALF_YEARLY, and YEARLY frequencies with exact ₹1 principal reconciliation", () => {
    const frequencies = ["MONTHLY", "QUARTERLY", "HALF_YEARLY", "YEARLY"] as const;
    for (const freq of frequencies) {
      const res = calculateFinanceScenario({
        principal: 350000,
        annualInterestRate: 6,
        tenureYears: 5,
        repaymentFrequency: freq,
        moratoriumMonths: 6,
        moratoriumInterestCapitalized: true,
        subsidyMechanism: "upfront_principal_reduction",
        subsidyPercent: 10,
        annualHouseholdIncome: 240000,
        benchmarkCommercialRate: 13.5,
      });

      expect(res.principalReconciliationDelta).toBeLessThanOrEqual(1);
      expect(res.schedule[res.schedule.length - 1].closingBalance).toBe(0);
    }
  });

  it("differentiates upfront_principal_reduction vs back_ended_credit subsidy mechanisms", () => {
    const upfront = calculateFinanceScenario({
      principal: 500000,
      annualInterestRate: 9,
      tenureYears: 5,
      repaymentFrequency: "MONTHLY",
      moratoriumMonths: 0,
      moratoriumInterestCapitalized: false,
      subsidyMechanism: "upfront_principal_reduction",
      subsidyPercent: 35,
    });

    const backEnded = calculateFinanceScenario({
      principal: 500000,
      annualInterestRate: 9,
      tenureYears: 5,
      repaymentFrequency: "MONTHLY",
      moratoriumMonths: 0,
      moratoriumInterestCapitalized: false,
      subsidyMechanism: "back_ended_credit",
      subsidyPercent: 35,
    });

    expect(upfront.netAmortizedPrincipal).toBe(325000);
    expect(backEnded.netAmortizedPrincipal).toBe(500000);
    expect(backEnded.backEndedSubsidyCredit).toBe(175000);
    expect(upfront.periodicEMI).toBeLessThan(backEnded.periodicEMI);
  });
});

describe("3. Wispr Flow Bilingual Number Accumulator & 6-Token Self-Correction (30+ Cases)", () => {
  const numberCases: Array<{ input: string; expected: number }> = [
    { input: "1.8 lakh", expected: 180000 },
    { input: "2.5 lakh", expected: 250000 },
    { input: "1.25 lakh", expected: 125000 },
    { input: "0.5 lakh", expected: 50000 },
    { input: "1.5 crore", expected: 15000000 },
    { input: "2,50,000", expected: 250000 },
    { input: "1,80,000", expected: 180000 },
    { input: "12,00,000", expected: 1200000 },
    { input: "95,000", expected: 95000 },
    { input: "250,000", expected: 250000 },
    { input: "one lakh eighty thousand", expected: 180000 },
    { input: "two lakh fifty thousand", expected: 250000 },
    { input: "three lakh", expected: 300000 },
    { input: "five लाख", expected: 500000 },
    { input: "डेढ़ लाख", expected: 150000 },
    { input: "dedh lakh", expected: 150000 },
    { input: "ढाई लाख", expected: 250000 },
    { input: "dhai lakh", expected: 250000 },
    { input: "सवा लाख", expected: 125000 },
    { input: "sawa lakh", expected: 125000 },
    { input: "सवा दो लाख", expected: 225000 },
    { input: "एक लाख अस्सी हजार", expected: 180000 },
    { input: "दो लाख पचास हजार", expected: 250000 },
    { input: "तीन लाख", expected: 300000 },
    { input: "पचास हजार", expected: 50000 },
    { input: "पिचहत्तर हजार", expected: 75000 },
    { input: "चार लाख बीस हजार", expected: 420000 },
    { input: "सात लाख", expected: 700000 },
    { input: "दस लाख", expected: 1000000 },
    { input: "पंद्रह लाख", expected: 1500000 },
  ];

  it.each(numberCases)(
    "parses '$input' -> $expected",
    ({ input, expected }) => {
      const parsed = parseSpokenIndianNumber(input);
      expect(parsed.value).toBe(expected);
    }
  );

  it("rejects malformed comma grouping such as '12,34'", () => {
    const parsed = parseSpokenIndianNumber("12,34");
    expect(parsed.value).toBeNull();
    expect(parsed.ambiguous).toBe(true);
  });

  it("resolves 6-token bounded self-corrections ('income 3 lakh no wait 1.8 lakh' -> 180000)", () => {
    const extracted = extractProfileFromUtterance(
      "My age is 32 and annual income is 3 lakh no wait 1.8 lakh and loan needed is two lakh fifty thousand"
    );
    expect(extracted.extractedFields.age).toBe(32);
    expect(extracted.extractedFields.annualIncome).toBe(180000);
    expect(extracted.extractedFields.requestedLoan).toBe(250000);
  });

  it("resolves Hindi self-correction ('मेरी सालाना आय तीन लाख नहीं डेढ़ लाख है' -> 150000)", () => {
    const extracted = extractProfileFromUtterance(
      "मेरी उम्र 32 साल है, मेरी सालाना आय तीन लाख नहीं डेढ़ लाख है और मुझे ढाई लाख का लोन चाहिए"
    );
    expect(extracted.extractedFields.annualIncome).toBe(150000);
    expect(extracted.extractedFields.requestedLoan).toBe(250000);
  });

  it("preserves negative domain statements like 'no existing business' without deleting preceding tokens", () => {
    const cleaned = cleanVoiceTranscript(
      "My annual income is 1.8 lakh and I have no existing business in Pune"
    );
    expect(cleaned.cleanedTranscript.toLowerCase()).toContain("1.8 lakh");
    expect(cleaned.cleanedTranscript.toLowerCase()).toContain("no existing business");

    const extracted = extractProfileFromUtterance(
      "My annual income is 1.8 lakh and I have no existing business in Pune"
    );
    expect(extracted.extractedFields.annualIncome).toBe(180000);
    expect(extracted.extractedFields.existingBusiness).toBe(false);
  });
});

describe("4. On-Device Document Scanner & 5-Point Eligibility Checker", () => {
  it("runs document checks, extracts income, and guarantees rawImageDiscarded = true", () => {
    const audit = evaluateScannedDocument({
      docKind: "income_certificate",
      fileName: "Income_Cert.pdf",
      rawText:
        "REVENUE DEPARTMENT - MAHARASHTRA\nCert No: INC/2026/9921\nApplicant: Sunita Devi\nAnnual Family Income: Rs. 1,80,000\nIssued on: 2026-01-12\nAuthority: Tehsildar Pune",
      currentProfile: SAMPLE_PERSONAS[0].profile,
    });

    expect(audit.rawImageDiscarded).toBe(true);
    expect(audit.checks.length).toBeGreaterThanOrEqual(4);
    expect(audit.extractedFields.annualIncome).toBe(180000);
  });

  it("calculates Haversine distance accurately with R = 6371.0088 km", () => {
    const dist = calculateHaversineDistanceKm(
      18.5204,
      73.8567, // Pune
      19.0596,
      72.8295 // Mumbai Bandra
    );
    expect(dist).toBeGreaterThan(115);
    expect(dist).toBeLessThan(130);
  });
});

describe("5. RLS Ownership & Purpose-Specific Consent Adapter", () => {
  beforeEach(() => {
    resetLocalVaultForTests();
  });

  it("blocks profile write when active profile_storage consent is not granted", async () => {
    await expect(
      saveConsentedProfile(
        SAMPLE_PERSONAS[0].profile as Record<string, unknown>,
        "non-existent-consent-id"
      )
    ).rejects.toThrow(/RLS_CONSENT_REQUIRED/);
  });

  it("blocks owner_uid spoofing when a client attempts to write to another guest's UID", async () => {
    const consent = await grantPurposeConsent("profile_storage", "en");
    await expect(
      saveConsentedProfile(
        SAMPLE_PERSONAS[0].profile as Record<string, unknown>,
        consent.id,
        "00000000-0000-4000-8000-999999999999"
      )
    ).rejects.toThrow(/RLS_VIOLATION/);
  });

  it("strips forbidden sensitive keys (rawAadhaarNumber, rawDocumentImage) and deletes all records on 1-click withdrawal", async () => {
    const consent = await grantPurposeConsent("profile_storage", "en");
    const dirtyProfile = {
      ...SAMPLE_PERSONAS[0].profile,
      rawAadhaarNumber: "1234-5678-9012",
      rawDocumentImage: "data:image/png;base64,AAAA",
    } as Record<string, unknown>;

    const saved = await saveConsentedProfile(dirtyProfile, consent.id);
    expect(saved.profile).not.toHaveProperty("rawAadhaarNumber");
    expect(saved.profile).not.toHaveProperty("rawDocumentImage");

    const loaded = await readOwnProfile();
    expect(loaded).not.toBeNull();

    await withdrawConsentAndDeleteMyData();
    expect(await readOwnProfile()).toBeNull();
  });
});

describe("6. Backend REST API Controllers (backend/routes/api.ts)", () => {
  it("serves health check, scheme listing, 3-Gate eligibility, finance simulation, and DPDP consent vault", async () => {
    const {
      handleHealthCheck,
      handleListSchemes,
      handleEvaluateEligibility,
      handleSimulateFinance,
      handleGrantDpdpConsent,
      handleSaveConsentedProfile,
      handleEraseCitizenData,
    } = await import("../backend/routes/api");

    const health = handleHealthCheck();
    expect(health.status).toBe("ok");
    expect(health.catalogCount).toBeGreaterThanOrEqual(39);

    const listed = handleListSchemes({ search: "PMEGP" });
    expect(listed.count).toBeGreaterThanOrEqual(1);

    const evaluated = handleEvaluateEligibility({ profile: SAMPLE_PERSONAS[0].profile });
    expect(evaluated.summary?.totalEvaluated).toBeGreaterThanOrEqual(39);

    const sim = handleSimulateFinance({
      principal: 500000,
      annualInterestRate: 5.0,
      tenureYears: 5,
      frequency: "MONTHLY",
    });
    expect(sim.principalReconciliationDelta).toBeLessThanOrEqual(1);

    const consentRes = handleGrantDpdpConsent({
      ownerUid: "citizen-001",
      purpose: "profile_storage",
    });
    const profileRes = handleSaveConsentedProfile({
      ownerUid: "citizen-001",
      consentId: consentRes.consent.id,
      profile: { fullName: "Sunita Devi", idNumber: "123456789012" },
    });
    expect(profileRes.profileRecord.profile.idNumber).toBe("XXXX-XXXX-9012");

    const erased = handleEraseCitizenData("citizen-001");
    expect(erased.erased).toBe(true);
  });

  it("recovers missing fields via the multi-strategy auto-fill fallback chain (1st: Alternative Auto-Fill -> 2nd: Wispr Flow Fallback)", async () => {
    const { extractWithFallbacks } = await import("../src/packages/voice/fallbackChain");

    // 1. 1st Engine (Alternative Auto-Fill): unlabelled numbers ('32, Mumbai, 1.8 lakh, 2.5 lakh, 2 lakh')
    const positional = extractWithFallbacks([
      "Sunita Devi, 32, Mumbai Maharashtra, 1.8 lakh, 2.5 lakh, 2 lakh handicraft",
    ]);
    expect(positional.primaryEngine).toBe("smart-alternative-primary");
    expect(positional.secondaryEngine).toBe("wispr-flow-fallback");
    expect(positional.strategiesUsed[0]).toBe("alternative-primary");
    expect(positional.strategiesUsed).toContain("positional-heuristic");
    expect(positional.output.extractedFields.age).toBe(32);
    expect(positional.output.extractedFields.annualIncome).toBe(180000);
    expect(positional.output.extractedFields.projectCost).toBe(250000);
    expect(positional.output.extractedFields.requestedLoan).toBe(200000);
    expect(positional.inferredFields).toContain("annualIncome");

    // 2. 2nd Engine (Wispr Flow Fallback): cue-labeled & self-corrected utterance triggers 2nd engine fallback
    const merged = extractWithFallbacks([
      "My age is 29 from Pune Maharashtra annual income is 1.5 lakh for manufacturing",
      "My age is 29 from Pune Maharashtra annual income is 1.5 lakh and required loan 3 lakh for manufacturing",
    ]);
    expect(merged.usedWisprFallback).toBe(true);
    expect(merged.strategiesUsed).toContain("wispr-flow-fallback");
    expect(merged.output.extractedFields.annualIncome).toBe(150000);
    expect(merged.output.extractedFields.requestedLoan).toBe(300000);

    // 3. 2nd Engine Wispr Flow MCP Connector (https://api.wisprflow.ai/connect/mcp)
    const { fetchFromWisprFlowMcp, WISPR_FLOW_MCP_URL } = await import(
      "../src/packages/voice/wisprMcpClient"
    );
    expect(WISPR_FLOW_MCP_URL).toBe("https://api.wisprflow.ai/connect/mcp");
    const mcpSync = await fetchFromWisprFlowMcp({
      fallbackTranscript:
        "My name is Sunita Devi, age 32, from Delhi no sorry Mumbai Maharashtra, annual income is 3 lakh no wait 1.8 lakh and loan डेढ़ लाख for handicraft.",
    });
    expect(mcpSync.endpoint).toBe("https://api.wisprflow.ai/connect/mcp");
    expect(mcpSync.fallbackResult.output.extractedFields.annualIncome).toBe(180000);
    expect(mcpSync.fallbackResult.output.extractedFields.requestedLoan).toBe(150000);
  });
});
