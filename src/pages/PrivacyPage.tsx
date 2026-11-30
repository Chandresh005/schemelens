import React, { useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import { useJourney } from "@/context/JourneyContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  Lock,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  EyeOff,
  Clock,
} from "lucide-react";

export const PrivacyPage: React.FC = () => {
  const { language } = useLanguage();
  const {
    guestUid,
    hasStorageConsent,
    hasReferralConsent,
    grantAndSaveProfile,
    deleteAllUserData,
  } = useJourney();

  const [storageChecked, setStorageChecked] = useState(hasStorageConsent);
  const [referralChecked, setReferralChecked] = useState(hasReferralConsent);
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  const handleWithdrawAndDelete = async () => {
    await deleteAllUserData();
    setStorageChecked(false);
    setReferralChecked(false);
    setActionStatus(
      `All consent records revoked and all stored profiles & referrals permanently purged for guest UID ${guestUid}.`
    );
  };

  const handleSyncCloud = async () => {
    await grantAndSaveProfile(
      { storage: storageChecked, referral: referralChecked },
      language
    );
    setActionStatus(
      `Consents updated (profile_storage=${storageChecked}, partner_referral=${referralChecked}) for guest UID ${guestUid}.`
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
          DPDP Act 2023 • Consent, Data Minimization & 1-Click Right to Erasure
        </span>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
          Privacy, Anonymous Session & Data Controls
        </h1>
        <p className="text-xs text-zinc-400">
          SchemeLens enforces Row-Level Security (`owner_uid = auth.uid()`), granular purpose-specific consent checks, and strict data minimization.
        </p>
      </div>

      {/* Anonymous Session Identity Card */}
      <GlassCard variant="solid" className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-white">
              Authenticated Anonymous Session Identity
            </h2>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            RLS Ownership Bound
          </span>
        </div>

        <div className="rounded-xl border border-white/10 bg-zinc-950 p-3.5 text-xs font-mono text-zinc-300">
          auth.uid() = <span className="text-[#FFCD75] font-bold">{guestUid}</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
            <div className="flex items-center gap-1.5 font-bold text-emerald-300">
              <EyeOff className="h-3.5 w-3.5" /> Zero Raw Document Storage
            </div>
            <p className="mt-1 text-zinc-400">
              Uploaded certificate scans are processed locally in browser memory and immediately discarded (`rawImageDiscarded = true`).
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
            <div className="flex items-center gap-1.5 font-bold text-sky-300">
              <Lock className="h-3.5 w-3.5" /> No Aadhaar Persistence
            </div>
            <p className="mt-1 text-zinc-400">
              Our storage sanitizer strips any 12-digit Aadhaar or raw image payload before writing to Supabase or local storage.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-3">
            <div className="flex items-center gap-1.5 font-bold text-[#FFCD75]">
              <Clock className="h-3.5 w-3.5" /> 30-Day Auto-Expiry TTL
            </div>
            <p className="mt-1 text-zinc-400">
              Consented profile records automatically set <code className="text-zinc-200">expires_at = now() + 30 days</code>.
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Granular Consent Controls */}
      <GlassCard variant="solid" className="p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-white">
          Manage Purpose-Specific Consents (Policy Version `v3.2-2026-11`)
        </h2>

        <div className="space-y-3">
          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/70 p-4 cursor-pointer">
            <div className="space-y-1">
              <div className="text-xs font-bold text-white">
                1. Profile Storage Consent (`purpose = 'profile_storage'`)
              </div>
              <p className="text-xs text-zinc-400">
                Required by database RLS before inserting or updating your structured eligibility profile in <code className="text-zinc-200">public.profiles</code>.
              </p>
            </div>
            <input
              type="checkbox"
              checked={storageChecked}
              onChange={(e) => setStorageChecked(e.target.checked)}
              className="mt-1 h-5 w-5 rounded accent-[#FFCD75]"
            />
          </label>

          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/70 p-4 cursor-pointer">
            <div className="space-y-1">
              <div className="text-xs font-bold text-white">
                2. Partner Referral Consent (`purpose = 'partner_referral'`)
              </div>
              <p className="text-xs text-zinc-400">
                Required by database RLS before creating a referral packet in <code className="text-zinc-200">public.referrals</code> for a State Channelizing Agency or Nodal Bank.
              </p>
            </div>
            <input
              type="checkbox"
              checked={referralChecked}
              onChange={(e) => setReferralChecked(e.target.checked)}
              className="mt-1 h-5 w-5 rounded accent-[#FFCD75]"
            />
          </label>
        </div>

        {actionStatus && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            {actionStatus}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleSyncCloud}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Save Consents & Test RLS Write
          </button>

          <button
            type="button"
            onClick={handleWithdrawAndDelete}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" /> Withdraw Consent & Delete All My Data
          </button>
        </div>
      </GlassCard>
    </div>
  );
};
