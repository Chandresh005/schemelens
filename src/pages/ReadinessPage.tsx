import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge, type SchemeStatusType } from "@/components/ui/status-badge";
import { SmartDocumentScanner } from "@/components/shared/SmartDocumentScanner";
import { useJourney } from "@/context/JourneyContext";
import { useLanguage } from "@/context/LanguageContext";
import { calculateFinanceScenario } from "@/packages/engine/finance";
import { createPartnerReferral } from "@/lib/supabaseAdapter";
import { formatINR } from "@/lib/utils";
import { jsPDF } from "jspdf";
import {
  FileCheck2,
  Printer,
  Download,
  Send,
  CheckSquare,
  Square,
  ShieldAlert,
  MapPin,
} from "lucide-react";

export const ReadinessPage: React.FC = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const {
    profile,
    updateProfileFields,
    evaluatedResults,
    selectedSchemeSlug,
    setSelectedSchemeSlug,
    checkedDocumentIds,
    toggleDocumentChecked,
    partners,
    hasReferralConsent,
    grantAndSaveProfile,
    markReferralPrepared,
  } = useJourney();

  const evaluation =
    evaluatedResults.find((r) => r.scheme.slug === selectedSchemeSlug) ??
    evaluatedResults[0];
  const { scheme } = evaluation;

  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    partners[0]?.id ?? ""
  );
  const [consentReferralChecked, setConsentReferralChecked] =
    useState<boolean>(hasReferralConsent);
  const [referralFeedback, setReferralFeedback] = useState<string | null>(null);

  const financeScenario = calculateFinanceScenario({
    principal: Math.min(
      profile.requestedLoan ?? scheme.finance.minLoanAmount ?? 50000,
      scheme.finance.maxLoanAmount
    ),
    annualInterestRate: scheme.finance.annualInterestRate,
    tenureYears: Math.min(5, scheme.finance.maxTenureYears),
    repaymentFrequency: scheme.finance.repaymentFrequency,
    moratoriumMonths: scheme.finance.moratoriumMonths,
    moratoriumInterestCapitalized: scheme.finance.moratoriumInterestCapitalized,
    subsidyMechanism: scheme.finance.subsidyMechanism,
    subsidyPercent: scheme.finance.defaultSubsidyPercent,
    annualHouseholdIncome: profile.annualIncome,
    benchmarkCommercialRate: scheme.finance.benchmarkCommercialRate,
  });

  const totalDocs = scheme.documents.length;
  const preparedDocsCount = scheme.documents.filter(
    (d) => checkedDocumentIds[d.id]
  ).length;
  const readinessPct =
    totalDocs > 0 ? Math.round((preparedDocsCount / totalDocs) * 100) : 100;

  const badgeStatus: SchemeStatusType =
    financeScenario.affordability.verdict === "INSUFFICIENT_INCOME_DATA"
      ? "NEEDS_INFORMATION"
      : financeScenario.affordability.verdict;

  const handleDownloadPdfDossier = () => {
    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.text("SchemeLens v3.2 - Citizen Application Preparation Dossier", 14, 18);
    doc.setFontSize(9);
    doc.text(
      "DISCLAIMER: Information & preparation dossier only. Not an official government sanction letter.",
      14,
      25
    );

    doc.setFontSize(11);
    doc.text(
      `Applicant: ${profile.fullName || "Applicant"} (${profile.age ?? "-"} yrs)`,
      14,
      35
    );
    doc.text(
      `Location: ${profile.district}, ${profile.state} (${
        profile.isRural ? "Rural" : "Urban"
      })`,
      14,
      41
    );
    doc.text(
      `Declared Annual Household Income: ${formatINR(profile.annualIncome ?? 0)}`,
      14,
      47
    );
    doc.text(
      `Requested Loan Amount: ${formatINR(profile.requestedLoan ?? 0)}`,
      14,
      53
    );

    doc.setFontSize(12);
    doc.text(`Selected Scheme: ${scheme.title.en} (v${scheme.version}.0)`, 14, 65);
    doc.setFontSize(10);
    doc.text(
      `Gate 1 Eligibility Status: ${evaluation.status} | Suitability Fit: ${
        evaluation.score !== null ? `${evaluation.score}/100` : "N/A (Hard Gate)"
      }`,
      14,
      72
    );
    doc.text(
      `Gate 2 Monthly Equivalent EMI: ${formatINR(
        financeScenario.monthlyEquivalentEMI
      )} (${financeScenario.affordability.verdict})`,
      14,
      78
    );
    doc.text(
      `Gate 3 Document Readiness: ${preparedDocsCount} / ${totalDocs} documents (${readinessPct}%)`,
      14,
      84
    );

    doc.setFontSize(11);
    doc.text("Required Document Checklist:", 14, 96);
    let y = 103;
    scheme.documents.forEach((d) => {
      const checked = checkedDocumentIds[d.id] ? "[READY]" : "[PENDING]";
      doc.setFontSize(9);
      doc.text(`${checked} ${d.name.en} (${d.category})`, 16, y);
      y += 6;
    });

    doc.save(`SchemeLens_Dossier_${scheme.slug}.pdf`);
  };

  const handleCreateReferral = async () => {
    if (!consentReferralChecked) {
      setReferralFeedback(
        "Please check the 'partner_referral' consent box before creating a referral packet."
      );
      return;
    }
    await grantAndSaveProfile({ storage: true, referral: true }, language);
    const chosenPartner =
      partners.find((p) => p.id === selectedPartnerId) ?? partners[0];

    const created = await createPartnerReferral({
      profileId: "prof-active",
      schemeSlug: scheme.slug,
      schemeTitle: scheme.title.en,
      applicantName: profile.fullName || "Applicant",
      requestedAmount: profile.requestedLoan ?? 120000,
      partnerId: chosenPartner.id,
      partnerName: chosenPartner.name,
      documentAuditSummary: {
        overallStatus: "VERIFIED",
        passedCount: preparedDocsCount,
        totalCount: totalDocs,
      },
    });
    markReferralPrepared();
    setReferralFeedback(
      `Referral ${created.refCode} created for ${chosenPartner.name}. Redirecting to /track...`
    );
    setTimeout(() => navigate("/track"), 1000);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header & Print / PDF Export Bar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
            Gate 3 • Document Readiness, OCR Audit & Citizen Preparation Dossier
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            Application Readiness & Dossier Export
          </h1>
          <p className="text-xs text-zinc-400">
            Verify your mandatory documents, scan certificates locally to check format & ceiling rules, and print or download your preparation dossier.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
          >
            <Printer className="h-4 w-4 text-[#FFCD75]" /> Print Dossier
          </button>
          <button
            type="button"
            onClick={handleDownloadPdfDossier}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFCD75] px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#eab85c] cursor-pointer"
          >
            <Download className="h-4 w-4" /> Download PDF Dossier
          </button>
        </div>
      </div>

      {/* Scheme Switcher & 3-Gate Consolidated Summary Card */}
      <GlassCard variant="solid" className="p-6 space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <label htmlFor="readinessScheme" className="text-xs text-zinc-400 block">
              Preparing Dossier For Scheme:
            </label>
            <select
              id="readinessScheme"
              value={scheme.slug}
              onChange={(e) => setSelectedSchemeSlug(e.target.value)}
              className="mt-1 rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2 text-sm font-bold text-white"
            >
              {evaluatedResults.map((r) => (
                <option key={r.scheme.id} value={r.scheme.slug}>
                  {r.scheme.title.en} ({r.status})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge status={evaluation.status} />
            <StatusBadge status={badgeStatus} />
          </div>
        </div>

        {/* 3-Gate Summary Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 rounded-2xl border border-white/10 bg-zinc-950/70 p-4 text-xs">
          <div>
            <span className="text-zinc-400 block">Gate 1: Rule Eligibility</span>
            <span className="mt-0.5 font-bold text-white block">
              {evaluation.status} ({evaluation.passedRules.length}/{scheme.rules.length} rules passed)
            </span>
            <span className="text-[11px] text-[#FFCD75]">
              Suitability Fit: {evaluation.score !== null ? `${evaluation.score}/100` : "N/A"}
            </span>
          </div>

          <div>
            <span className="text-zinc-400 block">Gate 2: Loan & Subsidy EMI</span>
            <span className="mt-0.5 font-bold text-white block">
              {formatINR(financeScenario.monthlyEquivalentEMI)} / mo equivalent
            </span>
            <span className="text-[11px] text-emerald-300">
              Subsidy: {formatINR(financeScenario.subsidyAmount)} (
              {scheme.finance.defaultSubsidyPercent}%)
            </span>
          </div>

          <div>
            <span className="text-zinc-400 block">Gate 3: Document Readiness</span>
            <span className="mt-0.5 font-bold text-white block">
              {preparedDocsCount} of {totalDocs} Documents Ready ({readinessPct}%)
            </span>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${readinessPct}%` }}
              />
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Interactive Document Checklist */}
      <GlassCard variant="solid" className="p-6 space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-sky-400" />
              Categorized Document Checklist for {scheme.title.en}
            </h2>
            <p className="text-xs text-zinc-400">
              Check off each document as you gather it. All documents must be presented in original at your designated SCA or bank branch.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {scheme.documents.map((doc) => {
            const isChecked = Boolean(checkedDocumentIds[doc.id]);
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => toggleDocumentChecked(doc.id)}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer ${
                  isChecked
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-white/10 bg-zinc-950/60 hover:bg-zinc-900"
                }`}
              >
                {isChecked ? (
                  <CheckSquare className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Square className="h-5 w-5 text-zinc-500 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-white">
                      {doc.name.en}
                    </span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-zinc-300">
                      {doc.category}
                    </span>
                    {doc.mandatory && (
                      <span className="text-[10px] font-semibold text-[#FFCD75]">
                        Mandatory
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">{doc.name.hi}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong>Non-Authenticity & Verification Disclosure:</strong> This checklist and our on-device OCR scanner verify format patterns and scheme thresholds only. They do not certify government document authenticity or replace physical verification by the sanctioning authority.
          </span>
        </div>
      </GlassCard>

      {/* Embedded On-Device OCR & 5-Point Document Checker */}
      <div className="no-print">
        <SmartDocumentScanner
          onConfirmExtracted={(fields, tag) => updateProfileFields(fields, tag)}
        />
      </div>

      {/* Create Sample Partner Referral Section */}
      <GlassCard variant="solid" className="no-print p-6 space-y-4 border-[#FFCD75]/30">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
              Hand-Off to Verified State Channelizing Agency (SCA) / Nodal Bank
            </span>
            <h2 className="font-display text-lg font-bold text-white">
              Prepare Citizen Referral Packet (Requires `partner_referral` Consent)
            </h2>
          </div>
          <Link
            to="/partners"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFCD75] hover:underline"
          >
            <MapPin className="h-3.5 w-3.5" /> Compare Partner Distances on Map
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="partnerSelect" className="block text-xs font-semibold text-zinc-200 mb-1">
              Select Verified SCA or Bank Branch
            </label>
            <select
              id="partnerSelect"
              value={selectedPartnerId}
              onChange={(e) => setSelectedPartnerId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-xs text-white"
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.district}, {p.state})
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer text-xs text-zinc-200">
          <input
            type="checkbox"
            checked={consentReferralChecked}
            onChange={(e) => setConsentReferralChecked(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-[#FFCD75]"
          />
          <span>
            I explicitly grant <strong>`partner_referral`</strong> consent to share my prepared application summary with the selected State Channelizing Agency or Nodal Bank.
          </span>
        </label>

        {referralFeedback && (
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-200">
            {referralFeedback}
          </div>
        )}

        <button
          type="button"
          onClick={handleCreateReferral}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-300 cursor-pointer"
        >
          <Send className="h-4 w-4" /> Create Partner Referral & Open Status Tracker
        </button>
      </GlassCard>
    </div>
  );
};
