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
  const SEEN_KEY = "esp-giveaway-reveal-giveaway-2026-12-24";
  const INTRO_START = DRAW_AT.getTime() - 60000;
  const INTRO_ID = "esp-midnight-intro";
  let introTimer = 0, introFinished = false, lastMidnightRefreshAt = 0;
  const $ = (id) => document.getElementById(id);

  function ensureMidnightIntro() {
    if (document.getElementById("esp-midnight-intro-style")) return;
    const style = document.createElement("style");
    style.id = "esp-midnight-intro-style";
    style.textContent = `
      #esp-midnight-intro{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;padding:24px;background:rgba(5,9,16,.68);backdrop-filter:blur(13px) saturate(.72);-webkit-backdrop-filter:blur(13px) saturate(.72);color:#fff;text-align:center;opacity:1;visibility:visible;transition:opacity .55s ease,visibility .55s ease;pointer-events:none}
      #esp-midnight-intro[hidden]{display:none!important}
      #esp-midnight-intro.is-finished{opacity:0;visibility:hidden}
      #esp-midnight-intro:before,#esp-midnight-intro:after{content:"";position:absolute;inset:-35%;pointer-events:none}
      #esp-midnight-intro:before{background:radial-gradient(ellipse at 50% 45%,rgba(197,151,66,.22),transparent 42%),radial-gradient(ellipse at 15% 15%,rgba(35,91,125,.18),transparent 38%);animation:espMidnightGlow 8s ease-in-out infinite alternate}
      #esp-midnight-intro:after{inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.055) 50%,transparent 65%);transform:translateX(-100%);animation:espMidnightSweep 5s ease-in-out infinite}
      #esp-midnight-intro .esp-midnight-content{position:relative;z-index:1;width:min(900px,100%);padding:clamp(28px,6vw,72px) 18px;border:1px solid rgba(232,201,133,.25);border-radius:28px;background:linear-gradient(145deg,rgba(13,25,39,.84),rgba(8,13,22,.72));box-shadow:0 30px 110px rgba(0,0,0,.42),inset 0 1px rgba(255,255,255,.08)}
      #esp-midnight-intro .esp-midnight-kicker{display:block;color:#e5c27c;font:700 11px/1.5 Arial,sans-serif;letter-spacing:.34em;text-transform:uppercase}
      #esp-midnight-intro .esp-midnight-title{margin:18px 0 8px;font:800 clamp(25px,5vw,48px)/1.04 Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;text-shadow:0 5px 30px rgba(0,0,0,.4)}
      #esp-midnight-intro .esp-midnight-sub{color:rgba(240,242,246,.7);font:500 12px/1.6 Arial,sans-serif;letter-spacing:.22em;text-transform:uppercase}
      #esp-midnight-intro .esp-midnight-timer{margin:clamp(18px,4vw,36px) 0 12px;font:900 clamp(88px,21vw,220px)/.88 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:-.075em;font-variant-numeric:tabular-nums;color:#fff4d8;text-shadow:0 0 22px rgba(239,195,103,.28),0 0 70px rgba(197,151,66,.18)}
      #esp-midnight-intro .esp-midnight-rule{width:min(310px,65%);height:1px;margin:22px auto;background:linear-gradient(90deg,transparent,#d9b66f,transparent)}
      #esp-midnight-intro .esp-midnight-footer{color:#d7c7a6;font:700 10px/1.6 Arial,sans-serif;letter-spacing:.3em;text-transform:uppercase}
      @keyframes espMidnightGlow{to{transform:scale(1.08) rotate(3deg);opacity:.7}}
      @keyframes espMidnightSweep{0%,30%{transform:translateX(-100%)}75%,100%{transform:translateX(100%)}}
      @media(max-width:600px){#esp-midnight-intro{padding:14px}#esp-midnight-intro .esp-midnight-content{border-radius:20px}}
      @media(prefers-reduced-motion:reduce){#esp-midnight-intro:before,#esp-midnight-intro:after{animation:none}}
    `;
    document.head.append(style);
  }

  function updateMidnightIntro(now = Date.now()) {
    if (count !== 20 || winnerShown) {
      document.getElementById(INTRO_ID)?.remove();
      return;
    }
    if (now >= DRAW_AT.getTime()) {
      if (introTimer) { clearInterval(introTimer); introTimer = 0; }
      const overlay = document.getElementById(INTRO_ID);
      if (overlay) {
        const timer = document.getElementById("espMidnightTimer");
        if (timer) timer.textContent = "00:00";
        overlay.classList.add("is-finished");
        if (!overlay.dataset.removeScheduled) {
          overlay.dataset.removeScheduled = "1";
          window.setTimeout(() => overlay.remove(), 650);
        }
      }
      introFinished = true;
      // Retry once per second after midnight until the database winner is visible.
      // Avoid issuing five identical refreshes per second while the overlay timer ticks at 200 ms.
      if (!winnerShown && count === 20 && !busy && now - lastMidnightRefreshAt >= 1000) {
        lastMidnightRefreshAt = now;
        refresh();
      }
      return;
    }
    if (now < INTRO_START || count !== 20 || winnerShown || introFinished) return;
    ensureMidnightIntro();
    let overlay = document.getElementById(INTRO_ID);
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = INTRO_ID;
      overlay.setAttribute("aria-hidden", "true");
      overlay.innerHTML = '<div class="esp-midnight-content"><span class="esp-midnight-kicker">EUROPEAN SATFEED PREMIUM · CHRISTMAS 2026</span><div class="esp-midnight-title">THE DRAW BEGINS IN</div><div class="esp-midnight-sub">ONE DRAW · ONE WINNER · 20 PARTICIPANTS</div><div class="esp-midnight-timer" id="espMidnightTimer">01:00</div><div class="esp-midnight-rule"></div><div class="esp-midnight-footer">THE FINAL MOMENT IS HERE</div></div>';
      document.body.append(overlay);
    }
    const left = Math.max(0, DRAW_AT.getTime() - now);
    const seconds = Math.ceil(left / 1000);
    const timer = document.getElementById("espMidnightTimer");
    if (timer) timer.textContent = String(Math.floor(seconds / 60)).padStart(2,"0") + ":" + String(seconds % 60).padStart(2,"0");
  }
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
    // The full-screen intro is independent from the ordinary Giveaway countdown.
    updateMidnightIntro(Date.now());
    // Do not wait for the next five-second participant poll at midnight.
    if (left === 0 && !busy && !winnerShown) refresh();
  }

  function renderWinner(draw) {
    const now = Date.now();
    if (!draw?.winner_name || now < DRAW_AT.getTime()) return;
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

    // The public experience is shown once per device. Closing it is final;
    // refreshing the page must never restart the draw.
    let alreadySeen = false;
    try { alreadySeen = localStorage.getItem(SEEN_KEY) === "1"; } catch (_) {}
    if (alreadySeen) return;
    if (window.ESPChristmasDrawScene) {
      const started = window.ESPChristmasDrawScene.play({
        draw,
        participants: entries,
        autoStart: false,
        onReveal: () => { /* Winner is already locked in the database. */ }
      });
      if (started === false) {
        box.hidden = false;
        box.textContent = "THE WINNER · " + draw.winner_name;
      }
    } else {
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
      const visual = Array.isArray(settingsRows) ? settingsRows[0]?.content?.visual : null;
      window.ESP_CHRISTMAS_DRAW_MUSIC_URL = visual?.christmasDrawMusicUrl || "";
      window.ESP_CHRISTMAS_DRAW_VOLUME = Number(visual?.christmasDrawMusicVolume ?? 0.12);
      renderEntries(rows);
      let draw = Array.isArray(draws) ? draws[0] : null;

      if (Date.now() >= DRAW_AT.getTime() && count === 20 && !draw?.winner_name) {
        const attempt = await triggerDraw();
        if (attempt?.status === "not_due" || attempt?.status === "not_enough_participants") drawRequested = false;
        const latest = await get("/site_giveaway_draws?select=id,winner_name,drawn_at,scheduled_at&id=eq." + encodeURIComponent(DRAW_ID) + "&limit=1");
        draw = Array.isArray(latest) ? latest[0] : null;
      }
      if (draw?.winner_name) renderWinner(draw);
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
    updateMidnightIntro(Date.now());
    introTimer = window.setInterval(() => updateMidnightIntro(Date.now()), 200);
    window.setInterval(refresh, 5000);
    window.setInterval(updateCountdown, 1000);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else start();
})();