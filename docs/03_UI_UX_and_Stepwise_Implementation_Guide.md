# UI/UX Design System & Stepwise Implementation Guide
**Product Name:** **SchemeLens** — 3-Gate AI-Driven Scheme Matching, Financial Feasibility & SCA Routing Platform  
**Design System:** **Glassmorphism Trust Hybrid System** (Frosted Glass Hero/Voice HUD + High-Contrast Solid Evidence/Finance Surfaces)  
**Document Version:** `3.2.0` • 30 November 2026

---

## Part 1: Concrete Design Tokens & Hybrid Glass/Solid Rules

### 1.1. Exact CSS Custom Properties (`src/index.css`)
Designed so that the **`glassmorphism-trust-hero.tsx`** (`#09090B` / `zinc-950` + `#FFCD75` warm saffron/gold accent) blends into readable, WCAG 2.2 AA-compliant data surfaces:

```css
:root {
  color-scheme: dark;
  --bg: #09090B;                      /* zinc-950 obsidian canvas */
  --surface: rgba(255, 255, 255, 0.06); /* Frosted glass hero, voice HUD & highlights */
  --surface-strong: rgba(255, 255, 255, 0.10); /* Solid-feel dialogs, forms & evidence cards */
  --surface-solid: #121216;           /* High-legibility solid card for dense rules & finance tables */
  --border: rgba(255, 255, 255, 0.12);
  --text: #FAFAFA;                    /* Primary text */
  --text-2: #D4D4D8;                  /* Body & captions */
  --text-3: #A1A1AA;                  /* Secondary hints */
  --accent: #FFCD75;                  /* Warm Saffron/Gold highlight & focus ring */
  --ok: #34D399;                      /* MATCHED / AFFORDABLE */
  --warn: #FBBF24;                    /* PARTIAL_MATCH / REVIEW_REQUIRED */
  --info: #38BDF8;                    /* NEEDS_INFORMATION (Blue — non-rejection!) */
  --bad: #FB7185;                     /* NOT_MATCHED / NOT_AFFORDABLE */
}

[data-theme="light"] {
  color-scheme: light;
  --bg: #F7F7F5;
  --surface: rgba(255, 255, 255, 0.82);
  --surface-strong: #FFFFFF;
  --surface-solid: #FFFFFF;
  --border: rgba(24, 24, 27, 0.12);
  --text: #18181B;
  --text-2: #3F3F46;
  --text-3: #52525B;
  --accent: #B45309;
  --ok: #047857;
  --warn: #B45309;
  --info: #0369A1;
  --bad: #BE123C;
}

.glass {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  backdrop-filter: blur(20px) saturate(1.2);
  box-shadow: 0 20px 50px -20px rgba(0, 0, 0, 0.5);
}

@supports not (backdrop-filter: blur(1px)) {
  .glass { background: var(--surface-strong); }
}

[data-effects="reduced"] .glass {
  backdrop-filter: none;
  background: var(--surface-solid);
}
```

### 1.2. Critical Visual & Accessibility Guardrails
1. **Hybrid Glass Rule:** Use `.glass` (`backdrop-filter: blur(20px)`) **only** for `<HeroSection />` (`glassmorphism-trust-hero.tsx`), `<WisprFlowVoiceBar />`, and top summary highlights. Use `--surface-solid` / `--surface-strong` for the 4-step wizard inputs, rule evidence rows (`RuleRow`), EMI amortization tables, and document checklists so contrast always exceeds `4.5:1`.
2. **`NEEDS_INFORMATION` is Blue (`--info` `#38BDF8`), Never Red:** Missing a field is not a rejection. It always renders with a sky-blue info badge (`ℹ Needs Information`) and copy: *"We need one more detail. This is not a rejection."*
3. **Icon + Label + Color Triad:** No status relies on color alone; every `StatusBadge` pairs a distinct icon (`✓`, `!`, `ℹ`, `✕`), uppercase text label, and semantic color token.
4. **Persistent `SampleBanner`:** Whenever a user loads one of the 4 Sample Personas or views `self_reviewed_demo` / `unverified` seed rules, a top banner states: **`SAMPLE / DEMO DATA — Verify current official guidelines before applying`**.
5. **Typography & Touch Targets:** `Inter` (Latin), `Noto Sans Devanagari` (Hindi/Marathi), `Noto Sans Tamil/Telugu`, and `Atkinson Hyperlegible` (Readable Mode toggle in Accessibility menu). Minimum touch target `48×48px` on mobile (`360px` viewport zero-horizontal-scroll verified).

---

## Part 2: Component Inventory & Required States

| Component Path | Required States & Behavior |
| :--- | :--- |
| `src/components/ui/glassmorphism-trust-hero.tsx` | **HeroSection**: Integrated in `/src/components/ui/` with `#FFCD75` gold gradient headline, interactive goal pills (`Start a business →`, `Fund education →`, `Browse all schemes →`), live scheme/rule stats card, infinite partner marquee, and `Check My Eligibility` / `Speak Your Profile 🎙️` CTAs. |
| `src/components/ui/glass-card.tsx` | `default`, `hover`, `selected`, `solid-evidence`, `reduced-effects` fallback. |
| `src/components/ui/status-badge.tsx` | `MATCHED` (`--ok`), `PARTIAL_MATCH` (`--warn`), `NEEDS_INFORMATION` (`--info` blue), `NOT_MATCHED` (`--bad`), `VERIFIED`, `SAMPLE_DEMO`. |
| `src/components/shared/RuleRow.tsx` | `pass` (`✓`), `fail` (`✕`), `missing` (`ℹ`), `unverified`, `stale`; renders rule explanation + clickable official source URL, clause, and `lastVerified` date. |
| `src/components/shared/ConfirmCard.tsx` | **"This is what we heard / extracted"**: Displays raw speech/OCR text, cleaned text, logged self-corrections (`Delhi → Mumbai`), confidence level, and **editable field inputs**. Profile updates only when user clicks **`[Confirm & Use Values]`**. |
| `src/components/shared/WisprFlowVoiceBar.tsx` | `idle`, `permission` (explains mic use before browser prompt), `listening` (waveform + Stop/Cancel), `processing`, `review` (opens `ConfirmCard`), `low-confidence`, `mic-denied` (graceful typed fallback). |
| `src/components/shared/SmartDocumentScanner.tsx` | On-device OCR / pattern scanner for Income & Caste certificates + 5-point format/consistency checker → opens `ConfirmCard` for user confirmation and discards raw image buffer. |
| `src/components/shared/SchemeComparisonTrayAndModal.tsx` | Floating bottom tray (`Compare Schemes (X/3 Selected)`) and Side-by-Side 3-Gate Comparison Matrix Modal comparing eligibility status, suitability score, subsidy tiers, interest rate, max loan, EMI, and required documents. |
| `src/components/shared/UserAccountAndDpdpModal.tsx` | Citizen Mobile/Email OTP Sign-In modal to save user profile data alongside granular DPDP Act 2023 purpose-specific consents (`profile_storage`, `partner_referral`), Aadhaar masking disclosure, and 1-click Right to Erasure. |
| `src/components/shared/AccessibilityMenu.tsx` | Text scale (`100%`/`125%`/`150%`), Theme (`Dark` / `Light` / `High-Contrast`), `Reduced Motion`, `Reduced Glass Effects` (`data-effects="reduced"`), and `Atkinson Hyperlegible` readable font (`Ctrl+F2`). |

---

## Part 3: Vertical-Slice Stepwise Implementation Plan

1. **Slice 1 — Project Foundation, Design Tokens & Glassmorphism Trust Hero (`/`)**
   - Scaffold Vite + React 19 + TypeScript + Tailwind CSS + `shadcn/ui` structure (`tsconfig.json` `@/*` alias, `src/index.css` with CSS design tokens).
   - Integrate `src/components/ui/glassmorphism-trust-hero.tsx`, `src/components/ui/demo.tsx`, `GlassCard`, `StatusBadge`, `SampleBanner`, and `AccessibilityMenu`.
2. **Slice 2 — Supabase Schema, Anonymous Auth (`auth.uid()`), RLS & Local Snapshot Adapter**
   - Create `supabase/migrations/0001_schemelens_v3_2.sql` with all 7 tables and RLS policies.
   - Build `src/lib/supabaseAdapter.ts` supporting Supabase Anonymous Auth (`auth.uid()`) + purpose-specific consent enforcement, with automatic fallback to an offline local vault when `VITE_SUPABASE_URL` is not configured.
3. **Slice 3 — Versioned Scheme Seed Data (41 Schemes), Benefit Tiers & Deterministic Eligibility/Suitability Engine**
   - Create `public/data/schemes.snapshot.json`, `src/data/seedData.ts`, `src/data/additionalVerifiedSchemes.ts`, and `src/packages/engine/` (`rules.ts`, `eligibility.ts`, `suitability.ts`, `schemeSyncEngine.ts`) with full provenance metadata (`source_url`, `source_clause`, `effective_from`, `last_verified`, `verification_status`), separate `benefit_tiers`, and strict `score = null` on hard failures.
   - Include the 4 clearly labeled **Sample Personas** (`SampleBanner` enforced).
4. **Slice 4 — 4-Step Discovery Wizard (`/find`), Results (`/results`), What-If Sliders, Side-by-Side Comparison & Scheme Detail (`/schemes/:slug`)**
   - Build `/find` with cascading State → District dropdowns, Indian number formatting, Step 4 Answer Review, and purpose-specific Consent checkboxes.
   - Build `/results` with the 4 status groups (`MATCHED`, `PARTIAL_MATCH`, blue `NEEDS_INFORMATION`, and `NOT_MATCHED` with `score = null`), `RuleRow` clause citations, interactive What-If sliders, and Side-by-Side Scheme Comparison.
   - Build `/schemes/:slug` showing full rule provenance and separate Benefit Tiers.
5. **Slice 5 — Gate 2 Finance & Multi-Frequency Amortization Engine (`/affordability`)**
   - Build `src/packages/engine/finance.ts` & `/affordability` with Monthly/Quarterly/Half-Yearly/Yearly schedules (principal reconciled within `₹1`), upfront vs. back-ended subsidy toggle, moratorium disclosure, `≤30%`/`≤50%` traffic-light badge, and Recharts visual + accessible table.
6. **Slice 6 — Partner Finder & In-Browser Haversine Geolocation (`/partners`)**
   - Build `src/packages/engine/geo.ts` ($R = 6371.0088\text{ km}$, 10s timeout, in-browser distance calculation only) + pre-permission privacy notice + State/District/Scheme filters + interactive Leaflet map view.
7. **Slice 7 — Wispr Flow Voice Engine (`30-Case Parser`) + On-Device OCR & Mandatory `ConfirmCard` (`/readiness`)**
   - Build `src/packages/voice/{cleanup.ts, numbers.ts, extract.ts}` passing all 30 English/Hindi number & self-correction test cases (`1.8 lakh`, `डेढ़ लाख`, `ढाई लाख`, `सवा लाख`, 6-token pivot self-correction) + `<WisprFlowVoiceBar />` and mandatory `<ConfirmCard />` ("This is what we heard").
   - Build `/readiness` with categorized Document Checklist, on-device OCR + 5-point Document Checker (opening `<ConfirmCard />` and discarding raw images), and printable/PDF preparation dossier.
8. **Slice 8 — Citizen Sign-In, DPDP Privacy Vault (`/privacy`), Governance Views (`/track`, `/officer`, `/admin`) & Automated Test Suite**
   - Build `UserAccountAndDpdpModal.tsx` and `/privacy` with consent audit log and 1-click **`[Withdraw Consent & Delete My Data]`**.
   - Build role views (`/track`, `/officer`, `/admin` version manager) and run `Vitest` unit tests (47 tests across eligibility boundaries, 30-case voice parser, finance principal reconciliation, and RLS consent isolation) + `vite build` verification.
