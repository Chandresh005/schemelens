import React from "react";
import { FlaskConical, X } from "lucide-react";
import { useJourney } from "@/context/JourneyContext";
import { useLanguage } from "@/context/LanguageContext";

/**
 * SchemeLens v3.2 Persistent Sample & Demo Banner (UIUX §7 & PRD FR-10)
 * Visible on every sample profile or self-reviewed demo scheme result.
 */
export function SampleBanner() {
  const { profile, clearSampleMode } = useJourney();
  const { t } = useLanguage();

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 shrink-0 text-[#FFCD75]" />
          <span className="font-semibold text-[#FFCD75]">
            {profile.isSamplePersona ? "SAMPLE PERSONA ACTIVE:" : "SELF-REVIEWED DEMO SEED:"}
          </span>
          <span>
            {t("Sample data — not a real applicant or verified scheme result.")} Official scheme thresholds must be verified with the issuing authority before applying.
          </span>
        </div>
        {profile.isSamplePersona && (
          <button
            type="button"
            onClick={clearSampleMode}
            className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-500/30 cursor-pointer"
          >
            <X className="h-3 w-3" />
            Exit Sample Mode
          </button>
        )}
      </div>
    </div>
  );
}
