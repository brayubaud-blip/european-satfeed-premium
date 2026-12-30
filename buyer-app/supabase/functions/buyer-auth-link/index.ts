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
  const suppliedHash = String(payload.hash || "").toLowerCase();
  const authDate = Number(payload.auth_date || 0);
  const telegramId = String(payload.id || "");

  if (!/^[0-9]+$/.test(telegramId) || !Number.isSafeInteger(Number(telegramId))) {
    return false;
  }
  if (!/^[a-f0-9]{64}$/.test(suppliedHash)) return false;
  if (!Number.isSafeInteger(authDate) || authDate <= 0) return false;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (authDate > nowSeconds + 60 || nowSeconds - authDate > 300) return false;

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

async function findTelegramAuthUser(admin: ReturnType<typeof createClient>, email: string, telegramId: number) {
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const match = data.users.find((user) =>
      user.email === email && Number(user.user_metadata?.telegram_user_id) === telegramId
    );
    if (match) return match;
    if (data.users.length < 1000) break;
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");

  if (!supabaseUrl || !serviceRoleKey || !botToken) {
    return response({ error: "server_configuration_missing" }, 503);
  }

  let body: { telegram?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return response({ error: "invalid_json" }, 400);
  }

  const telegram = body.telegram || {};
  const telegramId = Number(telegram.id);
  const authDate = Number(telegram.auth_date);
  const payloadHash = String(telegram.hash || "").toLowerCase();

  if (!await verifyTelegramLogin(telegram, botToken)) {
    return response({ error: "telegram_signature_invalid_or_expired" }, 401);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const consumed = await admin.rpc("buyer_consume_telegram_login_internal", {
    p_payload_hash: payloadHash,
    p_telegram_user_id: telegramId,
    p_auth_date: authDate,
  });
  if (consumed.error || consumed.data !== true) {
    return response({ error: "telegram_login_replayed_or_expired" }, 401);
  }

  const stateResult = await admin.rpc("buyer_get_telegram_login_state_internal", {
    p_telegram_user_id: telegramId,
  });
  if (stateResult.error) {
    return response({ error: "premium_status_lookup_failed" }, 500);
  }

  const state = stateResult.data as {
    approved?: boolean;
    status?: string;
    user_id?: string | null;
    telegram_username?: string | null;
  };

  if (!state?.approved) {
    return response({
      linked: false,
      approved: false,
      status: state?.status || "not_approved",
      message: "Ton compte Telegram n'est pas encore lié à un accès Premium.",
      contact: "https://t.me/Njr_edit_10",
    }, 403);
  }

  const email = "telegram-" + telegramId + "@telegram.satfeed.invalid";
  let userId = state.user_id || null;
  let createdUserId: string | null = null;

  if (!userId) {
    let user = await findTelegramAuthUser(admin, email, telegramId);
    if (!user) {
      const created = await admin.auth.admin.createUser({
        email,
        password: crypto.randomUUID(),
        email_confirm: true,
        user_metadata: {
          telegram_user_id: telegramId,
          telegram_username: String(telegram.username || ""),
        },
        app_metadata: { provider: "telegram", providers: ["telegram"] },
      });

      if (created.error) {
        return response({ error: "auth_user_creation_failed" }, 500);
      }
      const newUser = created.data.user;
      if (!newUser) return response({ error: "auth_user_creation_failed" }, 500);
      user = newUser;
      createdUserId = user.id;
    }

    userId = user.id;
    const linked = await admin.rpc("buyer_link_telegram_internal", {
      p_user_id: userId,
      p_telegram_user_id: telegramId,
      p_telegram_username: String(telegram.username || ""),
    });

    if (linked.error || !linked.data?.ok) {
      if (createdUserId) await admin.auth.admin.deleteUser(createdUserId);
      return response({
        error: "telegram_link_failed",
        status: linked.data?.status || "link_conflict",
      }, 409);
    }
  }

  const authUser = await admin.auth.admin.getUserById(userId);
  if (authUser.error || !authUser.data.user.email) {
    return response({ error: "auth_user_email_unavailable" }, 500);
  }

  const generated = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: authUser.data.user.email,
  });
  const tokenHash = generated.data?.properties?.hashed_token;
  if (generated.error || !tokenHash) {
    return response({ error: "session_token_generation_failed" }, 500);
  }

  return response({
    linked: true,
    approved: true,
    status: "linked",
    token_hash: tokenHash,
    email: authUser.data.user.email,
    auth_type: "magiclink",
  });
});
