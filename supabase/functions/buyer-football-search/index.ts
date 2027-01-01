import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, ...extra },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let body: { query?: unknown; kind?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const query = typeof body.query === "string" ? body.query.trim() : "";
  const kind = body.kind === "player" ? "player" : body.kind === "club" || body.kind === "team" ? "team" : "";
  if (!kind || query.length < 2 || query.length > 80) {
    return json({ error: "invalid_search" }, 400);
  }

  const endpoint = kind === "player" ? "searchplayers.php?p=" : "searchteams.php?t=";
  const keys = ["123", "3"];
  let receivedValidResponse = false;

  for (const key of keys) {
    try {
      const url = "https://www.thesportsdb.com/api/v1/json/" + key + "/" + endpoint + encodeURIComponent(query);
      const response = await fetch(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) continue;

      const payload = await response.json();
      receivedValidResponse = true;
      const rows = kind === "player" ? (payload.player || []) : (payload.teams || []);
      const items = rows.slice(0, 7).map((row: Record<string, unknown>) => {
        if (kind === "player") {
          return {
            id: String(row.idPlayer || ""),
            name: String(row.strPlayer || ""),
            image: String(row.strThumb || row.strCutout || row.strRender || row.strFanart1 || ""),
          };
        }
        return {
          id: String(row.idTeam || ""),
          name: String(row.strTeam || ""),
          image: String(row.strTeamBadge || row.strBadge || row.strTeamLogo || row.strTeamFanart1 || ""),
        };
      }).filter((item: { id: string; name: string }) => item.id && item.name);

      if (items.length) return json({ items }, 200, { "Cache-Control": "public, max-age=120" });
    } catch {
      // Try the alternate public V1 key before returning a translated UI error.
    }
  }

  if (receivedValidResponse) return json({ items: [] }, 200, { "Cache-Control": "public, max-age=120" });
  return json({ error: "search_unavailable" }, 503);
});
