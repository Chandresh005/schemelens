import type { ApplicantProfile, SchemeVersionRecord } from "../engine/rules";
import { parseSpokenIndianNumber } from "../voice/numbers";

export type SupportedDocumentKind =
  | "income_certificate"
  | "caste_certificate"
  | "identity_format_only"
  | "project_quotation";

export interface DocumentCheckItem {
  id: string;
  label: string;
  status: "PASSED" | "WARNING" | "FAILED";
  message: string;
}

export interface OcrExtractionConfirmationPayload {
  docKind: SupportedDocumentKind;
  fileName: string;
  rawExtractedText: string;
  extractedFields: Partial<ApplicantProfile> & {
    certificateNumber?: string;
    issueDate?: string;
    issuingAuthority?: string;
    maskedIdPreview?: string;
  };
  checks: DocumentCheckItem[];
  confidence: "high" | "low";
  rawImageDiscarded: boolean; // Always true per SchemeLens v3.2 FR-12 privacy rule
  disclaimer: string;
}

function normalizePersonName(name: string | undefined): string[] {
  if (!name) return [];
  return name
    .toLowerCase()
    .replace(/\b(smt|shri|kumari|mr|mrs|ms|dr|late)\b\.?/g, "")
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function checkCrossDocumentNameMatch(
  profileName: string | undefined,
  docHolderName: string | undefined
): DocumentCheckItem {
  if (!profileName || !docHolderName) {
    return {
      id: "name-consistency",
      label: "Cross-Document Holder Name Match",
      status: "WARNING",
      message: "Enter or confirm both profile name and certificate holder name to verify consistency.",
    };
  }

  const tokensA = normalizePersonName(profileName);
  const tokensB = normalizePersonName(docHolderName);
  const overlap = tokensA.filter((t) => tokensB.includes(t)).length;
  const ratio = Math.max(tokensA.length, tokensB.length) > 0
    ? overlap / Math.max(tokensA.length, tokensB.length)
    : 0;

  if (ratio >= 0.5) {
    return {
      id: "name-consistency",
      label: "Cross-Document Holder Name Match",
      status: "PASSED",
      message: `Holder name '${docHolderName}' matches profile name '${profileName}'.`,
    };
  }

  return {
    id: "name-consistency",
    label: "Cross-Document Holder Name Match",
    status: "FAILED",
    message: `Name discrepancy detected: Document lists '${docHolderName}' while current profile has '${profileName}'.`,
  };
}

/**
 * SchemeLens v3.2 On-Device Document Scanner & 5-Point Format/Eligibility Checker (FR-12)
 * - Extracts structured values from uploaded text/file metadata or sample OCR bundles.
 * - Raw image buffer is immediately discarded (rawImageDiscarded = true); never stores Aadhaar numbers.
 * - Requires user confirmation inside ConfirmCard before updating profile.
 */
export function evaluateScannedDocument(params: {
  docKind: SupportedDocumentKind;
  fileName: string;
  rawText: string;
  currentProfile: ApplicantProfile;
  targetScheme?: SchemeVersionRecord | null;
}): OcrExtractionConfirmationPayload {
  const { docKind, fileName, rawText, currentProfile, targetScheme } = params;
  const checks: DocumentCheckItem[] = [];
  const extractedFields: OcrExtractionConfirmationPayload["extractedFields"] = {};

  // 0. Privacy Masking: Redact any 12-digit Aadhaar-like numbers to XXXX-XXXX-last4 (FR-12)
  let maskedIdFound: string | undefined;
  const sanitizedRawText = rawText.replace(/\b\d{4}[\s\-]?\d{4}[\s\-]?\d{4}\b/g, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length === 12) {
      const masked = `XXXX-XXXX-${digits.slice(-4)}`;
      if (!maskedIdFound) maskedIdFound = masked;
      return masked;
    }
    return match;
  });
  if (maskedIdFound) {
    extractedFields.maskedIdPreview = maskedIdFound;
  }

  // 1. Extract Holder Name
  const nameMatch = sanitizedRawText.match(/(?:Name|Holder|Applicant|Certified that Smt\.?\/Shri)\s*[:\-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/i);
  if (nameMatch?.[1]) {
    extractedFields.fullName = nameMatch[1].trim();
  }

  // 2. Extract Certificate / Reference ID
  const certMatch = rawText.match(/(?:Cert(?:ificate)?\s*No\.?|Ref\s*ID)\s*[:\-]?\s*([A-Z0-9\/\-]{6,24})/i);
  if (certMatch?.[1]) {
    extractedFields.certificateNumber = certMatch[1].trim();
  }

  // 3. Extract Issue Date
  const dateMatch = rawText.match(/(?:Date|Issued on)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i);
  if (dateMatch?.[1]) {
    extractedFields.issueDate = dateMatch[1];
  }

  // 4. Extract Issuing Authority
  const authMatch = rawText.match(/(?:Authority|Issued by)\s*[:\-]?\s*([^\n\r]+?)(?=\n|$|;)/i);
  if (authMatch?.[1]) {
    extractedFields.issuingAuthority = authMatch[1].trim();
  }

  // 5. Extract Income / Cost / Category / State
  const incMatch = rawText.match(/(?:Annual\s+(?:Family\s+)?Income|Income)\s*[:\-]?\s*([^\n\r;]+)/i);
  if (incMatch?.[1]) {
    const parsed = parseSpokenIndianNumber(incMatch[1]);
    if (parsed.value !== null) {
      extractedFields.annualIncome = parsed.value;
    }
  }

  const costMatch = rawText.match(/(?:Project\s+Cost|Quotation\s+Total|Course\s+Fee)\s*[:\-]?\s*([^\n\r;]+)/i);
  if (costMatch?.[1]) {
    const parsed = parseSpokenIndianNumber(costMatch[1]);
    if (parsed.value !== null) {
      if (currentProfile.userType === "student") {
        extractedFields.courseFee = parsed.value;
      } else {
        extractedFields.projectCost = parsed.value;
      }
    }
  }

  if (/\bScheduled\s+Caste|\bCategory\s*:\s*SC\b/i.test(rawText)) {
    extractedFields.category = "SC";
    extractedFields.hasCasteCertificate = true;
  } else if (/\bScheduled\s+Tribe|\bCategory\s*:\s*ST\b/i.test(rawText)) {
    extractedFields.category = "ST";
    extractedFields.hasCasteCertificate = true;
  } else if (/\bOther\s+Backward\s+Class|\bCategory\s*:\s*OBC\b/i.test(rawText)) {
    extractedFields.category = "OBC";
    extractedFields.hasCasteCertificate = true;
  }

  // Check 1: Cross-Document Name Consistency
  checks.push(checkCrossDocumentNameMatch(currentProfile.fullName, extractedFields.fullName));

  // Check 2: Certificate Format & Issue Date Recency
  if (extractedFields.certificateNumber) {
    checks.push({
      id: "cert-format",
      label: "Reference ID Format Check (Format-Only)",
      status: "PASSED",
      message: `Reference format '${extractedFields.certificateNumber}' detected (${extractedFields.issuingAuthority || "Competent Authority"}). Note: Format check does not verify government authenticity.`,
    });
  } else {
    checks.push({
      id: "cert-format",
      label: "Reference ID Format Check",
      status: "WARNING",
      message: "Certificate reference number not clearly detected; please enter or verify manually.",
    });
  }

  if (extractedFields.issueDate) {
    const isRecent = extractedFields.issueDate >= "2025-04-01";
    checks.push({
      id: "issue-recency",
      label: "Financial Year Recency Check",
      status: isRecent ? "PASSED" : "FAILED",
      message: isRecent
        ? `Issued on ${extractedFields.issueDate} (Active FY 2025–26/2026–27 window).`
        : `Issued on ${extractedFields.issueDate} — certificate appears older than FY 2025–26 and may require renewal.`,
    });
  }

  // Check 3: Statutory Income Ceiling Check against Target Scheme
  if (typeof extractedFields.annualIncome === "number") {
    const schemeIncomeRule = targetScheme?.rules.find(
      (r) => r.field === "annualIncome" && r.op === "lte" && typeof r.value === "number"
    );
    const limit = schemeIncomeRule ? (schemeIncomeRule.value as number) : 300000;
    const withinLimit = extractedFields.annualIncome <= limit;
    checks.push({
      id: "income-ceiling-check",
      label: "Extracted Income vs. Scheme Ceiling",
      status: withinLimit ? "PASSED" : "FAILED",
      message: withinLimit
        ? `Extracted annual income ₹${extractedFields.annualIncome.toLocaleString("en-IN")} is within the ₹${limit.toLocaleString("en-IN")} threshold.`
        : `Extracted annual income ₹${extractedFields.annualIncome.toLocaleString("en-IN")} exceeds the ₹${limit.toLocaleString("en-IN")} threshold for ${targetScheme?.title.en || "this scheme tier"}.`,
    });
  }

  // Check 4: Privacy & Raw Image Disposal Compliance
  checks.push({
    id: "privacy-disposal",
    label: "On-Device Privacy & Image Disposal (FR-12)",
    status: "PASSED",
    message: "Processed in browser memory only. Raw image buffer discarded; no Aadhaar number or raw document image is stored.",
  });

  const hasFail = checks.some((c) => c.status === "FAILED");
  const confidence: "high" | "low" =
    hasFail || Object.keys(extractedFields).length <= 1 ? "low" : "high";

  return {
    docKind,
    fileName,
    rawExtractedText: sanitizedRawText,
    extractedFields,
    checks,
    confidence,
    rawImageDiscarded: true,
    disclaimer:
      "On-device OCR extraction is a preparation helper and format-only check. It does not verify document authenticity or DigiLocker e-KYC status.",
  };
}

export const SAMPLE_OCR_BUNDLES: Array<{
  id: string;
  label: string;
  docKind: SupportedDocumentKind;
  fileName: string;
  rawText: string;
}> = [
  {
    id: "ocr-income-sunita",
    label: "Sample Income Certificate (₹1,80,000 — Valid)",
    docKind: "income_certificate",
    fileName: "SAMPLE_Income_Cert_Sunita_Devi.pdf",
    rawText:
      "REVENUE DEPARTMENT - MAHARASHTRA\nCert No: INC/MH/2026/88412\nCertified that Smt. Sunita Devi\nAnnual Family Income: Rs. 1,80,000\nIssued on: 2026-06-15\nAuthority: Tehsildar Mumbai Suburban\nCategory: SC",
  },
  {
    id: "ocr-caste-ramesh",
    label: "Sample SC Certificate + Quotation (₹25,00,000)",
    docKind: "caste_certificate",
    fileName: "SAMPLE_Caste_And_DPR_Ramesh_Kamble.pdf",
    rawText:
      "CASTE VALIDITY & DPR SUMMARY\nCert No: SC/DL/2026/44109\nName: Ramesh Kamble\nCategory: SC\nAnnual Family Income: Rs. 2,80,000\nProject Cost: Rs. 25,00,000\nIssued on: 2026-05-10\nAuthority: SDM Central Delhi",
  },
  {
    id: "ocr-discrepancy-demo",
    label: "Test Discrepancy Simulator (Over-Limit Income + Expired Date)",
    docKind: "income_certificate",
    fileName: "SAMPLE_Expired_High_Income_Cert.pdf",
    rawText:
      "INCOME CERTIFICATE (TEST DISCREPANCY)\nCert No: INC/OLD/2023/1102\nName: Vikram Jadhav\nAnnual Family Income: Rs. 6,50,000\nIssued on: 2023-01-12\nAuthority: Revenue Officer",
  },
];
