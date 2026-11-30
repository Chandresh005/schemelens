import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, ExternalLink, Scale, Lock, Sparkles } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="no-print border-t border-white/10 bg-[#09090B] py-12 text-xs text-zinc-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand & Legal Disclaimer */}
          <div className="md:col-span-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFCD75]/15 border border-[#FFCD75]/40 text-[#FFCD75]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="font-display text-sm font-bold text-white">
                SchemeLens <span className="text-[#FFCD75]">AI</span>
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300">
                3-Gate Scheme Intelligence Platform
              </span>
            </div>
            <p className="max-w-xl leading-relaxed text-zinc-400">
              <strong className="text-zinc-200">Official Information & Preparation Assistant Disclaimer:</strong>{" "}
              SchemeLens is an independent decision-support, financial feasibility, and application readiness assistant. It is{" "}
              <strong className="text-zinc-200">not a government sanctioning portal</strong> and does not guarantee loan approval or subsidy disbursement. All eligibility rules, benefit tiers, and interest rates cite their official government circulars and must be verified with the designated State Channelizing Agency (SCA) or Nodal Bank.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Scale className="h-3.5 w-3.5" /> Zero Sensitive-Attribute Scoring
              </span>
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Lock className="h-3.5 w-3.5" /> No Raw Document or Aadhaar Storage
              </span>
              <span className="inline-flex items-center gap-1 text-[#FFCD75]">
                <Sparkles className="h-3.5 w-3.5" /> Mandatory ConfirmCard for Voice & OCR
              </span>
            </div>
          </div>

          {/* 3-Gate Links */}
          <div className="md:col-span-3 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
              3-Gate Citizen Journey (P0)
            </div>
            <ul className="space-y-2">
              <li>
                <Link to="/find" className="hover:text-[#FFCD75] transition-colors">
                  Gate 1: Profile Wizard (Voice + OCR)
                </Link>
              </li>
              <li>
                <Link to="/results" className="hover:text-[#FFCD75] transition-colors">
                  Gate 1: Rule-Cited Eligibility Results
                </Link>
              </li>
              <li>
                <Link to="/affordability" className="hover:text-[#FFCD75] transition-colors">
                  Gate 2: Loan & Subsidy Affordability
                </Link>
              </li>
              <li>
                <Link to="/readiness" className="hover:text-[#FFCD75] transition-colors">
                  Gate 3: Document Readiness & Dossier
                </Link>
              </li>
              <li>
                <Link to="/partners" className="hover:text-[#FFCD75] transition-colors">
                  Gate 3: Verified SCA & Bank Locator
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#FFCD75] transition-colors">
                  DPDP Consent & 1-Click Data Deletion
                </Link>
              </li>
            </ul>
          </div>

          {/* Governance & Official Sources */}
          <div className="md:col-span-3 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
              Governance Demos & Official Portals
            </div>
            <ul className="space-y-2">
              <li>
                <Link to="/track" className="hover:text-[#FFCD75] transition-colors">
                  P1 Demo: Referral Status Timeline
                </Link>
              </li>
              <li>
                <Link to="/officer" className="hover:text-[#FFCD75] transition-colors">
                  P1 Demo: SCA Partner Officer Queue
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#FFCD75] transition-colors">
                  P1 Demo: Scheme Version Governance
                </Link>
              </li>
              <li>
                <Link to="/demo" className="hover:text-[#FFCD75] transition-colors">
                  Component Demo: Glassmorphism Hero
                </Link>
              </li>
              <li className="pt-1">
                <a
                  href="https://nsfdc.nic.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-300 hover:text-[#FFCD75]"
                >
                  NSFDC Official Portal <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.jansamarth.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-300 hover:text-[#FFCD75]"
                >
                  JanSamarth National Portal <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-end gap-3 border-t border-white/10 pt-6 sm:flex-row">
          <p className="text-[11px] text-zinc-500">
            Press <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-zinc-300">Alt+Space</kbd> for Wispr Voice •{" "}
            <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-zinc-300">Ctrl+F2</kbd> for Accessibility
          </p>
        </div>
      </div>
    </footer>
  );
};
