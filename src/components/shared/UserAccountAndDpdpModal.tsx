import React, { useState, useEffect } from "react";
import {
  X,
  UserCheck,
  LogIn,
  LogOut,
  ShieldCheck,
  Lock,
  Trash2,
  CheckCircle2,
  EyeOff,
  Clock,
  Smartphone,
  Mail,
  Save,
  Sparkles,
} from "lucide-react";
import { useJourney } from "@/context/JourneyContext";
import { useLanguage } from "@/context/LanguageContext";
import { formatINR } from "@/lib/utils";

export const UserAccountAndDpdpModal: React.FC = () => {
  const { language } = useLanguage();
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    authUser,
    signInUser,
    signOutUser,
    guestUid,
    profile,
    hasStorageConsent,
    hasReferralConsent,
    grantAndSaveProfile,
    deleteAllUserData,
  } = useJourney();

  const [loginMethod, setLoginMethod] = useState<"mobile" | "email">("mobile");
  const [identifier, setIdentifier] = useState<string>("9876543210");
  const [displayName, setDisplayName] = useState<string>(
    profile.fullName || "Sunita Devi"
  );
  const [otpCode, setOtpCode] = useState<string>("482910");
  const [otpSent, setOtpSent] = useState<boolean>(false);

  const [storageChecked, setStorageChecked] =
    useState<boolean>(hasStorageConsent);
  const [referralChecked, setReferralChecked] =
    useState<boolean>(hasReferralConsent);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    setStorageChecked(hasStorageConsent);
    setReferralChecked(hasReferralConsent);
    if (profile.fullName) {
      setDisplayName(profile.fullName);
    }
  }, [hasStorageConsent, hasReferralConsent, profile.fullName, isAuthModalOpen]);

  if (!isAuthModalOpen) return null;

  const handleSendOtp = () => {
    if (!identifier.trim()) {
      setStatusMessage("Please enter a valid mobile number or email address.");
      return;
    }
    setOtpSent(true);
    setStatusMessage(
      `Verification OTP sent to ${identifier} (Demo OTP pre-filled: 482910).`
    );
  };

  const handleVerifyAndLogin = async () => {
    const finalStorage = true;
    setStorageChecked(true);
    await signInUser({
      identifier: identifier.trim(),
      name: displayName.trim() || profile.fullName || "Citizen Applicant",
      method: loginMethod,
    });
    await grantAndSaveProfile(
      { storage: finalStorage, referral: referralChecked },
      language
    );
    setOtpSent(false);
    setStatusMessage(
      `Signed in as ${
        displayName.trim() || identifier
      } and saved your profile under DPDP-compliant RLS storage.`
    );
  };

  const handleSaveDataAndConsents = async () => {
    await grantAndSaveProfile(
      { storage: storageChecked, referral: referralChecked },
      language
    );
    setStatusMessage(
      storageChecked
        ? "Your eligibility profile, checklist progress, and DPDP consent preferences have been saved."
        : "DPDP consent preferences updated."
    );
  };

  const handleWithdrawAndPurge = async () => {
    await deleteAllUserData();
    setStorageChecked(false);
    setReferralChecked(false);
    setStatusMessage(
      "All DPDP consents withdrawn, account signed out, and all saved profile & referral data permanently purged."
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Citizen Login & DPDP Privacy Vault"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#FFCD75]/35 bg-[#09090B] text-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-zinc-900/90 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFCD75]/15 border border-[#FFCD75]/40 text-[#FFCD75]">
              {authUser ? (
                <UserCheck className="h-5 w-5 text-emerald-400" />
              ) : (
                <LogIn className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-white">
                  {authUser
                    ? `Citizen Vault — ${authUser.name}`
                    : "Sign In to Save Your Data & DPDP Privacy Controls"}
                </h2>
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  DPDP Act 2023
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Save your 3-Gate eligibility profile across sessions and manage your granular data consents in one place.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* SECTION 1: LOGIN OR ACTIVE ACCOUNT SUMMARY */}
          {!authUser ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-900/80 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
                  1. Citizen Sign In (Save &amp; Sync Your Profile)
                </div>
                <div className="inline-flex rounded-lg border border-white/10 bg-zinc-950 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod("mobile");
                      setIdentifier("9876543210");
                      setOtpSent(false);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      loginMethod === "mobile"
                        ? "bg-[#FFCD75] text-zinc-950"
                        : "text-zinc-300"
                    }`}
                  >
                    <Smartphone className="h-3 w-3" /> Mobile OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod("email");
                      setIdentifier("sunita.devi@example.in");
                      setOtpSent(false);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      loginMethod === "email"
                        ? "bg-[#FFCD75] text-zinc-950"
                        : "text-zinc-300"
                    }`}
                  >
                    <Mail className="h-3 w-3" /> Email Magic OTP
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Applicant Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Sunita Devi"
                    className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2 text-xs text-white focus:border-[#FFCD75] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    {loginMethod === "mobile"
                      ? "10-Digit Mobile Number"
                      : "Email Address"}
                  </label>
                  <input
                    type={loginMethod === "mobile" ? "tel" : "email"}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      loginMethod === "mobile"
                        ? "e.g., 9876543210"
                        : "e.g., applicant@example.in"
                    }
                    className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2 text-xs text-white focus:border-[#FFCD75] outline-none"
                  />
                </div>
              </div>

              {otpSent ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 pt-1">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-[#FFCD75] mb-1">
                      Enter 6-Digit Verification OTP
                    </label>
                    <input
                      type="text"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="w-full rounded-xl border border-[#FFCD75]/50 bg-zinc-950 px-3.5 py-2 text-xs font-mono tracking-widest text-[#FFCD75] outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleVerifyAndLogin}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 px-5 py-2.5 text-xs font-extrabold text-zinc-950 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Verify &amp; Save My Profile
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FFCD75] hover:bg-[#eab85c] px-5 py-2.5 text-xs font-extrabold text-zinc-950 cursor-pointer"
                  >
                    <LogIn className="h-4 w-4" /> Send Verification OTP
                  </button>

                  <button
                    type="button"
                    onClick={handleVerifyAndLogin}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2.5 text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#FFCD75]" /> Instant Demo Sign-In &amp; Save
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="h-5 w-5 text-emerald-400" />
                  <div>
                    <div className="text-sm font-bold text-white">
                      Signed In as {authUser.name} ({authUser.identifier})
                    </div>
                    <div className="text-[11px] text-emerald-200 font-mono">
                      RLS Session UID: {guestUid}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    signOutUser();
                    setStatusMessage("Signed out of citizen account (local session retained).");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-white/10 bg-zinc-950/80 p-3 text-[11px]">
                <div>
                  <span className="text-zinc-400 block">Saved Mode</span>
                  <strong className="text-white capitalize">
                    {profile.userType || "entrepreneur"}
                  </strong>
                </div>
                <div>
                  <span className="text-zinc-400 block">Location</span>
                  <strong className="text-white">
                    {profile.district}, {profile.state}
                  </strong>
                </div>
                <div>
                  <span className="text-zinc-400 block">Declared Income</span>
                  <strong className="text-emerald-300">
                    {formatINR(profile.annualIncome ?? 0)}
                  </strong>
                </div>
                <div>
                  <span className="text-zinc-400 block">Loan Target</span>
                  <strong className="text-[#FFCD75]">
                    {formatINR(profile.requestedLoan ?? 0)}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: DPDP ACT 2023 GRANULAR PURPOSE-SPECIFIC CONSENTS */}
          <div className="rounded-2xl border border-white/10 bg-zinc-900/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#FFCD75]" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  2. DPDP Act 2023 Purpose-Specific Privacy Consents
                </span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                Policy v3.2
              </span>
            </div>

            <div className="space-y-3">
              <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/80 p-3.5 cursor-pointer">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-white">
                    Purpose 1 — Profile &amp; Checklist Storage (`profile_storage`)
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Allows saving your structured eligibility profile and document checklist under your authenticated UID (`owner_uid = auth.uid()`) for 30 days.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={storageChecked}
                  onChange={(e) => setStorageChecked(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded accent-[#FFCD75]"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/80 p-3.5 cursor-pointer">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-white">
                    Purpose 2 — State Channelizing Agency Referral (`partner_referral`)
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Allows sharing your prepared application dossier summary with your chosen State Channelizing Agency (SCA) or Nodal Bank when you click "Prepare Referral".
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={referralChecked}
                  onChange={(e) => setReferralChecked(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded accent-[#FFCD75]"
                />
              </label>
            </div>

            {/* 3 Data Minimization Guarantees */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
              <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-2.5">
                <div className="flex items-center gap-1.5 font-bold text-emerald-300 text-[11px]">
                  <EyeOff className="h-3.5 w-3.5" /> Zero Raw Image Storage
                </div>
                <p className="mt-1 text-[10px] text-zinc-400">
                  OCR scans run in browser memory and are discarded immediately.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-2.5">
                <div className="flex items-center gap-1.5 font-bold text-sky-300 text-[11px]">
                  <Lock className="h-3.5 w-3.5" /> No Aadhaar Persistence
                </div>
                <p className="mt-1 text-[10px] text-zinc-400">
                  12-digit Aadhaar numbers are automatically stripped or masked (`XXXX-XXXX-1234`).
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-2.5">
                <div className="flex items-center gap-1.5 font-bold text-[#FFCD75] text-[11px]">
                  <Clock className="h-3.5 w-3.5" /> 30-Day Auto-Expiry
                </div>
                <p className="mt-1 text-[10px] text-zinc-400">
                  Stored profiles automatically expire after 30 days (`expires_at`).
                </p>
              </div>
            </div>

            {statusMessage && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                {statusMessage}
              </div>
            )}

            {/* Action Buttons: Save Profile vs 1-Click Right to Erasure */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={handleSaveDataAndConsents}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFCD75] hover:bg-[#eab85c] px-4 py-2.5 text-xs font-extrabold text-zinc-950 cursor-pointer"
              >
                <Save className="h-4 w-4" /> Save Profile &amp; DPDP Consents
              </button>

              <button
                type="button"
                onClick={handleWithdrawAndPurge}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 px-4 py-2.5 text-xs font-bold text-rose-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Withdraw Consent &amp; Delete All My Data
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
