# Technical Requirements Document (TRD — `v3.2 Unified Edition`)
**Product Name:** **SchemeLens** (Unified SIH26092 Platform)  
**Architecture:** React 19 + Vite + Strict TypeScript + Tailwind CSS + `shadcn/ui` + **Supabase (Postgres + Anonymous Auth + RLS + Edge Functions)** with Offline Local Snapshot Adapter  
**Version:** `v3.2.0` • 30 November 2026

---

## 1. Core Packages & Engines
- **`src/packages/engine/eligibility.ts`**: Deterministic Hard/Soft/Missing rule evaluator (`NOT_MATCHED` & `NEEDS_INFORMATION` always return `score: null`) + separate sourced `benefit_tiers` evaluator.
- **`src/packages/engine/suitability.ts`**: Fair 85-point non-sensitive suitability scorer (Sector Fit 20, Project-Cost Sweet-Spot 20, Loan Utilization 20, Income Comfort 15, Data Completeness 10) normalized to 100.
- **`src/packages/engine/finance.ts`**: Multi-frequency (`Monthly`/`Quarterly`/`Half-Yearly`/`Yearly`) amortization engine with `₹1` principal reconciliation guarantee, upfront vs. back-ended subsidy distinction, moratorium capitalization disclosure, and `≤30%` / `≤50%` educational affordability traffic-light heuristic.
- **`src/packages/engine/geo.ts`**: In-browser Haversine distance calculator ($R = 6371.0088\text{ km}$, 10s timeout; location never leaves browser).
- **`src/packages/voice/{cleanup.ts, numbers.ts, extract.ts}`**: Wispr Flow adapter + browser SpeechRecognition fallback + 30-case bilingual Hindi/English number accumulator (`डेढ़` = 1.5, `ढाई` = 2.5, `सवा` = 1.25, `hazaar`/`lakh`/`crore`) + 6-token bounded self-correction resolver + mandatory `ConfirmCard` workflow.
- **`supabase/migrations/0001_schemelens_v3_2.sql`**: Relational schema (`schemes`, `scheme_versions`, `partners`, `consents`, `profiles`, `referrals`, `referral_events`) with `auth.uid()` RLS policies.
