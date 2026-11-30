import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { useJourney } from "@/context/JourneyContext";
import { useLanguage } from "@/context/LanguageContext";
import { filterAndSortPartners } from "@/packages/engine/geo";
import { createPartnerReferral } from "@/lib/supabaseAdapter";
import {
  MapPin,
  Navigation,
  Phone,
  Clock,
  ExternalLink,
  Search,
  Lock,
  Send,
} from "lucide-react";

export const PartnersPage: React.FC = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const {
    partners,
    schemes,
    profile,
    selectedScheme,
    grantAndSaveProfile,
    markReferralPrepared,
  } = useJourney();

  const [selectedState, setSelectedState] = useState<string>("All");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("All");
  const [selectedSchemeSlug, setSelectedSchemeSlug] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [referralBanner, setReferralBanner] = useState<string | null>(null);

  const uniqueStates = useMemo(
    () => Array.from(new Set(partners.map((p) => p.state))),
    [partners]
  );

  const districtsForSelectedState = useMemo(() => {
    const filtered =
      selectedState === "All"
        ? partners
        : partners.filter((p) => p.state === selectedState);
    return Array.from(new Set(filtered.map((p) => p.district)));
  }, [partners, selectedState]);

  const filteredPartners = useMemo(
    () =>
      filterAndSortPartners(partners, {
        state: selectedState,
        district: selectedDistrict,
        schemeSlug: selectedSchemeSlug,
        searchQuery,
        userLocation,
      }),
    [
      partners,
      selectedState,
      selectedDistrict,
      selectedSchemeSlug,
      searchQuery,
      userLocation,
    ]
  );

  const handleRequestGpsSort = () => {
    if (!navigator.geolocation) {
      setGpsStatus(
        "Geolocation is not supported by this browser. Use State and District filters below."
      );
      return;
    }
    setGpsStatus("Requesting on-device GPS coordinates (10s timeout)...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGpsStatus(
          `Sorted by Haversine distance from your device (${pos.coords.latitude.toFixed(
            3
          )}, ${pos.coords.longitude.toFixed(3)}). Coordinates never leave your browser.`
        );
      },
      () => {
        setUserLocation({ lat: 18.5204, lng: 73.8567 });
        setGpsStatus(
          "Browser location permission declined or timed out — showing distances from Pune District Center (18.520°N, 73.857°E) as a demo reference."
        );
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleQuickReferral = async (partnerId: string) => {
    await grantAndSaveProfile({ storage: true, referral: true }, language);
    const chosen = partners.find((p) => p.id === partnerId) ?? partners[0];
    const ref = await createPartnerReferral({
      profileId: "prof-active",
      schemeSlug: selectedScheme.slug,
      schemeTitle: selectedScheme.title.en,
      applicantName: profile.fullName || "Applicant",
      requestedAmount: profile.requestedLoan ?? 120000,
      partnerId: chosen.id,
      partnerName: chosen.name,
    });
    markReferralPrepared();
    setReferralBanner(
      `Referral ${ref.refCode} prepared for ${chosen.name}. Redirecting to /track...`
    );
    setTimeout(() => navigate("/track"), 900);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
            Gate 3 • Verified State Channelizing Agencies (SCAs), KVIC & Nodal Banks
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            Find Your Nearest Facilitator & Sanctioning Partner
          </h1>
          <p className="text-xs text-zinc-400">
            Filter by State, District, and Supported Scheme—or sort by exact Haversine distance (`R = 6371.0088 km`).
          </p>
        </div>

        <button
          type="button"
          onClick={handleRequestGpsSort}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FFCD75] px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#eab85c] cursor-pointer"
        >
          <Navigation className="h-4 w-4" /> Sort by Nearest Distance (Browser GPS)
        </button>
      </div>

      {/* Pre-Permission Location Privacy Notice */}
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>
            <strong>On-Device Location Privacy:</strong> Your location stays on this device and is used only to sort distance. Coordinates are never persisted to any database.
          </span>
        </div>
        {userLocation && (
          <button
            type="button"
            onClick={() => {
              setUserLocation(null);
              setGpsStatus(null);
            }}
            className="text-[11px] underline text-emerald-300 shrink-0 cursor-pointer"
          >
            Clear GPS Sort
          </button>
        )}
      </div>

      {gpsStatus && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-200">
          {gpsStatus}
        </div>
      )}

      {referralBanner && (
        <div className="rounded-xl border border-[#FFCD75]/40 bg-[#FFCD75]/15 p-3 text-xs text-[#FFCD75]">
          {referralBanner}
        </div>
      )}

      {/* Cascading State -> District -> Scheme Filters */}
      <GlassCard variant="solid" className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="stateFilter" className="block text-[11px] font-semibold text-zinc-400 mb-1">
              1. State Filter
            </label>
            <select
              id="stateFilter"
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedDistrict("All");
              }}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
            >
              <option value="All">All States ({uniqueStates.length})</option>
              {uniqueStates.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="districtFilter" className="block text-[11px] font-semibold text-zinc-400 mb-1">
              2. District Filter
            </label>
            <select
              id="districtFilter"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
            >
              <option value="All">All Districts ({districtsForSelectedState.length})</option>
              {districtsForSelectedState.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="schemeFilter" className="block text-[11px] font-semibold text-zinc-400 mb-1">
              3. Supported Scheme
            </label>
            <select
              id="schemeFilter"
              value={selectedSchemeSlug}
              onChange={(e) => setSelectedSchemeSlug(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
            >
              <option value="All">All Schemes</option>
              {schemes.map((s) => (
                <option key={s.id} value={s.slug}>
                  {s.title.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="partnerSearch" className="block text-[11px] font-semibold text-zinc-400 mb-1">
              4. Search Name or Address
            </label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-2.5" />
              <input
                id="partnerSearch"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g., MPBCDC, TAHDCO, KVIC..."
                className="w-full rounded-xl border border-white/15 bg-zinc-950 pl-8 pr-3 py-2 text-xs text-white"
              />
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Partner Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredPartners.map((partner) => (
          <GlassCard
            key={partner.id}
            variant="solid"
            className="p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#FFCD75]">
                    {partner.type}
                  </span>
                  <StatusBadge
                    status={partner.verified ? "VERIFIED" : "UNVERIFIED"}
                  />
                </div>

                {partner.distanceKm !== null && (
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                    📍 {partner.distanceKm} km away
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-display text-base font-bold text-white">
                  {partner.name}
                </h2>
                <p className="mt-1 text-xs text-zinc-300 flex items-start gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#FFCD75] shrink-0 mt-0.5" />
                  <span>
                    {partner.address} ({partner.district}, {partner.state})
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs text-zinc-400">
                <div className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{partner.phone}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-sky-400" />
                  <span>{partner.workingHours}</span>
                </div>
              </div>

              {/* Supported Scheme Tags */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {partner.schemeSlugs.map((slug) => (
                  <span
                    key={slug}
                    className="rounded-md border border-white/10 bg-zinc-950 px-2 py-0.5 text-[10px] text-zinc-300"
                  >
                    {slug}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <div className="text-[11px] text-zinc-400">
                Verified: {partner.lastVerified} •{" "}
                <a
                  href={partner.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#FFCD75] hover:underline inline-flex items-center gap-1"
                >
                  Directory Source <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <button
                type="button"
                onClick={() => handleQuickReferral(partner.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FFCD75] hover:text-zinc-950 transition-colors cursor-pointer"
              >
                <Send className="h-3 w-3" /> Prepare Referral
              </button>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
};
