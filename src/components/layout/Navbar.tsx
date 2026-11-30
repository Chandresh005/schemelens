import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Sparkles,
  Calculator,
  MapPin,
  FileCheck2,
  Lock,
  Globe,
  Layers,
  Search,
  X,
  UserCheck,
  LogIn,
} from "lucide-react";
import { useLanguage, type SupportedLocale } from "@/context/LanguageContext";
import { useJourney } from "@/context/JourneyContext";
import { SampleBanner } from "@/components/shared/SampleBanner";

export function Navbar() {
  const { language, setLanguage, t } = useLanguage();
  const {
    evaluatedResults,
    hasCompletedFindScheme,
    schemeSearchQuery,
    setSchemeSearchQuery,
    authUser,
    setIsAuthModalOpen,
    hasStorageConsent,
  } = useJourney();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSearchSubmit = () => {
    if (location.pathname !== "/results") {
      navigate("/results");
    }
  };

  const matchedCount = evaluatedResults.filter(
    (r) => r.status === "MATCHED" || r.status === "PARTIAL_MATCH"
  ).length;

  const showResultsTab =
    location.pathname === "/results" ||
    location.pathname.startsWith("/schemes/");

  const navLinks = [
    { to: "/", label: t("Home"), icon: Sparkles },
    { to: "/find", label: t("Find Scheme"), icon: Layers },
    ...(showResultsTab
      ? [
          {
            to: "/results",
            label: `${t("Results")} (${matchedCount})`,
            icon: ShieldCheck,
          },
        ]
      : []),
    { to: "/affordability", label: t("Affordability"), icon: Calculator },
    { to: "/readiness", label: t("Readiness & OCR"), icon: FileCheck2 },
    { to: "/partners", label: t("Partners"), icon: MapPin },
  ];

  const p1DemoLinks = [
    { to: "/track", label: "P1: Track Referral" },
    { to: "/officer", label: "P1: Officer Queue" },
    { to: "/admin", label: "P1: Scheme Versions" },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/10 bg-zinc-950/90 backdrop-blur-xl">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#FFCD75] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-zinc-950"
      >
        Skip to main content
      </a>

      <SampleBanner />

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFCD75] to-amber-600 text-zinc-950 font-black text-lg shadow-md">
            SL
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-white">
                Scheme<span className="text-[#FFCD75]">Lens</span>
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              3-Gate Eligibility • Affordability • SCA Preparation Assistant
            </p>
          </div>
        </Link>

        {/* Center: Global Scheme Search Bar (Integrated from BHUSEWA) */}
        <div className="flex-1 max-w-md min-w-[240px]">
          <div className="flex items-center rounded-full border border-white/15 bg-zinc-900/90 pl-3.5 pr-1.5 py-1 transition-colors focus-within:border-[#FFCD75]">
            <Search className="h-4 w-4 text-[#FFCD75] shrink-0 mr-2" />
            <input
              type="text"
              aria-label="Search government schemes"
              value={schemeSearchQuery}
              onChange={(e) => setSchemeSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearchSubmit();
              }}
              placeholder="Enter scheme name (e.g. SC Micro Finance, PMEGP, Mahila Samriddhi)..."
              className="w-full bg-transparent text-xs text-white placeholder:text-zinc-400 outline-none"
            />
            {schemeSearchQuery && (
              <button
                type="button"
                onClick={() => setSchemeSearchQuery("")}
                title="Clear search"
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleSearchSubmit}
              className="ml-1 rounded-full bg-[#FFCD75] px-3.5 py-1.5 text-xs font-bold text-zinc-950 hover:bg-[#eab85c] transition-colors shrink-0 cursor-pointer"
            >
              Search
            </button>
          </div>
        </div>

        {/* Right Controls: Language Selector & Login / DPDP Privacy Vault Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5">
            <Globe className="h-3.5 w-3.5 text-[#FFCD75]" />
            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLocale)}
              className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
            >
              <option value="en" className="bg-zinc-900">
                English (P0)
              </option>
              <option value="hi" className="bg-zinc-900">
                हिन्दी — Hindi (P0)
              </option>
              <option value="mr" className="bg-zinc-900">
                मराठी — Marathi (P1)
              </option>
              <option value="ta" className="bg-zinc-900">
                தமிழ் — Tamil (P1)
              </option>
              <option value="te" className="bg-zinc-900">
                తెలుగు — Telugu (P1)
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              authUser || hasStorageConsent
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                : "border-[#FFCD75]/45 bg-[#FFCD75]/15 text-[#FFCD75] hover:bg-[#FFCD75]/25"
            }`}
          >
            {authUser ? (
              <>
                <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>{authUser.name.split(" ")[0]} • DPDP Vault</span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In &amp; DPDP Privacy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="border-t border-white/10 bg-zinc-900/60"
      >
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-1.5 sm:px-6 lg:px-8">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.to === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-[#FFCD75] text-zinc-950 font-bold shadow-sm"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
