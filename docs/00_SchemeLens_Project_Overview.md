# SchemeLens — Complete Project Specification & Architecture Overview
**Project Name:** **SchemeLens**  
**Tagline:** 3-Gate AI-Driven Government Scheme Matching, Financial Feasibility & SCA Partner Routing Platform  
**Version:** `3.2.0` • **Test Coverage:** `47 / 47 Passing Unit Tests (Vitest)`

---

## 1. Executive Summary
**SchemeLens** is an explainable 3-Gate decision-support, financial feasibility, and application readiness platform for Indian entrepreneurs, artisans, farmers, self-help groups, and higher-education students. It evaluates citizen profiles deterministically against **41 clause-verified Central, Apex Corporation (NSFDC, NBCFDC, NSTFDC, NMDFC), JanSamarth, NABARD, and State Channelizing Agency (SCA) schemes**.

Unlike black-box eligibility calculators, SchemeLens separates hard eligibility rules from non-sensitive suitability ranking, cites the exact government circular clause for every rule and subsidy tier, computes multi-frequency loan amortization schedules reconciled to within `₹1`, verifies certificates on-device with zero raw image retention, and enforces **Digital Personal Data Protection (DPDP) Act 2023** consent and 1-click Right to Erasure.

---

## 2. Three-Gate Architecture

```mermaid
flowchart LR
    A["Citizen Profile<br/>(Wizard / Wispr Voice / On-Device OCR)"] --> C["Mandatory ConfirmCard<br/>('This is what we heard')"]
    C --> G1["Gate 1: Deterministic Rule Engine<br/>& Sourced Benefit Tiers"]
    G1 --> G2["Gate 2: Multi-Frequency Loan &<br/>Subsidy Affordability Simulator"]
    G2 --> G3["Gate 3: 5-Point Document Readiness,<br/>PDF Dossier & Haversine SCA Locator"]
    G3 --> V["DPDP Act 2023 Privacy Vault<br/>& Pre-Screened SCA Referral"]
```

### Gate 1: Deterministic Eligibility & Sourced Benefit Tiers (`src/packages/engine/eligibility.ts`)
- **Strict Precedence:**
  1. Any hard rule failure immediately yields `NOT_MATCHED` with `score = null`.
  2. Any missing required field yields `NEEDS_INFORMATION` with `score = null` (styled in sky-blue `--info`, never red).
  3. Eligible schemes (`MATCHED` or `PARTIAL_MATCH`) receive an optional **85-point non-sensitive suitability score** normalized to `100` (`src/packages/engine/suitability.ts`).
- **Zero Sensitive-Attribute Scoring:** Social category and gender never award arbitrary ranking points. Official concessions (such as `35%` capital subsidy or `4.0%` concessional interest rate) are evaluated separately as clause-cited **`benefit_tiers`**.
- **Interactive What-If Sliders & Side-by-Side Comparison:** Citizens can test live changes to Annual Income, Requested Loan, and Project Cost or compare up to 3 schemes side-by-side across all 3 Gates.

### Gate 2: Multi-Frequency Amortization & Subsidy Comparator (`src/packages/engine/finance.ts`)
- **Multi-Frequency Schedules:** Supports `MONTHLY` ($k=12$), `QUARTERLY` ($k=4$), `HALF_YEARLY` ($k=2$), and `YEARLY` ($k=1$) repayment schedules.
- **Principal Reconciliation Guarantee:** Every schedule reconciles total principal repaid to net principal within `Δ ≤ ₹1`.
- **Subsidy & Moratorium Transparency:** Distinguishes `upfront_principal_reduction` from `back_ended_credit` and discloses moratorium interest capitalization alongside a `≤30%` / `≤50%` EMI-to-income affordability badge.

### Gate 3: On-Device Document OCR, Preparation Dossier & SCA Partner Locator (`src/packages/ocr/` & `src/packages/engine/geo.ts`)
- **On-Device OCR & 5-Point Document Audit:** Scans Income, Caste, Identity, and Project documents in browser memory, opens the mandatory `ConfirmCard` for citizen verification, and immediately disposes of raw image buffers (`URL.revokeObjectURL`).
- **Haversine Partner Locator:** Computes GPS distance ($R = 6371.0088\text{ km}$) purely in-browser to sort verified State Channelizing Agencies (SCAs) and Nodal Banks nearest-first, with cascading State → District → Scheme filters.

---

## 3. Repository Structure

| Path | Responsibility |
| :--- | :--- |
| `src/components/ui/glassmorphism-trust-hero.tsx` | Glassmorphism Trust Hero with interactive goal pills (`Start a business →`, `Fund education →`, `Browse all schemes →`), live catalog stats, and Wispr Voice trigger. |
| `src/components/layout/Navbar.tsx` | Sticky header with global pill-shaped Scheme Search Bar, conditional `Results (X)` badge on `/results`, multilingual selector (`EN`/`HI`/`MR`/`TA`/`TE`), and `[Sign In & DPDP Privacy]` trigger. |
| `src/components/shared/UserAccountAndDpdpModal.tsx` | Citizen Mobile/Email OTP Sign-In to save user data + DPDP Act 2023 granular purpose-specific consent manager and 1-click Right to Erasure. |
| `src/components/shared/SchemeComparisonTrayAndModal.tsx` | Floating comparison tray and side-by-side 3-Gate comparison modal for up to 3 schemes. |
| `src/components/shared/SchemeSyncManager.tsx` | Government Scheme Ingestion Pipeline banner + live catalog sync (`39 base + 2 synced = 41 verified schemes`). |
| `src/packages/engine/` | Deterministic `rules.ts`, `eligibility.ts`, `suitability.ts`, `finance.ts`, `geo.ts`, and `schemeSyncEngine.ts`. |
| `src/packages/voice/` | 30-case bilingual Hindi/English number accumulator (`numbers.ts`), 6-token bounded self-correction (`cleanup.ts`), and field cue extractor (`extract.ts`). |
| `src/packages/ocr/` | On-device certificate OCR and 5-point eligibility verifier (`documentScanner.ts`, `cameraSdkCore.ts`). |
| `src/data/` | `seedData.ts` and `additionalVerifiedSchemes.ts` containing 41 clause-cited Central, Apex Corporation, JanSamarth, Education, Agriculture, and State SCA schemes. |
| `supabase/migrations/0001_schemelens_v3_2.sql` | PostgreSQL schema (`schemes`, `scheme_versions`, `partners`, `consents`, `profiles`, `referrals`, `referral_events`) with `auth.uid()` Row-Level Security. |
| `tests/schemelens.test.ts` | 47 automated Vitest unit tests verifying eligibility rules, 30-case bilingual voice parser, finance reconciliation, Haversine distance, and RLS consent isolation. |
