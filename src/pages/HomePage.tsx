import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import HeroSection, { type HeroGoalMode } from "@/components/ui/glassmorphism-trust-hero";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge, type SchemeStatusType } from "@/components/ui/status-badge";
import { SchemeSyncManager } from "@/components/shared/SchemeSyncManager";
import { useJourney } from "@/context/JourneyContext";
import { SAMPLE_PERSONAS } from "@/data/seedData";
import {
  ShieldCheck,
  Calculator,
  FileCheck2,
  MapPin,
  Mic,
  FileScan,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Scale,
  Lock,
  ExternalLink,
} from "lucide-react";

function toVerificationBadge(
  v: "verified" | "self_reviewed_demo" | "unverified"
): SchemeStatusType {
  if (v === "verified") return "VERIFIED";
  if (v === "self_reviewed_demo") return "SELF_REVIEWED_DEMO";
  return "UNVERIFIED";
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    schemes,
    evaluatedResults,
    loadSamplePersona,
    profile,
    updateProfileFields,
    comparedSchemeSlugs,
    toggleCompareScheme,
  } = useJourney();

  const [selectedGoal, setSelectedGoal] = useState<HeroGoalMode>("all");
  const [browseCategoryFilter, setBrowseCategoryFilter] = useState<
    "all" | "business" | "education" | "agri" | "women" | "state_green"
  >("all");
  const [catalogSearch, setCatalogSearch] = useState<string>("");

  const handleSelectGoal = (goal: HeroGoalMode) => {
    setSelectedGoal(goal);
    if (goal === "business") {
      setBrowseCategoryFilter("business");
      updateProfileFields({
        userType: "entrepreneur",
        isSamplePersona: false,
      });
      navigate("/find");
    } else if (goal === "education") {
      setBrowseCategoryFilter("education");
      updateProfileFields({
        userType: "student",
        age: profile.age && profile.age <= 35 ? profile.age : 21,
        courseType: profile.courseType || "Engineering",
        courseFee: profile.courseFee || 800000,
        requestedLoan: profile.requestedLoan || 600000,
        fullTimeCourse: true,
        recognizedCourse: true,
        isSamplePersona: false,
      });
      navigate("/find");
    } else {
      setBrowseCategoryFilter("all");
      const el = document.getElementById("browse-all-schemes-catalog");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleFindMyMatch = (goal: HeroGoalMode) => {
    if (goal === "business") {
      updateProfileFields({ userType: "entrepreneur", isSamplePersona: false });
      navigate("/find");
    } else if (goal === "education") {
      updateProfileFields({ userType: "student", isSamplePersona: false });
      navigate("/find");
    } else {
      setBrowseCategoryFilter("all");
      const el = document.getElementById("browse-all-schemes-catalog");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      } else {
        navigate("/results");
      }
    }
  };

  const filteredCatalogResults = evaluatedResults.filter(({ scheme }) => {
    const q = catalogSearch.trim().toLowerCase();
    if (q) {
      const hay = `${scheme.title.en} ${scheme.title.hi} ${scheme.summary.en} ${scheme.ministry} ${scheme.nodalAgency} ${scheme.eligibleSectors.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (browseCategoryFilter === "business") {
      return scheme.beneficiaryType === "entrepreneur";
    }
    if (browseCategoryFilter === "education") {
      return scheme.beneficiaryType === "student";
    }
    if (browseCategoryFilter === "agri") {
      return (
        scheme.eligibleSectors.includes("Agri-allied") ||
        scheme.slug.includes("dairy") ||
        scheme.slug.includes("agri") ||
        scheme.slug.includes("pmfme")
      );
    }
    if (browseCategoryFilter === "women") {
      return (
        scheme.slug.includes("mahila") ||
        scheme.slug.includes("swarnima") ||
        scheme.slug.includes("nari") ||
        scheme.slug.includes("lakhpati") ||
        scheme.slug.includes("udyogini") ||
        scheme.rules.some((r) => r.field === "gender" && r.value === "Female") ||
        scheme.benefitTiers.some((t) =>
          t.appliesWhen.some((c) => c.field === "gender" && c.value === "Female")
        )
      );
    }
    if (browseCategoryFilter === "state_green") {
      return (
        scheme.jurisdiction === "state" ||
        scheme.slug.includes("green") ||
        scheme.slug.includes("surya") ||
        scheme.slug.includes("swachhta")
      );
    }
    return true;
  });

  const handleLoadPersonaAndGo = (personaId: string, destination: string) => {
    loadSamplePersona(personaId);
    navigate(destination);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* 1. Integrated Glassmorphism Trust Hero (/components/ui/glassmorphism-trust-hero.tsx) */}
      <HeroSection
        badgeText="3-Gate AI Scheme & Loan Feasibility Platform"
        titleLine1="Right Scheme."
        titleHighlight="Honest EMI."
        titleLine3="Ready Application."
        description="Discover central, state, and NSFDC/NBCFDC/NSTFDC schemes with clause-cited eligibility, upfront vs. back-ended subsidy affordability math, Wispr Flow bilingual voice input, and on-device OCR document verification."
        primaryCtaText="Find my match"
        secondaryCtaText="Simulate Loan & Subsidy EMI"
        selectedGoal={selectedGoal}
        onSelectGoal={handleSelectGoal}
        onFindMyMatch={handleFindMyMatch}
        onPrimaryClick={() => navigate("/find")}
        onSecondaryClick={() => navigate("/affordability")}
      />

      {/* 2. Quick-Launch Sample Personas Bar */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-8 relative z-20">
        <GlassCard variant="strong" className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
                <Sparkles className="h-3.5 w-3.5" /> Instant Judge & Citizen Demo Profiles
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-white">
                Test the 3-Gate Engine with Realistic Indian Applicant Personas
              </h2>
              <p className="text-xs text-zinc-400">
                Click any persona to pre-load their profile and inspect rule-by-rule eligibility, benefit tiers, and repayment schedules.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {SAMPLE_PERSONAS.map((persona) => {
                const isCurrent =
                  profile.samplePersonaId === persona.id && profile.isSamplePersona;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => handleLoadPersonaAndGo(persona.id, "/results")}
                    className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      isCurrent
                        ? "border-[#FFCD75] bg-[#FFCD75]/15 text-white"
                        : "border-white/10 bg-zinc-900/90 text-zinc-200 hover:border-[#FFCD75]/50 hover:bg-zinc-900"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white group-hover:text-[#FFCD75]">
                          {persona.label}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                          {persona.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400 line-clamp-2">
                        {persona.utteranceSample}
                      </p>
                    </div>
                    <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#FFCD75]">
                      Inspect Results <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </GlassCard>
      </section>

      {/* 3. The 3-Gate Architecture Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFCD75]/30 bg-[#FFCD75]/10 px-3 py-1 text-xs font-semibold text-[#FFCD75]">
            <Scale className="h-3.5 w-3.5" /> Auditable Decision Architecture
          </span>
          <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-white">
            Why SchemeLens Uses a 3-Gate Architecture
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Most portals dump generic scheme lists or guess eligibility with black-box AI. SchemeLens separates{" "}
            <strong className="text-zinc-200">Deterministic Eligibility</strong>,{" "}
            <strong className="text-zinc-200">Financial Feasibility</strong>, and{" "}
            <strong className="text-zinc-200">Application Readiness</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Gate 1 */}
          <GlassCard variant="solid" className="p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-bold text-emerald-300">
                  01 • GATE 1
                </span>
                <ShieldCheck className="h-6 w-6 text-emerald-400" />
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                Deterministic Rule Eligibility & Sourced Benefit Tiers
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Every hard rule (Age, Income Ceiling, Loan Limit, Target Category, Sector) is checked against official government clauses. Any hard failure immediately returns{" "}
                <code className="text-rose-300">NOT_MATCHED</code> with{" "}
                <code className="text-rose-300">score = null</code>. Missing fields return sky-blue{" "}
                <code className="text-sky-300">NEEDS_INFORMATION</code>—never a false rejection.
              </p>
              <ul className="space-y-1.5 text-xs text-zinc-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  Zero caste/gender points in suitability ranking
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  Sourced Benefit Tiers (e.g., PMEGP 35% vs. 25% subsidy)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  Interactive What-If Sliders for instant simulation
                </li>
              </ul>
            </div>
            <Link
              to="/results"
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
            >
              Explore Gate 1 Results <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </GlassCard>

          {/* Gate 2 */}
          <GlassCard variant="solid" className="p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-[#FFCD75]/15 border border-[#FFCD75]/30 px-2.5 py-1 text-xs font-bold text-[#FFCD75]">
                  02 • GATE 2
                </span>
                <Calculator className="h-6 w-6 text-[#FFCD75]" />
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                Loan & Subsidy Affordability Simulator
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Eligible does not always mean affordable. Gate 2 models Monthly, Quarterly, Half-Yearly, and Yearly repayment schedules, upfront vs. back-ended credit-linked subsidies, moratorium interest capitalization, and commercial benchmark savings.
              </p>
              <ul className="space-y-1.5 text-xs text-zinc-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#FFCD75] shrink-0" />
                  Exact ₹1 final-period principal reconciliation
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#FFCD75] shrink-0" />
                  Upfront vs. Back-Ended Margin Money subsidy toggle
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#FFCD75] shrink-0" />
                  Educational ≤30% / ≤50% EMI-to-Income Traffic Light
                </li>
              </ul>
            </div>
            <Link
              to="/affordability"
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-[#FFCD75]/40 bg-[#FFCD75]/15 px-4 py-2.5 text-xs font-semibold text-[#FFCD75] hover:bg-[#FFCD75]/25"
            >
              Launch EMI & Subsidy Calculator <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </GlassCard>

          {/* Gate 3 */}
          <GlassCard variant="solid" className="p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-sky-500/15 border border-sky-500/30 px-2.5 py-1 text-xs font-bold text-sky-300">
                  03 • GATE 3
                </span>
                <FileCheck2 className="h-6 w-6 text-sky-400" />
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                On-Device OCR Readiness, Dossier & SCA Routing
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Audit your documents with our 5-Point Document Eligibility Checker before visiting the bank. Export a print-ready Citizen Preparation Dossier and locate your nearest verified State Channelizing Agency (SCA) or nodal bank branch.
              </p>
              <ul className="space-y-1.5 text-xs text-zinc-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  On-device OCR + 5-Point Document Eligibility Audit
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  Print & PDF Preparation Dossier generator
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  Haversine GPS distance sorting for verified SCAs
                </li>
              </ul>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <Link
                to="/readiness"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <FileCheck2 className="h-3.5 w-3.5 text-sky-400" /> Readiness
              </Link>
              <Link
                to="/partners"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-400" /> Find SCAs
              </Link>
            </div>
          </GlassCard>
        </div>
      </section>

      {/* 4. Multi-Modal Assistive Input Banner (Wispr Flow + On-Device OCR) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <GlassCard variant="glass" className="p-6 sm:p-8 border-[#FFCD75]/30">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FFCD75]/40 bg-[#FFCD75]/10 px-3 py-1 text-xs font-semibold text-[#FFCD75]">
                <Mic className="h-3.5 w-3.5" /> Wispr Flow Voice + <FileScan className="h-3.5 w-3.5" /> On-Device Document OCR
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                Speak in Hindi or English—or Scan Documents to Auto-Fill Safely
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Our deterministic bilingual number accumulator understands Indian currency speech (e.g.,{" "}
                <em className="text-[#FFCD75]">"मेरी सालाना आय तीन लाख नहीं डेढ़ लाख है और ढाई लाख का लोन चाहिए"</em>) with 6-token bounded self-correction. Every voice or OCR extraction opens a mandatory{" "}
                <strong className="text-white">"This is what we heard" ConfirmCard</strong> so no field is ever mutated silently.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/find")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FFCD75] px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#eab85c] cursor-pointer"
                >
                  <Mic className="h-4 w-4" /> Try Wispr Voice & Document Auto-Fill
                </button>
                <Link
                  to="/privacy"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
                >
                  <Lock className="h-3.5 w-3.5 text-emerald-400" /> View DPDP Privacy Safeguards
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-4">
                <div className="text-xs font-bold text-[#FFCD75]">30-Case Voice Parser</div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Handles <code className="text-zinc-200">सवा लाख</code> (₹1.25L), <code className="text-zinc-200">डेढ़ लाख</code> (₹1.5L), <code className="text-zinc-200">ढाई लाख</code> (₹2.5L), Indian commas, and mid-sentence self-corrections.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-900/90 p-4">
                <div className="text-xs font-bold text-emerald-300">5-Point OCR Audit</div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Verifies Income Certificate ceilings, Caste Certificate authorities, reference formats, and FY recency locally in memory.
                </p>
              </div>
            </div>
          </div>
        </GlassCard>
      </section>

      {/* 5. Browse All Schemes Interactive Directory */}
      <section
        id="browse-all-schemes-catalog"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-24"
      >
        <SchemeSyncManager />

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
              Browse All Schemes Directory ({filteredCatalogResults.length} of{" "}
              {schemes.length} Published Schemes Shown)
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              {browseCategoryFilter === "education"
                ? "Higher Education, Overseas Scholarships & Skill Schemes"
                : browseCategoryFilter === "business"
                ? "Entrepreneurship, MSME & Apex Corporation Schemes"
                : browseCategoryFilter === "agri"
                ? "Agriculture, Dairy, NABARD & Food Processing Schemes"
                : browseCategoryFilter === "women"
                ? "Women Entrepreneurship, Lakhpati Didi & SHG Schemes"
                : browseCategoryFilter === "state_green"
                ? "State SCA, Solar Clean-Energy & Green Mobility Schemes"
                : "All Clause-Verified Central, State, Higher Education, Agri & Women Schemes"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Filter schemes by keyword, ministry, or sector..."
              className="w-64 rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs text-white placeholder:text-zinc-400 focus:border-[#FFCD75] outline-none"
            />
            <Link
              to="/find"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFCD75] hover:underline"
            >
              Run Personalized 3-Gate Check <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Category Filter Pills for Browse All Schemes */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all" as const, label: `All Schemes (${schemes.length})` },
            { id: "business" as const, label: "Business & MSME" },
            { id: "education" as const, label: "Higher Education & Fellowships" },
            { id: "agri" as const, label: "Agriculture, Dairy & Food Processing" },
            { id: "women" as const, label: "Women & SHG Empowerment" },
            { id: "state_green" as const, label: "State SCAs, Solar & Clean-Tech" },
          ].map((tab) => {
            const active = browseCategoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBrowseCategoryFilter(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-[#FFCD75] text-zinc-950 shadow-sm"
                    : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredCatalogResults.map((res) => (
            <GlassCard key={res.scheme.id} variant="solid" className="p-5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge status={res.status} />
                  <StatusBadge status={toVerificationBadge(res.scheme.verificationStatus)} />
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    {res.scheme.nodalAgency} • v{res.scheme.version}.0
                  </span>
                  <h3 className="mt-0.5 font-display text-base font-bold text-white">
                    {res.scheme.title.en}
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400 line-clamp-2">
                    {res.scheme.summary.en}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-zinc-950/60 p-2.5 text-xs">
                  <div>
                    <span className="text-[10px] text-zinc-400 block">Interest / Subsidy</span>
                    <span className="font-semibold text-white">
                      {res.scheme.finance.annualInterestRate}% p.a. •{" "}
                      {res.scheme.finance.defaultSubsidyPercent > 0
                        ? `${res.scheme.finance.defaultSubsidyPercent}% Subsidy`
                        : "Concessional"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 block">Suitability Fit</span>
                    <span className="font-semibold text-[#FFCD75]">
                      {res.score !== null ? `${res.score} / 100` : "N/A (Gate 1)"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <Link
                  to={`/schemes/${res.scheme.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFCD75] hover:underline"
                >
                  Inspect {res.scheme.rules.length} Clause Rules <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => toggleCompareScheme(res.scheme.slug)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    comparedSchemeSlugs.includes(res.scheme.slug)
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                      : "border-white/15 bg-white/5 text-zinc-300 hover:border-emerald-400/50 hover:text-emerald-300"
                  }`}
                >
                  <Scale className="h-3 w-3" />
                  {comparedSchemeSlugs.includes(res.scheme.slug) ? "Comparing" : "+ Compare"}
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      </section>
    </div>
  );
};
