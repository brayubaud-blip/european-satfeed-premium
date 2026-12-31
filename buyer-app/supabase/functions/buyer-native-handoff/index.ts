import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "server_configuration_missing" }, 503);

  let body: { action?: string; ticket?: string };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }

  const admin = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  if (body.action === "redeem") {
    const ticket = String(body.ticket || "");
    if (!/^[a-f0-9]{64}$/.test(ticket)) return json({ error: "invalid_handoff_ticket" }, 400);
    const consumed = await admin.rpc("buyer_consume_native_handoff_internal", {
      p_ticket_hash: await sha256(ticket),
    });
    if (consumed.error || typeof consumed.data !== "string" || !consumed.data) {
      return json({ error: "handoff_expired_or_already_used" }, 401);
    }
    return json({ token_hash: consumed.data });
  }

  if (body.action !== "create") return json({ error: "invalid_action" }, 400);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "authentication_required" }, 401);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  const user = userData.user;
  if (userError || !user?.email || !user.email_confirmed_at) return json({ error: "confirmed_session_required" }, 401);

  const access = await userClient.rpc("buyer_get_my_access_state");
  const state = access.data as { linked?: boolean; verified?: boolean; approved?: boolean; gmail_approved?: boolean } | null;
  if (access.error || state?.linked !== true || state?.verified !== true ||
      state?.approved !== true || state?.gmail_approved !== true) {
    return json({ error: "approved_verified_membership_required" }, 403);
  }

  const generated = await admin.auth.admin.generateLink({ type: "magiclink", email: user.email });
  const tokenHash = generated.data?.properties?.hashed_token;
  if (generated.error || !tokenHash) return json({ error: "native_handoff_token_generation_failed" }, 500);

  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const ticket = hex(bytes);
  const stored = await admin.rpc("buyer_create_native_handoff_internal", {
    p_ticket_hash: await sha256(ticket),
    p_user_id: user.id,
    p_token_hash: tokenHash,
  });
  if (stored.error || stored.data !== true) return json({ error: "native_handoff_store_failed" }, 500);

  return json({ redirect_url: "europeansatfeedbuyer://auth/callback?ticket=" + ticket });
});
