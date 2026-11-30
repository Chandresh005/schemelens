import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/ui/glass-card";
import { useJourney } from "@/context/JourneyContext";
import { useLanguage } from "@/context/LanguageContext";
import { WisprFlowVoiceBar, FieldMic } from "@/components/shared/WisprFlowVoiceBar";
import { SmartDocumentScanner } from "@/components/shared/SmartDocumentScanner";
import { SAMPLE_PERSONAS, STATES_DISTRICTS_MAP } from "@/data/seedData";
import { formatINR } from "@/lib/utils";
import {
  User,
  IndianRupee,
  Briefcase,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Edit3,
  GraduationCap,
} from "lucide-react";

export const FindWizardPage: React.FC = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const {
    profile,
    updateProfileFields,
    loadSamplePersona,
    hasStorageConsent,
    hasReferralConsent,
    grantAndSaveProfile,
    markFindSchemeCompleted,
  } = useJourney();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [consentStorage, setConsentStorage] = useState<boolean>(hasStorageConsent);
  const [consentReferral, setConsentReferral] = useState<boolean>(hasReferralConsent);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const states = Object.keys(STATES_DISTRICTS_MAP);
  const districtsForState =
    (profile.state && STATES_DISTRICTS_MAP[profile.state]) ||
    STATES_DISTRICTS_MAP["Maharashtra"];

  const handleStateChange = (newState: string) => {
    const firstDistrict = STATES_DISTRICTS_MAP[newState]?.[0] ?? "";
    updateProfileFields({
      state: newState,
      district: firstDistrict,
      isSamplePersona: false,
    });
  };

  const handleCompleteWizard = async () => {
    markFindSchemeCompleted();
    if (consentStorage || consentReferral) {
      await grantAndSaveProfile(
        { storage: consentStorage, referral: consentReferral },
        language
      );
      setSaveMessage("Consents recorded and profile saved under RLS anonymous session.");
    }
    navigate("/results");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Sample Persona Quick Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
            Gate 1 • Multi-Modal Applicant Intake
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            Find Your Eligible Schemes & Benefit Tiers
          </h1>
          <p className="text-xs text-zinc-400">
            Complete the 4-step wizard manually, dictate in Hindi/English with Wispr Flow, or scan your certificates on-device.
          </p>
        </div>

        {/* Sample Personas */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-zinc-400 mr-1">
            <Sparkles className="inline h-3 w-3 text-[#FFCD75] mr-1" />
            Sample Profiles:
          </span>
          {SAMPLE_PERSONAS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => loadSamplePersona(p.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                profile.samplePersonaId === p.id && profile.isSamplePersona
                  ? "border-[#FFCD75] bg-[#FFCD75]/20 text-[#FFCD75]"
                  : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {p.label.split(" ")[0]} ({p.badge.split("•")[0].trim()})
            </button>
          ))}
        </div>
      </div>

      {/* Multi-Modal Fast Track: Wispr Flow Voice Bar + On-Device Document OCR Scanner */}
      <div className="space-y-4">
        <WisprFlowVoiceBar
          onConfirmProfile={(fields, sourceLabel) =>
            updateProfileFields(fields, sourceLabel)
          }
        />

        <SmartDocumentScanner
          onConfirmExtracted={(fields, sourceTag) =>
            updateProfileFields(fields, sourceTag)
          }
        />
      </div>

      {/* 4-Step Progress Indicator */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { num: 1, title: "1. Basic & Location", icon: User },
          { num: 2, title: "2. Income & Loan", icon: IndianRupee },
          {
            num: 3,
            title:
              profile.userType === "student"
                ? "3. Course Details"
                : "3. Enterprise Details",
            icon: profile.userType === "student" ? GraduationCap : Briefcase,
          },
          { num: 4, title: "4. Review & Consent", icon: ShieldCheck },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = step === item.num;
          const isDone = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num as 1 | 2 | 3 | 4)}
              className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                isActive
                  ? "border-[#FFCD75] bg-[#FFCD75]/15 text-white"
                  : isDone
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-white/10 bg-zinc-900/70 text-zinc-400 hover:bg-zinc-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-xs font-semibold truncate">{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* Step Content on Solid Readable Surface (.surface-solid) */}
      <GlassCard variant="solid" className="p-6 sm:p-8">
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Step 1: Applicant Identity, Location & Benefit Tier Attributes
              </h2>
              <p className="text-xs text-zinc-400">
                Required hard-gate fields determine rule eligibility. Category and Gender are used strictly for sourced government benefit tiers—never for suitability scoring.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Full Name */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="fullName" className="text-xs font-semibold text-zinc-200">
                    Full Name
                  </label>
                  <FieldMic
                    fieldLabel="Full Name"
                    mode="text"
                    onConfirmValue={(val) =>
                      updateProfileFields(
                        { fullName: String(val), isSamplePersona: false },
                        "Wispr Field Mic"
                      )
                    }
                  />
                </div>
                <input
                  id="fullName"
                  type="text"
                  value={profile.fullName ?? ""}
                  onChange={(e) =>
                    updateProfileFields({
                      fullName: e.target.value,
                      isSamplePersona: false,
                    })
                  }
                  placeholder="e.g., Sunita Devi"
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                />
              </div>

              {/* Age */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="age" className="text-xs font-semibold text-zinc-200">
                    Age (Years) <span className="text-[#FFCD75]">*</span>
                  </label>
                  <FieldMic
                    fieldLabel="Age"
                    mode="number"
                    onConfirmValue={(val) =>
                      updateProfileFields(
                        { age: Number(val), isSamplePersona: false },
                        "Wispr Field Mic"
                      )
                    }
                  />
                </div>
                <input
                  id="age"
                  type="number"
                  min={15}
                  max={85}
                  value={profile.age ?? ""}
                  onChange={(e) =>
                    updateProfileFields({
                      age: e.target.value ? Number(e.target.value) : undefined,
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                />
              </div>

              {/* Applicant Journey Mode (Entrepreneur-First with Student branch) */}
              <div>
                <label htmlFor="userType" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  Applicant Journey Type <span className="text-[#FFCD75]">*</span>
                </label>
                <select
                  id="userType"
                  value={profile.userType ?? "entrepreneur"}
                  onChange={(e) =>
                    updateProfileFields({
                      userType: e.target.value as "entrepreneur" | "student",
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                >
                  <option value="entrepreneur">
                    Entrepreneur / Self-Employment / MSME / SHG
                  </option>
                  <option value="student">
                    Higher Education Student (Education Loan)
                  </option>
                </select>
              </div>

              {/* Rural / Urban */}
              <div>
                <label htmlFor="isRural" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  Project / Residence Area Type
                </label>
                <select
                  id="isRural"
                  value={profile.isRural ? "rural" : "urban"}
                  onChange={(e) =>
                    updateProfileFields({
                      isRural: e.target.value === "rural",
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                >
                  <option value="rural">
                    Rural Area (Higher PMEGP 35% Subsidy Tier)
                  </option>
                  <option value="urban">
                    Urban Area (PMEGP 25% Subsidy Tier)
                  </option>
                </select>
              </div>

              {/* State */}
              <div>
                <label htmlFor="state" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  State / UT <span className="text-[#FFCD75]">*</span>
                </label>
                <select
                  id="state"
                  value={profile.state ?? "Maharashtra"}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                >
                  {states.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* District */}
              <div>
                <label htmlFor="district" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  District <span className="text-[#FFCD75]">*</span>
                </label>
                <select
                  id="district"
                  value={profile.district ?? districtsForState[0]}
                  onChange={(e) =>
                    updateProfileFields({
                      district: e.target.value,
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                >
                  {districtsForState.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>

              {/* Social Category */}
              <div>
                <label htmlFor="category" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  Social Category (For Target Rules & Sourced Benefit Tiers)
                </label>
                <select
                  id="category"
                  value={profile.category ?? "SC"}
                  onChange={(e) =>
                    updateProfileFields({
                      category: e.target.value as
                        | "SC"
                        | "ST"
                        | "OBC"
                        | "General"
                        | "EWS",
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                >
                  <option value="SC">Scheduled Caste (SC)</option>
                  <option value="ST">Scheduled Tribe (ST)</option>
                  <option value="OBC">Other Backward Class (OBC)</option>
                  <option value="EWS">Economically Weaker Section (EWS)</option>
                  <option value="General">General Category</option>
                </select>
              </div>

              {/* Gender */}
              <div>
                <label htmlFor="gender" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  Gender (For Women-Specific Schemes & Concessional Tiers)
                </label>
                <select
                  id="gender"
                  value={profile.gender ?? "Female"}
                  onChange={(e) =>
                    updateProfileFields({
                      gender: e.target.value as "Female" | "Male" | "Other",
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                >
                  <option value="Female">
                    Female (Eligible for Mahila Samriddhi & Stand-Up India)
                  </option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Step 2: Household Income & Credit Requirement
              </h2>
              <p className="text-xs text-zinc-400">
                Used to check income ceilings (e.g., NSFDC ₹3,00,000 p.a. limit) and compute your Gate 2 EMI-to-Income affordability traffic light.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Annual Family Income */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="annualIncome" className="text-xs font-semibold text-zinc-200">
                    Annual Household Income (₹) <span className="text-[#FFCD75]">*</span>
                  </label>
                  <FieldMic
                    fieldLabel="Annual Household Income"
                    mode="number"
                    onConfirmValue={(val) =>
                      updateProfileFields(
                        { annualIncome: Number(val), isSamplePersona: false },
                        "Wispr Field Mic"
                      )
                    }
                  />
                </div>
                <input
                  id="annualIncome"
                  type="number"
                  step={5000}
                  min={0}
                  value={profile.annualIncome ?? ""}
                  onChange={(e) =>
                    updateProfileFields({
                      annualIncome: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                />
                {typeof profile.annualIncome === "number" && (
                  <p className="mt-1 text-[11px] text-emerald-300">
                    Formatted: {formatINR(profile.annualIncome)} / year (~
                    {formatINR(Math.round(profile.annualIncome / 12))} / month)
                  </p>
                )}
              </div>

              {/* Requested Loan Amount */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="requestedLoan" className="text-xs font-semibold text-zinc-200">
                    Requested Loan Amount (₹) <span className="text-[#FFCD75]">*</span>
                  </label>
                  <FieldMic
                    fieldLabel="Requested Loan Amount"
                    mode="number"
                    onConfirmValue={(val) =>
                      updateProfileFields(
                        { requestedLoan: Number(val), isSamplePersona: false },
                        "Wispr Field Mic"
                      )
                    }
                  />
                </div>
                <input
                  id="requestedLoan"
                  type="number"
                  step={10000}
                  min={10000}
                  value={profile.requestedLoan ?? ""}
                  onChange={(e) =>
                    updateProfileFields({
                      requestedLoan: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                      isSamplePersona: false,
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                />
                {typeof profile.requestedLoan === "number" && (
                  <p className="mt-1 text-[11px] text-[#FFCD75]">
                    Formatted: {formatINR(profile.requestedLoan)}
                  </p>
                )}
              </div>

              {/* Existing Business */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  Do you already have an operational business?
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      updateProfileFields({
                        existingBusiness: false,
                        businessStage: "startup",
                        isSamplePersona: false,
                      })
                    }
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      profile.existingBusiness === false
                        ? "border-[#FFCD75] bg-[#FFCD75]/20 text-[#FFCD75]"
                        : "border-white/15 bg-zinc-950 text-zinc-300"
                    }`}
                  >
                    No (New / Greenfield Unit)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateProfileFields({
                        existingBusiness: true,
                        businessStage: "expansion",
                        isSamplePersona: false,
                      })
                    }
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      profile.existingBusiness === true
                        ? "border-[#FFCD75] bg-[#FFCD75]/20 text-[#FFCD75]"
                        : "border-white/15 bg-zinc-950 text-zinc-300"
                    }`}
                  >
                    Yes (Running Enterprise)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            {profile.userType === "student" ? (
              <>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Step 3: Higher Education Course Details (Student Branch)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Used to evaluate NSFDC Educational Loan Scheme rules (full-time professional/technical course at a recognized institution).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-200 mb-1.5">
                      Course Category
                    </label>
                    <select
                      value={profile.courseType ?? "Engineering"}
                      onChange={(e) =>
                        updateProfileFields({
                          courseType: e.target.value,
                          isSamplePersona: false,
                        })
                      }
                      className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                    >
                      <option value="Engineering">Engineering & Technology</option>
                      <option value="Medical">Medical & Allied Health</option>
                      <option value="Management">Management / MBA</option>
                      <option value="Professional/Technical">
                        Professional / Technical Diploma
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-200 mb-1.5">
                      Total Course Fee Estimate (₹)
                    </label>
                    <input
                      type="number"
                      step={25000}
                      value={profile.courseFee ?? 800000}
                      onChange={(e) =>
                        updateProfileFields({
                          courseFee: Number(e.target.value),
                          isSamplePersona: false,
                        })
                      }
                      className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Step 3: Enterprise Sector, Project Cost & Own Contribution
                  </h2>
                  <p className="text-xs text-zinc-400">
                    PMEGP and Stand-Up India require greenfield (`existingBusiness = false`) units, whereas PMMY Mudra supports both new and existing non-farm micro-enterprises.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="businessSector"
                      className="block text-xs font-semibold text-zinc-200 mb-1.5"
                    >
                      Business / Enterprise Sector <span className="text-[#FFCD75]">*</span>
                    </label>
                    <select
                      id="businessSector"
                      value={profile.businessSector ?? "Artisan/Handicraft"}
                      onChange={(e) =>
                        updateProfileFields({
                          businessSector: e.target.value,
                          isSamplePersona: false,
                        })
                      }
                      className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                    >
                      <option value="Artisan/Handicraft">
                        Artisan / Handicraft / Tailoring
                      </option>
                      <option value="Manufacturing">
                        Manufacturing / Processing / Food Unit
                      </option>
                      <option value="Services">
                        Service Enterprise (IT, Repair, Salon)
                      </option>
                      <option value="Trading">
                        Trading / Retail Shop / Kirana
                      </option>
                      <option value="Agri-allied">
                        Agri-Allied (Dairy, Poultry, Fishery)
                      </option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="projectCost" className="text-xs font-semibold text-zinc-200">
                        Estimated Total Project Cost (₹) <span className="text-[#FFCD75]">*</span>
                      </label>
                      <FieldMic
                        fieldLabel="Project Cost"
                        mode="number"
                        onConfirmValue={(val) =>
                          updateProfileFields(
                            { projectCost: Number(val), isSamplePersona: false },
                            "Wispr Field Mic"
                          )
                        }
                      />
                    </div>
                    <input
                      id="projectCost"
                      type="number"
                      step={10000}
                      value={profile.projectCost ?? ""}
                      onChange={(e) =>
                        updateProfileFields({
                          projectCost: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                          isSamplePersona: false,
                        })
                      }
                      className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#FFCD75]"
                    />
                    {typeof profile.projectCost === "number" && (
                      <p className="mt-1 text-[11px] text-zinc-400">
                        Formatted: {formatINR(profile.projectCost)}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Step 4: Review Answers & Purpose-Specific DPDP Consents
              </h2>
              <p className="text-xs text-zinc-400">
                Verify your profile details below. You can run Gate 1–3 locally in your browser without cloud storage, or grant explicit consent to save your profile or prepare an SCA referral.
              </p>
            </div>

            {/* Review Summary Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-2xl border border-white/10 bg-zinc-950/70 p-4 text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Identity & Location</span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 text-[#FFCD75] hover:underline cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="font-semibold text-white">
                  {profile.fullName || "Unnamed Applicant"} • {profile.age ?? "—"} yrs
                </p>
                <p className="text-zinc-300">
                  {profile.district}, {profile.state} (
                  {profile.isRural ? "Rural" : "Urban"})
                </p>
                <p className="text-zinc-400">
                  Category: {profile.category} • Gender: {profile.gender}
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Financials</span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1 text-[#FFCD75] hover:underline cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="font-semibold text-emerald-300">
                  Income:{" "}
                  {typeof profile.annualIncome === "number"
                    ? formatINR(profile.annualIncome)
                    : "Missing"}
                </p>
                <p className="font-semibold text-[#FFCD75]">
                  Loan:{" "}
                  {typeof profile.requestedLoan === "number"
                    ? formatINR(profile.requestedLoan)
                    : "Missing"}
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Project / Course</span>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1 text-[#FFCD75] hover:underline cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p className="font-semibold text-white">
                  {profile.userType === "student"
                    ? `Student (${profile.courseType})`
                    : `${profile.businessSector} (${
                        profile.existingBusiness ? "Existing" : "New Unit"
                      })`}
                </p>
                <p className="text-zinc-300">
                  Project Cost:{" "}
                  {typeof profile.projectCost === "number"
                    ? formatINR(profile.projectCost)
                    : "Not specified"}
                </p>
              </div>
            </div>

            {/* Separate Purpose-Specific Consents */}
            <div className="space-y-3 rounded-2xl border border-[#FFCD75]/30 bg-[#FFCD75]/5 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
                Granular Purpose-Specific Consents (DPDP Act Compliant)
              </div>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentStorage}
                  onChange={(e) => setConsentStorage(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 accent-[#FFCD75]"
                />
                <span className="text-xs text-zinc-200">
                  <strong className="text-white">
                    Purpose 1 — Profile Storage Consent (`profile_storage`):
                  </strong>{" "}
                  I consent to storing my structured eligibility inputs for 30 days under my anonymous guest session so I can resume my application. (Raw document images and Aadhaar numbers are never stored.)
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentReferral}
                  onChange={(e) => setConsentReferral(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 accent-[#FFCD75]"
                />
                <span className="text-xs text-zinc-200">
                  <strong className="text-white">
                    Purpose 2 — Partner Referral Consent (`partner_referral`):
                  </strong>{" "}
                  I consent to sharing my prepared dossier summary with my chosen State Channelizing Agency (SCA) or nodal bank branch when I click "Create Referral".
                </span>
              </label>
            </div>

            {saveMessage && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                {saveMessage}
              </div>
            )}
          </div>
        )}

        {/* Wizard Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" /> Previous Step
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFCD75] px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#eab85c] cursor-pointer"
            >
              Continue to Step {step + 1} <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCompleteWizard}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-300 shadow-lg cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" /> Evaluate All Schemes (Gate 1 Results)
            </button>
          )}
        </div>
      </GlassCard>
    </div>
  );
};
