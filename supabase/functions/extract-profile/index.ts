/**
 * Supabase Edge Function: extract-profile
 * Server-side bilingual Hindi/English profile extractor for voice transcripts.
 * Always returns `requiresMandatoryConfirmCard: true` so the client displays
 * the editable ConfirmCard ("This is what we heard") before mutating profile state.
 */

import { extractProfileFromUtterance } from "../../../src/packages/voice/extract";

export async function handleExtractProfileEdgeRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, content-type",
      },
    });
  }

  try {
    const body = (await req.json()) as { transcript?: string };
    if (!body?.transcript || typeof body.transcript !== "string") {
      return new Response(
        JSON.stringify({ error: "VALIDATION_ERROR", message: "Missing 'transcript' field." }),
        { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    const extraction = extractProfileFromUtterance(body.transcript);
    return new Response(
      JSON.stringify({
        requiresMandatoryConfirmCard: true,
        extraction,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: "EDGE_FUNCTION_ERROR", message: err?.message || "Extraction failed" }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
}
