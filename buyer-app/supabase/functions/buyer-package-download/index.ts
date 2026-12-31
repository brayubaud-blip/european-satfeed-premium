import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization");
  if (!url || !anon || !service) return json({ error: "server_configuration_missing" }, 503);
  if (!authorization?.startsWith("Bearer ")) return json({ error: "authentication_required" }, 401);

  let body: { package_id?: string };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const packageId = String(body.package_id || "");
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(packageId)) return json({ error: "invalid_package_id" }, 400);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "invalid_session" }, 401);

  const access = await userClient.rpc("buyer_get_my_access_state");
  const state = access.data as { linked?: boolean; verified?: boolean; approved?: boolean; gmail_approved?: boolean } | null;
  if (access.error || state?.linked !== true || state?.verified !== true ||
      state?.approved !== true || state?.gmail_approved !== true) {
    return json({ error: "approved_verified_membership_required" }, 403);
  }

  const admin = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const prepared = await admin.rpc("buyer_prepare_package_download_internal", {
    p_package_id: packageId,
    p_user_id: userData.user.id,
  });
  if (prepared.error || !prepared.data?.storage_path) {
    return json({ error: "package_not_available" }, 404);
  }

  const pkg = prepared.data as { storage_path: string; file_name?: string; title?: string; version?: string };
  const signed = await admin.storage.from("buyer-downloads").createSignedUrl(
    pkg.storage_path,
    120,
    pkg.file_name ? { download: pkg.file_name } : undefined,
  );
  if (signed.error || !signed.data?.signedUrl) return json({ error: "signed_url_generation_failed" }, 500);

  return json({
    signed_url: signed.data.signedUrl,
    expires_in: 120,
    file_name: pkg.file_name || pkg.title || "EuropeanSatfeedPremium-package",
    version: pkg.version || null,
  });
});
