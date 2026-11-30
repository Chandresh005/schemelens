import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge, type SchemeStatusType } from "@/components/ui/status-badge";
import { SchemeSyncManager } from "@/components/shared/SchemeSyncManager";
import { useJourney } from "@/context/JourneyContext";
import { formatINR } from "@/lib/utils";
import type { EligibilityOutcomeStatus } from "@/packages/engine/eligibility";
import {
  SlidersHorizontal,
  ArrowRight,
  Calculator,
  FileCheck2,
  MapPin,
  Info,
  Sparkles,
  ArrowUpDown,
  ExternalLink,
  Scale,
  Check,
} from "lucide-react";

function toVerificationBadge(
  v: "verified" | "self_reviewed_demo" | "unverified"
): SchemeStatusType {
  if (v === "verified") return "VERIFIED";
  if (v === "self_reviewed_demo") return "SELF_REVIEWED_DEMO";
  return "UNVERIFIED";
}

export const ResultsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    updateProfileFields,
    evaluatedResults,
    setSelectedSchemeSlug,
    enableSuitabilityRanking,
    setEnableSuitabilityRanking,
    openApplicationModal,
    comparedSchemeSlugs,
    toggleCompareScheme,
  } = useJourney();

  const [showWhatIf, setShowWhatIf] = useState(true);
  const [journeyFilter, setJourneyFilter] = useState<"active_journey" | "all">(
    "active_journey"
  );

  const journeyScopedResults = evaluatedResults.filter(({ scheme }) => {
    if (journeyFilter === "all") return true;
    const activeType = profile.userType || "entrepreneur";
    return scheme.beneficiaryType === activeType;
  });

  const sortedResults = [...journeyScopedResults].sort((a, b) => {
    const statusOrder: Record<EligibilityOutcomeStatus, number> = {
      MATCHED: 1,
      PARTIAL_MATCH: 2,
      NEEDS_INFORMATION: 3,
      NOT_MATCHED: 4,
    };
    const diff = statusOrder[a.status] - statusOrder[b.status];
    if (diff !== 0) return diff;
    if (!enableSuitabilityRanking) {
      return a.scheme.title.en.localeCompare(b.scheme.title.en);
    }
    return (b.score ?? -1) - (a.score ?? -1);
  });

  const counts = {
    MATCHED: journeyScopedResults.filter((r) => r.status === "MATCHED").length,
    PARTIAL_MATCH: journeyScopedResults.filter((r) => r.status === "PARTIAL_MATCH").length,
    NEEDS_INFORMATION: journeyScopedResults.filter((r) => r.status === "NEEDS_INFORMATION").length,
    NOT_MATCHED: journeyScopedResults.filter((r) => r.status === "NOT_MATCHED").length,
  };

  const handleOpenGate2 = (slug: string) => {
    setSelectedSchemeSlug(slug);
    navigate("/affordability");
  };

  const handleOpenGate3 = (slug: string) => {
    setSelectedSchemeSlug(slug);
    navigate("/readiness");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
            Gate 1 • Deterministic Rule & Suitability Evaluation
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            Eligibility Results for {profile.fullName || "Applicant"}
          </h1>
          <p className="text-xs text-zinc-400">
            Hard-rule failures strictly show <code className="text-rose-300">score: null</code>. Missing fields show sky-blue{" "}
            <code className="text-sky-300">NEEDS_INFORMATION</code> ("We need one more detail. This is not a rejection.").
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Goal Switcher: Start a Business vs Fund Education vs All */}
          <div className="inline-flex rounded-xl border border-white/15 bg-zinc-900/90 p-1">
            <button
              type="button"
              onClick={() => {
                setJourneyFilter("active_journey");
                updateProfileFields({ userType: "entrepreneur" });
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                journeyFilter === "active_journey" &&
                (profile.userType ?? "entrepreneur") === "entrepreneur"
                  ? "bg-[#2563EB] text-white"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              Start a business
            </button>
            <button
              type="button"
              onClick={() => {
                setJourneyFilter("active_journey");
                updateProfileFields({
                  userType: "student",
                  age: profile.age && profile.age <= 35 ? profile.age : 21,
                  courseType: profile.courseType || "Engineering",
                  courseFee: profile.courseFee || 800000,
                });
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                journeyFilter === "active_journey" && profile.userType === "student"
                  ? "bg-[#2563EB] text-white"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              Fund education
            </button>
            <button
              type="button"
              onClick={() => setJourneyFilter("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                journeyFilter === "all"
                  ? "bg-[#FFCD75] text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              All ({evaluatedResults.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowWhatIf((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFCD75]/40 bg-[#FFCD75]/10 px-3.5 py-2 text-xs font-semibold text-[#FFCD75] hover:bg-[#FFCD75]/20 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {showWhatIf ? "Hide What-If Simulator" : "Show What-If Simulator"}
          </button>

          <button
            type="button"
            onClick={() => setEnableSuitabilityRanking(!enableSuitabilityRanking)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400" />
            Sort: {enableSuitabilityRanking ? "Suitability Score" : "Status + A–Z"}
          </button>

          <Link
            to="/find"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            Edit Full Profile
          </Link>
        </div>
      </div>

      {/* Live Government Scheme Ingestion Pipeline */}
      <SchemeSyncManager />

      {/* Interactive What-If Simulator Bar */}
      {showWhatIf && (
        <GlassCard variant="strong" className="p-5 border-[#FFCD75]/30">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#FFCD75]" />
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Live What-If Eligibility Simulator (Adjust Sliders to Watch Gate 1 Rules React)
              </span>
            </div>
            <span className="text-[11px] text-zinc-400">
              Try moving Annual Income above ₹3,00,000 to test NSFDC hard income ceilings
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {/* Income Slider */}
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-zinc-400">Annual Household Income</span>
                <span className="font-bold text-emerald-300">
                  {formatINR(profile.annualIncome ?? 0)}
                </span>
              </div>
              <input
                type="range"
                min={50000}
                max={800000}
                step={10000}
                value={profile.annualIncome ?? 180000}
                onChange={(e) =>
                  updateProfileFields({ annualIncome: Number(e.target.value) })
                }
                className="w-full accent-emerald-400"
              />
              <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
                <span>₹50K</span>
                <span>₹3.0L (NSFDC Ceiling)</span>
                <span>₹8.0L</span>
              </div>
            </div>

            {/* Loan Slider */}
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-zinc-400">Requested Loan Amount</span>
                <span className="font-bold text-[#FFCD75]">
                  {formatINR(profile.requestedLoan ?? 0)}
                </span>
              </div>
              <input
                type="range"
                min={25000}
                max={3000000}
                step={25000}
                value={profile.requestedLoan ?? 120000}
                onChange={(e) =>
                  updateProfileFields({
                    requestedLoan: Number(e.target.value),
                    projectCost: Math.max(
                      Number(e.target.value),
                      profile.projectCost ?? Number(e.target.value)
                    ),
                  })
                }
                className="w-full accent-[#FFCD75]"
              />
              <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
                <span>₹25K</span>
                <span>₹1.4L (MSY Limit)</span>
                <span>₹30L</span>
              </div>
            </div>

            {/* Business Stage & Category Quick Toggles */}
            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Project Stage</span>
                <div className="inline-flex rounded-lg border border-white/10 p-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateProfileFields({
                        existingBusiness: false,
                        businessStage: "startup",
                      })
                    }
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      profile.existingBusiness === false
                        ? "bg-[#FFCD75] text-zinc-950"
                        : "text-zinc-300"
                    }`}
                  >
                    New Unit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateProfileFields({
                        existingBusiness: true,
                        businessStage: "expansion",
                      })
                    }
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      profile.existingBusiness === true
                        ? "bg-[#FFCD75] text-zinc-950"
                        : "text-zinc-300"
                    }`}
                  >
                    Existing
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs mt-2">
                <span className="text-zinc-400">Category</span>
                <select
                  value={profile.category ?? "SC"}
                  onChange={(e) =>
                    updateProfileFields({
                      category: e.target.value as
                        | "SC"
                        | "ST"
                        | "OBC"
                        | "General"
                        | "EWS",
                    })
                  }
                  className="rounded-lg border border-white/15 bg-zinc-900 px-2 py-1 text-xs text-white"
                >
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="OBC">OBC</option>
                  <option value="General">General</option>
                </select>
              </div>
            </div>
          </div>
        </GlassCard>
      )}

      {/* 4-Status Summary Counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div className="text-2xl font-bold text-emerald-300">{counts.MATCHED}</div>
          <div className="text-xs font-semibold text-emerald-200">Matched (Eligible)</div>
          <div className="text-[11px] text-emerald-300/70">All hard & soft rules passed</div>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <div className="text-2xl font-bold text-amber-300">{counts.PARTIAL_MATCH}</div>
          <div className="text-xs font-semibold text-amber-200">Partial Match</div>
          <div className="text-[11px] text-amber-300/70">Hard rules pass; soft caution</div>
        </div>
        <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
          <div className="text-2xl font-bold text-sky-300">{counts.NEEDS_INFORMATION}</div>
          <div className="text-xs font-semibold text-sky-200">Needs Information</div>
          <div className="text-[11px] text-sky-300/70">Not a rejection — 1+ field missing</div>
        </div>
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
          <div className="text-2xl font-bold text-rose-300">{counts.NOT_MATCHED}</div>
          <div className="text-xs font-semibold text-rose-200">Not Matched</div>
          <div className="text-[11px] text-rose-300/70">Hard rule failed (Score = null)</div>
        </div>
      </div>

      {/* Evaluated Schemes List */}
      <div className="space-y-4">
        {sortedResults.map((evaluation) => {
          const { scheme } = evaluation;
          const isNotMatched = evaluation.status === "NOT_MATCHED";
          const isNeedsInfo = evaluation.status === "NEEDS_INFORMATION";

          return (
            <GlassCard
              key={scheme.id}
              variant="solid"
              className={`p-6 transition-all ${
                evaluation.status === "MATCHED"
                  ? "border-emerald-500/30"
                  : isNeedsInfo
                  ? "border-sky-500/40"
                  : isNotMatched
                  ? "border-rose-500/25 opacity-90"
                  : "border-amber-500/30"
              }`}
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                {/* Left Column: Scheme Metadata & Rule Evidence Summary */}
                <div className="space-y-3 lg:max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={evaluation.status} />
                    <StatusBadge status={toVerificationBadge(scheme.verificationStatus)} />
                    <button
                      type="button"
                      onClick={() => toggleCompareScheme(scheme.slug)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                        comparedSchemeSlugs.includes(scheme.slug)
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                          : "border-white/15 bg-white/5 text-zinc-300 hover:border-emerald-400/50 hover:text-emerald-300"
                      }`}
                    >
                      {comparedSchemeSlugs.includes(scheme.slug) ? (
                        <>
                          <Check className="h-3 w-3" /> In Compare ({comparedSchemeSlugs.indexOf(scheme.slug) + 1}/3)
                        </>
                      ) : (
                        <>
                          <Scale className="h-3 w-3" /> + Compare
                        </>
                      )}
                    </button>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-300">
                      {scheme.ministry}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      Verified: {scheme.lastVerified}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      {scheme.title.en}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                      {scheme.summary.en}
                    </p>
                  </div>

                  {/* Sky-Blue NEEDS_INFORMATION Reassurance Banner */}
                  {isNeedsInfo && (
                    <div className="rounded-xl border border-sky-400/40 bg-sky-500/10 p-3 text-xs text-sky-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Info className="h-4 w-4 text-sky-300 shrink-0" />
                        <span>
                          <strong>We need one more detail. This is not a rejection.</strong>{" "}
                          Missing required fields:{" "}
                          {evaluation.missingRequiredRules
                            .map((r) => String(r.rule.field))
                            .join(", ")}
                        </span>
                      </div>
                      <Link
                        to="/find"
                        className="rounded-lg bg-sky-400 px-3 py-1 text-xs font-bold text-zinc-950 shrink-0"
                      >
                        Complete Missing Info
                      </Link>
                    </div>
                  )}

                  {/* Hard Failure Explanation */}
                  {isNotMatched && evaluation.failedHardRules.length > 0 && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                      <strong className="text-rose-100">
                        Blocking Hard Eligibility Rule ({evaluation.failedHardRules.length}):
                      </strong>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {evaluation.failedHardRules.map((r) => (
                          <li key={r.rule.id}>
                            <span className="font-semibold">{String(r.rule.field)}:</span>{" "}
                            {r.rule.message.en} (
                            <span className="text-rose-300/80">{r.rule.source.clause}</span>)
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Matched Benefit Tiers */}
                  {evaluation.applicableBenefitTiers.length > 0 && !isNotMatched && (
                    <div className="rounded-xl border border-[#FFCD75]/30 bg-[#FFCD75]/10 p-3 text-xs">
                      <div className="font-bold text-[#FFCD75] mb-1">
                        Sourced Government Benefit Tier Unlocked (Zero Suitability Inflation):
                      </div>
                      {evaluation.applicableBenefitTiers.map((tier) => (
                        <div
                          key={tier.id}
                          className="text-zinc-200 flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>• {tier.benefit.label.en}</span>
                          <a
                            href={tier.source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#FFCD75] hover:underline"
                          >
                            {tier.source.clause} <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right Column: Suitability Score & 3-Gate Action Buttons */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-950/70 p-4 lg:w-72 shrink-0">
                  <div>
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Gate 1 Suitability Fit</span>
                      <span className="text-[10px] uppercase tracking-wider text-zinc-400">
                        {evaluation.score !== null ? "Non-Sensitive" : "Gate Blocked"}
                      </span>
                    </div>
                    {evaluation.score !== null ? (
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="font-display text-3xl font-bold text-[#FFCD75]">
                          {evaluation.score}
                        </span>
                        <span className="text-xs text-zinc-400">/ 100 fit score</span>
                      </div>
                    ) : (
                      <div className="mt-1 text-sm font-bold text-zinc-400">
                        Score: N/A (<code className="text-rose-300">null</code>)
                      </div>
                    )}

                    <div className="mt-2 text-[11px] text-zinc-400">
                      Passed {evaluation.passedRules.length} of {scheme.rules.length} rules •{" "}
                      Rate:{" "}
                      <strong className="text-white">
                        {scheme.finance.annualInterestRate}% p.a.
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Link
                      to={`/schemes/${scheme.slug}`}
                      onClick={() => setSelectedSchemeSlug(scheme.slug)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200"
                    >
                      Inspect Full Clause Evidence <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenGate2(scheme.slug)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#FFCD75]/40 bg-[#FFCD75]/15 px-2.5 py-2 text-[11px] font-semibold text-[#FFCD75] hover:bg-[#FFCD75]/25 cursor-pointer"
                      >
                        <Calculator className="h-3.5 w-3.5" /> Gate 2 EMI
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenGate3(scheme.slug)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
                      >
                        <FileCheck2 className="h-3.5 w-3.5 text-sky-400" /> Gate 3 Docs
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Next Gate CTA Banner */}
      <GlassCard
        variant="glass"
        className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4"
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
            Proceed to Gate 2 & Gate 3
          </div>
          <p className="text-sm font-semibold text-white">
            Compare loan repayment schedules or find verified State Channelizing Agencies near{" "}
            {profile.district}.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/affordability"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFCD75] px-4 py-2.5 text-xs font-bold text-zinc-950"
          >
            <Calculator className="h-4 w-4" /> Gate 2: Affordability Simulator
          </Link>
          <Link
            to="/partners"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
          >
            <MapPin className="h-4 w-4 text-emerald-400" /> Gate 3: Verified SCA Locator
          </Link>
        </div>
      </GlassCard>
    </div>
  );
};
