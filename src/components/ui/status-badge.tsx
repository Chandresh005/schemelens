import React from "react";
import { CheckCircle2, AlertTriangle, Info, XCircle, ShieldCheck, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

export type SchemeStatusType =
  | "MATCHED"
  | "PARTIAL_MATCH"
  | "NEEDS_INFORMATION"
  | "NOT_MATCHED"
  | "AFFORDABLE"
  | "REVIEW_REQUIRED"
  | "NOT_AFFORDABLE"
  | "VERIFIED"
  | "SELF_REVIEWED_DEMO"
  | "UNVERIFIED"
  | "SAMPLE";

const STATUS_CONFIG: Record<
  SchemeStatusType,
  { label: string; icon: React.ComponentType<{ className?: string }>; classes: string }
> = {
  MATCHED: {
    label: "MATCHED",
    icon: CheckCircle2,
    classes: "bg-emerald-500/15 text-[#34D399] border-emerald-500/35",
  },
  PARTIAL_MATCH: {
    label: "PARTIAL MATCH",
    icon: AlertTriangle,
    classes: "bg-amber-500/15 text-[#FBBF24] border-amber-500/35",
  },
  NEEDS_INFORMATION: {
    label: "NEEDS INFORMATION",
    icon: Info,
    classes: "bg-sky-500/15 text-[#38BDF8] border-sky-500/35",
  },
  NOT_MATCHED: {
    label: "DOES NOT MEET RULE",
    icon: XCircle,
    classes: "bg-rose-500/15 text-[#FB7185] border-rose-500/35",
  },
  AFFORDABLE: {
    label: "AFFORDABLE (≤30% INCOME)",
    icon: CheckCircle2,
    classes: "bg-emerald-500/15 text-[#34D399] border-emerald-500/35",
  },
  REVIEW_REQUIRED: {
    label: "REVIEW REQUIRED (30–50%)",
    icon: AlertTriangle,
    classes: "bg-amber-500/15 text-[#FBBF24] border-amber-500/35",
  },
  NOT_AFFORDABLE: {
    label: "HIGH BURDEN (>50%)",
    icon: XCircle,
    classes: "bg-rose-500/15 text-[#FB7185] border-rose-500/35",
  },
  VERIFIED: {
    label: "SOURCE VERIFIED",
    icon: ShieldCheck,
    classes: "bg-emerald-500/15 text-[#34D399] border-emerald-500/35",
  },
  SELF_REVIEWED_DEMO: {
    label: "SELF-REVIEWED DEMO SEED",
    icon: FlaskConical,
    classes: "bg-amber-500/15 text-[#FFCD75] border-amber-500/35",
  },
  UNVERIFIED: {
    label: "UNVERIFIED DEMO DATA",
    icon: AlertTriangle,
    classes: "bg-rose-500/15 text-[#FB7185] border-rose-500/35",
  },
  SAMPLE: {
    label: "SAMPLE PERSONA",
    icon: FlaskConical,
    classes: "bg-sky-500/15 text-[#38BDF8] border-sky-500/35",
  },
};

export function StatusBadge({
  status,
  customLabel,
  className,
}: {
  status: SchemeStatusType;
  customLabel?: string;
  className?: string;
}) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.NEEDS_INFORMATION;
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide",
        cfg.classes,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{customLabel || cfg.label}</span>
    </span>
  );
}
