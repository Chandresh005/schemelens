import type { ApplicantProfile } from "../engine/rules";
import { cleanVoiceTranscript } from "./cleanup";
import { extractAllAmountsFromText, parseSpokenIndianNumber } from "./numbers";

export interface VoiceExtractionOutput {
  rawTranscript: string;
  cleanedTranscript: string;
  corrections: string[];
  extractedFields: Partial<ApplicantProfile>;
  confidence: "high" | "low";
  ambiguities: string[];
  provider:
    | "smart-alternative-primary"
    | "wispr-flow-fallback"
    | "wispr-flow-cloud"
    | "wispr-flow-local-engine"
    | "sample-voice-preset";
}

const STATE_DISTRICT_LOOKUP: Array<{ state: string; districts: string[] }> = [
  { state: "Maharashtra", districts: ["Mumbai", "Mumbai Suburban", "Pune", "Nagpur", "Nashik"] },
  { state: "Tamil Nadu", districts: ["Chennai", "Coimbatore", "Madurai", "Salem"] },
  { state: "Delhi", districts: ["New Delhi", "Central Delhi", "South Delhi"] },
  { state: "Karnataka", districts: ["Bengaluru Urban", "Bangalore", "Mysore"] },
  { state: "Uttar Pradesh", districts: ["Lucknow", "Kanpur", "Varanasi"] },
  { state: "Rajasthan", districts: ["Jaipur", "Jodhpur", "Udaipur"] },
  { state: "Madhya Pradesh", districts: ["Bhopal", "Indore"] },
  { state: "Telangana", districts: ["Hyderabad", "Warangal"] },
  { state: "Andhra Pradesh", districts: ["Vijayawada", "Visakhapatnam"] },
  { state: "West Bengal", districts: ["Kolkata", "Howrah"] },
  { state: "Punjab", districts: ["Chandigarh", "Ludhiana"] },
];

/**
 * SchemeLens v3.2 Deterministic Voice Profile Extractor (TRD §9)
 * - Uses field cues (income/आय/कमाई, loan/कर्ज/ऋण, project cost/लागत, fee/फीस).
 * - Never guesses when two numbers are unlabelled or ambiguous; sets confidence = 'low'
 *   and lists the ambiguity for user confirmation inside ConfirmCard.
 */
export function extractProfileFromUtterance(
  rawText: string,
  provider: VoiceExtractionOutput["provider"] = "wispr-flow-local-engine"
): VoiceExtractionOutput {
  const { cleanedTranscript, corrections } = cleanVoiceTranscript(rawText);
  const lower = cleanedTranscript.toLowerCase();
  const extractedFields: Partial<ApplicantProfile> = {};
  const ambiguities: string[] = [];

  // 1. Name extraction
  const nameMatch =
    cleanedTranscript.match(/(?:my name is|i am|this is|मेरा नाम)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/i) ||
    cleanedTranscript.match(/मेरा नाम\s+([^\s,।]+(?:\s+[^\s,।]+)?)\s+है/);
  if (nameMatch && nameMatch[1]) {
    const candidateName = nameMatch[1].replace(/\b(and|age|from|an|sc|st|obc)\b/gi, "").trim();
    if (candidateName.length >= 2) {
      extractedFields.fullName = candidateName;
    }
  }

  // 2. Age extraction
  const ageMatch =
    lower.match(/\b(?:age|aged|उम्र|आयु)\s*(?:is)?\s*(\d{2})\b/) ||
    lower.match(/\b(\d{2})\s*(?:years?\s*old|yrs|साल|वर्ष)\b/);
  if (ageMatch) {
    const parsedAge = parseInt(ageMatch[1], 10);
    if (parsedAge >= 17 && parsedAge <= 75) {
      extractedFields.age = parsedAge;
    }
  }

  // 3. Gender extraction
  if (/\b(woman|female|lady|mahila|महिला)\b/i.test(lower)) {
    extractedFields.gender = "Female";
  } else if (/\b(man|male|पुरुष)\b/i.test(lower)) {
    extractedFields.gender = "Male";
  }

  // 4. Category extraction (for benefit-tier matching)
  if (/\b(sc|scheduled caste|अनुसूचित जाति)\b/i.test(lower)) {
    extractedFields.category = "SC";
    extractedFields.hasCasteCertificate = true;
  } else if (/\b(st|scheduled tribe|अनुसूचित जनजाति)\b/i.test(lower)) {
    extractedFields.category = "ST";
    extractedFields.hasCasteCertificate = true;
  } else if (/\b(obc|backward class|अन्य पिछड़ा वर्ग)\b/i.test(lower)) {
    extractedFields.category = "OBC";
    extractedFields.hasCasteCertificate = true;
  } else if (/\b(general|ews|सामान्य)\b/i.test(lower)) {
    extractedFields.category = "General";
  }

  // 5. Location (State & District) extraction
  for (const entry of STATE_DISTRICT_LOOKUP) {
    for (const dist of entry.districts) {
      if (lower.includes(dist.toLowerCase())) {
        extractedFields.state = entry.state;
        extractedFields.district = dist === "Mumbai" ? "Mumbai Suburban" : dist === "Bangalore" ? "Bengaluru Urban" : dist;
        break;
      }
    }
    if (!extractedFields.state && lower.includes(entry.state.toLowerCase())) {
      extractedFields.state = entry.state;
      extractedFields.district = entry.districts[0];
    }
  }

  if (/\b(rural|village|gramin|ग्रामीण)\b/i.test(lower)) {
    extractedFields.isRural = true;
  } else if (/\b(urban|city|शहरी)\b/i.test(lower)) {
    extractedFields.isRural = false;
  }

  // 6. User Type & Sector extraction
  if (/\b(student|education|college|degree|engineering|medical|विद्यार्थी|शिक्षा)\b/i.test(lower)) {
    extractedFields.userType = "student";
    if (lower.includes("engineering")) extractedFields.courseType = "Engineering";
    else if (lower.includes("medical")) extractedFields.courseType = "Medical";
    else if (lower.includes("management") || lower.includes("mba")) extractedFields.courseType = "Management";
    else extractedFields.courseType = "Professional/Technical";
    extractedFields.fullTimeCourse = true;
    extractedFields.recognizedCourse = true;
  } else {
    extractedFields.userType = "entrepreneur";
    if (/\b(artisan|handicraft|handloom|tailoring|craft|कारीगर|हस्तशिल्प)\b/i.test(lower)) {
      extractedFields.businessSector = "Artisan/Handicraft";
    } else if (/\b(manufacturing|factory|plant|unit|विनिर्माण)\b/i.test(lower)) {
      extractedFields.businessSector = "Manufacturing";
    } else if (/\b(agri|dairy|poultry|farming|कृषि)\b/i.test(lower)) {
      extractedFields.businessSector = "Agri-allied";
    } else if (/\b(shop|retail|trading|kirana|व्यापार|दुकान)\b/i.test(lower)) {
      extractedFields.businessSector = "Trading";
    } else if (/\b(service|repair|salon|tech|सेवा)\b/i.test(lower)) {
      extractedFields.businessSector = "Services";
    }
  }

  // 6.5 Existing business / new business extraction
  if (/\b(no\s+existing\s+business|new\s+business|new\s+unit|greenfield|नया\s+व्यवसाय)\b/i.test(lower)) {
    extractedFields.existingBusiness = false;
    extractedFields.businessStage = "startup";
  } else if (/\b(existing\s+business|running\s+business|expansion|पुराना\s+व्यवसाय)\b/i.test(lower)) {
    extractedFields.existingBusiness = true;
    extractedFields.businessStage = "expansion";
  }

  // 7. Cue-based Financial Amount Extraction (income/आय/कमाई; loan/कर्ज/ऋण; project cost/लागत; fee/फीस)
  const extractCueAmount = (cuePattern: RegExp): number | null => {
    const match = cleanedTranscript.match(cuePattern);
    if (!match || !match[1]) return null;
    const parsed = parseSpokenIndianNumber(match[1]);
    return parsed.value;
  };

  const incomeVal =
    extractCueAmount(
      /(?:annual\s+income|family\s+income|household\s+income|income|सालाना\s+आय|आय|कमाई|आमदनी)\s*(?:is|of|है)?\s*([^,;]+?)(?=\s+(?:है\s+और|और|and|loan|project|cost|fee|कर्ज|ऋण|लागत|फीस)|$)/i
    ) ??
    extractCueAmount(
      /(?:annual\s+income|family\s+income|household\s+income|income|सालाना\s+आय|आय|कमाई|आमदनी)\s*(?:is|of|है)?\s*([^,;]+)/i
    );
  if (incomeVal !== null) {
    extractedFields.annualIncome = incomeVal;
  }

  const loanVal =
    extractCueAmount(
      /(?:required\s+loan|need\s+a?\s*loan|loan\s+needed|loan\s+amount|loan|credit|कर्ज|ऋण|लोन)\s*(?:is|of|for|चाहिए|है)?\s*([^,;]+?)(?=\s+(?:and|income|project|cost|fee|for|आय|लागत)|$)/i
    ) ??
    extractCueAmount(
      /(?:मुझे|और)\s*([^,;]+?)\s*(?:का\s+)?(?:लोन|कर्ज|ऋण)\s*(?:चाहिए|है)?/i
    );
  if (loanVal !== null) {
    extractedFields.requestedLoan = loanVal;
  }

  const costVal = extractCueAmount(
    /(?:project\s+cost|total\s+cost|cost|budget|लागत|प्रोजेक्ट\s+लागत)\s*(?:is|of|है)?\s*([^,;]+?)(?=\b(?:and|income|loan|कर्ज|आय|$))/i
  );
  if (costVal !== null) {
    extractedFields.projectCost = costVal;
  }

  const feeVal = extractCueAmount(
    /(?:course\s+fee|tuition\s+fee|fee|फीस|शुल्क)\s*(?:is|of|है)?\s*([^,;]+?)(?=\b(?:and|income|loan|$))/i
  );
  if (feeVal !== null) {
    extractedFields.courseFee = feeVal;
  }

  // If projectCost was not explicitly spoken but requestedLoan was, set default projectCost = requestedLoan
  if (
    extractedFields.userType === "entrepreneur" &&
    extractedFields.requestedLoan &&
    !extractedFields.projectCost
  ) {
    extractedFields.projectCost = extractedFields.requestedLoan;
  }

  // Check for unlabelled ambiguous numbers when no cue matched
  const allAmounts = extractAllAmountsFromText(cleanedTranscript).filter((a) => a.value >= 1000);
  if (
    allAmounts.length >= 2 &&
    extractedFields.annualIncome === undefined &&
    extractedFields.requestedLoan === undefined
  ) {
    ambiguities.push(
      `Multiple financial amounts detected (${allAmounts.map((a) => "₹" + a.value.toLocaleString("en-IN")).join(", ")}) without clear 'income' or 'loan' labels. Please review and assign below.`
    );
  }

  const confidence: "high" | "low" =
    ambiguities.length > 0 || Object.keys(extractedFields).length === 0 ? "low" : "high";

  return {
    rawTranscript: rawText,
    cleanedTranscript,
    corrections,
    extractedFields,
    confidence,
    ambiguities,
    provider,
  };
}
