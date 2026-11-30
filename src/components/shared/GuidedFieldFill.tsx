import React, { useMemo, useState } from "react";
import { ChevronRight, HelpCircle, SkipForward } from "lucide-react";
import type { ApplicantProfile } from "@/packages/engine/rules";
import { GUIDED_QUESTIONS } from "@/packages/voice/fallbackChain";
import { parseSpokenIndianNumber } from "@/packages/voice/numbers";
import { cleanVoiceTranscript } from "@/packages/voice/cleanup";
import { STATES_DISTRICTS_MAP } from "@/data/seedData";
import { FieldMic } from "./WisprFlowVoiceBar";

const SECTORS = ["Artisan/Handicraft", "Manufacturing", "Trading", "Services", "Agri-allied"];

/**
 * Strategy 4 of the auto-fill fallback chain: asks one short question per missing
 * key field. Each answer can be spoken (per-field mic) or typed, and is parsed with
 * the same bilingual number engine. Results still go to ConfirmCard afterwards.
 */
export function GuidedFieldFill({
  missingFields,
  baseFields,
  language,
  onComplete,
  onSkipAll,
}: {
  missingFields: Array<keyof ApplicantProfile>;
  baseFields: Partial<ApplicantProfile>;
  language: string;
  onComplete: (fields: Partial<ApplicantProfile>, answeredCount: number) => void;
  onSkipAll: () => void;
}) {
  const steps = useMemo(
    () => missingFields.filter((f) => GUIDED_QUESTIONS[f as string]),
    [missingFields]
  );
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [collected, setCollected] = useState<Partial<ApplicantProfile>>({});
  const [answeredCount, setAnsweredCount] = useState(0);

  if (steps.length === 0) return null;

  const field = steps[index];
  const q = GUIDED_QUESTIONS[field as string];
  const isHindi = language === "hi";

  const advance = (next: Partial<ApplicantProfile>, answered: boolean) => {
    const merged = { ...collected, ...next };
    const count = answeredCount + (answered ? 1 : 0);
    setCollected(merged);
    setAnsweredCount(count);
    setAnswer("");
    setError("");
    if (index + 1 >= steps.length) {
      onComplete({ ...baseFields, ...merged }, count);
    } else {
      setIndex(index + 1);
    }
  };

  const submit = (raw: string | number) => {
    const text = String(raw).trim();
    if (!text) {
      setError(isHindi ? "कृपया उत्तर दें या छोड़ें।" : "Please answer or skip.");
      return;
    }
    if (q.mode === "number") {
      const parsed =
        typeof raw === "number"
          ? { value: raw }
          : parseSpokenIndianNumber(cleanVoiceTranscript(text).cleanedTranscript);
      if (parsed.value === null || Number.isNaN(parsed.value)) {
        setError(
          isHindi
            ? "संख्या समझ नहीं आई — जैसे '1.8 lakh' या '180000' लिखें।"
            : "Couldn't read that number — try '1.8 lakh' or '180000'."
        );
        return;
      }
      if (field === "age" && (parsed.value < 15 || parsed.value > 90)) {
        setError(isHindi ? "उम्र 15–90 के बीच होनी चाहिए।" : "Age should be between 15 and 90.");
        return;
      }
      advance({ [field]: parsed.value } as Partial<ApplicantProfile>, true);
      return;
    }
    if (q.mode === "state") {
      const match = Object.keys(STATES_DISTRICTS_MAP).find(
        (s) => s.toLowerCase() === text.toLowerCase() || text.toLowerCase().includes(s.toLowerCase())
      );
      if (!match) {
        setError(isHindi ? "सूची से राज्य चुनें।" : "Please pick a state from the list.");
        return;
      }
      advance({ state: match, district: STATES_DISTRICTS_MAP[match][0] }, true);
      return;
    }
    if (q.mode === "sector") {
      const match =
        SECTORS.find((s) => s.toLowerCase() === text.toLowerCase()) ||
        SECTORS.find((s) => s.toLowerCase().split("/").some((part) => text.toLowerCase().includes(part.split("-")[0])));
      advance({ businessSector: match || "Services" }, true);
      return;
    }
    advance({ [field]: text } as Partial<ApplicantProfile>, true);
  };

  return (
    <div className="mt-4 rounded-2xl border border-sky-500/35 bg-[#121216] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[#38BDF8]">
          <HelpCircle className="h-4 w-4" />
          {isHindi ? "कुछ जानकारी बाकी है — एक-एक करके बताएं" : "A few details are missing — let's fill them one by one"}
        </div>
        <span className="text-[11px] text-zinc-400">
          {index + 1} / {steps.length}
        </span>
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-[#38BDF8] transition-all"
          style={{ width: `${(index / steps.length) * 100}%` }}
        />
      </div>

      <p className="mt-4 text-sm font-semibold text-white">{isHindi ? q.hi : q.en}</p>
      <p className="text-[11px] text-zinc-500">
        {isHindi ? "उदाहरण" : "Example"}: {q.example}
      </p>

      <div className="mt-3 flex flex-col sm:flex-row gap-2 sm:items-start">
        {q.mode === "state" ? (
          <select
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            aria-label={q.en}
            className="flex-1 rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
          >
            <option value="">{isHindi ? "राज्य चुनें" : "Select state"}</option>
            {Object.keys(STATES_DISTRICTS_MAP).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        ) : q.mode === "sector" ? (
          <select
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            aria-label={q.en}
            className="flex-1 rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
          >
            <option value="">{isHindi ? "प्रकार चुनें" : "Select business type"}</option>
            {SECTORS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        ) : (
          <input
            autoFocus
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit(answer);
            }}
            aria-label={q.en}
            placeholder={q.example}
            className="flex-1 rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
          />
        )}

        {q.mode === "number" && (
          <FieldMic fieldLabel={q.en} mode="number" onConfirmValue={(v) => submit(v)} />
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => submit(answer)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
          >
            {isHindi ? "आगे" : "Next"} <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => advance({}, false)}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-2 text-xs text-zinc-300 cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5" /> {isHindi ? "छोड़ें" : "Skip"}
          </button>
        </div>
      </div>

      {error && <p className="mt-2 text-[11px] text-amber-300">{error}</p>}

      <button
        type="button"
        onClick={onSkipAll}
        className="mt-3 text-[11px] text-zinc-400 underline hover:text-white cursor-pointer"
      >
        {isHindi ? "सीधे समीक्षा पर जाएं" : "Skip questions and review what we have"}
      </button>
    </div>
  );
}
