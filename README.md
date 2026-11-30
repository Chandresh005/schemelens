# SchemeLens — 3-Gate AI Scheme Matching, Financial Feasibility & SCA Routing Platform

SchemeLens is a 3-Gate Decision-Support, Financial Feasibility, and Application Readiness Platform built with **React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Recharts, jsPDF, and Supabase RLS**.

## Key Features
- **Gate 1 — Deterministic Rule Eligibility & Sourced Benefit Tiers:** Evaluates 41 Central, Apex Corporation (NSFDC, NBCFDC, NSTFDC, NMDFC), JanSamarth, Higher Education, Agriculture/NABARD, Women/SHG, and State SCA schemes with clause-cited rule explanations, interactive What-If sliders, and side-by-side comparison (`Compare Schemes up to 3`).
- **Gate 2 — Multi-Frequency Loan & Subsidy Affordability Simulator:** Supports `MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, and `YEARLY` repayment schedules, upfront vs. back-ended capital subsidies, moratorium interest capitalization, commercial benchmark comparison, and `Δ ≤ ₹1` principal reconciliation.
- **Gate 3 — On-Device Document OCR, 5-Point Eligibility Audit & SCA Partner Locator:** Local in-memory certificate OCR with immediate raw image disposal, printable & PDF Citizen Preparation Dossier export, and Haversine GPS distance sorting (`R = 6371.0088 km`) across verified State Channelizing Agencies (SCAs) and Nodal Banks.
- **Wispr Flow Bilingual Voice Assistance:** 30-case Hindi/English Indian currency number accumulator (`सवा लाख`, `डेढ़ लाख`, `ढाई लाख`) with 6-token bounded self-correction and mandatory *"This is what we heard"* `ConfirmCard` review.
- **Citizen Sign-In & DPDP Act 2023 Privacy Vault:** Granular purpose-specific consents (`profile_storage`, `partner_referral`), Aadhaar masking, 30-day TTL, and 1-click Right to Erasure.

## Quick Start
```bash
npm install
npm run dev
```

## Run Unit Tests & Production Build
```bash
npm run test
npm run build
```
