import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusBadge, type SchemeStatusType } from "@/components/ui/status-badge";
import { useJourney } from "@/context/JourneyContext";
import {
  calculateFinanceScenario,
  type RepaymentFrequency,
} from "@/packages/engine/finance";
import { formatINR } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Calculator,
  Info,
  Table,
  FileCheck2,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

export const AffordabilityPage: React.FC = () => {
  const {
    schemes,
    selectedSchemeSlug,
    setSelectedSchemeSlug,
    profile,
  } = useJourney();

  const selectedScheme =
    schemes.find((s) => s.slug === selectedSchemeSlug) ?? schemes[0];
  const cfg = selectedScheme.finance;

  const [principal, setPrincipal] = useState<number>(
    Math.min(
      Math.max(profile.requestedLoan ?? cfg.minLoanAmount ?? 50000, cfg.minLoanAmount ?? 15000),
      cfg.maxLoanAmount
    )
  );
  const [annualRatePct, setAnnualRatePct] = useState<number>(
    cfg.annualInterestRate
  );
  const [tenureYears, setTenureYears] = useState<number>(
    Math.min(5, cfg.maxTenureYears)
  );
  const [paymentFrequency, setPaymentFrequency] = useState<RepaymentFrequency>(
    cfg.repaymentFrequency
  );
  const [moratoriumMonths, setMoratoriumMonths] = useState<number>(
    cfg.moratoriumMonths
  );
  const [capitalizeMoratoriumInterest, setCapitalizeMoratoriumInterest] =
    useState<boolean>(cfg.moratoriumInterestCapitalized);
  const [subsidyMechanism, setSubsidyMechanism] = useState<
    "upfront_principal_reduction" | "back_ended_credit" | "none"
  >(cfg.subsidyMechanism);
  const [subsidyPct, setSubsidyPct] = useState<number>(cfg.defaultSubsidyPercent);
  const [benchmarkAnnualRatePct, setBenchmarkAnnualRatePct] = useState<number>(
    cfg.benchmarkCommercialRate
  );
  const [showSchedule, setShowSchedule] = useState<boolean>(false);

  const handleSchemeChange = (slug: string) => {
    setSelectedSchemeSlug(slug);
    const next = schemes.find((s) => s.slug === slug);
    if (next) {
      const c = next.finance;
      setPrincipal(
        Math.min(
          Math.max(
            profile.requestedLoan ?? c.minLoanAmount ?? 50000,
            c.minLoanAmount ?? 15000
          ),
          c.maxLoanAmount
        )
      );
      setAnnualRatePct(c.annualInterestRate);
      setTenureYears(Math.min(5, c.maxTenureYears));
      setPaymentFrequency(c.repaymentFrequency);
      setMoratoriumMonths(c.moratoriumMonths);
      setCapitalizeMoratoriumInterest(c.moratoriumInterestCapitalized);
      setSubsidyMechanism(c.subsidyMechanism);
      setSubsidyPct(c.defaultSubsidyPercent);
      setBenchmarkAnnualRatePct(c.benchmarkCommercialRate);
    }
  };

  const scenario = useMemo(
    () =>
      calculateFinanceScenario({
        principal,
        annualInterestRate: annualRatePct,
        tenureYears,
        repaymentFrequency: paymentFrequency,
        moratoriumMonths,
        moratoriumInterestCapitalized: capitalizeMoratoriumInterest,
        subsidyMechanism,
        subsidyPercent: subsidyPct,
        annualHouseholdIncome: profile.annualIncome,
        benchmarkCommercialRate: benchmarkAnnualRatePct,
      }),
    [
      principal,
      annualRatePct,
      tenureYears,
      paymentFrequency,
      moratoriumMonths,
      capitalizeMoratoriumInterest,
      subsidyMechanism,
      subsidyPct,
      profile.annualIncome,
      benchmarkAnnualRatePct,
    ]
  );

  const chartData = [
    {
      name: "Scheme Total Outflow",
      amount: scenario.totalRepayment,
      color: "#34D399",
    },
    {
      name: `Commercial Bank (${benchmarkAnnualRatePct}%)`,
      amount: scenario.commercialComparison.commercialTotalRepayment,
      color: "#FB7185",
    },
  ];

  const badgeStatus: SchemeStatusType =
    scenario.affordability.verdict === "INSUFFICIENT_INCOME_DATA"
      ? "NEEDS_INFORMATION"
      : scenario.affordability.verdict;

  const ratioPct =
    scenario.affordability.emiToMonthlyIncomeRatio !== null
      ? Math.round(scenario.affordability.emiToMonthlyIncomeRatio * 1000) / 10
      : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FFCD75]">
            Gate 2 • Financial Feasibility & Subsidy Mechanism Simulator
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            Honest EMI, Subsidy & Affordability Calculator
          </h1>
          <p className="text-xs text-zinc-400">
            Supports Monthly, Quarterly, Half-Yearly, and Yearly repayment schedules, upfront vs. back-ended subsidies, moratorium capitalization, and exact ₹1 final-period principal reconciliation.
          </p>
        </div>

        <Link
          to="/readiness"
          className="inline-flex items-center gap-2 rounded-xl bg-[#FFCD75] px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-[#eab85c]"
        >
          <FileCheck2 className="h-4 w-4" /> Proceed to Gate 3: Document Readiness{" "}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Interactive Financial Controls */}
        <GlassCard variant="solid" className="lg:col-span-5 p-6 space-y-5">
          <div>
            <label htmlFor="schemeSelect" className="block text-xs font-semibold text-zinc-200 mb-1.5">
              Select Scheme to Simulate
            </label>
            <select
              id="schemeSelect"
              value={selectedScheme.slug}
              onChange={(e) => handleSchemeChange(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-xs font-semibold text-white focus:border-[#FFCD75]"
            >
              {schemes.map((s) => (
                <option key={s.id} value={s.slug}>
                  {s.title.en} ({s.finance.annualInterestRate}% p.a.)
                </option>
              ))}
            </select>
          </div>

          {/* Channel Interest Rate Selector if available */}
          {cfg.interestRateByChannel && cfg.interestRateByChannel.length > 0 && (
            <div>
              <span className="block text-xs font-semibold text-zinc-200 mb-1.5">
                Channel Interest Rate Selector
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {cfg.interestRateByChannel.map((ch) => (
                  <button
                    key={ch.channel}
                    type="button"
                    onClick={() => setAnnualRatePct(ch.rate)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs cursor-pointer ${
                      annualRatePct === ch.rate
                        ? "border-[#FFCD75] bg-[#FFCD75]/15 text-[#FFCD75]"
                        : "border-white/10 bg-zinc-950 text-zinc-300"
                    }`}
                  >
                    <span>{ch.channel}</span>
                    <span className="font-bold">{ch.rate}% p.a.</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Principal Slider */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="principalInput" className="font-semibold text-zinc-200">
                Gross Loan / Project Principal
              </label>
              <span className="font-bold text-[#FFCD75]">{formatINR(principal)}</span>
            </div>
            <input
              id="principalInput"
              type="range"
              min={10000}
              max={Math.max(cfg.maxLoanAmount, 1000000)}
              step={10000}
              value={principal}
              onChange={(e) => setPrincipal(Number(e.target.value))}
              className="w-full accent-[#FFCD75]"
            />
          </div>

          {/* Interest Rate & Tenure */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rateInput" className="block text-xs font-semibold text-zinc-200 mb-1">
                Scheme Interest (% p.a.)
              </label>
              <input
                id="rateInput"
                type="number"
                step={0.5}
                min={0}
                max={25}
                value={annualRatePct}
                onChange={(e) => setAnnualRatePct(Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label htmlFor="tenureInput" className="block text-xs font-semibold text-zinc-200 mb-1">
                Repayment Tenure (Years)
              </label>
              <input
                id="tenureInput"
                type="number"
                min={1}
                max={15}
                value={tenureYears}
                onChange={(e) => setTenureYears(Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {/* Payment Frequency & Moratorium */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="freqSelect" className="block text-xs font-semibold text-zinc-200 mb-1">
                Installment Frequency
              </label>
              <select
                id="freqSelect"
                value={paymentFrequency}
                onChange={(e) =>
                  setPaymentFrequency(e.target.value as RepaymentFrequency)
                }
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="MONTHLY">Monthly (12 / yr)</option>
                <option value="QUARTERLY">Quarterly (4 / yr - NSFDC)</option>
                <option value="HALF_YEARLY">Half-Yearly (2 / yr)</option>
                <option value="YEARLY">Yearly (1 / yr)</option>
              </select>
            </div>

            <div>
              <label htmlFor="moratoriumInput" className="block text-xs font-semibold text-zinc-200 mb-1">
                Moratorium (Months)
              </label>
              <input
                id="moratoriumInput"
                type="number"
                min={0}
                max={60}
                step={3}
                value={moratoriumMonths}
                onChange={(e) => setMoratoriumMonths(Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {/* Moratorium Capitalization Toggle */}
          <label className="flex items-center gap-2.5 cursor-pointer text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={capitalizeMoratoriumInterest}
              onChange={(e) => setCapitalizeMoratoriumInterest(e.target.checked)}
              className="h-4 w-4 rounded accent-[#FFCD75]"
            />
            <span>
              Capitalize simple interest accrued during moratorium ({moratoriumMonths}m) into opening principal
            </span>
          </label>

          {/* Subsidy Mechanism & Subsidy % */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-white/10 pt-4">
            <div>
              <label htmlFor="subsidyMech" className="block text-xs font-semibold text-zinc-200 mb-1">
                Subsidy Accounting Method
              </label>
              <select
                id="subsidyMech"
                value={subsidyMechanism}
                onChange={(e) =>
                  setSubsidyMechanism(
                    e.target.value as
                      | "upfront_principal_reduction"
                      | "back_ended_credit"
                      | "none"
                  )
                }
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="upfront_principal_reduction">
                  Upfront Principal Reduction
                </option>
                <option value="back_ended_credit">
                  Back-Ended Margin Money (PMEGP Lock-in)
                </option>
                <option value="none">No Capital Subsidy</option>
              </select>
            </div>

            <div>
              <label htmlFor="subsidyPctInput" className="block text-xs font-semibold text-zinc-200 mb-1">
                Eligible Subsidy (%)
              </label>
              <input
                id="subsidyPctInput"
                type="number"
                min={0}
                max={50}
                step={5}
                value={subsidyPct}
                onChange={(e) => setSubsidyPct(Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {/* Commercial Benchmark Rate */}
          <div>
            <label htmlFor="benchRate" className="block text-xs font-semibold text-zinc-200 mb-1">
              Commercial Bank Benchmark Interest Rate (% p.a.)
            </label>
            <input
              id="benchRate"
              type="number"
              min={8}
              max={24}
              step={0.5}
              value={benchmarkAnnualRatePct}
              onChange={(e) => setBenchmarkAnnualRatePct(Number(e.target.value))}
              className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
          </div>
        </GlassCard>

        {/* Right Column: Outputs, Traffic Light, Chart & Amortization Table */}
        <div className="lg:col-span-7 space-y-6">
          {/* Primary Output Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <GlassCard variant="solid" className="p-4">
              <span className="text-[11px] text-zinc-400 block">
                Periodic Installment ({paymentFrequency})
              </span>
              <span className="mt-1 font-display text-xl font-bold text-white block">
                {formatINR(scenario.periodicEMI)}
              </span>
              <span className="text-[11px] text-[#FFCD75]">
                ~{formatINR(scenario.monthlyEquivalentEMI)} / month
              </span>
            </GlassCard>

            <GlassCard variant="solid" className="p-4">
              <span className="text-[11px] text-zinc-400 block">
                Government Subsidy
              </span>
              <span className="mt-1 font-display text-xl font-bold text-emerald-300 block">
                {formatINR(scenario.subsidyAmount)}
              </span>
              <span className="text-[11px] text-zinc-400">
                Starting Loan: {formatINR(scenario.effectiveStartingPrincipal)}
              </span>
            </GlassCard>

            <GlassCard variant="solid" className="p-4">
              <span className="text-[11px] text-zinc-400 block">
                Total Scheme Interest
              </span>
              <span className="mt-1 font-display text-xl font-bold text-white block">
                {formatINR(scenario.totalInterest)}
              </span>
              <span className="text-[11px] text-zinc-400">
                Moratorium Int: {formatINR(scenario.moratoriumAccruedInterest)}
              </span>
            </GlassCard>

            <GlassCard variant="solid" className="p-4 border-emerald-500/30">
              <span className="text-[11px] text-emerald-300 block">
                Savings vs Commercial
              </span>
              <span className="mt-1 font-display text-xl font-bold text-emerald-300 block">
                {formatINR(
                  scenario.commercialComparison.totalBenefitIncludingSubsidy
                )}
              </span>
              <span className="text-[11px] text-zinc-400">
                vs {benchmarkAnnualRatePct}% Market Loan
              </span>
            </GlassCard>
          </div>

          {/* Educational Traffic-Light Affordability Card */}
          <GlassCard variant="solid" className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-[#FFCD75]" />
                <h2 className="font-display text-base font-bold text-white">
                  Educational EMI-to-Household-Income Traffic Light
                </h2>
              </div>
              <StatusBadge status={badgeStatus} />
            </div>

            <div className="text-xs text-zinc-300">
              Your monthly-equivalent installment of{" "}
              <strong className="text-white">
                {formatINR(scenario.monthlyEquivalentEMI)}
              </strong>{" "}
              is{" "}
              <strong className="text-[#FFCD75]">
                {ratioPct ?? "N/A"}%
              </strong>{" "}
              of your declared monthly household income (
              {formatINR(Math.round((profile.annualIncome ?? 0) / 12))}/mo).
            </div>

            {/* Progress Bar with 30% and 50% markers */}
            <div className="space-y-1">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    scenario.affordability.verdict === "AFFORDABLE"
                      ? "bg-emerald-400"
                      : scenario.affordability.verdict === "REVIEW_REQUIRED"
                      ? "bg-amber-400"
                      : "bg-rose-400"
                  }`}
                  style={{
                    width: `${Math.min(100, ratioPct ?? 0)}%`,
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-zinc-400">
                <span>0%</span>
                <span className="text-emerald-300">≤30% Affordable</span>
                <span className="text-amber-300">30–50% Review Required</span>
                <span className="text-rose-300">&gt;50% High Burden</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3 text-[11px] text-zinc-400 flex items-start gap-2">
              <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-zinc-200">
                  Methodology & Limitation Disclosure:
                </strong>{" "}
                {scenario.affordability.disclosure}
              </span>
            </div>
          </GlassCard>

          {/* Recharts Outflow Comparison */}
          <GlassCard variant="solid" className="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 mb-3">
              Total Repayment Outflow: {selectedScheme.title.en} vs. Commercial Benchmark
            </h3>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={175}
                    tick={{ fill: "#E4E4E7", fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(val: unknown) => formatINR(Number(val))}
                    contentStyle={{
                      backgroundColor: "#121217",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="amount" radius={[0, 8, 8, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          {/* Amortization Schedule Table with Exact ₹1 Principal Reconciliation */}
          <GlassCard variant="solid" className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Table className="h-4 w-4 text-[#FFCD75]" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Period-by-Period Amortization Schedule ({scenario.totalPeriods} Installments)
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Principal Reconciliation Δ = ₹
                  {scenario.principalReconciliationDelta.toFixed(2)} (≤ ₹1)
                </span>
                <button
                  type="button"
                  onClick={() => setShowSchedule((s) => !s)}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  {showSchedule ? "Hide Schedule" : "Inspect Full Schedule"}
                </button>
              </div>
            </div>

            {showSchedule && (
              <div className="max-h-72 overflow-y-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-zinc-900 text-zinc-300 border-b border-white/10">
                    <tr>
                      <th className="p-2.5">#</th>
                      <th className="p-2.5">Opening</th>
                      <th className="p-2.5">Installment</th>
                      <th className="p-2.5">Interest</th>
                      <th className="p-2.5">Principal</th>
                      <th className="p-2.5">Closing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-zinc-200">
                    {scenario.schedule.map((row) => (
                      <tr key={row.period} className="hover:bg-white/5">
                        <td className="p-2.5 font-medium text-zinc-400">
                          P{row.period}
                        </td>
                        <td className="p-2.5">{formatINR(row.openingBalance)}</td>
                        <td className="p-2.5 font-semibold text-white">
                          {formatINR(row.payment)}
                        </td>
                        <td className="p-2.5 text-amber-300">
                          {formatINR(row.interest)}
                        </td>
                        <td className="p-2.5 text-emerald-300">
                          {formatINR(row.principal)}
                        </td>
                        <td className="p-2.5">{formatINR(row.closingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
