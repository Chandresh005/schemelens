import React, { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Sparkles, ShieldAlert, HelpCircle, Wand2, Link2, RefreshCw, X } from "lucide-react";
import { type VoiceExtractionOutput } from "@/packages/voice/extract";
import {
  extractWithFallbacks,
  getMissingKeyFields,
  type FallbackStrategy,
} from "@/packages/voice/fallbackChain";
import {
  fetchFromWisprFlowMcp,
  WISPR_FLOW_MCP_URL,
} from "@/packages/voice/wisprMcpClient";
import { parseSpokenIndianNumber } from "@/packages/voice/numbers";
import { cleanVoiceTranscript } from "@/packages/voice/cleanup";
import { SAMPLE_PERSONAS } from "@/data/seedData";
import { ConfirmCard } from "./ConfirmCard";
import { GuidedFieldFill } from "./GuidedFieldFill";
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
    "idle" | "permission" | "listening" | "processing" | "guided" | "wispr_mcp" | "review" | "mic_denied"
  >("idle");
  const [manualText, setManualText] = useState("");
  const [wisprMcpToken, setWisprMcpToken] = useState("");
  const [wisprMcpLoading, setWisprMcpLoading] = useState(false);
  const [reviewPayload, setReviewPayload] = useState<VoiceExtractionOutput | null>(null);
  const [missingKeyFields, setMissingKeyFields] = useState<Array<keyof ApplicantProfile>>([]);
  const [strategiesUsed, setStrategiesUsed] = useState<FallbackStrategy[]>([]);
  const [fallbackReason, setFallbackReason] = useState<string>("");
  const recognitionRef = useRef<any>(null);

  const runWisprMcpSecondEngine = async (customTranscript?: string) => {
    setWisprMcpLoading(true);
    try {
      const mcpRes = await fetchFromWisprFlowMcp({
        bearerToken: wisprMcpToken,
        fallbackTranscript: customTranscript || manualText,
      });
      setManualText(mcpRes.transcript);
      setReviewPayload(mcpRes.fallbackResult.output);
      setMissingKeyFields(mcpRes.fallbackResult.missingKeyFields);
      setStrategiesUsed(mcpRes.fallbackResult.strategiesUsed);
      setFallbackReason(
        `2nd Engine Active: ${mcpRes.statusMessage}`
      );
      setVoiceState("review");
    } finally {
      setWisprMcpLoading(false);
    }
  };

  const applyFallbackExtraction = (
    alternatives: string[],
    provider: VoiceExtractionOutput["provider"] = "smart-alternative-primary",
    isSample = false
  ) => {
    setVoiceState("processing");
    const res = extractWithFallbacks(alternatives, provider);
    if (isSample) {
      res.output.extractedFields.isSamplePersona = true;
    }
    setReviewPayload(res.output);
    setMissingKeyFields(res.missingKeyFields);
    setStrategiesUsed(res.strategiesUsed);

    // If nothing at all could be extracted from speech/text, automatically open 1st Primary Guided Q&A
    if (Object.keys(res.output.extractedFields).length <= 1 && res.missingKeyFields.length >= 4) {
      setFallbackReason(
        "Voice transcript had insufficient fields — running 1st Primary Guided Step-by-Step Auto-Fill (with 2nd Wispr Flow Fallback ready)."
      );
      setVoiceState("guided");
    } else if (res.usedWisprFallback) {
      setFallbackReason(
        "1st Engine (Smart Alternative Auto-Fill) handed off to 2nd Engine (Wispr Flow Fallback) for cue & self-correction parsing."
      );
      setVoiceState("review");
    } else {
      setFallbackReason("1st Engine (Smart Alternative Auto-Fill) filled profile fields.");
      setVoiceState("review");
    }
  };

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
      rec.maxAlternatives = 3;

      rec.onstart = () => {
        setVoiceState("listening");
      };

      rec.onresult = (event: any) => {
        const resultList = event.results?.[0];
        const alternatives: string[] = [];
        if (resultList) {
          for (let i = 0; i < resultList.length; i++) {
            if (resultList[i]?.transcript) {
              alternatives.push(resultList[i].transcript);
            }
          }
        }
        if (alternatives.length === 0) {
          alternatives.push("");
        }
        applyFallbackExtraction(alternatives, "wispr-flow-local-engine", false);
      };

      rec.onerror = (event: any) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setFallbackReason(
            `1st Browser Mic unavailable — automatically switched to 2nd Engine: Wispr Flow MCP (${WISPR_FLOW_MCP_URL}).`
          );
          setVoiceState("wispr_mcp");
        } else {
          setFallbackReason(
            `1st Speech recognition interrupted (${event.error || "no-speech"}) — switched to 2nd Engine: Wispr Flow MCP (${WISPR_FLOW_MCP_URL}).`
          );
          setVoiceState("wispr_mcp");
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
    applyFallbackExtraction(
      [sampleText],
      isSample ? "sample-voice-preset" : "smart-alternative-primary",
      isSample
    );
  };

  const startGuidedFallbackDirectly = () => {
    const base: Partial<ApplicantProfile> = reviewPayload?.extractedFields || {
      userType: "entrepreneur",
    };
    const missing = getMissingKeyFields(base);
    if (!reviewPayload) {
      setReviewPayload({
        rawTranscript: manualText || "(Guided Fallback Assistant)",
        cleanedTranscript: manualText || "(Guided Fallback Assistant)",
        corrections: [],
        extractedFields: base,
        confidence: "low",
        ambiguities: [],
        provider: "wispr-flow-local-engine",
      });
    }
    setMissingKeyFields(missing);
    setStrategiesUsed((prev) =>
      prev.includes("guided-questions") ? prev : [...prev, "guided-questions"]
    );
    setVoiceState("guided");
  };

  return (
    <div className="my-4">
      <div className="glass p-4 sm:p-5 border border-[#FFCD75]/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFCD75]/15 text-[#FFCD75] ring-1 ring-[#FFCD75]/30">
              <Wand2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-white">
                  Smart Auto-Fill Assistant (1st) &amp; Wispr Flow Fallback (2nd)
                </span>
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  1st: Alternative Auto-Fill → 2nd: Wispr Flow
                </span>
                <span className="rounded-full border border-[#FFCD75]/40 bg-[#FFCD75]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#FFCD75]">
                  Alt + Space
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-300">
                Uses <strong>1st: Smart Guided &amp; Positional Auto-Fill</strong> first, and automatically falls back to{" "}
                <strong>2nd: Wispr Flow Voice &amp; Self-Correction Engine</strong> (e.g.{" "}
                <em>&ldquo;income 3 lakh no wait 1.8 lakh, loan डेढ़ लाख&rdquo;</em>).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {voiceState === "idle" && (
              <>
                <button
                  type="button"
                  onClick={startGuidedFallbackDirectly}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FFCD75] px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#fbd998] cursor-pointer"
                  title="1st Primary: Step-by-step Smart Guided & Web Speech Auto-Fill Assistant"
                >
                  <Wand2 className="h-4 w-4" />
                  1st: Smart Auto-Fill
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceState("wispr_mcp")}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-sky-400/40 bg-sky-500/15 px-4 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                  title={`2nd Alternative Fallback: Wispr Flow MCP (${WISPR_FLOW_MCP_URL})`}
                >
                  <Link2 className="h-4 w-4 text-[#38BDF8]" />
                  2nd: Wispr Flow MCP
                </button>
              </>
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

        {/* 2nd Engine: Wispr Flow MCP Connector Panel (https://api.wisprflow.ai/connect/mcp) */}
        {voiceState === "wispr_mcp" && (
          <div className="mt-4 rounded-2xl border border-sky-500/40 bg-[#121216] p-4 text-xs text-sky-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#38BDF8]" />
                <strong className="text-[#38BDF8]">
                  2nd Fallback Engine: Wispr Flow MCP Connector
                </strong>
                <code className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300 border border-white/10">
                  {WISPR_FLOW_MCP_URL}
                </code>
              </div>
              <button
                type="button"
                onClick={() => setVoiceState("idle")}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-zinc-300">
              When the 1st Auto-Fill Engine isn&apos;t enough, sync your latest voice transcript or scratchpad note directly from{" "}
              <strong className="text-white">Wispr Flow MCP</strong> (or dictate with Wispr Flow and parse below).
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="password"
                value={wisprMcpToken}
                onChange={(e) => setWisprMcpToken(e.target.value)}
                placeholder="Optional: Wispr Flow MCP Bearer Token (or leave blank for local bridge)"
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={wisprMcpLoading}
                  onClick={() => runWisprMcpSecondEngine()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${wisprMcpLoading ? "animate-spin" : ""}`} />
                  {wisprMcpLoading ? "Syncing Wispr MCP…" : "Sync from Wispr Flow MCP"}
                </button>
                <button
                  type="button"
                  onClick={startBrowserOrWisprListening}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:border-[#FFCD75]/50 cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5 text-[#FFCD75]" />
                  Live Mic Dictation
                </button>
              </div>
            </div>
          </div>
        )}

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

        {/* Mic Denied Graceful Fallback with Alternative Auto-Fill Options */}
        {voiceState === "mic_denied" && (
          <div className="mt-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-[#FBBF24] shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-100 block">
                  Microphone unavailable — Alternative Auto-Fill Ready
                </strong>
                <span>
                  Use our Guided Step-by-Step Auto-Fill Assistant, type a natural sentence, or pick a 1-tap preset below.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={startGuidedFallbackDirectly}
                className="rounded-xl bg-[#38BDF8] px-3.5 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                Launch Guided Auto-Fill
              </button>
              <button
                type="button"
                onClick={() => setVoiceState("idle")}
                className="text-xs underline text-zinc-300 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {fallbackReason && (
          <div className="mt-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-[11px] text-sky-200 flex items-center justify-between gap-2">
            <span>
              <strong className="text-[#38BDF8]">Auto-Fill Fallback Active:</strong> {fallbackReason}
            </span>
            {strategiesUsed.length > 0 && (
              <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                Chain: {strategiesUsed.join(" → ")}
              </span>
            )}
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

      {/* Strategy 4: Guided Step-by-Step Auto-Fill Fallback when primary voice extraction is incomplete */}
      {voiceState === "guided" && (
        <GuidedFieldFill
          missingFields={
            missingKeyFields.length > 0
              ? missingKeyFields
              : getMissingKeyFields(reviewPayload?.extractedFields || { userType: "entrepreneur" })
          }
          baseFields={reviewPayload?.extractedFields || { userType: "entrepreneur" }}
          language={language}
          onComplete={(mergedFields, answeredCount) => {
            const base = reviewPayload || {
              rawTranscript: manualText || "(Guided Fallback Assistant)",
              cleanedTranscript: manualText || "(Guided Fallback Assistant)",
              corrections: [],
              extractedFields: {},
              confidence: "high" as const,
              ambiguities: [],
              provider: "wispr-flow-local-engine" as const,
            };
            const remaining = getMissingKeyFields(mergedFields);
            setMissingKeyFields(remaining);
            setStrategiesUsed((prev) =>
              prev.includes("guided-questions") ? prev : [...prev, "guided-questions"]
            );
            setReviewPayload({
              ...base,
              extractedFields: mergedFields,
              confidence: remaining.length === 0 && answeredCount > 0 ? "high" : base.confidence,
            });
            setVoiceState("review");
          }}
          onSkipAll={() => {
            setVoiceState("review");
          }}
        />
      )}

      {/* Mandatory Confirmation Card */}
      {voiceState === "review" && reviewPayload && (
        <div>
          {missingKeyFields.length > 0 && (
            <div className="mt-3 rounded-2xl border border-sky-500/35 bg-sky-500/10 p-3.5 text-xs text-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#38BDF8] shrink-0" />
                <span>
                  <strong>{missingKeyFields.length} key detail(s)</strong> were not detected in your speech (
                  <span className="text-sky-300 font-semibold">{missingKeyFields.join(", ")}</span>). You can answer them one-by-one with our Guided Fallback Assistant or edit them below.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStrategiesUsed((prev) =>
                    prev.includes("guided-questions") ? prev : [...prev, "guided-questions"]
                  );
                  setVoiceState("guided");
                }}
                className="shrink-0 rounded-xl bg-[#38BDF8] px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-300 cursor-pointer"
              >
                Fill Missing Fields ({missingKeyFields.length})
              </button>
            </div>
          )}
          <ConfirmCard
            sourceLabel={
              reviewPayload.provider === "sample-voice-preset"
                ? "Wispr Flow Sample Utterance (SAMPLE)"
                : `Wispr Flow + Fallback Chain (${strategiesUsed.join(" → ") || "cue-parser"})`
            }
            rawText={reviewPayload.rawTranscript}
            cleanedText={reviewPayload.cleanedTranscript}
            corrections={reviewPayload.corrections}
            ambiguities={reviewPayload.ambiguities}
            confidence={reviewPayload.confidence}
            initialFields={reviewPayload.extractedFields}
            extraNotes={
              strategiesUsed.length > 1
                ? [`Auto-Fill Fallback Chain applied: ${strategiesUsed.join(" → ")}`]
                : undefined
            }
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
        </div>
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
