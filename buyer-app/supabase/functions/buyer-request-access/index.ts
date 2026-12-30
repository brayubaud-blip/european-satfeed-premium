import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Reuse the exact operational Bot Comps Access destination already configured
// in the existing satfeed-telegram v65 handler. That bot is not modified.
const SATFEED_GROUP_ID = -1002620163154;
const BOT_COMPS_TOPIC_ID = 2072;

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

async function telegramCall(token: string, method: string, payload: Record<string, unknown>) {
  const result = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await result.json();
  if (!result.ok || !json.ok) {
    throw new Error("telegram_" + method + "_failed");
  }
  return json.result;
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
    return response({ error: "server_configuration_missing", required: ["TELEGRAM_BOT_TOKEN"] }, 503);
  }

  const chatId = SATFEED_GROUP_ID;
  const topicId = BOT_COMPS_TOPIC_ID;

  let body: { content_id?: string };
  try {
    body = await req.json();
  } catch {
    return response({ error: "invalid_json" }, 400);
  }
  const contentId = String(body.content_id || "").trim();
  if (!contentId) return response({ error: "content_id_required" }, 400);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return response({ error: "invalid_session" }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const created = await userClient.rpc("buyer_create_request", { p_content_id: contentId });
  if (created.error || !created.data) {
    return response({
      error: "request_creation_failed",
      detail: created.error?.message || "request_not_created",
    }, 403);
  }
  const requestId = String(created.data);

  const prepared = await admin.rpc("buyer_prepare_request_internal", {
    p_request_id: requestId,
  });
  if (prepared.error || !prepared.data) {
    await admin.rpc("buyer_mark_request_failed_internal", {
      p_request_id: requestId,
      p_error_code: "request_context_unavailable",
    });
    return response({ error: "request_context_unavailable" }, 409);
  }

  const context = prepared.data as {
    telegram_user_id?: number;
    telegram_username?: string;
    content_title?: unknown;
    content_id?: string;
    drive_url?: string;
  };
  const title =
    typeof context.content_title === "string"
      ? context.content_title
      : JSON.stringify(context.content_title || context.content_id || "Premium content");

  let telegramMessageId: number;
  try {
    const sent = await telegramCall(botToken, "sendMessage", {
      chat_id: chatId,
      message_thread_id: topicId,
      text:
        "NEW BUYER APP REQUEST\n" +
        title +
        "\nTelegram: @" + (context.telegram_username || "member") +
        "\nRequest: " + requestId,
      disable_web_page_preview: true,
    });
    telegramMessageId = Number(sent.message_id);
    if (!Number.isSafeInteger(telegramMessageId)) throw new Error("telegram_message_id_invalid");
  } catch {
    await admin.rpc("buyer_mark_request_failed_internal", {
      p_request_id: requestId,
      p_error_code: "telegram_notification_failed",
    });
    return response({ error: "telegram_notification_failed", request_id: requestId }, 502);
  }

  const processed = await admin.rpc("buyer_process_request_internal", {
    p_request_id: requestId,
    p_chat_id: chatId,
    p_message_id: telegramMessageId,
    p_thread_id: topicId,
  });

  if (processed.error) {
    try {
      await telegramCall(botToken, "editMessageText", {
        chat_id: chatId,
        message_id: telegramMessageId,
        text: "Buyer App request could not be queued. Please review the request in the owner workflow.",
      });
    } catch {
      // Do not hide the original queue error if the Telegram edit also fails.
    }
    await admin.rpc("buyer_mark_request_failed_internal", {
      p_request_id: requestId,
      p_error_code: "queue_processing_failed",
    });
    return response({ error: "queue_processing_failed", request_id: requestId }, 500);
  }

  const processResult = processed.data as {
    ok?: boolean;
    status?: string;
    satfeed_request_id?: number;
  };

  // The existing enqueue RPC marks the first item "processing". The existing
  // 10-second worker intentionally claims only "pending" items, so mirror the
  // established Telegram handler: process the first item through satfeed-drive
  // immediately, then let the untouched queue worker handle subsequent items.
  if (
    processResult?.status === "processing" &&
    processResult.satfeed_request_id &&
    context.telegram_user_id &&
    context.drive_url
  ) {
    try {
      // satfeed-drive records daily usage through satfeed_record_daily_access
      // only after Drive sharing succeeds. Do not pre-charge here: failed shares
      // must remain retryable without consuming a member's daily quota.
      const driveResponse = await fetch(supabaseUrl + "/functions/v1/satfeed-drive", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: serviceRoleKey,
          Authorization: "Bearer " + serviceRoleKey,
        },
        body: JSON.stringify({
          telegram_user_id: context.telegram_user_id,
          telegram_username: context.telegram_username || "",
          telegram_chat_id: chatId,
          telegram_message_id: telegramMessageId,
          telegram_message_thread_id: topicId,
          drive_url: context.drive_url,
        }),
      });
      const driveResult = await driveResponse.json().catch(() => ({}));
      if (!driveResponse.ok || !driveResult.ok) {
        throw new Error("satfeed_drive_http_" + driveResponse.status);
      }

      const retryable = Boolean(driveResult.retryable) || driveResult.action === "closed";
      const queueUpdate = await admin
        .from("satfeed_pending_drive_requests")
        .update({
          status: retryable ? "pending" : "processed",
          processed_at: retryable ? null : new Date().toISOString(),
          last_error: retryable ? String(driveResult.action || "retryable_drive_issue") : null,
        })
        .eq("id", processResult.satfeed_request_id);
      if (queueUpdate.error) throw queueUpdate.error;

      const extra: Record<string, unknown> = {};
      if (driveResult.reply_markup) {
        try {
          extra.reply_markup = typeof driveResult.reply_markup === "string"
            ? JSON.parse(driveResult.reply_markup)
            : driveResult.reply_markup;
        } catch {
          // Ignore malformed optional keyboard data.
        }
      }
      await telegramCall(botToken, "sendMessage", {
        chat_id: driveResult.chat_id || chatId,
        message_thread_id: driveResult.message_thread_id || topicId,
        reply_to_message_id: telegramMessageId,
        allow_sending_without_reply: true,
        text:
          (context.telegram_username ? "@" + context.telegram_username.replace(/^@/, "") : "Your request") +
          "\\n\\n" +
          (driveResult.text || "Your request has been processed."),
        ...(driveResult.parse_mode ? { parse_mode: driveResult.parse_mode } : {}),
        ...extra,
      });
    } catch (error) {
      await admin
        .from("satfeed_pending_drive_requests")
        .update({
          status: "pending",
          last_error: "buyer_app_immediate_processing_failed",
        })
        .eq("id", processResult.satfeed_request_id);
      try {
        await telegramCall(botToken, "sendMessage", {
          chat_id: chatId,
          message_thread_id: topicId,
          reply_to_message_id: telegramMessageId,
          allow_sending_without_reply: true,
          text: "Your request is safely queued for automatic retry. Please do not resend the link.",
        });
      } catch {
        // Queue state is preserved even if Telegram cannot post the retry notice.
      }
    }
  }

  if (processResult?.status === "quota_exceeded" || processResult?.status === "duplicate") {
    const messageText = processResult.status === "quota_exceeded"
      ? "DAILY LIMIT REACHED\\n\\nYour Premium daily request allowance is used up. No Drive request was queued."
      : "THIS LINK IS ALREADY IN THE QUEUE\\n\\nYour comp or folder request is already being handled. Please do not send it again.";
    try {
      await telegramCall(botToken, "editMessageText", {
        chat_id: chatId,
        message_id: telegramMessageId,
        text: messageText,
      });
    } catch {
      // The app response still carries the authoritative request state.
    }
  }

  return response({
    request_id: requestId,
    result: processResult,
    message: "Your request has been handed to the existing Satfeed queue.",
  }, processResult?.status === "quota_exceeded" ? 429 : 200);
});