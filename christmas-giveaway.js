/* EUROPEAN SATFEED PREMIUM — LIVE CHRISTMAS GIVEAWAY */
(() => {
  "use strict";
  const API = "https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const FUNCTIONS = "https://afipejmgjkigcbohsxkt.supabase.co/functions/v1";
  const KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFmaXBlam1namtpZ2Nib2hzeGt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM1NzIxMDUsImV4cCI6MjEwOTE0ODEwNX0.x_zXjpjsW44XvOgAmDUzNC3MiGldECcnCJ-rOaOu5Qw";
  const DRAW_ID = "giveaway-2026-12-25";
  // Midnight in Paris (CET): 24 Dec 23:00 UTC.
  // Official draw: 25 Dec 2026 at 00:00 Paris (CET).
  const DRAW_AT = new Date("2026-12-24T23:00:00Z");
  // Animation window: 24 Dec 2026 00:00 through 28 Jan 2027 inclusive (Paris time).
  const ANIMATION_START = new Date("2026-12-23T23:00:00Z").getTime();
  const ANIMATION_END_EXCLUSIVE = new Date("2027-01-28T23:00:00Z").getTime();
  const $ = (id) => document.getElementById(id);

  let entries = [], count = 0, busy = false, winnerShown = false, drawRequested = false, participantsExpanded = false, settingsWarningLogged = false;

  const tr = (key, fallback) => window.ESP_T ? window.ESP_T(key) : fallback;

  async function get(path) {
    const response = await fetch(API + path, {
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, Accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error("Giveaway request failed: " + response.status);
    return response.json();
  }

  function renderEntries(rows) {
    entries = (Array.isArray(rows) ? rows : []).filter(x => String(x.name || "").trim());
    count = entries.length;
    const countNode = $("giveawayCount");
    const footer = $("giveawayCountFooter");
    const visibleTotal = $("giveawayVisibleTotal");
    const list = $("giveawayParticipantList");
    const threshold = $("espChristmasThreshold");
    const totalLabel = $("espChristmasTotalLabel");
    const lockLabel = $("espChristmasLockLabel");
    const description = $("christmasDescription");
    const countdown = $("espChristmasCountdown");
    const status = $("giveawayStatus");

    if (countNode) countNode.textContent = String(count);
    if (visibleTotal) visibleTotal.textContent = String(count);
    if (footer) footer.textContent = "LIVE PARTICIPANT LIST";

    if (list) {
      list.replaceChildren();
      entries.forEach((entry, i) => {
        const item = document.createElement("div");
        item.className = "giveaway-participant";
        item.hidden = !participantsExpanded && i >= 6;
        const number = document.createElement("span");
        number.textContent = String(i + 1).padStart(2, "0");
        const name = document.createElement("strong");
        name.textContent = String(entry.name).trim();
        item.append(number, name);
        list.append(item);
      });
      if (!entries.length) {
        const empty = document.createElement("p");
        empty.className = "esp-no-entries";
        empty.textContent = tr("participantsEmpty", "Participants will appear here.");
        list.append(empty);
      }

    }

    const unlocked = count === 20;
    if (threshold) threshold.hidden = false;
    if (totalLabel) totalLabel.textContent = "THE DRAW IS LOCKED";
    if (lockLabel) lockLabel.textContent = unlocked
      ? "25 DECEMBER · 00:00 PARIS TIME"
      : Math.max(0, 20 - count) + " MORE NEEDED TO UNLOCK THE DRAW";
    if (description) description.textContent = "One winner will be selected at random from the 20 confirmed participants.";
    if (countdown) countdown.hidden = !unlocked || winnerShown;
    if (status && !winnerShown) status.textContent = unlocked ? "DRAW LOCKED · 25 DEC · 00:00" : "20 PARTICIPANTS REQUIRED";
    updateCountdown();
  }

  function updateCountdown() {
    const box = $("espChristmasCountdown");
    if (!box || count !== 20 || winnerShown) return;
    box.hidden = false;
    const left = Math.max(0, DRAW_AT.getTime() - Date.now());
    const finalMinute = left <= 60000;
    const values = {
      espDays: finalMinute ? 0 : Math.floor(left / 86400000),
      espHours: finalMinute ? 0 : Math.floor((left % 86400000) / 3600000),
      espMinutes: finalMinute ? Math.floor(left / 60000) : Math.floor((left % 3600000) / 60000),
      espSeconds: finalMinute ? Math.floor((left % 60000) / 1000) : Math.floor((left % 60000) / 1000)
    };
    Object.entries(values).forEach(([id, value]) => {
      if ($(id)) $(id).textContent = String(value).padStart(2, "0");
    });
    const caption = box.querySelector(".esp-countdown-caption");
    if (caption && left > 0 && finalMinute) caption.textContent = "FINAL COUNTDOWN · THE DRAW STARTS IN";
    if (caption && left === 0) caption.textContent = "MIDNIGHT · THE CHRISTMAS DRAW";
    // Do not wait for the next five-second participant poll at midnight.
    if (left === 0 && !busy && !winnerShown) refresh();
  }

  async function renderWinner(draw) {
    const now = Date.now();
    console.info("[CLOSE V11] renderWinner entered.", {
      hasWinner: !!draw?.winner_name,
      winner: draw?.winner_name || null,
      drawTimeReached: now >= DRAW_AT.getTime(),
      animationWindowOpen: now >= ANIMATION_START && now < ANIMATION_END_EXCLUSIVE,
      closeFlag: (() => { try { return localStorage.getItem("esp-giveaway-animation-closed-v11-2026-12-25") === "1"; } catch (_) { return "unavailable"; } })()
    });
    if (!draw?.winner_name || now < DRAW_AT.getTime()) {
      console.warn("[CLOSE V11] renderWinner stopped: winner missing or draw time not reached.");
      return;
    }
    winnerShown = true;
    const box = $("giveawayResult");
    const status = $("giveawayStatus");
    const countdown = $("espChristmasCountdown");
    const threshold = $("espChristmasThreshold");
    const totalLabel = $("espChristmasTotalLabel");
    const lockLabel = $("espChristmasLockLabel");
    const description = $("christmasDescription");
    if (countdown) countdown.hidden = true;
    if (threshold) threshold.hidden = false;
    if (totalLabel) totalLabel.textContent = tr("winnerAnnounced", "WINNER ANNOUNCED");
    if (lockLabel) lockLabel.textContent = "OFFICIAL WINNER · " + String(draw.winner_name);
    if (description) description.textContent = "The official Christmas draw is complete. Congratulations to " + String(draw.winner_name) + ".";
    if (status) status.textContent = tr("winnerAnnounced", "WINNER ANNOUNCED");
    if (!box) return;

    // Always publish the authoritative winner immediately, even while the intro
    // animation is running or if the visitor has already seen it on this device.
    if (window.ESPChristmasDrawScene?.compact) {
      window.ESPChristmasDrawScene.compact(draw);
    } else {
      box.hidden = false;
      box.textContent = "THE WINNER · " + String(draw.winner_name);
    }

    // After 28 Jan (Paris), late visitors get only the static result, never the animation.
    if (now >= ANIMATION_END_EXCLUSIVE) {
      box.hidden = false;
      box.textContent = "THE WINNER · " + String(draw.winner_name);
      return;
    }
    if (now < ANIMATION_START) return;

    // Owner mode is trusted only when the OWNER editor has explicitly set
    // data-esp-owner after verifying the exact account AND this device.
    // The session fallback is bounded so an auth/storage delay cannot stall
    // public visitors' animation startup.
    let ownerSession = document.documentElement.dataset.espOwner === "true";
    console.info("[CLOSE V11] Owner gate check started.", {
      verifiedOwnerFlag: ownerSession,
      supabaseClientAvailable: !!window.ESP_SUPABASE_CLIENT
    });
    if (!ownerSession && window.ESP_SUPABASE_CLIENT?.auth?.getSession) {
      try {
        const sessionCheck = window.ESP_SUPABASE_CLIENT.auth.getSession().then(({ data, error }) => {
          if (error) throw error;
          return data?.session?.user?.id === "1f2e7add-fe3d-4792-8c8c-9708e584b9d6";
        });
        ownerSession = await Promise.race([
          sessionCheck,
          new Promise(resolve => setTimeout(() => resolve(false), 1200))
        ]);
      } catch (error) {
        console.warn("[CLOSE V11] Owner session lookup failed; treating this as a public visitor.", error);
        ownerSession = false;
      }
    }
    console.info("[CLOSE V11] Owner gate decision.", { ownerSession });
    if (ownerSession) {
      console.info("[CLOSE V11] Owner session detected; public winner animation auto-launch skipped.");
      return;
    }
    try {
      if (localStorage.getItem("esp-giveaway-animation-closed-v11-2026-12-25") === "1") {
        console.info("[CLOSE V11] Previously closed by this visitor; animation auto-launch skipped.");
        return;
      }
    } catch (error) {
      console.warn("[CLOSE V11] Could not read visitor close marker; animation remains available.", error);
    }
    console.log("[CLOSE V11] Winner animation requested at page load.", {
      winner: draw.winner_name,
      animationWindowOpen: now >= ANIMATION_START && now < ANIMATION_END_EXCLUSIVE
    });
    if (window.ESPChristmasDrawScene) {
      console.info("[CLOSE V11] Calling ESPChristmasDrawScene.play() for public visitor.", {
        winner: draw.winner_name,
        sceneControllerReady: typeof window.ESPChristmasDrawScene.play === "function"
      });
      const started = window.ESPChristmasDrawScene.play({
        draw,
        participants: entries,
        autoStart: false,
        onReveal: () => { /* Winner is already locked in the database. */ }
      });
      console.info("[CLOSE V11] Scene play() result.", { started });
      if (started === false) {
        console.error("[CLOSE V11] Scene controller refused to mount; static winner remains visible.");
        box.hidden = false;
        box.textContent = "THE WINNER · " + draw.winner_name;
      }
    } else {
      console.error("[CLOSE V11] Scene controller is missing; cannot mount public animation.");
      box.hidden = false;
      box.textContent = "THE WINNER · " + draw.winner_name;
    }
  }

  async function triggerDraw() {
    if (drawRequested || count !== 20 || Date.now() < DRAW_AT.getTime()) return;
    drawRequested = true;
    try {
      const response = await fetch(FUNCTIONS + "/christmas-giveaway-draw", {
        method: "POST",
        headers: {
          apikey: KEY,
          Authorization: "Bearer " + KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ draw_id: DRAW_ID }),
        cache: "no-store"
      });
      if (!response.ok) throw new Error("The secure draw service returned " + response.status);
      return await response.json();
    } finally {
      // A network/401/5xx failure must never leave the browser permanently locked
      // out of retrying. The server-side draw RPC is idempotent and single-winner.
      drawRequested = false;
    }
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      const [rows, draws] = await Promise.all([
        get("/site_giveaway_entries?select=id,name,created_at&order=created_at.asc"),
        get("/site_giveaway_draws?select=id,winner_name,drawn_at,scheduled_at&id=eq." + encodeURIComponent(DRAW_ID) + "&limit=1")
      ]);
      // Music settings are optional: a denied settings read must not block the
      // participant list, countdown, or the secure midnight draw.
      let settingsRows = [];
      try {
        settingsRows = await get("/site_settings?select=content&id=eq.public&limit=1");
        settingsWarningLogged = false;
      } catch (settingsError) {
        if (!settingsWarningLogged) {
          console.warn("[Christmas giveaway] Optional music settings unavailable; continuing without music.", settingsError);
          settingsWarningLogged = true;
        }
      }
      // A failed optional settings read must not erase a valid URL already
      // loaded by the owner editor. Only update globals after a real row arrives.
      const visual = Array.isArray(settingsRows) ? settingsRows[0]?.content?.visual : null;
      if (visual && typeof visual === "object") {
        window.ESP_CHRISTMAS_DRAW_MUSIC_URL = typeof visual.christmasDrawMusicUrl === "string"
          ? visual.christmasDrawMusicUrl.trim()
          : "";
        window.ESP_CHRISTMAS_DRAW_VOLUME = Number(visual.christmasDrawMusicVolume ?? 0.12);
      }
      renderEntries(rows);
      let draw = Array.isArray(draws) ? draws[0] : null;
      if (!drawRequested && !window.__ESP_CLOVELEVEN_DRAW_STATUS_LOGGED) {
        window.__ESP_CLOVELEVEN_DRAW_STATUS_LOGGED = true;
        console.info("[CLOSE V11] Initial draw data loaded.", {
          participantCount: count,
          drawRecordFound: !!draw,
          winnerAvailable: !!draw?.winner_name,
          sceneControllerReady: typeof window.ESPChristmasDrawScene?.play === "function"
        });
      }

      if (Date.now() >= DRAW_AT.getTime() && count === 20 && !draw?.winner_name) {
        const attempt = await triggerDraw();
        if (attempt?.status === "not_due" || attempt?.status === "not_enough_participants") drawRequested = false;
        const latest = await get("/site_giveaway_draws?select=id,winner_name,drawn_at,scheduled_at&id=eq." + encodeURIComponent(DRAW_ID) + "&limit=1");
        draw = Array.isArray(latest) ? latest[0] : null;
      }
      if (draw?.winner_name) await renderWinner(draw);
    } catch (error) {
      console.warn("[Christmas giveaway] Temporarily unavailable; retrying safely.", error);
      const countNode = $("giveawayCount");
      const footer = $("giveawayCountFooter");
      const list = $("giveawayParticipantList");
      if (countNode && !entries.length) countNode.textContent = "—";
      if (footer && !entries.length) footer.textContent = "LIVE COUNT UNAVAILABLE";
      if (list && !entries.length) list.textContent = "Participant list temporarily unavailable. Please refresh shortly.";
      const status = $("giveawayStatus");
      if (status && !winnerShown) status.textContent = "UPDATING PARTICIPANTS";
      // Allow the next poll to retry a temporary network or Edge Function error.
      drawRequested = false;
    } finally {
      busy = false;
    }
  }

  function start() {
    refresh();
    window.setInterval(refresh, 5000);
    window.setInterval(updateCountdown, 1000);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else start();
})();