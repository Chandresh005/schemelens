import type { ApplicantProfile } from "../engine/rules";
import { extractProfileFromUtterance, type VoiceExtractionOutput } from "./extract";
import { extractAllAmountsFromText } from "./numbers";

/**
 * Multi-strategy auto-fill fallback chain.
 *
 * When the primary cue-based extractor cannot fill the key profile fields, the
 * chain automatically tries the next alternative instead of giving up:
 *
 *   Strategy 1 — Cue parser on the best of all speech alternatives
 *   Strategy 2 — Merge fields found in the other speech alternatives
 *   Strategy 3 — Positional heuristic: assign unlabelled amounts / age in spoken order
 *   Strategy 4 — Guided question-by-question fill for anything still missing (UI)
 *
 * Inferred values are always flagged so the citizen reviews them in ConfirmCard.
 */

export type FallbackStrategy =
  | "cue-parser"
  | "alternative-merge"
  | "positional-heuristic"
  | "guided-questions";

export interface FallbackExtractionResult {
  output: VoiceExtractionOutput;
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
 * Runs the automatic part of the fallback chain (Strategies 1–3) over one or more
 * speech-recognition alternatives (best first) or a single typed sentence.
 */
export function extractWithFallbacks(
  alternatives: string[],
  provider: VoiceExtractionOutput["provider"] = "wispr-flow-local-engine"
): FallbackExtractionResult {
  const candidates = alternatives.map((t) => t.trim()).filter(Boolean);
  if (candidates.length === 0) candidates.push("");

  const strategiesUsed: FallbackStrategy[] = ["cue-parser"];
  const inferredFields: Array<keyof ApplicantProfile> = [];
  const notes: string[] = [];

  // Strategy 1: cue parser on every alternative, keep the richest result
  const parsed = candidates.map((c) => extractProfileFromUtterance(c, provider));
  parsed.sort((a, b) => countKeyFields(b.extractedFields) - countKeyFields(a.extractedFields));
  const best = parsed[0];
  const fields: Partial<ApplicantProfile> = { ...best.extractedFields };

  // Strategy 2: merge missing fields found in other alternatives
  if (getMissingKeyFields(fields).length > 0 && parsed.length > 1) {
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
      notes.push("Some values were recovered from an alternative speech recognition guess.");
    }
  }

  // Strategy 3: positional heuristic for unlabelled numbers
  if (getMissingKeyFields(fields).length > 0) {
    if (applyPositionalHeuristic(best.cleanedTranscript, fields, inferredFields, notes)) {
      strategiesUsed.push("positional-heuristic");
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
      extractedFields: fields,
      ambiguities,
      confidence,
    },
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
