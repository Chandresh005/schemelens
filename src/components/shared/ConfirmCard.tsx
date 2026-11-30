import React, { useState, useEffect } from "react";
import { Check, AlertTriangle, Sparkles, X, Edit3 } from "lucide-react";
import type { ApplicantProfile } from "@/packages/engine/rules";
import { STATES_DISTRICTS_MAP } from "@/data/seedData";
import { useLanguage } from "@/context/LanguageContext";

export interface ConfirmCardProps {
  sourceLabel: string; // e.g. "Wispr Flow Voice Engine" or "On-Device Tesseract OCR"
  rawText: string;
  cleanedText?: string;
  corrections?: string[];
  ambiguities?: string[];
  confidence: "high" | "low";
  initialFields: Partial<ApplicantProfile>;
  extraNotes?: string[];
  onConfirm: (confirmedFields: Partial<ApplicantProfile>) => void;
  onCancel: () => void;
}

/**
 * SchemeLens v3.2 Mandatory Confirmation Card ("This is what we heard / extracted")
 * Per PRD FR-02 & FR-12 and UIUX §7-8:
 * Neither voice dictation nor document OCR may silently write profile fields.
 * The user reviews and can edit every extracted value before clicking Confirm.
 */
export function ConfirmCard({
  sourceLabel,
  rawText,
  cleanedText,
  corrections = [],
  ambiguities = [],
  confidence,
  initialFields,
  extraNotes = [],
  onConfirm,
  onCancel,
}: ConfirmCardProps) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<Partial<ApplicantProfile>>(initialFields);

  useEffect(() => {
    setDraft(initialFields);
  }, [initialFields]);

  const updateDraft = (field: keyof ApplicantProfile, val: unknown) => {
    setDraft((prev) => ({ ...prev, [field]: val }));
  };

  return (
    <div
      role="region"
      aria-label="Confirm extracted values"
      className="surface-strong border-2 border-[#FFCD75]/50 p-5 sm:p-6 my-4 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFCD75]/15 text-[#FFCD75]">
            <Edit3 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">{t("This is what we heard")}</h3>
            <p className="text-xs text-zinc-300">
              Source: <strong className="text-[#FFCD75]">{sourceLabel}</strong> • Your profile is not updated until you confirm.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
            confidence === "high"
              ? "border-emerald-500/35 bg-emerald-500/15 text-[#34D399]"
              : "border-amber-500/35 bg-amber-500/15 text-[#FBBF24]"
          }`}
        >
          {confidence === "high" ? (
            <>
              <Sparkles className="h-3.5 w-3.5" /> High Confidence
            </>
          ) : (
            <>
              <AlertTriangle className="h-3.5 w-3.5" /> Low Confidence — Please Check Values
            </>
          )}
        </span>
      </div>

      {/* Raw vs Cleaned Transcript Diff */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
        <div className="rounded-xl border border-white/10 bg-black/40 p-3">
          <div className="font-semibold uppercase tracking-wider text-zinc-400">Raw Input / Text</div>
          <p className="mt-1 font-mono text-zinc-300 whitespace-pre-wrap">{rawText || "—"}</p>
        </div>
        {cleanedText && (
          <div className="rounded-xl border border-[#FFCD75]/30 bg-[#FFCD75]/5 p-3">
            <div className="font-semibold uppercase tracking-wider text-[#FFCD75]">
              Cleaned & Normalized Output
            </div>
            <p className="mt-1 text-zinc-100">{cleanedText}</p>
          </div>
        )}
      </div>

      {/* Applied Self-Corrections */}
      {corrections.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {corrections.map((c, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FFCD75]/30 bg-[#FFCD75]/10 px-3 py-1 text-xs font-medium text-[#FFCD75]"
            >
              <Sparkles className="h-3 w-3" /> {c}
            </span>
          ))}
        </div>
      )}

      {/* Ambiguities / Low Confidence Warnings */}
      {ambiguities.length > 0 && (
        <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-[#FBBF24]">
            <AlertTriangle className="h-4 w-4" /> We are not sure about one or more values. Please verify below:
          </div>
          {ambiguities.map((a, i) => (
            <p key={i}>• {a}</p>
          ))}
        </div>
      )}

      {/* Editable Extracted Fields Grid */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">Full Name</label>
          <input
            type="text"
            value={draft.fullName ?? ""}
            onChange={(e) => updateDraft("fullName", e.target.value)}
            placeholder="Applicant Name"
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">Age (Years)</label>
          <input
            type="number"
            value={draft.age ?? ""}
            onChange={(e) => updateDraft("age", e.target.value ? Number(e.target.value) : undefined)}
            placeholder="e.g. 32"
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">State</label>
          <select
            value={draft.state ?? ""}
            onChange={(e) => {
              const st = e.target.value;
              updateDraft("state", st);
              if (STATES_DISTRICTS_MAP[st]?.[0]) {
                updateDraft("district", STATES_DISTRICTS_MAP[st][0]);
              }
            }}
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          >
            <option value="">Select State</option>
            {Object.keys(STATES_DISTRICTS_MAP).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">
            Annual Household Income (₹)
          </label>
          <input
            type="number"
            value={draft.annualIncome ?? ""}
            onChange={(e) =>
              updateDraft("annualIncome", e.target.value ? Number(e.target.value) : undefined)
            }
            placeholder="e.g. 180000"
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">
            Requested Loan Amount (₹)
          </label>
          <input
            type="number"
            value={draft.requestedLoan ?? ""}
            onChange={(e) =>
              updateDraft("requestedLoan", e.target.value ? Number(e.target.value) : undefined)
            }
            placeholder="e.g. 120000"
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">
            Project Cost / Course Fee (₹)
          </label>
          <input
            type="number"
            value={
              draft.userType === "student" ? draft.courseFee ?? "" : draft.projectCost ?? ""
            }
            onChange={(e) => {
              const val = e.target.value ? Number(e.target.value) : undefined;
              if (draft.userType === "student") updateDraft("courseFee", val);
              else updateDraft("projectCost", val);
            }}
            placeholder="e.g. 130000"
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">
            Category (for Benefit Tiers)
          </label>
          <select
            value={draft.category ?? ""}
            onChange={(e) =>
              updateDraft("category", (e.target.value || undefined) as ApplicantProfile["category"])
            }
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          >
            <option value="">Not specified</option>
            <option value="SC">Scheduled Caste (SC)</option>
            <option value="ST">Scheduled Tribe (ST)</option>
            <option value="OBC">Other Backward Class (OBC)</option>
            <option value="General">General / EWS</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">Gender</label>
          <select
            value={draft.gender ?? ""}
            onChange={(e) =>
              updateDraft("gender", (e.target.value || undefined) as ApplicantProfile["gender"])
            }
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          >
            <option value="">Not specified</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1">
            Business Sector
          </label>
          <select
            value={draft.businessSector ?? ""}
            onChange={(e) => updateDraft("businessSector", e.target.value || undefined)}
            className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white"
          >
            <option value="">Select Sector</option>
            <option value="Artisan/Handicraft">Artisan / Handicraft</option>
            <option value="Manufacturing">Manufacturing</option>
            <option value="Services">Services</option>
            <option value="Trading">Trading & Retail</option>
            <option value="Agri-allied">Agriculture Allied</option>
          </select>
        </div>
      </div>

      {extraNotes.length > 0 && (
        <div className="mt-4 space-y-1 text-xs text-zinc-300">
          {extraNotes.map((n, i) => (
            <div key={i}>• {n}</div>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
        >
          <X className="h-4 w-4" />
          Discard & Type Manually
        </button>

        <button
          type="button"
          onClick={() => onConfirm(draft)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FFCD75] px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#fbd998] cursor-pointer"
        >
          <Check className="h-4 w-4" />
          Confirm & Apply to Profile
        </button>
      </div>
    </div>
  );
}
