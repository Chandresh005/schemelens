# UI/UX Design System & Stepwise Implementation Guide (`v3.2 Unified Edition`)
**Product Name:** **SchemeLens** (Unified SIH26092 Platform)  
**Design System:** **Glassmorphism Trust Hybrid System** (`--bg: #09090B`, `--accent: #FFCD75`, `--ok: #34D399`, `--warn: #FBBF24`, `--info: #38BDF8`, `--bad: #FB7185`)  
**Version:** `v3.2.0` • 30 November 2026

---

## 1. Vertical-Slice Implementation Sequence
1. **Slice 1**: Project Foundation, `v3.2` CSS Design Tokens & `src/components/ui/glassmorphism-trust-hero.tsx` (`/`).
2. **Slice 2**: Supabase SQL Migration (`0001_schemelens_v3_2.sql`), Anonymous Auth (`auth.uid()`), RLS & Local Snapshot Adapter.
3. **Slice 3**: Versioned Scheme Seed Data (`public/data/schemes.snapshot.json`), Sourced Benefit Tiers & Deterministic Eligibility/Suitability Engine + Unit Tests.
4. **Slice 4**: 4-Step Entrepreneur-First Wizard (`/find`), Consent Gate, Results (`/results` with 4 status groups & What-If Sliders) & Scheme Detail (`/schemes/:slug`).
5. **Slice 5**: Gate 2 Finance & Multi-Frequency Amortization Engine (`/affordability` with `₹1` principal reconciliation & lazy-loaded Recharts).
6. **Slice 6**: Partner Finder & In-Browser Haversine Geolocation (`/partners` + lazy-loaded Leaflet map).
7. **Slice 7**: Wispr Flow Voice Engine (`30-case Hindi/English parser`) + On-Device OCR & Mandatory `ConfirmCard` ("This is what we heard") + Readiness Dossier (`/readiness`).
8. **Slice 8**: Privacy & Data Deletion (`/privacy`), P1 Role Views (`/track`, `/officer`, `/admin`) & Automated Test Verification.
