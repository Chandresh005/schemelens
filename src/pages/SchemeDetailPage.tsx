import React from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge, type SchemeStatusType } from "@/components/ui/status-badge";
import { RuleRow } from "@/components/shared/RuleRow";
import { useJourney } from "@/context/JourneyContext";
import { formatINR } from "@/lib/utils";
import {
  ArrowLeft,
  Calculator,
  FileCheck2,
  MapPin,
  ExternalLink,
  Scale,
  Award,
} from "lucide-react";

function toVerificationBadge(
  v: "verified" | "self_reviewed_demo" | "unverified"
): SchemeStatusType {
  if (v === "verified") return "VERIFIED";
  if (v === "self_reviewed_demo") return "SELF_REVIEWED_DEMO";
  return "UNVERIFIED";
}

export const SchemeDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    evaluatedResults,
    setSelectedSchemeSlug,
    openApplicationModal,
    comparedSchemeSlugs,
    toggleCompareScheme,
  } = useJourney();

  const evaluation =
    evaluatedResults.find((r) => r.scheme.slug === slug) ?? evaluatedResults[0];
  const { scheme } = evaluation;

  const handleGoToGate = (path: string) => {
    setSelectedSchemeSlug(scheme.slug);
    navigate(path);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/results"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 hover:text-[#FFCD75]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to All Evaluated Schemes
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={evaluation.status} />
          <StatusBadge status={toVerificationBadge(scheme.verificationStatus)} />
        </div>
      </div>

      {/* Scheme Hero Card */}
      <GlassCard variant="solid" className="p-6 sm:p-8 space-y-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
              {scheme.ministry} • {scheme.nodalAgency}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {scheme.title.en}
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              {scheme.summary.en}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-4 lg:w-64 shrink-0 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Provenance Metadata
            </div>
            <div className="text-xs text-zinc-300">
              Version:{" "}
              <strong className="text-white">
                v{scheme.version}.0 ({scheme.status})
              </strong>
            </div>
            <div className="text-xs text-zinc-300">
              Effective Date: <strong className="text-white">{scheme.effectiveFrom}</strong>
            </div>
            <div className="text-xs text-zinc-300">
              Last Verified:{" "}
              <strong className="text-emerald-300">{scheme.lastVerified}</strong>
            </div>
            <a
              href={scheme.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#FFCD75] hover:underline"
            >
              Official Guidelines Circular <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Financial Parameters Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-2xl border border-white/10 bg-zinc-950/70 p-4 text-xs">
          <div>
            <span className="text-zinc-400 block">Loan Range</span>
            <span className="font-bold text-white">
              {formatINR(scheme.finance.minLoanAmount ?? 15000)} –{" "}
              {formatINR(scheme.finance.maxLoanAmount)}
            </span>
          </div>
          <div>
            <span className="text-zinc-400 block">Concessional Interest Rate</span>
            <span className="font-bold text-emerald-300">
              {scheme.finance.annualInterestRate}% p.a.
            </span>
          </div>
          <div>
            <span className="text-zinc-400 block">Subsidy & Mechanism</span>
            <span className="font-bold text-[#FFCD75]">
              {scheme.finance.defaultSubsidyPercent}% (
              {scheme.finance.subsidyMechanism.replace(/_/g, " ")})
            </span>
          </div>
          <div>
            <span className="text-zinc-400 block">Max Repayment Tenure</span>
            <span className="font-bold text-white">
              Up to {scheme.finance.maxTenureYears} Years (
              {scheme.finance.moratoriumMonths}m moratorium)
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => handleGoToGate("/affordability")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FFCD75] px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#eab85c] cursor-pointer"
          >
            <Calculator className="h-4 w-4" /> Simulate Loan & Subsidy EMI (Gate 2)
          </button>
          <button
            type="button"
            onClick={() => handleGoToGate("/readiness")}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
          >
            <FileCheck2 className="h-4 w-4 text-sky-400" /> Open Document Checklist & OCR (Gate 3)
          </button>
          <button
            type="button"
            onClick={() => handleGoToGate("/partners")}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
          >
            <MapPin className="h-4 w-4 text-emerald-400" /> Locate Verified SCAs & Banks
          </button>
          <button
            type="button"
            onClick={() => toggleCompareScheme(scheme.slug)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
              comparedSchemeSlugs.includes(scheme.slug)
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                : "border-white/15 bg-white/5 text-zinc-200 hover:border-emerald-400/50"
            }`}
          >
            <Scale className="h-4 w-4 text-emerald-400" />
            {comparedSchemeSlugs.includes(scheme.slug)
              ? "In Comparison Tray"
              : "+ Add to Compare"}
          </button>
        </div>
      </GlassCard>

      {/* Rule-by-Rule Clause Audit */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
              <Scale className="h-3.5 w-3.5" /> Deterministic Rule-by-Rule Clause Audit
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-white">
              Every Rule Checked Against Your Profile ({evaluation.evaluatedRules.length} Rules)
            </h2>
          </div>
        </div>

        <div className="space-y-3">
          {evaluation.evaluatedRules.map((detail) => (
            <RuleRow key={detail.rule.id} detail={detail} />
          ))}
        </div>
      </div>

      {/* Sourced Benefit Tiers Section */}
      {scheme.benefitTiers.length > 0 && (
        <GlassCard variant="solid" className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#FFCD75]" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Sourced Benefit Tiers (Represented Separately from Suitability Score)
              </h2>
              <p className="text-xs text-zinc-400">
                Documented government subsidy or interest concessions by applicant category/area, citing their exact official circular clause.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {scheme.benefitTiers.map((tier) => {
              const isMatched = evaluation.applicableBenefitTiers.some(
                (m) => m.id === tier.id
              );
              return (
                <div
                  key={tier.id}
                  className={`rounded-xl border p-4 text-xs ${
                    isMatched
                      ? "border-[#FFCD75] bg-[#FFCD75]/10"
                      : "border-white/10 bg-zinc-950/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{tier.source.title}</span>
                    {isMatched && (
                      <span className="rounded-full bg-[#FFCD75] px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                        APPLIES TO YOU
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-zinc-200">{tier.benefit.label.en}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
                    <span>{tier.source.clause}</span>
                    <a
                      href={tier.source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#FFCD75] hover:underline inline-flex items-center gap-1"
                    >
                      Verify Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}
    </div>
  );
};
