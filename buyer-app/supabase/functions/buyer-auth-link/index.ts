import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
async function verifyTelegramLogin(payload: Record<string, unknown>, botToken: string): Promise<boolean> {
  const hash = String(payload.hash || "").toLowerCase();
  const authDate = Number(payload.auth_date || 0);
  const telegramId = String(payload.id || "");
  if (!/^[0-9]+$/.test(telegramId) || !Number.isSafeInteger(Number(telegramId))) return false;
  if (!/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(authDate) || authDate <= 0) return false;
  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > 300) return false;
  const check = Object.entries(payload).filter(([key,value]) => key !== "hash" && value !== undefined && value !== null)
    .sort(([a],[b]) => a.localeCompare(b)).map(([key,value]) => key + "=" + String(value)).join("\n");
  const encoder = new TextEncoder();
  const secret = await crypto.subtle.digest("SHA-256", encoder.encode(botToken));
  const key = await crypto.subtle.importKey("raw", secret, {name:"HMAC",hash:"SHA-256"}, false, ["verify"]);
  const bytes = new Uint8Array(hash.match(/.{2}/g)!.map(byte => parseInt(byte,16)));
  return crypto.subtle.verify("HMAC", key, bytes, encoder.encode(check));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:corsHeaders});
  if (req.method !== "POST") return reply({error:"method_not_allowed"},405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const authorization = req.headers.get("Authorization");
  if (!url || !anon || !service || !botToken || !authorization) return reply({error:"server_configuration_missing"},503);

  let body: {telegram?:Record<string,unknown>};
  try { body = await req.json(); } catch { return reply({error:"invalid_json"},400); }
  const telegram = body.telegram || {};
  if (!await verifyTelegramLogin(telegram, botToken)) return reply({error:"telegram_signature_invalid_or_expired"},401);
  const telegramId = Number(telegram.id);
  const payloadHash = String(telegram.hash || "").toLowerCase();
  const authDate = Number(telegram.auth_date);

  // The Gmail identity must already be confirmed by Supabase Auth. A typed email
  // or Telegram username alone can never grant access.
  const userClient = createClient(url, anon, {
    global:{headers:{Authorization:authorization}},
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  });
  const {data:userResult,error:userError} = await userClient.auth.getUser();
  const user = userResult.user;
  if (userError || !user || !user.email || !user.email_confirmed_at || !/^[a-z0-9._%+-]+@gmail\.com$/i.test(user.email)) {
    return reply({error:"confirmed_gmail_required"},401);
  }

  const admin = createClient(url, service, {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const consumed = await admin.rpc("buyer_consume_telegram_login_internal", {
    p_payload_hash:payloadHash,p_telegram_user_id:telegramId,p_auth_date:authDate,
  });
  if (consumed.error || consumed.data !== true) return reply({error:"telegram_login_replayed_or_expired"},401);

  const stateResult = await admin.rpc("buyer_get_telegram_login_state_internal", {p_telegram_user_id:telegramId});
  if (stateResult.error) return reply({error:"premium_status_lookup_failed"},500);
  const state = stateResult.data as {approved?:boolean;status?:string;telegram_username?:string|null};
  if (!state?.approved) return reply({
    linked:false,approved:false,status:state?.status || "not_approved",
    message:"Ton compte Telegram n'est pas encore approuvé.",contact:"https://t.me/Njr_edit_10",
  },403);

  const linked = await admin.rpc("buyer_link_telegram_internal", {
    p_user_id:user.id,p_telegram_user_id:telegramId,p_telegram_username:String(telegram.username || ""),
  });
  if (linked.error || !linked.data?.ok) return reply({
    error:"telegram_link_failed",status:linked.data?.status || "link_conflict",
  },409);

  // Store only the confirmed Auth Gmail against the verified Telegram link.
  const sync = await userClient.rpc("buyer_sync_verified_gmail");
  if (sync.error || sync.data !== true) return reply({error:"gmail_link_failed"},403);

  const ownerId = Deno.env.get("OWNER_TELEGRAM_USER_ID") || "";
  const isOwner = ownerId !== "" && String(telegramId) === ownerId;
  const existingMetadata = (user.app_metadata || {}) as Record<string, unknown>;
  const metadataUpdate = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: { ...existingMetadata, is_owner: isOwner, telegram_user_id: telegramId },
  });
  if (metadataUpdate.error) return reply({error:"owner_metadata_update_failed"},500);

  const access = await userClient.rpc("buyer_get_my_access_state");
  const accessState = access.data as {linked?:boolean;verified?:boolean;approved?:boolean;gmail_approved?:boolean}|null;
  if (access.error || accessState?.linked !== true || accessState?.verified !== true ||
      accessState?.approved !== true || accessState?.gmail_approved !== true) {
    return reply({error:"membership_checks_failed"},403);
  }
  return reply({error:"membership_checks_failed"},403);
  }

  const ownerId = Deno.env.get("OWNER_TELEGRAM_USER_ID") || "";
  const isOwner = ownerId !== "" && String(telegramId) === ownerId;
  const existingMetadata = (user.app_metadata || {}) as Record<string, unknown>;
  const metadataUpdate = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: { ...existingMetadata, is_owner: isOwner, telegram_user_id: telegramId },
  });
  if (metadataUpdate.error) return reply({error:"owner_metadata_update_failed"},500);
  return reply({
    linked:true,verified:true,approved:true,gmail_approved:true,is_owner:isOwner,
    telegram_username:String(telegram.username || ""),
  });
});
