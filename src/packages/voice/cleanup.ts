export interface VoiceCleanupOutput {
  rawTranscript: string;
  cleanedTranscript: string;
  corrections: string[];
}

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|hmm+|you know|matlab|यानी)\b/gi;

const PIVOT_PATTERNS = [
  "no wait",
  "no sorry",
  "sorry",
  "actually",
  "i mean",
  "correction",
  "wait",
  "मतलब",
  "अरे नहीं",
  "अरे",
  "नहीं",
];

/**
 * SchemeLens v3.2 Voice Disfluency & 6-Token Bounded Self-Correction Cleaner (TRD §9)
 * - Removes filler disfluencies ('um', 'uh', 'er', 'matlab').
 * - Applies self-correction pivot ('no wait', 'sorry', 'actually', 'मतलब', 'अरे', 'नहीं')
 *   ONLY when a same-type replacement candidate appears within 6 tokens after the pivot,
 *   and never corrupts negative phrases like 'no children' or 'no existing business'.
 */
export function cleanVoiceTranscript(rawTranscript: string): VoiceCleanupOutput {
  const corrections: string[] = [];
  let working = rawTranscript.trim();

  // 1. Strip standalone filler words
  const fillersFound = working.match(FILLER_REGEX);
  if (fillersFound && fillersFound.length > 0) {
    working = working.replace(FILLER_REGEX, " ").replace(/\s{2,}/g, " ").trim();
    corrections.push(`Removed filler disfluencies (${[...new Set(fillersFound)].join(", ")})`);
  }

  // 2. Bounded 6-token numeric self-correction:
  // e.g., "income 3 lakh no wait 1.8 lakh" or "2.5 lakh sorry 1.8 lakh" or "तीन लाख नहीं डेढ़ लाख"
  const numWordPart =
    "(?:\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|hazaar|lakh|lakhs|lac|crore|डेढ़|डेढ|ढाई|सवा|साढ़े|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|बीस|तीस|चालीस|पचास|साठ|सत्तर|पिचहत्तर|अस्सी|नब्बे|सौ|हज़ार|हजार|लाख|करोड़)";
  const numericSpan = `${numWordPart}(?:\\s+${numWordPart}){0,3}`;
  const pivotSpan =
    "(?:no\\s+wait|no\\s+sorry|sorry|actually|i\\s+mean|correction|wait|मतलब|अरे\\s+नहीं|नहीं)";
  const numericPivotRegex = new RegExp(
    `(${numericSpan})\\s+${pivotSpan}\\s+(${numericSpan})`,
    "giu"
  );

  working = working.replace(numericPivotRegex, (_match, oldVal, newVal) => {
    corrections.push(`Self-correction applied: '${oldVal.trim()}' → '${newVal.trim()}'`);
    return newVal.trim();
  });

  // 3. Bounded 6-token location/city self-correction:
  // e.g., "from Delhi no sorry Mumbai" or "Delhi actually Pune"
  const KNOWN_PLACES =
    "Delhi|New Delhi|Mumbai|Pune|Chennai|Coimbatore|Madurai|Bangalore|Bengaluru|Hyderabad|Lucknow|Jaipur|Bhopal|Kolkata|Vijayawada|Maharashtra|Tamil Nadu|Karnataka|Uttar Pradesh|Rajasthan|Madhya Pradesh|Telangana|Andhra Pradesh|West Bengal|Punjab";
  const placePivotRegex = new RegExp(
    `\\b(${KNOWN_PLACES})\\b\\s*,?\\s*(?:no\\s+wait|no\\s+sorry|sorry|actually|i\\s+mean|correction)\\s+\\b(${KNOWN_PLACES})\\b`,
    "gi"
  );

  working = working.replace(placePivotRegex, (_match, oldPlace, newPlace) => {
    corrections.push(`Location self-correction applied: '${oldPlace}' → '${newPlace}'`);
    return newPlace;
  });

  return {
    rawTranscript,
    cleanedTranscript: working.replace(/\s{2,}/g, " ").trim(),
    corrections,
  };
}
