# Product Definition & Requirements (PDR)
**Product Name:** **SchemeLens** — 3-Gate AI-Driven Scheme Matching, Financial Feasibility & SCA Routing Platform  
**Version:** `3.2.0` • Production Specification • 30 November 2026  
**Status:** Master Product Definition. Official scheme rules and financial terms cite primary government guidelines or are explicitly labeled with their verification state (`verified` | `self_reviewed_demo` | `unverified`).

---

## 1. Core Product Pillars & Architectural Guardrails

| # | Pillar | Problem Addressed | SchemeLens Architecture |
| :--- | :--- | :--- | :--- |
| **1** | **Hard Eligibility Gate vs. Suitability Score** | Traditional portals mix hard eligibility failures with suitability scores, showing misleading percentage scores for disqualified schemes. | **Strict Separation:** Any hard-rule failure immediately yields `NOT_MATCHED` and **`score = null`** (never receives a suitability score). Missing required fields yield `NEEDS_INFORMATION` (`score = null`). Only eligible schemes (`MATCHED` / `PARTIAL_MATCH`) receive an optional suitability ranking score. |
| **2** | **Fairness Policy: Sourced Benefit Tiers vs. Category Points** | Awarding arbitrary suitability points for caste, gender, or social category creates opaque and biased rankings. | **Zero Sensitive-Attribute Scoring:** Never award suitability points for caste, gender, or category. Instead, when an official scheme grants a higher subsidy or lower interest rate to a qualifying group (e.g., PMEGP `35%` rural special category vs. `25%` urban), represent it as a **sourced `benefit_tiers` entitlement rule** with official clause evidence. Normalized suitability divides by active non-sensitive weights (`85 pts` max → normalized to `100`). |
| **3** | **Voice & OCR Mandatory Confirmation Card ("This is what we heard")** | Automated speech or OCR pipelines can misread numbers or names and silently corrupt form fields. | **No Silent Field Mutation:** Both **Wispr Flow Voice** and **On-Device Document OCR** display an editable **`ConfirmCard` ("This is what we heard / extracted")** showing raw text, cleaned text, applied self-corrections, confidence badges, and editable fields before updating the user's profile. Raw document images and Aadhaar numbers are **never stored**. |
| **4** | **Source Provenance & `verification_status` Governance** | Citizens and partner officers need verifiable circular references rather than opaque eligibility claims. | **3-State Provenance Badge (`verified` \| `self_reviewed_demo` \| `unverified`):** Every scheme version and rule carries `source_url`, `source_title`, `source_clause`, `effective_from`, `last_verified`, and `verification_status`. Sample or demo records carry a persistent **`SAMPLE / DEMO DATA`** banner. |
| **5** | **Database & Security: Supabase Postgres + Anonymous Auth (`auth.uid()`) + RLS** | Citizen financial and demographic data requires strict tenant isolation and explicit consent tracking. | **Supabase Postgres + Anonymous Auth + Row-Level Security (RLS)** (with offline local snapshot fallback): Every guest applicant gets a real `auth.uid()` JWT; `owner_uid` is enforced server-side (`auth.uid()`, never client-supplied) so one user can never read or modify another user's profile or consent records. |
| **6** | **Hybrid Glassmorphism + Solid Surface UI System** | Pure translucent surfaces everywhere can reduce contrast on dense legal rules and financial tables. | **Hybrid Glassmorphism Trust Theme:** Uses frosted glass (`backdrop-filter: blur(20px)`, `rgba(255,255,255,0.06)`) for the **Hero (`glassmorphism-trust-hero.tsx`)**, **Wispr Flow Voice HUD**, and selected highlights; uses **high-contrast solid surfaces (`--surface-solid`)** for dense forms, rule evidence rows, EMI schedules, and OCR checklists. Also includes `[data-effects="reduced"]` solid fallback. |
| **7** | **Honest Application & Finance Semantics** | Decision-support platforms must not misrepresent pre-screening dossiers as official government loan sanction letters. | **Preparation & Referral Honesty:** Clearly distinguishes **Platform Preparation / Partner Referral** (`draft` → `prepared` → `referral_sent` → `partner_received`) from official government loan sanction. Affordability thresholds (`EMI/Income <= 0.30` Green, `<= 0.50` Amber, `> 0.50` Red) are explicitly labeled as educational heuristics, distinguishing upfront vs. back-ended subsidies. |
| **8** | **Citizen Sign-In & DPDP Act 2023 Privacy Vault** | Citizens need to save their profile across sessions while retaining full control over data retention and erasure. | **Citizen Account & DPDP Vault:** Supports mobile/email OTP sign-in to save profiles alongside granular purpose-specific consent toggles (`profile_storage`, `partner_referral`), 30-day automatic TTL expiry, Aadhaar masking, and 1-click Right to Erasure. |

---

## 2. Core User Journey (The 3 Gates + Voice/OCR Fast-Track)

1. **Home (`/`)**:
   - Renders the **Glassmorphism Trust Hero (`glassmorphism-trust-hero.tsx`)** with interactive goal selector pills (**`Start a business →`**, **`Fund education →`**, **`Browse all schemes →`**), **`[Check My Eligibility]`**, **`[Speak Your Profile 🎙️]`**, **`[Try a Sample Persona ▾]`**, and **`[Explore Schemes]`**.
   - Explains microphone and geolocation privacy before requesting browser permissions.
2. **4-Step Discovery Wizard (`/find`)**:
   - **Fast-Track Bar:** Users can speak a single sentence via **Wispr Flow Voice** (with 30-case Hindi/English number accumulator & 6-token bounded self-correction) or scan an Income/Caste certificate via **On-Device OCR**, reviewing extracted values in the editable **`ConfirmCard` ("This is what we heard")** before applying.
   - **Step 1 (Basic Details):** Age, State → District cascading selector, User Type (`Entrepreneur` or `Student`), and optional category for benefit-tier matching.
   - **Step 2 (Financial Baseline):** Annual Household Income (`₹`), Requested Loan Amount (`₹`), Existing Business status.
   - **Step 3 (Project / Course Details):** Business Sector, Project Cost (`₹`), Business Stage (or Student Course Type & Course Fee).
   - **Step 4 (Review & Purpose-Specific Consent):** Full answer summary with inline `[Edit]` links, language selector (`EN` / `HI` / `MR` / `TA` / `TE`), and **explicit purpose-specific consent checkboxes** (`profile_storage`, `partner_referral`) required before database persistence.
3. **Gate 1 — Explainable Eligibility Results (`/results`)**:
   - Groups schemes into 4 clear sections:
     - **`MATCHED`** (`--ok` `#34D399` / `#047857` + `✓` icon)
     - **`PARTIAL_MATCH`** (`--warn` `#FBBF24` / `#B45309` + `!` icon)
     - **`NEEDS_INFORMATION`** (`--info` `#38BDF8` / `#0369A1` + `ℹ` icon — *explicitly styled in sky-blue, never red, with copy: "We need one more detail. This is not a rejection."*)
     - **`NOT_MATCHED`** (`--bad` `#FB7185` / `#BE123C` + `✕` icon — **`score = null`**, showing the exact blocking rule and official clause).
   - Includes **What-If Simulator Sliders** (adjust Project Cost, Loan Amount, or Income live without overwriting saved profile to see how eligibility changes) and **Side-by-Side 3-Gate Scheme Comparison** (up to 3 schemes).
4. **Scheme Detail (`/schemes/:slug`)**:
   - Displays Ministry/Agency, `verification_status` badge, `last_verified` date, rule-by-rule `RuleRow` table with official clause links, separate **Sourced Benefit Tiers** table, and direct actions for Gate 2 Affordability, Gate 3 Readiness, and Partner Finder.
5. **Gate 2 — Affordability & Subsidy Comparator (`/affordability`)**:
   - Inputs: Principal, Annual Interest Rate, Tenure, Payment Frequency (`Monthly`, `Quarterly`, `Half-Yearly`, `Yearly`), Moratorium Months (with explicit capitalization toggle), and Subsidy Mechanism (`Upfront Principal Reduction` vs. `Back-Ended Credit` vs. `None`).
   - Outputs: Periodic EMI, Total Interest, Total Repayment, Configurable Commercial Benchmark Comparator, **Traffic-Light Heuristic Badge (`≤ 30%` Affordable, `≤ 50%` Review Required, `> 50%` High Burden)** with visible threshold disclosure, Recharts visual breakdown + accessible Amortization Table (where total principal repaid reconciles within `₹1`).
6. **Gate 3 — Document Readiness, On-Device OCR & Printable Dossier (`/readiness`)**:
   - Categorized Document Checklist (`identity`, `address`, `financial`, `business`, `education`, `caste`) with progress counter.
   - **On-Device OCR & 5-Point Document Checker:** Extracts fields from Income/Caste certificates in-browser, runs format/consistency checks, discards raw images immediately, and requires user confirmation in `ConfirmCard`.
   - **Printable Preparation Dossier:** 1-click `window.print()` and `jsPDF` Preparation Summary export.
7. **Partner Finder (`/partners`)**:
   - Pre-permission privacy banner: *"Your location stays on this device and is used only to sort distance."*
   - Computes **Haversine distance (`R = 6371.0088 km`, 10s timeout)** purely in-browser for nearest-first sorting, with full **State → District → Scheme** filter fallback when geolocation is denied, plus interactive Leaflet map view.
8. **Privacy & Data Control (`/privacy`) + Governance Views (`/track`, `/officer`, `/admin`)**:
   - Displays active consents with policy version & timestamp, what fields are stored (30-day TTL), and a 1-click **`[Withdraw Consent & Delete My Data]`** action.
   - Includes Role Views for Referral Timeline (`/track`), Partner Officer Lead Queue (`/officer`), and Scheme Version Manager (`/admin` with `draft` → `review` → `approved` → `published` → `retired` workflow).
