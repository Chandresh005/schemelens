import React from "react";
import { 
  ArrowRight, 
  Play, 
  Target, 
  Crown, 
  Star,
  Mic,
  // Brand Icons
  Hexagon,
  Triangle,
  Command,
  Ghost,
  Gem,
  Cpu
} from "lucide-react";

// --- MOCK BRANDS / APEX INSTITUTIONS ---
// Replaced PNGs with Lucide icons to simulate tech & partner logos
const CLIENTS = [
  { name: "MoSJE India", icon: Hexagon },
  { name: "NSFDC Apex", icon: Triangle },
  { name: "NBCFDC Credit", icon: Command },
  { name: "Stand-Up India", icon: Ghost },
  { name: "KVIC PMEGP", icon: Gem },
  { name: "SCA Network", icon: Cpu },
];

// --- SUB-COMPONENTS ---
const StatItem = ({ value, label }: { value: string; label: string }) => (
  <div className="flex flex-col items-center justify-center transition-transform hover:-translate-y-1 cursor-default">
    <span className="text-xl font-bold text-white sm:text-2xl">{value}</span>
    <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-medium sm:text-xs">{label}</span>
  </div>
);

export type HeroGoalMode = "business" | "education" | "all";

export interface HeroSectionProps {
  badgeText?: string;
  titleLine1?: string;
  titleHighlight?: string;
  titleLine3?: string;
  description?: string;
  primaryCtaLabel?: string;
  secondaryCtaLabel?: string;
  primaryCtaText?: string;
  secondaryCtaText?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  onPrimaryClick?: () => void;
  onSecondaryClick?: () => void;
  selectedGoal?: HeroGoalMode;
  onSelectGoal?: (goal: HeroGoalMode) => void;
  onFindMyMatch?: (goal: HeroGoalMode) => void;
  statsValue?: string;
  statsLabel?: string;
  satisfactionLabel?: string;
  satisfactionPercent?: number;
}

// --- MAIN COMPONENT ---
export default function HeroSection({
  badgeText = "3-Gate AI Scheme & Loan Feasibility Platform",
  titleLine1 = "Discover Welfare",
  titleHighlight = "Schemes & Credit",
  titleLine3 = "With Clarity",
  description = "SchemeLens helps micro-entrepreneurs and students verify published eligibility criteria, simulate loan repayments, scan documents on-device, and connect with verified State Channelizing Agencies.",
  primaryCtaLabel,
  secondaryCtaLabel,
  primaryCtaText,
  secondaryCtaText,
  onPrimaryAction,
  onSecondaryAction,
  onPrimaryClick,
  onSecondaryClick,
  selectedGoal = "business",
  onSelectGoal,
  onFindMyMatch,
  statsValue = "35+",
  statsLabel = "Source-Backed Concessional Schemes",
  satisfactionLabel = "Deterministic Rule Precision",
  satisfactionPercent = 100,
}: HeroSectionProps = {}) {
  const [internalGoal, setInternalGoal] = React.useState<HeroGoalMode>(selectedGoal);
  const activeGoal = onSelectGoal ? selectedGoal : internalGoal;

  const handleGoalChange = (g: HeroGoalMode) => {
    setInternalGoal(g);
    onSelectGoal?.(g);
  };

  const handlePrimary = () => {
    if (onFindMyMatch) {
      onFindMyMatch(activeGoal);
      return;
    }
    if (onPrimaryClick) onPrimaryClick();
    else if (onPrimaryAction) onPrimaryAction();
  };

  const handleSecondary = () => {
    if (onSecondaryClick) onSecondaryClick();
    else if (onSecondaryAction) onSecondaryAction();
  };
  return (
    <div className="relative w-full bg-zinc-950 text-white overflow-hidden font-sans border-b border-white/10">
      {/* 
        SCOPED ANIMATIONS 
      */}
      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .animate-fade-in {
          animation: fadeSlideIn 0.6s ease-out forwards;
          opacity: 0;
        }
        .animate-marquee {
          animation: marquee 40s linear infinite;
        }
        .delay-100 { animation-delay: 0.1s; }
        .delay-200 { animation-delay: 0.2s; }
        .delay-300 { animation-delay: 0.3s; }
        .delay-400 { animation-delay: 0.4s; }
        .delay-500 { animation-delay: 0.5s; }
      `}</style>

      {/* Background Image with Gradient Mask (Verified Unsplash dark abstract mesh) */}
      <div 
        className="absolute inset-0 z-0 bg-[url(https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80)] bg-cover bg-center opacity-35"
        style={{
          maskImage: "linear-gradient(180deg, transparent, black 0%, black 70%, transparent)",
          WebkitMaskImage: "linear-gradient(180deg, transparent, black 0%, black 70%, transparent)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-12 pb-12 sm:px-6 md:pt-16 md:pb-20 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-8 items-start">
          
          {/* --- LEFT COLUMN --- */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-8 pt-4">
            
            {/* Badge */}
            <div className="animate-fade-in delay-100">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 backdrop-blur-md transition-colors hover:bg-white/10">
                <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
                  {badgeText}
                  <Star className="w-3.5 h-3.5 text-[#FFCD75] fill-[#FFCD75]" />
                </span>
              </div>
            </div>

            {/* Heading */}
            <h1 
              className="animate-fade-in delay-200 text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-tighter leading-[0.95]"
              style={{
                maskImage: "linear-gradient(180deg, black 0%, black 85%, transparent 100%)",
                WebkitMaskImage: "linear-gradient(180deg, black 0%, black 85%, transparent 100%)"
              }}
            >
              {titleLine1}<br />
              <span className="bg-gradient-to-br from-white via-white to-[#ffcd75] bg-clip-text text-transparent">
                {titleHighlight}
              </span><br />
              {titleLine3}
            </h1>

            {/* Description */}
            <p className="animate-fade-in delay-300 max-w-xl text-base sm:text-lg text-zinc-300 leading-relaxed">
              {description}
            </p>

            {/* "WHAT ARE YOU WORKING TOWARDS?" Goal Selector Card */}
            <div className="animate-fade-in delay-400 max-w-xl rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-xl shadow-xl space-y-3.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-300">
                WHAT ARE YOU WORKING TOWARDS?
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {[
                  { id: "business" as const, label: "Start a business" },
                  { id: "education" as const, label: "Fund education" },
                  { id: "all" as const, label: "Browse all schemes" },
                ].map((opt) => {
                  const isSelected = activeGoal === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleGoalChange(opt.id)}
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[#2563EB] text-white shadow-md shadow-blue-600/30 ring-2 ring-blue-400/50"
                          : "border border-white/15 bg-white/5 text-zinc-200 hover:bg-[#2563EB] hover:border-blue-400 hover:text-white"
                      }`}
                    >
                      <span>{opt.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* --- RIGHT COLUMN --- */}
          <div className="lg:col-span-5 space-y-6 lg:mt-4">
            
            {/* Stats Card */}
            <div className="animate-fade-in delay-500 relative overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-7 sm:p-8 backdrop-blur-xl shadow-2xl">
              {/* Card Glow Effect */}
              <div className="absolute top-0 right-0 -mr-16 -mt-16 h-64 w-64 rounded-full bg-[#FFCD75]/10 blur-3xl pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center gap-4 mb-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                    <Target className="h-6 w-6 text-[#FFCD75]" />
                  </div>
                  <div>
                    <div className="text-3xl font-bold tracking-tight text-white">{statsValue}</div>
                    <div className="text-sm text-zinc-300">{statsLabel}</div>
                  </div>
                </div>

                {/* Progress Bar Section */}
                <div className="space-y-2.5 mb-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-300">{satisfactionLabel}</span>
                    <span className="text-[#FFCD75] font-semibold">{satisfactionPercent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-white to-[#FFCD75]"
                      style={{ width: `${Math.min(100, satisfactionPercent)}%` }}
                    />
                  </div>
                </div>

                <div className="h-px w-full bg-white/10 mb-6" />

                {/* Mini Stats Grid */}
                <div className="grid grid-cols-5 gap-2 text-center items-center">
                  <StatItem value="3 Gates" label="Journey" />
                  <div className="w-px h-8 bg-white/10 mx-auto" />
                  <StatItem value="4%–8%" label="Scheme APR" />
                  <div className="w-px h-8 bg-white/10 mx-auto" />
                  <StatItem value="18+ SCAs" label="Geo-Routed" />
                </div>

                {/* Tag Pills */}
                <div className="mt-7 flex flex-wrap gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-medium tracking-wide text-zinc-200">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    ZERO HALLUCINATION ENGINE
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-medium tracking-wide text-zinc-200">
                    <Crown className="w-3 h-3 text-[#FFCD75]" />
                    WCAG 2.2 AA & DPDP CONSENT
                  </div>
                </div>
              </div>
            </div>

            {/* Marquee Card */}
            <div className="animate-fade-in delay-500 relative overflow-hidden rounded-3xl border border-white/15 bg-white/5 py-6 backdrop-blur-xl">
              <h3 className="mb-4 px-8 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Aligned with Apex Schemes & Channel Frameworks
              </h3>
              
              <div 
                className="relative flex overflow-hidden"
                style={{
                  maskImage: "linear-gradient(to right, transparent, black 20%, black 80%, transparent)",
                  WebkitMaskImage: "linear-gradient(to right, transparent, black 20%, black 80%, transparent)"
                }}
              >
                <div className="animate-marquee flex gap-10 whitespace-nowrap px-4">
                  {/* Triple list for seamless loop */}
                  {[...CLIENTS, ...CLIENTS, ...CLIENTS].map((client, i) => (
                    <div 
                      key={i}
                      className="flex items-center gap-2 opacity-65 transition-all hover:opacity-100 hover:scale-105 cursor-default"
                    >
                      {/* Brand Icon */}
                      <client.icon className="h-5 w-5 text-[#FFCD75] fill-current" />
                      {/* Brand Name */}
                      <span className="text-base font-bold text-white tracking-tight">
                        {client.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
