const ENGLISH_NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  a: 1,
  an: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const HINDI_NUMBER_WORDS: Record<string, number> = {
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  पंद्रह: 15,
  पन्द्रह: 15,
  बीस: 20,
  पच्चीस: 25,
  तीस: 30,
  चालीस: 40,
  पचास: 50,
  साठ: 60,
  सत्तर: 70,
  पिचहत्तर: 75,
  पचहत्तर: 75,
  अस्सी: 80,
  नब्बे: 90,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
  panch: 5,
  chhah: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  barah: 12,
  pandrah: 15,
  bees: 20,
  pachees: 25,
  tees: 30,
  chaalees: 40,
  pachaas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
};

const FRACTIONAL_MULTIPLIERS: Record<string, number> = {
  सवा: 1.25,
  sawa: 1.25,
  sava: 1.25,
  डेढ़: 1.5,
  डेढ: 1.5,
  dedh: 1.5,
  ढाई: 2.5,
  dhai: 2.5,
  साढ़े: 0.5, // additive +0.5 when followed by a number
  sadhe: 0.5,
};

const UNIT_MULTIPLIERS: Record<string, number> = {
  hundred: 100,
  सौ: 100,
  sau: 100,
  thousand: 1000,
  thousands: 1000,
  hazaar: 1000,
  hazar: 1000,
  हज़ार: 1000,
  हजार: 1000,
  k: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  lacs: 100000,
  लाख: 100000,
  crore: 10000000,
  crores: 10000000,
  cr: 10000000,
  करोड़: 10000000,
  करोड: 10000000,
};

export interface ParsedAmountCandidate {
  value: number;
  rawSpan: string;
  startIndex: number;
  endIndex: number;
}

/**
 * SchemeLens v3.2 Bilingual Hindi/English Accumulator Number Parser (TRD §9)
 * Handles:
 * - Digits with Indian/Western commas ('2,50,000' -> 250000, '1,80,000' -> 180000)
 * - Decimal lakh/crore/thousand ('1.8 lakh' -> 180000, '2.5 crore' -> 25000000)
 * - Compound English number words ('one lakh eighty thousand' -> 180000, 'two lakh fifty thousand' -> 250000)
 * - Hindi number words & fractional multipliers ('डेढ़ लाख' -> 150000, 'ढाई लाख' -> 250000, 'सवा लाख' -> 125000)
 * - Rejects malformed comma grouping like '12,34' when strict validation is requested
 */
export function parseSpokenIndianNumber(text: string): {
  value: number | null;
  ambiguous: boolean;
  candidates: number[];
  error?: string;
} {
  const cleaned = text.trim();
  if (!cleaned) return { value: null, ambiguous: false, candidates: [] };

  // Check for malformed comma grouping (e.g. "12,34" where trailing group after comma has != 3 digits)
  const commaTokenMatch = cleaned.match(/\b\d+(?:,\d+)+\b/);
  if (commaTokenMatch) {
    const token = commaTokenMatch[0];
    const validIndian = /^\d{1,2}(?:,\d{2})*,\d{3}$/.test(token);
    const validWestern = /^\d{1,3}(?:,\d{3})+$/.test(token);
    if (!validIndian && !validWestern) {
      return {
        value: null,
        ambiguous: true,
        candidates: [],
        error: `Malformed comma grouping in '${token}'. Please confirm exact amount.`,
      };
    }
  }

  const allCandidates = extractAllAmountsFromText(cleaned);
  if (allCandidates.length === 0) {
    return { value: null, ambiguous: false, candidates: [] };
  }
  if (allCandidates.length === 1) {
    return { value: allCandidates[0].value, ambiguous: false, candidates: [allCandidates[0].value] };
  }

  const uniqueVals = [...new Set(allCandidates.map((c) => c.value))];
  return {
    value: uniqueVals[0],
    ambiguous: uniqueVals.length > 1,
    candidates: uniqueVals,
  };
}

export function extractAllAmountsFromText(input: string): ParsedAmountCandidate[] {
  const normalized = input
    .replace(/₹|rs\.?|inr|rupees|रुपये|रुपए/gi, " ")
    .replace(/(\d),(\d{2}),(\d{3})\b/g, "$1$2$3")
    .replace(/(\d),(\d{3})\b/g, "$1$2")
    .replace(/,/g, " | ");

  const tokens = normalized
    .toLowerCase()
    .split(/[\s/;]+/)
    .map((t) => (t === "|" ? "|" : t.replace(/^[^a-z0-9\u0900-\u097F.]+|[^a-z0-9\u0900-\u097F.]+$/g, "")))
    .filter(Boolean);

  const results: ParsedAmountCandidate[] = [];
  let total = 0;
  let current = 0;
  let hasActiveNumber = false;
  let pendingFraction: number | null = null;
  let pendingSadhe = false;
  let spanTokens: string[] = [];
  let spanStart = -1;

  const flush = (endIdx: number) => {
    if (hasActiveNumber) {
      const finalVal = Math.round(total + current);
      if (finalVal > 0) {
        results.push({
          value: finalVal,
          rawSpan: spanTokens.join(" "),
          startIndex: spanStart,
          endIndex: endIdx,
        });
      }
    }
    total = 0;
    current = 0;
    hasActiveNumber = false;
    pendingFraction = null;
    pendingSadhe = false;
    spanTokens = [];
    spanStart = -1;
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];

    // Check attached unit like "1.8lakh" or "50k"
    const attachedMatch = tok.match(/^(\d+(?:\.\d+)?)(lakh|lakhs|lac|lacs|crore|crores|cr|k|thousand|hazaar)$/);
    if (attachedMatch) {
      if (!hasActiveNumber) spanStart = i;
      const numPart = parseFloat(attachedMatch[1]);
      const unitPart = UNIT_MULTIPLIERS[attachedMatch[2]] || 1;
      total += numPart * unitPart;
      hasActiveNumber = true;
      spanTokens.push(tok);
      continue;
    }

    // Check fractional Hindi word (सवा, डेढ़, ढाई, साढ़े)
    if (tok in FRACTIONAL_MULTIPLIERS) {
      if (!hasActiveNumber) spanStart = i;
      if (tok === "साढ़े" || tok === "sadhe") {
        pendingSadhe = true;
      } else {
        pendingFraction = FRACTIONAL_MULTIPLIERS[tok];
        current = pendingFraction;
      }
      hasActiveNumber = true;
      spanTokens.push(tok);
      continue;
    }

    // Check numeric literal
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      const num = parseFloat(tok);
      // If we already have a complete standalone number with no unit between two standalone numbers, flush previous
      if (hasActiveNumber && current > 0 && pendingFraction === null && !pendingSadhe) {
        flush(i - 1);
      }
      if (!hasActiveNumber) spanStart = i;
      current += pendingSadhe ? num + 0.5 : num;
      pendingSadhe = false;
      hasActiveNumber = true;
      spanTokens.push(tok);
      continue;
    }

    // Check English or Hindi number word
    const wordVal = ENGLISH_NUMBER_WORDS[tok] ?? HINDI_NUMBER_WORDS[tok];
    if (wordVal !== undefined) {
      // Do not treat article "a" as 1 unless followed by hundred/thousand/lakh/crore
      if (
        (tok === "a" || tok === "an") &&
        !(tokens[i + 1] && tokens[i + 1] in UNIT_MULTIPLIERS)
      ) {
        flush(i - 1);
        continue;
      }
      if (!hasActiveNumber) spanStart = i;
      if (pendingFraction === 1.25) {
        // e.g. "सवा दो लाख" -> 2 + 0.25 = 2.25
        current = wordVal + 0.25;
        pendingFraction = null;
      } else {
        current += pendingSadhe ? wordVal + 0.5 : wordVal;
      }
      pendingSadhe = false;
      hasActiveNumber = true;
      spanTokens.push(tok);
      continue;
    }

    // Check unit multiplier (hundred, thousand, lakh, crore)
    const unitVal = UNIT_MULTIPLIERS[tok];
    if (unitVal !== undefined) {
      if (!hasActiveNumber) spanStart = i;
      const base = pendingFraction !== null ? pendingFraction : current > 0 ? current : 1;
      if (unitVal === 100) {
        current = base * 100;
      } else {
        total += base * unitVal;
        current = 0;
      }
      pendingFraction = null;
      pendingSadhe = false;
      hasActiveNumber = true;
      spanTokens.push(tok);
      continue;
    }

    // Ignore connector "and" / "और" inside a number phrase
    if (hasActiveNumber && (tok === "and" || tok === "और")) {
      spanTokens.push(tok);
      continue;
    }

    // Non-number token ends current number span
    if (hasActiveNumber) {
      flush(i - 1);
    }
  }

  if (hasActiveNumber) {
    flush(tokens.length - 1);
  }

  return results;
}
