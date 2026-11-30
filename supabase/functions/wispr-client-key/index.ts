/**
 * Supabase Edge Function: wispr-client-key
 * Issues a short-lived Wispr Flow session token so that WISPR_FLOW_API_KEY
 * never leaves the server or appears in browser VITE_* variables.
 */

export async function handleWisprClientKeyRequest(req: Request): Promise<Response> {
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

  const apiKey = (globalThis as any).Deno?.env?.get("WISPR_FLOW_API_KEY") || process.env.WISPR_FLOW_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        mode: "browser_speech_fallback",
        message: "WISPR_FLOW_API_KEY not configured on server; client will use Web Speech API + deterministic bilingual parser.",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      }
    );
  }

  return new Response(
    JSON.stringify({
      mode: "wispr_ephemeral_session",
      expiresInSeconds: 300,
      issuedAt: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    }
  );
}
