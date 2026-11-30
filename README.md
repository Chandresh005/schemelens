# SchemeLens — 3-Gate AI Scheme Matching, Financial Feasibility & SCA Routing Platform

**SchemeLens** is an explainable 3-Gate decision-support, financial feasibility, and application readiness platform built with **React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Recharts, Leaflet, jsPDF, and Supabase RLS**.

## Project Documentation Suite
- [00_SchemeLens_Project_Overview.md](docs/00_SchemeLens_Project_Overview.md) — Complete Project Specification & Architecture Overview
- [01_PDR_Product_Definition_and_Requirements.md](docs/01_PDR_Product_Definition_and_Requirements.md) — Product Definition & Requirements (PDR)
- [02_TRD_Technical_Requirements_Document.md](docs/02_TRD_Technical_Requirements_Document.md) — Technical Requirements Document (TRD)
- [03_UI_UX_and_Stepwise_Implementation_Guide.md](docs/03_UI_UX_and_Stepwise_Implementation_Guide.md) — UI/UX Design System & Implementation Guide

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
