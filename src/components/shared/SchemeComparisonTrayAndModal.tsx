import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Scale,
  X,
  CheckCircle2,
  Calculator,
  ArrowRight,
  ExternalLink,
  Award,
  FileCheck2,
} from "lucide-react";
import { useJourney } from "@/context/JourneyContext";
import { StatusBadge } from "@/components/ui/status-badge";
import { calculateFinanceScenario } from "@/packages/engine/finance";
import { formatINR } from "@/lib/utils";

function getShortCode(slug: string, title: string): string {
  if (slug.includes("pmegp")) return "PMEGP";
  if (slug.includes("mudra")) return "PMMY";
  if (slug.includes("mahila-samriddhi")) return "MSY";
  if (slug.includes("micro-credit")) return "NSFDC-MCF";
  if (slug.includes("term-loan")) return "NSFDC-TL";
  if (slug.includes("stand-up-india")) return "Stand-Up India";
  if (slug.includes("pm-ajay")) return "PM-AJAY";
  if (slug.includes("swachhta")) return "SUY";
  if (slug.includes("green-business")) return "Green Biz";
  if (slug.includes("vidyalaxmi")) return "PM-Vidyalaxmi";
  if (slug.includes("akanksha")) return "NBCFDC-Akanksha";
  if (slug.includes("ambedkar-overseas")) return "ACSIS Overseas";
  if (slug.includes("top-class")) return "Top-Class Edu";
  if (slug.includes("vishwakarma")) return "PM-Vishwakarma";
  if (slug.includes("shilpi")) return "Shilpi Samriddhi";
  if (slug.includes("educational-loan")) return "NSFDC-ELS";
  return title.split(" ").slice(0, 2).join(" ");
}

export const SchemeComparisonTrayAndModal: React.FC = () => {
  const navigate = useNavigate();
  const {
    comparedSchemeSlugs,
    toggleCompareScheme,
    clearComparedSchemes,
    isCompareModalOpen,
    setIsCompareModalOpen,
    evaluatedResults,
    schemes,
    profile,
    setSelectedSchemeSlug,
    openApplicationModal,
  } = useJourney();

  if (comparedSchemeSlugs.length === 0) return null;

  const selectedEvaluations = comparedSchemeSlugs
    .map(
      (slug) =>
        evaluatedResults.find((r) => r.scheme.slug === slug) ||
        (() => {
          const fallbackScheme = schemes.find((s) => s.slug === slug);
          return fallbackScheme
            ? evaluatedResults[0]
            : undefined;
        })()
    )
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const handleGoToAffordability = (slug: string) => {
    setSelectedSchemeSlug(slug);
    setIsCompareModalOpen(false);
    navigate("/affordability");
  };

  return (
    <>
      {/* Floating Bottom Comparison Bar (Matches user screenshot) */}
      <div className="no-print fixed bottom-5 left-1/2 z-40 -translate-x-1/2 w-[95%] max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-[#0d1520]/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
          {/* Left: Scale Icon + Compare Schemes (X/3 Selected) + Chip Pills */}
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[#10b981]">
              <Scale className="h-5 w-5" />
            </div>

            <div>
              <div className="text-xs font-extrabold text-white">
                Compare Schemes ({comparedSchemeSlugs.length}/3 Selected)
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {selectedEvaluations.map(({ scheme }) => (
                  <span
                    key={scheme.slug}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#1e293b] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-200"
                  >
                    <span>{getShortCode(scheme.slug, scheme.title.en)}</span>
                    <button
                      type="button"
                      onClick={() => toggleCompareScheme(scheme.slug)}
                      aria-label={`Remove ${scheme.title.en} from comparison`}
                      className="text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Clear + Compare Side-by-Side Button */}
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={clearComparedSchemes}
              className="text-xs font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              Clear
            </button>

            <button
              type="button"
              onClick={() => setIsCompareModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#10b981] hover:bg-[#059669] px-5 py-2.5 text-xs font-extrabold text-zinc-950 shadow-lg transition-all cursor-pointer"
            >
              Compare Side-by-Side
            </button>
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison Modal */}
      {isCompareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compare Schemes Side-by-Side"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6"
        >
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#09090B] text-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-zinc-900/90 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  <Scale className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Side-by-Side 3-Gate Scheme Comparison ({selectedEvaluations.length} Schemes)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Comparing Gate 1 Clause Eligibility, Gate 2 Concessional EMI &amp; Subsidy Savings, and Gate 3 Document Readiness for{" "}
                    <strong className="text-zinc-200">
                      {profile.fullName || "Current Applicant"}
                    </strong>{" "}
                    (Loan Request: {formatINR(profile.requestedLoan ?? 120000)})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCompareModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Comparison Matrix Table */}
            <div className="flex-1 overflow-x-auto overflow-y-auto p-6">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="w-48 py-3 pr-4 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Comparison Dimension
                    </th>
                    {selectedEvaluations.map(({ scheme, status }) => (
                      <th
                        key={scheme.slug}
                        className="py-3 px-4 align-top border-l border-white/10"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge status={status} />
                            <button
                              type="button"
                              onClick={() => toggleCompareScheme(scheme.slug)}
                              className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                              title="Remove from comparison"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="font-display text-sm font-bold text-white">
                            {scheme.title.en}
                          </div>
                          <div className="text-[11px] font-normal text-zinc-400">
                            {scheme.nodalAgency}
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {/* Row 1: Gate 1 Suitability & Rules Passed */}
                  <tr>
                    <td className="py-3.5 pr-4 font-bold text-zinc-300">
                      Gate 1: Eligibility &amp; Fit Score
                    </td>
                    {selectedEvaluations.map((ev) => (
                      <td
                        key={ev.scheme.slug}
                        className="py-3.5 px-4 border-l border-white/10"
                      >
                        <div className="font-bold text-[#FFCD75] text-sm">
                          {ev.score !== null
                            ? `${ev.score} / 100 Fit Score`
                            : "N/A (Hard Rule Blocked)"}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-400">
                          Passed {ev.passedRules.length} of{" "}
                          {ev.scheme.rules.length} statutory rules
                        </div>
                        {ev.failedHardRules.length > 0 && (
                          <div className="mt-1 text-[11px] text-rose-300">
                            Blocked by:{" "}
                            {ev.failedHardRules
                              .map((r) => String(r.rule.field))
                              .join(", ")}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Row 2: Interest Rate vs Benchmark */}
                  <tr>
                    <td className="py-3.5 pr-4 font-bold text-zinc-300">
                      Concessional Interest Rate
                    </td>
                    {selectedEvaluations.map(({ scheme }) => (
                      <td
                        key={scheme.slug}
                        className="py-3.5 px-4 border-l border-white/10"
                      >
                        <span className="font-display text-base font-extrabold text-emerald-400">
                          {scheme.finance.annualInterestRate}% p.a.
                        </span>
                        <span className="block text-[11px] text-zinc-400">
                          vs {scheme.finance.benchmarkCommercialRate}% Commercial Bank
                        </span>
                      </td>
                    ))}
                  </tr>

                  {/* Row 3: Government Capital Subsidy & Mechanism */}
                  <tr>
                    <td className="py-3.5 pr-4 font-bold text-zinc-300">
                      Government Subsidy &amp; Method
                    </td>
                    {selectedEvaluations.map(({ scheme }) => (
                      <td
                        key={scheme.slug}
                        className="py-3.5 px-4 border-l border-white/10"
                      >
                        <span className="font-bold text-[#FFCD75] text-sm">
                          {scheme.finance.defaultSubsidyPercent > 0
                            ? `${scheme.finance.defaultSubsidyPercent}% Capital Subsidy`
                            : "0% (Concessional Rate Only)"}
                        </span>
                        <span className="block text-[11px] text-zinc-400 capitalize">
                          Method:{" "}
                          {scheme.finance.subsidyMechanism.replace(/_/g, " ")}
                        </span>
                      </td>
                    ))}
                  </tr>

                  {/* Row 4: Loan Ceiling & Tenure */}
                  <tr>
                    <td className="py-3.5 pr-4 font-bold text-zinc-300">
                      Loan Ceiling &amp; Max Tenure
                    </td>
                    {selectedEvaluations.map(({ scheme }) => (
                      <td
                        key={scheme.slug}
                        className="py-3.5 px-4 border-l border-white/10"
                      >
                        <div className="font-bold text-white">
                          Up to {formatINR(scheme.finance.maxLoanAmount)}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          Max Tenure: {scheme.finance.maxTenureYears} yrs •{" "}
                          {scheme.finance.repaymentFrequency} •{" "}
                          {scheme.finance.moratoriumMonths}m moratorium
                        </div>
                      </td>
                    ))}
                  </tr>

                  {/* Row 5: Gate 2 Live EMI & Total Benefit Simulation */}
                  <tr>
                    <td className="py-3.5 pr-4 font-bold text-zinc-300">
                      Gate 2: Est. Monthly EMI &amp; Savings
                    </td>
                    {selectedEvaluations.map(({ scheme }) => {
                      const simPrincipal = Math.min(
                        Math.max(
                          profile.requestedLoan ??
                            scheme.finance.minLoanAmount ??
                            100000,
                          scheme.finance.minLoanAmount ?? 15000
                        ),
                        scheme.finance.maxLoanAmount
                      );
                      const fin = calculateFinanceScenario({
                        principal: simPrincipal,
                        annualInterestRate: scheme.finance.annualInterestRate,
                        tenureYears: Math.min(5, scheme.finance.maxTenureYears),
                        repaymentFrequency: scheme.finance.repaymentFrequency,
                        moratoriumMonths: scheme.finance.moratoriumMonths,
                        moratoriumInterestCapitalized:
                          scheme.finance.moratoriumInterestCapitalized,
                        subsidyMechanism: scheme.finance.subsidyMechanism,
                        subsidyPercent: scheme.finance.defaultSubsidyPercent,
                        annualHouseholdIncome: profile.annualIncome,
                        benchmarkCommercialRate:
                          scheme.finance.benchmarkCommercialRate,
                      });
                      return (
                        <td
                          key={scheme.slug}
                          className="py-3.5 px-4 border-l border-white/10 space-y-1"
                        >
                          <div className="font-bold text-white text-sm">
                            {formatINR(fin.monthlyEquivalentEMI)} / month eq.
                          </div>
                          <div className="text-[11px] text-emerald-300 font-semibold">
                            Total Benefit Saved:{" "}
                            {formatINR(
                              fin.commercialComparison
                                .totalBenefitIncludingSubsidy
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            (Simulated on {formatINR(simPrincipal)} over{" "}
                            {fin.tenureYears} yrs)
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Row 6: Unlocked Sourced Benefit Tiers */}
                  <tr>
                    <td className="py-3.5 pr-4 font-bold text-zinc-300">
                      Sourced Benefit Tiers Unlocked
                    </td>
                    {selectedEvaluations.map((ev) => (
                      <td
                        key={ev.scheme.slug}
                        className="py-3.5 px-4 border-l border-white/10"
                      >
                        {ev.applicableBenefitTiers.length > 0 ? (
                          <div className="space-y-1">
                            {ev.applicableBenefitTiers.map((t) => (
                              <div
                                key={t.id}
                                className="flex items-start gap-1.5 text-[11px] text-[#FFCD75]"
                              >
                                <Award className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                <span>{t.benefit.label.en}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-zinc-500">
                            Standard scheme terms apply
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Row 7: Gate 3 Required Documents */}
                  <tr>
                    <td className="py-3.5 pr-4 font-bold text-zinc-300">
                      Gate 3: Required Documents
                    </td>
                    {selectedEvaluations.map(({ scheme }) => (
                      <td
                        key={scheme.slug}
                        className="py-3.5 px-4 border-l border-white/10"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-zinc-200 mb-1">
                          <FileCheck2 className="h-3.5 w-3.5 text-sky-400" />
                          <span>{scheme.documents.length} Mandatory Docs</span>
                        </div>
                        <ul className="space-y-0.5 text-[11px] text-zinc-400">
                          {scheme.documents.map((d) => (
                            <li key={d.id} className="flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                              <span className="truncate">{d.name.en}</span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>

                  {/* Row 8: Direct Actions */}
                  <tr>
                    <td className="py-4 pr-4 font-bold text-zinc-300">
                      Next Action
                    </td>
                    {selectedEvaluations.map(({ scheme }) => (
                      <td
                        key={scheme.slug}
                        className="py-4 px-4 border-l border-white/10 space-y-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSchemeSlug(scheme.slug);
                            setIsCompareModalOpen(false);
                            navigate("/readiness");
                          }}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFCD75] hover:bg-[#eab85c] px-3 py-2 text-xs font-extrabold text-zinc-950 cursor-pointer"
                        >
                          Prepare Dossier (Gate 3) <ArrowRight className="h-3.5 w-3.5" />
                        </button>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleGoToAffordability(scheme.slug)}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#FFCD75]/40 bg-[#FFCD75]/15 px-2 py-1.5 text-[11px] font-semibold text-[#FFCD75] cursor-pointer"
                          >
                            <Calculator className="h-3 w-3" /> Gate 2 EMI
                          </button>
                          <a
                            href={scheme.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-white/10"
                          >
                            Official <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
