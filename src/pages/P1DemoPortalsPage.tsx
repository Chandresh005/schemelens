import React, { useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge, type SchemeStatusType } from "@/components/ui/status-badge";
import { SchemeSyncManager } from "@/components/shared/SchemeSyncManager";
import { useJourney } from "@/context/JourneyContext";
import {
  listAllReferralsForDemo,
  appendReferralStatusEvent,
  createPartnerReferral,
  type ReferralRecord,
} from "@/lib/supabaseAdapter";
import {
  Building2,
  ShieldCheck,
  PlusCircle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

function toVerificationBadge(
  v: "verified" | "self_reviewed_demo" | "unverified"
): SchemeStatusType {
  if (v === "verified") return "VERIFIED";
  if (v === "self_reviewed_demo") return "SELF_REVIEWED_DEMO";
  return "UNVERIFIED";
}

export const P1DemoPortalsPage: React.FC = () => {
  const location = useLocation();
  const { partners, schemes, profile, selectedScheme } = useJourney();

  const activeTab: "track" | "officer" | "admin" = location.pathname.includes(
    "officer"
  )
    ? "officer"
    : location.pathname.includes("admin")
    ? "admin"
    : "track";

  const [referrals, setReferrals] = useState<ReferralRecord[]>(() =>
    listAllReferralsForDemo()
  );
  const [officerState, setOfficerState] = useState<
    ReferralRecord["platformStatus"]
  >("partner_received");
  const [officerReason, setOfficerReason] = useState<string>(
    "Verified Income & Caste certificates at district SCA desk; forwarded for sanction."
  );

  const handleSeedDemoReferral = async () => {
    const partner = partners[0];
    await createPartnerReferral({
      profileId: "prof-demo",
      schemeSlug: selectedScheme.slug,
      schemeTitle: selectedScheme.title.en,
      applicantName: profile.fullName || "Sunita Devi (SAMPLE)",
      requestedAmount: profile.requestedLoan ?? 120000,
      partnerId: partner.id,
      partnerName: partner.name,
    });
    setReferrals(listAllReferralsForDemo());
  };

  const handleAppendStatus = async (refId: string) => {
    await appendReferralStatusEvent(refId, officerState, officerReason);
    setReferrals(listAllReferralsForDemo());
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header & P1 Demo Switcher */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2">
            <StatusBadge status="SAMPLE" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
              P1 Governance & Interoperability Demo Views
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            {activeTab === "track" && "Citizen Referral Status Timeline (/track)"}
            {activeTab === "officer" && "SCA Partner Officer Assigned Queue (/officer)"}
            {activeTab === "admin" && "Scheme Version Lifecycle Manager (/admin)"}
          </h1>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
          <Link
            to="/track"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "track"
                ? "bg-[#FFCD75] text-zinc-950 font-bold"
                : "text-zinc-300 hover:bg-white/10"
            }`}
          >
            P1: Track Referral
          </Link>
          <Link
            to="/officer"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "officer"
                ? "bg-[#FFCD75] text-zinc-950 font-bold"
                : "text-zinc-300 hover:bg-white/10"
            }`}
          >
            P1: Officer Queue
          </Link>
          <Link
            to="/admin"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "admin"
                ? "bg-[#FFCD75] text-zinc-950 font-bold"
                : "text-zinc-300 hover:bg-white/10"
            }`}
          >
            P1: Scheme Versions
          </Link>
        </div>
      </div>

      {/* TAB 1: /track */}
      {activeTab === "track" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSeedDemoReferral}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFCD75] px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" /> + Generate Sample SCA Referral
            </button>
          </div>

          {referrals.map((item) => (
            <GlassCard
              key={item.id}
              variant="solid"
              className="p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <span className="text-xs font-mono text-[#FFCD75]">
                    Referral Code: {item.refCode}
                  </span>
                  <h2 className="font-display text-lg font-bold text-white">
                    {item.partnerName} • {item.schemeTitle}
                  </h2>
                </div>
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold uppercase text-emerald-300">
                  Current Status: {item.platformStatus}
                </span>
              </div>

              {/* Append-Only Event Log */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Append-Only Referral Events (`public.referral_events`)
                </div>
                {item.events.map((ev, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/70 p-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white uppercase">
                          {ev.oldStatus ? `${ev.oldStatus} → ` : ""}
                          {ev.newStatus}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-[#FFCD75]">
                          source: {ev.source}
                        </span>
                      </div>
                      <p className="text-zinc-300">{ev.reason}</p>
                    </div>
                    <span className="text-[11px] text-zinc-500 shrink-0">
                      {new Date(ev.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* TAB 2: /officer */}
      {activeTab === "officer" && (
        <div className="space-y-4">
          <GlassCard variant="solid" className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#FFCD75]" />
                <h2 className="font-display text-lg font-bold text-white">
                  Partner Officer Assigned Lead Queue (RLS Scoped)
                </h2>
              </div>
            </div>

            {referrals.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-zinc-950/80 p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-white text-sm">
                      Applicant: {item.applicantName}
                    </span>{" "}
                    <span className="text-zinc-400">
                      ({item.refCode} • {item.partnerName})
                    </span>
                  </div>
                  <span className="rounded-full bg-[#FFCD75]/20 px-2.5 py-0.5 text-[#FFCD75] font-bold uppercase">
                    {item.platformStatus}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2 border-t border-white/10">
                  <select
                    value={officerState}
                    onChange={(e) =>
                      setOfficerState(
                        e.target.value as ReferralRecord["platformStatus"]
                      )
                    }
                    className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
                  >
                    <option value="prepared">prepared</option>
                    <option value="referral_sent">referral_sent</option>
                    <option value="partner_received">partner_received</option>
                    <option value="closed">closed</option>
                  </select>

                  <input
                    type="text"
                    value={officerReason}
                    onChange={(e) => setOfficerReason(e.target.value)}
                    placeholder="Reason for status transition..."
                    className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
                  />

                  <button
                    type="button"
                    onClick={() => handleAppendStatus(item.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Append Officer Status Event
                  </button>
                </div>
              </div>
            ))}
          </GlassCard>
        </div>
      )}

      {/* TAB 3: /admin */}
      {activeTab === "admin" && (
        <div className="space-y-4">
          <SchemeSyncManager />
          <GlassCard variant="solid" className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Versioned Scheme Repository (`public.scheme_versions`)
              </h2>
              <p className="text-xs text-zinc-400">
                Public citizens can only query `status = 'published'`. Every rule and benefit tier is pinned to an immutable version number and official source URL.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {schemes.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/70 p-4 sm:flex-row sm:items-center text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm">
                      {s.title.en}
                    </span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                      v{s.version}.0 • {s.status}
                    </span>
                    <StatusBadge
                      status={toVerificationBadge(s.verificationStatus)}
                    />
                  </div>
                  <p className="text-zinc-400">
                    {s.rules.length} Clause Rules • {s.benefitTiers.length} Sourced Benefit Tiers • Effective: {s.effectiveFrom} • Last Verified: {s.lastVerified}
                  </p>
                </div>

                <a
                  href={s.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#FFCD75] font-semibold hover:underline shrink-0"
                >
                  Source Guideline <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
