# Product Definition & Requirements (PDR — `v3.2 Unified Edition`)
**Product Name:** **SchemeLens** (Unified SIH26092 Platform — *Synthesizing SchemeLens v3.2 Pack + BHUSEWA + Udyam Kavach + SchemeSathi AI*)  
**Version:** `v3.2.0` • Hackathon-First / Production-Ready Specification • 30 November 2026

---

## 1. Key Architectural & Policy Upgrades from `SchemeLens v3.2 Pack`
1. **Strict Separation of Hard Eligibility Gate vs. Suitability Score**: Any hard-rule failure immediately yields `NOT_MATCHED` and `score = null`. Missing required fields yield `NEEDS_INFORMATION` (`score = null`, styled in sky-blue `--info`, never red). Only eligible schemes receive an optional suitability ranking score.
2. **Fairness Policy — Sourced Benefit Tiers Instead of Category Points**: Never award suitability points for caste, gender, or category. Official subsidy/rate differences for qualifying groups are represented as sourced `benefit_tiers` rules with official clause citations. Active suitability weights total `85 pts` normalized to `100`.
3. **Mandatory Voice & OCR Confirmation Card ("This is what we heard")**: Neither Wispr Flow Voice nor On-Device OCR silently mutates profile fields. Extracted values are shown in an editable `ConfirmCard` with raw transcript, cleaned transcript, logged self-corrections, and confidence badges before the user confirms. Raw document images and Aadhaar numbers are never stored.
4. **Source Provenance & `verification_status` Governance**: Every scheme version and rule carries `source_url`, `source_title`, `source_clause`, `effective_from`, `last_verified`, and `verification_status` (`verified` | `self_reviewed_demo` | `unverified`). Sample personas and demo seeds display a persistent `SampleBanner`.
5. **Supabase Postgres + Anonymous Auth (`auth.uid()`) + RLS**: Uses Supabase anonymous sign-in so each guest has a real `auth.uid()` JWT; `owner_uid` is enforced via RLS and purpose-specific consent (`profile_storage`, `partner_referral`) is required before saving.
6. **Hybrid Glassmorphism Trust + Solid Surface UI**: Frosted glass (`.glass`) for Hero (`glassmorphism-trust-hero.tsx`), Wispr Voice HUD, and highlights; high-contrast solid surfaces (`--surface-solid`) for dense forms, rule evidence rows, finance schedules, and checklists.
