# Technical Requirements Document (TRD)
**Product Name:** **SchemeLens** — 3-Gate AI-Driven Scheme Matching, Financial Feasibility & SCA Routing Platform  
**Architecture:** React 19 + Vite + Strict TypeScript + Tailwind CSS + `shadcn/ui` + **Supabase (Postgres + Anonymous Auth + RLS + Edge Functions)** with Offline Local Snapshot Adapter  
**Document Version:** `3.2.0` • 30 November 2026

---

## 1. Architecture & Stack Decision

All domain engines (`eligibility`, `suitability`, `benefitTiers`, `finance`, `geo`, `voice`, `ocr`, `schemeSyncEngine`) are pure, unit-tested TypeScript modules executing deterministically in the browser. Persistence uses **Supabase Postgres + Anonymous Auth (`auth.uid()`) + Row-Level Security (RLS)** with a transparent local snapshot fallback (`public/data/schemes.snapshot.json` + `localStorage` consenting vault) so the application runs both with a live Supabase backend and 100% offline.

| Layer | Technology & Architectural Rule |
| :--- | :--- |
| **Frontend Core** | React 19, Vite 8, strict TypeScript, React Router v7, Tailwind CSS v4, `shadcn/ui` (`/src/components/ui`), `lucide-react`. |
| **Validation & Formatting** | `Zod` schema validation + `Intl.NumberFormat('en-IN')` Indian currency formatting (`₹1,80,000`). |
| **Domain Packages** | `src/packages/engine/{rules.ts, eligibility.ts, suitability.ts, finance.ts, geo.ts, schemeSyncEngine.ts}`, `src/packages/voice/{cleanup.ts, numbers.ts, extract.ts}`, and `src/packages/ocr/{documentScanner.ts, cameraSdkCore.ts}`. |
| **Database & Auth** | **Supabase Postgres + Anonymous Auth (`signInAnonymously()`) + RLS** + Citizen OTP Account Vault (`UserAccountAndDpdpModal.tsx`). Never expose service-role secrets in client `VITE_*` variables. |
| **Localization** | Multilingual dictionary & translation context (`en`, `hi`, `mr`, `ta`, `te`). |
| **Visuals & Export** | **Leaflet Map**, **Recharts**, **On-Device OCR**, and **jsPDF** dossier export. |
| **Testing Suite** | `Vitest` unit test suite (47 deterministic tests across rule eligibility boundaries, 30-case bilingual voice parser, finance principal reconciliation, Haversine distance, and RLS consent isolation). |

---

## 2. Database Schema & Row-Level Security (`supabase/migrations/0001_schemelens_v3_2.sql`)

The relational schema separates versioned scheme definitions (`schemes` → `scheme_versions`) from user consent and profile records (`consents` → `profiles` → `referrals` → `referral_events`):

```sql
create extension if not exists pgcrypto;

create table public.schemes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  ministry text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.scheme_versions (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null references public.schemes(id),
  version integer not null check (version > 0),
  status text not null check (status in ('draft','review','approved','published','retired')),
  effective_from date not null,
  effective_to date,
  source_url text not null,
  source_title text,
  source_clause text,
  last_verified date,
  verification_status text not null default 'unverified'
    check (verification_status in ('verified','self_reviewed_demo','unverified')),
  title jsonb not null,
  summary jsonb not null,
  rules jsonb not null default '[]'::jsonb,
  benefit_tiers jsonb not null default '[]'::jsonb,
  finance jsonb not null default '{}'::jsonb,
  documents jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id),
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (scheme_id, version),
  check (effective_to is null or effective_to >= effective_from)
);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('SCA','BANK','NBFC')),
  state text not null,
  district text not null,
  address text,
  phone text,
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  scheme_slugs text[] not null default '{}',
  source_url text,
  last_verified date,
  verified boolean not null default false
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null references auth.users(id),
  purpose text not null check (purpose in ('profile_storage','partner_referral')),
  policy_version text not null,
  language text not null default 'en',
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null references auth.users(id),
  consent_id uuid not null references public.consents(id),
  profile jsonb not null, -- Never store Aadhaar number or raw document images
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null references auth.users(id),
  profile_id uuid not null references public.profiles(id),
  scheme_version_id uuid not null references public.scheme_versions(id),
  partner_id uuid references public.partners(id),
  platform_status text not null default 'draft'
    check (platform_status in ('draft','prepared','referral_sent','partner_received','closed')),
  external_status text,
  status_source text not null default 'platform',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.referral_events (
  id bigserial primary key,
  referral_id uuid not null references public.referrals(id),
  actor_uid uuid references auth.users(id),
  old_status text,
  new_status text not null,
  source text not null,
  reason text,
  created_at timestamptz not null default now()
);
```

### RLS Security Enforcement
- **Guest Identity:** Uses Supabase anonymous sign-in so every visitor gets a cryptographically signed JWT and `auth.uid()`. `owner_uid` is strictly bound to `(select auth.uid())`, preventing ID spoofing.
- **Consent Gate Policy:** `public.profiles` `INSERT` policy checks `exists (select 1 from public.consents c where c.id = consent_id and c.owner_uid = (select auth.uid()) and c.purpose = 'profile_storage' and c.revoked_at is null)`.
- **Append-Only Audit Trail:** `referral_events` has **no client `UPDATE` or `DELETE` policy**—status transitions are append-only.

---

## 3. Deterministic Eligibility, Benefit-Tier & Suitability Engines (`src/packages/engine/`)

### 3.1. Rule Schema & Sourced Benefit-Tier Schema (`rules.ts`)
```typescript
export interface SchemeRule {
  id: string;
  field: keyof ApplicantProfile;
  op: 'eq' | 'neq' | 'lte' | 'gte' | 'in' | 'between' | 'boolean';
  value: number | string | boolean | (string | number)[];
  type: 'hard' | 'soft';
  required: boolean;
  message: { en: string; hi: string };
  source: {
    url: string;
    title: string;
    clause: string;
    effectiveFrom: string;
    lastVerified: string;
  };
}

export interface BenefitTierRule {
  id: string;
  appliesWhen: Array<{ field: keyof ApplicantProfile; op: 'in' | 'eq'; value: any }>;
  benefit: {
    kind: 'subsidy_rate' | 'interest_rate' | 'margin_money' | 'moratorium_months';
    value: number;
    unit: 'percent' | 'months' | 'inr';
    label: { en: string; hi: string };
  };
  source: { url: string; title: string; clause: string };
  verificationStatus: 'verified' | 'self_reviewed_demo' | 'unverified';
}
```

### 3.2. Eligibility Gate Precedence (`eligibility.ts`)
```text
evaluateScheme(profile, schemeVersion):
  1. Evaluate every hard rule and required field against profile.
  2. If ANY hard rule fails       -> return status = 'NOT_MATCHED', score = null
  3. If ANY required field missing -> return status = 'NEEDS_INFORMATION', score = null
  4. If ANY soft rule fails        -> return status = 'PARTIAL_MATCH'
  5. Else                          -> return status = 'MATCHED'
  6. Only if status in ('MATCHED', 'PARTIAL_MATCH'):
       compute optional suitabilityScore (0–100) for ranking
  7. Separately evaluate applicable benefit_tiers (never added to suitabilityScore)
```

### 3.3. Fair Suitability Scoring (`suitability.ts` — 85 Active Points Normalized to 100)
Sensitive traits (caste, gender, religion, disability) are **strictly excluded** from suitability points:

| Factor | Active Weight | Normalization Formula |
| :--- | :--- | :--- |
| **1. Sector / Course Fit** | `20` | Exact match = `1.0`; Related sector = `0.6`; Unspecified = `0.5` |
| **2. Project-Cost Position** | `20` | $p = \frac{\text{cost} - \min}{\max - \min}$; `1.0` when $0.10 \le p \le 0.90$; below $= p / 0.10$; above $= (1 - p) / 0.10$; clamped $[0, 1]$ |
| **3. Loan Utilization** | `20` | $u = \frac{\text{loan}}{\text{maxLoan}}$; `1.0` when $0.30 \le u \le 0.95$; below $= 0.70$; above $= 0.85$ |
| **4. Income Comfort Margin** | `15` | $m = \frac{\text{income}}{\text{maxIncome}}$; `1.0` when $m \le 0.70$; `0.85` when $m \le 0.90$; else `0.65` |
| **5. Data Completeness** | `10` | $\frac{\text{optional fields supplied}}{\text{optional fields applicable}}$ |
| **Removed Affirmative Points** | `0` *(15 unallocated)* | Removed for fairness. Total active denominator = `85` (or sum of applicable factor weights if a factor has no range). $\text{Final Score} = \text{round}\left(\frac{\sum w_i f_i}{\sum w_{\text{applicable}}} \times 100\right)$. |

---

## 4. Finance & Multi-Frequency Amortization Engine (`src/packages/engine/finance.ts`)

1. **Multi-Frequency Periodic Payment:**
   For frequency $k \in \{12, 4, 2, 1\}$ periods/year, $r = \frac{\text{annualRate}}{100 \times k}$, $n = \text{years} \times k$:
   $$\text{EMI} = \begin{cases} \frac{P}{n} & \text{if } r = 0 \\ \frac{P \cdot r \cdot (1 + r)^n}{(1 + r)^n - 1} & \text{if } r > 0 \end{cases}$$
2. **Principal Reconciliation Guarantee (Property Test):**
   In the period-by-period amortization loop, the final period's principal repayment is adjusted so that:
   $$\left| \sum_{t=1}^{n} \text{Principal}_t - P_{\text{net}} \right| \le ₹1$$
3. **Subsidy & Moratorium Honesty:**
   - Distinguishes **`upfront_principal_reduction`** (reduces $P_{\text{net}}$ before amortization) from **`back_ended_credit`** (displayed as a separate milestone credit; does not artificially lower initial contractual EMI unless scheme terms specify).
   - Displays whether moratorium interest is **simple/un-capitalized** or **capitalized**, rather than silently assuming free moratorium.
4. **Educational Affordability Traffic Light:**
   Let $\beta = \frac{\text{Monthly Equivalent EMI}}{\text{Monthly Household Income}}$:
   - $\beta \le 0.30 \implies$ **`AFFORDABLE`** (`--ok` `#34D399` / `#047857`)
   - $0.30 < \beta \le 0.50 \implies$ **`REVIEW_REQUIRED`** (`--warn` `#FBBF24` / `#B45309`)
   - $\beta > 0.50 \implies$ **`NOT_AFFORDABLE`** (`--bad` `#FB7185` / `#BE123C`)
   - Always accompanied by the disclosure: *"This estimate uses household income only (30%/50% heuristic thresholds). It is not a lender underwriting assessment."*

---

## 5. Wispr Flow & Deterministic Bilingual Voice Parser (`src/packages/voice/`)

### 5.1. Accumulator Number Grammar (`numbers.ts` — 30-Case Deterministic Suite)
Supports digits with Indian commas (`2,50,000`), decimal units (`1.8 lakh`, `2.5 crore`), English number words (`one lakh eighty thousand`), Hindi number words (`एक लाख अस्सी हजार`), and fractional Hindi multipliers:
- Fractional multipliers: **`सवा` (`sawa`) = `1.25`**, **`डेढ़` (`dedh`) = `1.5`**, **`ढाई` (`dhai`) = `2.5`** (e.g., `"डेढ़ लाख"` → $150000$, `"ढाई लाख"` → $250000$, `"सवा लाख"` → $125000$, `"सवा दो लाख"` → $225000$).
- Unit multipliers: `hundred / सौ` $= 10^2$, `thousand / hazaar / हज़ार` $= 10^3$, `lakh / lac / लाख` $= 10^5$, `crore / करोड़` $= 10^7$.
- **Accumulator Rule:** Number words add to `current`; `hundred` multiplies `current`; `thousand`/`lakh`/`crore` adds $(\text{current} \lor 1) \times \text{unit}$ to `total` and resets `current = 0`; final result is `total + current`.

### 5.2. 6-Token Bounded Self-Correction & Field-Cue Grammar (`cleanup.ts` & `extract.ts`)
- **Field Cues:**
  - Income: `income | annual income | family income | आय | कमाई | आमदनी`
  - Loan: `loan | required loan | credit | कर्ज | ऋण | लोन`
  - Project Cost: `project cost | cost | budget | लागत | प्रोजेक्ट लागत`
  - Course Fee: `course fee | fee | tuition | फीस | शुल्क`
- **Bounded Self-Correction:**
  - Pivot words: `'no wait' | 'sorry' | 'actually' | 'I mean' | 'correction' | 'मतलब' | 'अरे' | 'नहीं'`.
  - Replaces the preceding value **only when a same-type candidate (e.g., currency amount or location) appears within 6 tokens after the pivot**; logs the exact edit.
- **Ambiguity Guard & Mandatory Confirmation (`ConfirmCard`):**
  - If two plausible values remain ambiguous for the same field, the parser flags `confidence = 'low'` and prompts the user in `ConfirmCard` (*"We are not sure about this value. Please correct it."*). No profile field is mutated until the user clicks **`[Confirm & Apply]`**.

---

## 6. Privacy-Preserving On-Device OCR & Geolocation

1. **On-Device OCR (`src/packages/ocr/documentScanner.ts`):**
   - Runs client-side text/pattern extraction in browser memory.
   - Extracts candidate `annualIncome`, `certificateNumber`, `issueDate`, `casteCategory`, and `holderName` into an editable **`ConfirmCard`**.
   - **Immediately revokes/discards raw image buffers** (`URL.revokeObjectURL`)—raw identity images and full Aadhaar numbers are never uploaded or persisted.
2. **In-Browser Haversine Geolocation (`src/packages/engine/geo.ts`):**
   - Uses Earth radius $R = 6371.0088\text{ km}$ and `navigator.geolocation.getCurrentPosition` (`timeout: 10000ms`).
   - Computes distance and sorts partners **entirely inside the browser**; user GPS coordinates are never transmitted to any server.
