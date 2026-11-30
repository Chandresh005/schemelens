import React from "react";
import { CheckCircle2, XCircle, Info, ExternalLink } from "lucide-react";
import type { EvaluatedRuleDetail } from "@/packages/engine/eligibility";
import { useLanguage } from "@/context/LanguageContext";

export function RuleRow({ detail }: { detail: EvaluatedRuleDetail }) {
  const { language } = useLanguage();
  const { rule, status, actualValue } = detail;

  const isPass = status === "pass";
  const isMissing = status === "missing";

  const icon = isPass ? (
    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
  ) : isMissing ? (
    <Info className="h-4 w-4 shrink-0 text-[#38BDF8]" />
  ) : (
    <XCircle className="h-4 w-4 shrink-0 text-[#FB7185]" />
  );

  const badgeText = isPass
    ? "MEETS RULE"
    : isMissing
    ? "NEEDS INFORMATION"
    : rule.type === "hard"
    ? "HARD RULE BLOCKED"
    : "SOFT PREFERENCE";

  const badgeColor = isPass
    ? "border-emerald-500/30 bg-emerald-500/10 text-[#34D399]"
    : isMissing
    ? "border-sky-500/30 bg-sky-500/10 text-[#38BDF8]"
    : rule.type === "hard"
    ? "border-rose-500/30 bg-rose-500/10 text-[#FB7185]"
    : "border-amber-500/30 bg-amber-500/10 text-[#FBBF24]";

  const msg = language === "hi" ? rule.message.hi || rule.message.en : rule.message.en;

  return (
    <div className="surface-solid p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{icon}</div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeColor}`}>
              {badgeText}
            </span>
            <span className="text-xs font-mono text-zinc-400">
              Field: {String(rule.field)} • Your value:{" "}
              <strong className="text-zinc-200">
                {actualValue === undefined || actualValue === null || actualValue === ""
                  ? "Not supplied"
                  : typeof actualValue === "number"
                  ? actualValue.toLocaleString("en-IN")
                  : String(actualValue)}
              </strong>
            </span>
          </div>
          <p className="mt-1.5 text-sm text-zinc-100">{msg}</p>
        </div>
      </div>

      <div className="flex flex-col sm:items-end text-xs text-zinc-400 shrink-0 border-t sm:border-t-0 border-white/10 pt-2 sm:pt-0">
        <a
          href={rule.source.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[#FFCD75] hover:underline"
        >
          <span>{rule.source.title}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
        <span>{rule.source.clause}</span>
        <span className="text-[11px] text-zinc-400">
          Effective: {rule.source.effectiveFrom} • Verified: {rule.source.lastVerified}
        </span>
      </div>
    </div>
  );
}
