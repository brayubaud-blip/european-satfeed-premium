import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function verifyTelegramLogin(
  payload: Record<string, unknown>,
  botToken: string,
): Promise<boolean> {
  const suppliedHash = String(payload.hash || "");
  const authDate = Number(payload.auth_date || 0);
  const telegramId = String(payload.id || "");

  if (!/^[0-9]+$/.test(telegramId) || !/^[a-f0-9]{64}$/i.test(suppliedHash)) {
    return false;
  }
  if (!Number.isFinite(authDate) || authDate <= 0) return false;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (authDate > nowSeconds + 60 || nowSeconds - authDate > 86400) return false;

  const dataCheckString = Object.entries(payload)
    .filter(([key, value]) => key !== "hash" && value !== undefined && value !== null)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key + "=" + String(value))
    .join("\n");

  const encoder = new TextEncoder();
  const secretKey = await crypto.subtle.digest("SHA-256", encoder.encode(botToken));
  const hmacKey = await crypto.subtle.importKey(
    "raw",
    secretKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const hashBytes = new Uint8Array(
    suppliedHash.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)),
  );

  return await crypto.subtle.verify(
    "HMAC",
    hmacKey,
    hashBytes,
    encoder.encode(dataCheckString),
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const authorization = req.headers.get("Authorization");

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !botToken || !authorization) {
    return response({ error: "server_configuration_missing" }, 503);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return response({ error: "invalid_session" }, 401);

  let body: { telegram?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return response({ error: "invalid_json" }, 400);
  }

  const telegram = body.telegram || {};
  const valid = await verifyTelegramLogin(telegram, botToken);
  if (!valid) return response({ error: "telegram_signature_invalid_or_expired" }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const linked = await admin.rpc("buyer_link_telegram_internal", {
    p_user_id: userData.user.id,
    p_telegram_user_id: Number(telegram.id),
    p_telegram_username: String(telegram.username || ""),
  });

  if (linked.error) {
    return response({ error: "telegram_link_failed", detail: linked.error.message }, 500);
  }

  const result = linked.data as { ok?: boolean; status?: string };
  if (!result?.ok && result?.status === "not_approved") {
    return response({
      linked: false,
      approved: false,
      status: "not_approved",
      message: "Ton compte Telegram n'est pas encore lié à un accès Premium.",
      contact: "https://t.me/Njr_edit_10",
    }, 403);
  }
  if (!result?.ok) return response({ linked: false, status: result?.status || "link_failed" }, 409);

  return response({ linked: true, approved: true, status: "linked" });
});