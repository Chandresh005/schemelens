import React, { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Sparkles, ShieldAlert, Volume2, X } from "lucide-react";
import { extractProfileFromUtterance, type VoiceExtractionOutput } from "@/packages/voice/extract";
import { parseSpokenIndianNumber } from "@/packages/voice/numbers";
import { cleanVoiceTranscript } from "@/packages/voice/cleanup";
import { SAMPLE_PERSONAS } from "@/data/seedData";
import { ConfirmCard } from "./ConfirmCard";
import type { ApplicantProfile } from "@/packages/engine/rules";
import { useLanguage } from "@/context/LanguageContext";

/**
 * SchemeLens v3.2 Wispr Flow Voice Bar (UIUX §7-8 & TRD §9)
 * Required states: idle, permission, listening, processing, review (ConfirmCard), low-confidence, mic-denied, typed fallback.
 */
export function WisprFlowVoiceBar({
  onConfirmProfile,
}: {
  onConfirmProfile: (fields: Partial<ApplicantProfile>, sourceLabel: string) => void;
}) {
  const { language } = useLanguage();
  const [voiceState, setVoiceState] = useState<
    "idle" | "permission" | "listening" | "processing" | "review" | "mic_denied"
  >("idle");
  const [manualText, setManualText] = useState("");
  const [reviewPayload, setReviewPayload] = useState<VoiceExtractionOutput | null>(null);
  const recognitionRef = useRef<any>(null);

  // Global Alt+Space shortcut to open voice permission/listening
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.code === "Space") {
        e.preventDefault();
        setVoiceState((prev) => (prev === "idle" ? "permission" : prev));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const startBrowserOrWisprListening = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceState("mic_denied");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang =
        language === "hi"
          ? "hi-IN"
          : language === "mr"
          ? "mr-IN"
          : language === "ta"
          ? "ta-IN"
          : language === "te"
          ? "te-IN"
          : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setVoiceState("listening");
      };

      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        setVoiceState("processing");
        const extracted = extractProfileFromUtterance(transcript, "wispr-flow-local-engine");
        setReviewPayload(extracted);
        setVoiceState("review");
      };

      rec.onerror = (event: any) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceState("mic_denied");
        } else {
          setVoiceState("idle");
        }
      };

      rec.onend = () => {
        setVoiceState((s) => (s === "listening" ? "idle" : s));
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setVoiceState("mic_denied");
    }
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setVoiceState("idle");
  };

  const runUtteranceSimulation = (sampleText: string, isSample = false) => {
    setVoiceState("processing");
    const extracted = extractProfileFromUtterance(
      sampleText,
      isSample ? "sample-voice-preset" : "wispr-flow-local-engine"
    );
    if (isSample) {
      extracted.extractedFields.isSamplePersona = true;
    }
    setReviewPayload(extracted);
    setVoiceState("review");
  };

  return (
    <div className="my-4">
      <div className="glass p-4 sm:p-5 border border-[#FFCD75]/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFCD75]/15 text-[#FFCD75] ring-1 ring-[#FFCD75]/30">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-white">
                  Wispr Flow Voice Dictation & Self-Correction Engine
                </span>
                <span className="rounded-full border border-[#FFCD75]/40 bg-[#FFCD75]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#FFCD75]">
                  Alt + Space
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-300">
                Tap and tell us about your business in English or Hindi (e.g.{" "}
                <em>&ldquo;income 3 lakh no wait 1.8 lakh, loan डेढ़ लाख&rdquo;</em>). You can always type instead.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {voiceState === "idle" && (
              <button
                type="button"
                onClick={() => setVoiceState("permission")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FFCD75] px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#fbd998] cursor-pointer"
              >
                <Mic className="h-4 w-4" />
                Speak Your Profile
              </button>
            )}

            {voiceState === "listening" && (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-300">
                  <span className="h-2 w-2 rounded-full bg-rose-400 animate-ping" />
                  Listening…
                </span>
                <button
                  type="button"
                  onClick={stopListening}
                  className="rounded-full bg-white px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
                >
                  Stop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopListening();
                    setVoiceState("idle");
                  }}
                  className="rounded-full border border-white/15 px-3 py-2 text-xs text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Pre-Permission Notice (UIUX §8: Explain mic permission before requesting it) */}
        {voiceState === "permission" && (
          <div className="mt-4 rounded-2xl border border-sky-500/35 bg-sky-500/10 p-4 text-xs text-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <strong className="text-[#38BDF8] block mb-0.5">
                Microphone Permission Notice
              </strong>
              We need microphone access to listen. Your profile is not updated until you review and confirm the extracted values.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setVoiceState("idle")}
                className="rounded-xl border border-white/15 px-3 py-2 text-xs text-zinc-300 cursor-pointer"
              >
                Type Instead
              </button>
              <button
                type="button"
                onClick={startBrowserOrWisprListening}
                className="rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                Allow Microphone & Listen
              </button>
            </div>
          </div>
        )}

        {/* Mic Denied Graceful Fallback */}
        {voiceState === "mic_denied" && (
          <div className="mt-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#FBBF24] shrink-0" />
              <span>
                Microphone unavailable. Continue by typing or testing a sample voice utterance below.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setVoiceState("idle")}
              className="text-xs underline text-zinc-300 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Typed / Simulated Voice Utterance Input & Sample Utterance Pills */}
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Or type/paste a natural sentence (e.g. 'income 3 lakh no wait 1.8 lakh, loan डेढ़ लाख for handicraft in Mumbai')..."
              className="flex-1 rounded-xl border border-white/15 bg-zinc-900/90 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500"
            />
            <button
              type="button"
              disabled={!manualText.trim()}
              onClick={() => runUtteranceSimulation(manualText, false)}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#FFCD75]/40 bg-[#FFCD75]/15 px-4 py-2 text-xs font-semibold text-[#FFCD75] hover:bg-[#FFCD75]/25 disabled:opacity-40 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Parse Sentence
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-zinc-400 font-medium">Test Voice Self-Correction Presets (SAMPLE):</span>
            {SAMPLE_PERSONAS.slice(0, 3).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setManualText(p.utteranceSample);
                  runUtteranceSimulation(p.utteranceSample, true);
                }}
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-zinc-200 hover:border-[#FFCD75]/50 hover:text-[#FFCD75] cursor-pointer"
              >
                🎙️ {p.label.split("(")[0].trim()} ({p.badge})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mandatory Confirmation Card */}
      {voiceState === "review" && reviewPayload && (
        <ConfirmCard
          sourceLabel={
            reviewPayload.provider === "sample-voice-preset"
              ? "Wispr Flow Sample Utterance (SAMPLE)"
              : "Wispr Flow Voice Parser"
          }
          rawText={reviewPayload.rawTranscript}
          cleanedText={reviewPayload.cleanedTranscript}
          corrections={reviewPayload.corrections}
          ambiguities={reviewPayload.ambiguities}
          confidence={reviewPayload.confidence}
          initialFields={reviewPayload.extractedFields}
          onConfirm={(confirmed) => {
            onConfirmProfile(
              confirmed,
              reviewPayload.provider === "sample-voice-preset"
                ? "SAMPLE Voice"
                : "Wispr Flow Confirmed"
            );
            setVoiceState("idle");
            setReviewPayload(null);
          }}
          onCancel={() => {
            setVoiceState("idle");
            setReviewPayload(null);
          }}
        />
      )}
    </div>
  );
}

/**
 * Per-Field Microphone Button (<FieldMic />) with Confirmation Preview
 */
export function FieldMic({
  fieldLabel,
  mode = "number",
  onConfirmValue,
}: {
  fieldLabel: string;
  mode?: "number" | "text";
  onConfirmValue: (val: number | string) => void;
}) {
  const { language } = useLanguage();
  const [status, setStatus] = useState<"idle" | "listening" | "confirm" | "error">("idle");
  const [pendingRaw, setPendingRaw] = useState("");
  const [pendingCleaned, setPendingCleaned] = useState<number | string>("");
  const [errorMsg, setErrorMsg] = useState("");

  const startFieldMic = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatus("error");
      setErrorMsg("Mic unavailable — type value directly.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = language === "hi" ? "hi-IN" : "en-IN";
      rec.interimResults = false;
      rec.onstart = () => setStatus("listening");
      rec.onresult = (e: any) => {
        const raw = e.results?.[0]?.[0]?.transcript || "";
        const { cleanedTranscript } = cleanVoiceTranscript(raw);
        setPendingRaw(raw);
        if (mode === "number") {
          const parsed = parseSpokenIndianNumber(cleanedTranscript);
          if (parsed.value !== null) {
            setPendingCleaned(parsed.value);
            setStatus("confirm");
          } else {
            setStatus("error");
            setErrorMsg("Could not parse amount — please type number.");
          }
        } else {
          setPendingCleaned(cleanedTranscript);
          setStatus("confirm");
        }
      };
      rec.onerror = () => {
        setStatus("error");
        setErrorMsg("Microphone denied — type instead.");
      };
      rec.start();
    } catch {
      setStatus("error");
      setErrorMsg("Microphone unavailable.");
    }
  };

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={status === "listening" ? () => setStatus("idle") : startFieldMic}
        title={`Speak ${fieldLabel}`}
        aria-label={`Speak ${fieldLabel}`}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
          status === "listening"
            ? "border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse"
            : "border-white/15 bg-white/5 text-zinc-300 hover:border-[#FFCD75]/50 hover:text-[#FFCD75]"
        }`}
      >
        {status === "listening" ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      </button>

      {status === "confirm" && (
        <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#FFCD75]/40 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 shadow-lg">
          <span>
            Heard &ldquo;{pendingRaw}&rdquo; →{" "}
            <strong className="text-[#FFCD75]">
              {typeof pendingCleaned === "number"
                ? `₹${pendingCleaned.toLocaleString("en-IN")}`
                : pendingCleaned}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => {
              onConfirmValue(pendingCleaned);
              setStatus("idle");
            }}
            className="rounded-lg bg-[#FFCD75] px-2 py-0.5 font-bold text-zinc-950 cursor-pointer"
          >
            Use
          </button>
          <button
            type="button"
            onClick={() => setStatus("idle")}
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {status === "error" && (
        <span className="mt-1 text-[10px] text-amber-300">{errorMsg}</span>
      )}
    </div>
  );
}
