/**
 * SchemeLens Standalone Node.js HTTP/REST Backend Server
 * Runs with zero extra framework overhead using Node's native `node:http` module
 * and connects directly to SchemeLens's deterministic TypeScript engines.
 *
 * Usage:
 *   npm run server
 */

import http from "node:http";
import { URL } from "node:url";
import {
  handleHealthCheck,
  handleListSchemes,
  handleGetSchemeBySlug,
  handleSyncGovernmentSchemes,
  handleEvaluateEligibility,
  handleSimulateFinance,
  handleExtractVoiceTranscript,
  handleWisprFlowMcpSync,
  handleLocatePartners,
  handleGrantDpdpConsent,
  handleSaveConsentedProfile,
  handleEraseCitizenData,
} from "./routes/api";

const PORT = Number(process.env.PORT || 4000);

function sendJson(res: http.ServerResponse, statusCode: number, payload: unknown) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Owner-Uid",
  });
  res.end(JSON.stringify(payload, null, 2));
}

async function parseJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
      }
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("INVALID_JSON_BODY"));
      }
    });
    req.on("error", reject);
  });
}

export const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;

  try {
    // 1. Health & DPDP Status
    if (req.method === "GET" && pathname === "/api/health") {
      return sendJson(res, 200, handleHealthCheck());
    }

    // 2. List & Search Schemes
    if (req.method === "GET" && pathname === "/api/schemes") {
      return sendJson(
        res,
        200,
        handleListSchemes({
          userType: parsedUrl.searchParams.get("userType") || undefined,
          category: parsedUrl.searchParams.get("category") || undefined,
          state: parsedUrl.searchParams.get("state") || undefined,
          search: parsedUrl.searchParams.get("search") || undefined,
        })
      );
    }

    // 3. Sync Government Schemes Pipeline
    if (req.method === "POST" && pathname === "/api/schemes/sync") {
      return sendJson(res, 200, await handleSyncGovernmentSchemes());
    }

    // 4. Get Single Scheme by Slug
    if (req.method === "GET" && pathname.startsWith("/api/schemes/")) {
      const slug = pathname.replace("/api/schemes/", "");
      const result = handleGetSchemeBySlug(slug);
      if ("error" in result) {
        return sendJson(res, 404, result);
      }
      return sendJson(res, 200, result);
    }

    // 5. Gate 1 — Evaluate Deterministic Eligibility & Sourced Benefit Tiers
    if (req.method === "POST" && pathname === "/api/evaluate") {
      const body = await parseJsonBody(req);
      return sendJson(res, 200, handleEvaluateEligibility(body));
    }

    // 6. Gate 2 — Multi-Frequency Loan & Subsidy Affordability Simulator
    if (req.method === "POST" && pathname === "/api/finance/simulate") {
      const body = await parseJsonBody(req);
      return sendJson(res, 200, handleSimulateFinance(body));
    }

    // 7. Wispr Flow Bilingual Voice Transcript Extraction (1st Alternative -> 2nd Wispr Flow)
    if (req.method === "POST" && pathname === "/api/voice/extract") {
      const body = await parseJsonBody(req);
      return sendJson(res, 200, handleExtractVoiceTranscript(body));
    }

    // 7b. 2nd Fallback Engine: Wispr Flow MCP Sync (https://api.wisprflow.ai/connect/mcp)
    if (req.method === "POST" && pathname === "/api/voice/wispr-mcp") {
      const body = await parseJsonBody(req);
      return sendJson(res, 200, await handleWisprFlowMcpSync(body));
    }

    // 8. Gate 3 — Verified SCA & Nodal Bank Partner Locator (with Haversine GPS sorting)
    if (req.method === "GET" && pathname === "/api/partners") {
      const latParam = parsedUrl.searchParams.get("lat");
      const lngParam = parsedUrl.searchParams.get("lng");
      return sendJson(
        res,
        200,
        handleLocatePartners({
          lat: latParam ? Number(latParam) : undefined,
          lng: lngParam ? Number(lngParam) : undefined,
          state: parsedUrl.searchParams.get("state") || undefined,
          district: parsedUrl.searchParams.get("district") || undefined,
          schemeSlug: parsedUrl.searchParams.get("schemeSlug") || undefined,
        })
      );
    }

    // 9. DPDP Act 2023 Purpose-Specific Consent Grant
    if (req.method === "POST" && pathname === "/api/dpdp/consents") {
      const body = await parseJsonBody(req);
      return sendJson(res, 201, handleGrantDpdpConsent(body));
    }

    // 10. Save Consented Citizen Profile (with RLS ownership check & Aadhaar masking)
    if (req.method === "POST" && pathname === "/api/dpdp/profiles") {
      const body = await parseJsonBody(req);
      return sendJson(res, 201, handleSaveConsentedProfile(body));
    }

    // 11. DPDP 1-Click Right to Erasure
    if (req.method === "DELETE" && pathname === "/api/dpdp/erase") {
      const ownerUid =
        parsedUrl.searchParams.get("ownerUid") ||
        (req.headers["x-owner-uid"] as string) ||
        "";
      return sendJson(res, 200, handleEraseCitizenData(ownerUid));
    }

    return sendJson(res, 404, {
      error: "NOT_FOUND",
      message: `Route ${req.method} ${pathname} not found.`,
    });
  } catch (err: any) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.startsWith("RLS_")
      ? 403
      : message.startsWith("VALIDATION_")
      ? 400
      : 500;
    return sendJson(res, status, { error: "API_ERROR", message });
  }
});

if (process.env.NODE_ENV !== "test") {
  server.listen(PORT, () => {
    console.log(`SchemeLens Backend REST API listening on http://localhost:${PORT}`);
  });
}
