import type { ApplicantProfile } from "../engine/rules";
import { extractProfileFromUtterance, type VoiceExtractionOutput } from "./extract";
import { extractAllAmountsFromText } from "./numbers";

/**
 * Multi-strategy auto-fill fallback chain (Alternative First -> Wispr Flow Second).
 *
 * Priority Order:
 *   1st (Primary) — Smart Alternative Auto-Fill (`alternative-merge` + `positional-heuristic` + `guided-questions`)
 *   2nd (Fallback) — Wispr Flow Engine (`wispr-flow-fallback` cue-parser & 6-token self-correction)
 *
 * Inferred values are always flagged so the citizen reviews them in ConfirmCard.
 */

export type FallbackStrategy =
  | "alternative-primary"
  | "alternative-merge"
  | "positional-heuristic"
  | "wispr-flow-fallback"
  | "cue-parser"
  | "guided-questions";

export interface FallbackExtractionResult {
  output: VoiceExtractionOutput;
  primaryEngine: "smart-alternative-primary";
  secondaryEngine: "wispr-flow-fallback";
  usedWisprFallback: boolean;
  strategiesUsed: FallbackStrategy[];
  missingKeyFields: Array<keyof ApplicantProfile>;
  inferredFields: Array<keyof ApplicantProfile>;
  filledKeyFieldCount: number;
  totalKeyFieldCount: number;
}

const ENTREPRENEUR_KEY_FIELDS: Array<keyof ApplicantProfile> = [
  "age",
  "state",
  "annualIncome",
  "requestedLoan",
  "projectCost",
  "businessSector",
];

const STUDENT_KEY_FIELDS: Array<keyof ApplicantProfile> = [
  "age",
  "state",
  "annualIncome",
  "requestedLoan",
  "courseFee",
];

export function getKeyFields(fields: Partial<ApplicantProfile>): Array<keyof ApplicantProfile> {
  return fields.userType === "student" ? STUDENT_KEY_FIELDS : ENTREPRENEUR_KEY_FIELDS;
}

function isFilled(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

export function countKeyFields(fields: Partial<ApplicantProfile>): number {
  return getKeyFields(fields).filter((k) => isFilled(fields[k])).length;
}

export function getMissingKeyFields(fields: Partial<ApplicantProfile>): Array<keyof ApplicantProfile> {
  return getKeyFields(fields).filter((k) => !isFilled(fields[k]));
}

/** Strategy 3: assign unlabelled spoken amounts and a bare age number in order. */
function applyPositionalHeuristic(
  cleanedTranscript: string,
  fields: Partial<ApplicantProfile>,
  inferred: Array<keyof ApplicantProfile>,
  notes: string[]
): boolean {
  let changed = false;
  const lower = cleanedTranscript.toLowerCase();

  // Age: a standalone 2-digit number 18–70 not followed by a money unit
  if (!isFilled(fields.age)) {
    const ageCandidate = lower.match(
      /(?:^|[\s,])(1[89]|[2-6]\d|70)(?![\d.]|\s*(?:lakh|lac|crore|thousand|hazaar|हज़ार|हजार|लाख|करोड़|k\b|%))/
    );
    if (ageCandidate) {
      fields.age = Number(ageCandidate[1]);
      inferred.push("age");
      notes.push(`Age ${fields.age} inferred from an unlabelled number — please confirm.`);
      changed = true;
    }
  }

  const alreadyUsed = new Set(
    [fields.annualIncome, fields.requestedLoan, fields.projectCost, fields.courseFee].filter(
      (v): v is number => typeof v === "number"
    )
  );
  const amounts = extractAllAmountsFromText(cleanedTranscript)
    .map((a) => a.value)
    .filter((v) => v >= 1000 && !alreadyUsed.has(v));

  if (amounts.length === 0) return changed;

  const order: Array<keyof ApplicantProfile> =
    fields.userType === "student"
      ? ["annualIncome", "courseFee", "requestedLoan"]
      : ["annualIncome", "projectCost", "requestedLoan"];

  const labels: Record<string, string> = {
    annualIncome: "annual income",
    requestedLoan: "loan amount",
    projectCost: "project cost",
    courseFee: "course fee",
  };

  for (const field of order) {
    if (amounts.length === 0) break;
    if (isFilled(fields[field])) continue;
    const value = amounts.shift()!;
    (fields as Record<string, unknown>)[field] = value;
    inferred.push(field);
    notes.push(
      `₹${value.toLocaleString("en-IN")} assigned to ${labels[field]} by spoken order (no label heard) — please confirm.`
    );
    changed = true;
  }

  // If a loan was inferred but project cost is still empty, mirror it as a starting point
  if (
    fields.userType !== "student" &&
    isFilled(fields.requestedLoan) &&
    !isFilled(fields.projectCost)
  ) {
    fields.projectCost = fields.requestedLoan;
    inferred.push("projectCost");
    notes.push("Project cost defaulted to the loan amount — please adjust if different.");
    changed = true;
  }

  return changed;
}

/**
 * Runs the auto-fill chain with the Alternative Auto-Fill Engine FIRST,
 * and falls back to the Wispr Flow Engine SECOND when fields are missing,
 * self-corrected, or cue-labeled.
 */
export function extractWithFallbacks(
  alternatives: string[],
  provider: VoiceExtractionOutput["provider"] = "smart-alternative-primary"
): FallbackExtractionResult {
  const candidates = alternatives.map((t) => t.trim()).filter(Boolean);
  if (candidates.length === 0) candidates.push("");

  const strategiesUsed: FallbackStrategy[] = ["alternative-primary"];
  const inferredFields: Array<keyof ApplicantProfile> = [];
  const notes: string[] = [];

  // 1st Engine (Primary): Smart Alternative Auto-Fill (Positional & Multi-Alternative Recovery)
  const parsed = candidates.map((c) => extractProfileFromUtterance(c, provider));
  parsed.sort((a, b) => countKeyFields(b.extractedFields) - countKeyFields(a.extractedFields));
  const best = parsed[0];
  const fields: Partial<ApplicantProfile> = {};

  // Try positional heuristic & multi-alternative merge FIRST
  const positionalDraft: Partial<ApplicantProfile> = {
    userType: best.extractedFields.userType || "entrepreneur",
    fullName: best.extractedFields.fullName,
    state: best.extractedFields.state,
    district: best.extractedFields.district,
    category: best.extractedFields.category,
    gender: best.extractedFields.gender,
    businessSector: best.extractedFields.businessSector,
    courseType: best.extractedFields.courseType,
  };
  for (const [k, v] of Object.entries(positionalDraft)) {
    if (isFilled(v)) {
      (fields as Record<string, unknown>)[k] = v;
    }
  }

  // Merge across speech alternatives first
  if (parsed.length > 1) {
    let merged = false;
    for (const alt of parsed.slice(1)) {
      for (const [key, value] of Object.entries(alt.extractedFields)) {
        const k = key as keyof ApplicantProfile;
        if (!isFilled(fields[k]) && isFilled(value)) {
          (fields as Record<string, unknown>)[k] = value;
          inferredFields.push(k);
          merged = true;
        }
      }
    }
    if (merged) {
      strategiesUsed.push("alternative-merge");
      notes.push("Recovered fields across multiple speech alternatives (1st Engine).");
    }
  }

  // Run positional heuristic for unlabelled numbers
  const hasExplicitCues =
    isFilled(best.extractedFields.annualIncome) ||
    isFilled(best.extractedFields.requestedLoan) ||
    isFilled(best.extractedFields.projectCost) ||
    isFilled(best.extractedFields.courseFee) ||
    best.corrections.length > 0;

  if (!hasExplicitCues) {
    if (applyPositionalHeuristic(best.cleanedTranscript, fields, inferredFields, notes)) {
      strategiesUsed.push("positional-heuristic");
    }
  }

  // 2nd Engine (Secondary Fallback): Wispr Flow Cue & 6-Token Self-Correction Engine
  // Triggered whenever 1st engine leaves missing key fields or when cue/self-corrections are present
  let usedWisprFallback = false;
  if (getMissingKeyFields(fields).length > 0 || hasExplicitCues) {
    usedWisprFallback = true;
    strategiesUsed.push("wispr-flow-fallback", "cue-parser");
    for (const [key, value] of Object.entries(best.extractedFields)) {
      const k = key as keyof ApplicantProfile;
      if (isFilled(value)) {
        (fields as Record<string, unknown>)[k] = value;
      }
    }
    // If any numeric field is still missing after Wispr cue pass, run positional heuristic for remaining numbers
    if (getMissingKeyFields(fields).length > 0) {
      if (applyPositionalHeuristic(best.cleanedTranscript, fields, inferredFields, notes)) {
        if (!strategiesUsed.includes("positional-heuristic")) {
          strategiesUsed.push("positional-heuristic");
        }
      }
    }
  }

  const missingKeyFields = getMissingKeyFields(fields);
  const ambiguities = [...best.ambiguities, ...notes];
  const confidence: "high" | "low" =
    inferredFields.length > 0 || ambiguities.length > 0 || missingKeyFields.length > 0
      ? "low"
      : best.confidence;

  return {
    output: {
      ...best,
      provider:
        provider === "sample-voice-preset"
          ? "sample-voice-preset"
          : usedWisprFallback
          ? "wispr-flow-fallback"
          : "smart-alternative-primary",
      extractedFields: fields,
      ambiguities,
      confidence,
    },
    primaryEngine: "smart-alternative-primary",
    secondaryEngine: "wispr-flow-fallback",
    usedWisprFallback,
    strategiesUsed,
    missingKeyFields,
    inferredFields: [...new Set(inferredFields)],
    filledKeyFieldCount: getKeyFields(fields).length - missingKeyFields.length,
    totalKeyFieldCount: getKeyFields(fields).length,
  };
}

/** Questions used by Strategy 4 (guided fill) for each missing key field. */
export const GUIDED_QUESTIONS: Record<
  string,
  { en: string; hi: string; mode: "number" | "text" | "state" | "sector"; example: string }
> = {
  age: { en: "What is your age?", hi: "आपकी उम्र क्या है?", mode: "number", example: "32" },
  state: { en: "Which state do you live in?", hi: "आप किस राज्य में रहते हैं?", mode: "state", example: "Maharashtra" },
  annualIncome: {
    en: "What is your annual family income?",
    hi: "आपकी सालाना पारिवारिक आय कितनी है?",
    mode: "number",
    example: "1.8 lakh / डेढ़ लाख",
  },
  requestedLoan: {
    en: "How much loan do you need?",
    hi: "आपको कितना लोन चाहिए?",
    mode: "number",
    example: "2 lakh",
  },
  projectCost: {
    en: "What is the total project cost?",
    hi: "प्रोजेक्ट की कुल लागत कितनी है?",
    mode: "number",
    example: "2.5 lakh",
  },
  courseFee: {
    en: "What is the total course fee?",
    hi: "कोर्स की कुल फीस कितनी है?",
    mode: "number",
    example: "4 lakh",
  },
  businessSector: {
    en: "What type of business is it?",
    hi: "आपका व्यवसाय किस प्रकार का है?",
    mode: "sector",
    example: "Handicraft / Trading / Services",
  },
};
