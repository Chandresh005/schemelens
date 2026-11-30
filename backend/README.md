# SchemeLens Backend Architecture (`backend/` & `supabase/`)

SchemeLens includes both a **Node.js / TypeScript REST API Server (`backend/`)** and **Supabase PostgreSQL + Edge Functions (`supabase/`)**.

---

## 1. Node.js REST API Server (`backend/`)
- **[backend/server.ts](server.ts)** — HTTP REST server exposing endpoints for all 3 Gates, Bilingual Voice extraction, Government Scheme Sync, and DPDP Act 2023 Consent & Profile Vault management.
- **[backend/routes/api.ts](routes/api.ts)** — Controller handlers wired directly to the deterministic domain engines (`src/packages/engine/` and `src/packages/voice/`).

### Available REST Endpoints
| Method & Path | Description |
| :--- | :--- |
| `GET /api/health` | Service status, active scheme catalog count, and DPDP compliance flags. |
| `GET /api/schemes` | List and filter all 41 verified scheme versions (`?userType=`, `?state=`, `?search=`). |
| `GET /api/schemes/:slug` | Retrieve full rule provenance, sourced benefit tiers, finance parameters, and required documents for a scheme. |
| `POST /api/schemes/sync` | Run the Government Scheme Ingestion Pipeline (`runGovernmentSchemeSync`) to validate and merge new official schemes. |
| `POST /api/evaluate` | **Gate 1:** Deterministic Hard/Soft/Missing rule evaluator + sourced `benefit_tiers` + 85-point non-sensitive suitability score. |
| `POST /api/finance/simulate` | **Gate 2:** Multi-frequency (`MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, `YEARLY`) loan amortization & subsidy simulator with `Δ ≤ ₹1` principal reconciliation. |
| `POST /api/voice/extract` | **Wispr Voice NLP:** 30-case Hindi/English number accumulator & 6-token bounded self-correction extractor. |
| `GET /api/partners` | **Gate 3:** Verified SCA & Nodal Bank locator with Haversine GPS distance sorting (`?lat=&lng=&state=&district=&schemeSlug=`). |
| `POST /api/dpdp/consents` | Record explicit purpose-specific DPDP Act 2023 consent (`profile_storage`, `partner_referral`). |
| `POST /api/dpdp/profiles` | Save consented citizen profile (enforces active consent check, strips raw images, masks Aadhaar to `XXXX-XXXX-1234`, sets 30-day TTL). |
| `DELETE /api/dpdp/erase` | Execute 1-click DPDP Right to Erasure (`?ownerUid=`). |

---

## 2. Supabase PostgreSQL & Edge Functions (`supabase/`)
- **[supabase/migrations/0001_schemelens_v3_2.sql](../supabase/migrations/0001_schemelens_v3_2.sql)** — Production PostgreSQL schema with Row-Level Security (`auth.uid()`).
- **[supabase/functions/wispr-client-key/index.ts](../supabase/functions/wispr-client-key/index.ts)** — Edge Function to mint short-lived Wispr Flow client tokens without exposing `WISPR_FLOW_API_KEY` to the browser.
- **[supabase/functions/extract-profile/index.ts](../supabase/functions/extract-profile/index.ts)** — Edge Function for server-side voice/text profile extraction.
