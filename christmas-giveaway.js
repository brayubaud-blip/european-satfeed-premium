/* EUROPEAN SATFEED PREMIUM — LIVE CHRISTMAS GIVEAWAY */
(() => {
  "use strict";
  const API = "https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const FUNCTIONS = "https://afipejmgjkigcbohsxkt.supabase.co/functions/v1";
  const KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const DRAW_ID = "giveaway-2026-12-25";
  // Midnight in Paris (CET): 24 Dec 23:00 UTC.
  const DRAW_AT = new Date("2026-12-24T23:00:00Z");
  const SEEN_KEY = "esp-giveaway-reveal-" + DRAW_ID;
  const $ = (id) => document.getElementById(id);
  let entries = [], count = 0, busy = false, winnerShown = false, drawRequested = false, participantsExpanded = false;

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
      let toggle = list.parentElement?.querySelector("#giveawayParticipantsToggle");
      if (toggle) toggle.remove();
      if (entries.length > 6) {
        toggle = document.createElement("button");
        toggle.id = "giveawayParticipantsToggle";
        toggle.type = "button";
        toggle.className = "giveaway-participants-toggle";
        toggle.textContent = tr(participantsExpanded ? "closeLabel" : "showMore", participantsExpanded ? "CLOSE" : "SHOW MORE");
        toggle.addEventListener("click", () => {
          participantsExpanded = !participantsExpanded;
          list.querySelectorAll(".giveaway-participant").forEach((item, index) => {
            item.hidden = !participantsExpanded && index >= 6;
          });
          toggle.textContent = tr(participantsExpanded ? "closeLabel" : "showMore", participantsExpanded ? "CLOSE" : "SHOW MORE");
          if (!participantsExpanded) list.scrollIntoView({behavior:"smooth",block:"nearest"});
        });
        list.insertAdjacentElement("afterend", toggle);
      }
    }

    const unlocked = count >= 15;
    if (threshold) threshold.hidden = false;
    if (totalLabel) totalLabel.textContent = "THE DRAW IS LOCKED";
    if (lockLabel) lockLabel.textContent = unlocked
      ? "25 DECEMBER · 00:00 PARIS TIME"
      : Math.max(0, 15 - count) + " MORE NEEDED TO UNLOCK THE DRAW";
    if (description) description.textContent = "One lucky editor will win free European Satfeed Premium. The winner will be revealed on 25 December at midnight, Paris time.";
    if (countdown) countdown.hidden = !unlocked || winnerShown;
    if (status && !winnerShown) status.textContent = unlocked ? "DRAW LOCKED · 25 DEC · 00:00" : "15 PARTICIPANTS NEEDED";
    updateCountdown();
  }

  function updateCountdown() {
    const box = $("espChristmasCountdown");
    if (!box || count < 15 || winnerShown) return;
    box.hidden = false;
    const left = Math.max(0, DRAW_AT.getTime() - Date.now());
    const values = {
      espDays: Math.floor(left / 86400000),
      espHours: Math.floor((left % 86400000) / 3600000),
      espMinutes: Math.floor((left % 3600000) / 60000),
      espSeconds: Math.floor((left % 60000) / 1000)
    };
    Object.entries(values).forEach(([id, value]) => {
      if ($(id)) $(id).textContent = String(value).padStart(2, "0");
    });
    if (left === 0) {
      const caption = box.querySelector(".esp-countdown-caption");
      if (caption) caption.textContent = "MIDNIGHT · THE CHRISTMAS DRAW";
    }
  }

  function renderWinner(draw) {
    if (!draw?.winner_name || Date.now() < DRAW_AT.getTime()) return;
    winnerShown = true;
    const box = $("giveawayResult");
    const status = $("giveawayStatus");
    const countdown = $("espChristmasCountdown");
    if (countdown) countdown.hidden = true;
    if (status) status.textContent = tr("winnerAnnounced", "WINNER ANNOUNCED");
    if (!box) return;

    let alreadySeen = false;
    try { alreadySeen = localStorage.getItem(SEEN_KEY) === "1"; } catch (_) {}
    if (alreadySeen) {
      window.ESPChristmasDrawScene?.compact(draw);
      return;
    }
    if (window.ESPChristmasDrawScene) {
      window.ESPChristmasDrawScene.play({
        draw,
        participants: entries,
        onReveal: () => { /* Winner is already locked in the database. */ }
      });
    } else {
      box.hidden = false;
      box.textContent = "THE WINNER · " + draw.winner_name;
    }
  }

  async function triggerDraw() {
    if (drawRequested || count < 15 || Date.now() < DRAW_AT.getTime()) return;
    drawRequested = true;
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
    return response.json();
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      const [rows, draws] = await Promise.all([
        get("/site_giveaway_entries?select=id,name,created_at&order=created_at.asc"),
        get("/site_giveaway_draws?select=id,winner_name,drawn_at,scheduled_at&id=eq." + encodeURIComponent(DRAW_ID) + "&limit=1")
      ]);
      renderEntries(rows);
      let draw = Array.isArray(draws) ? draws[0] : null;

      if (Date.now() >= DRAW_AT.getTime() && count >= 15 && !draw?.winner_name) {
        const attempt = await triggerDraw();
        if (attempt?.status === "not_due" || attempt?.status === "not_enough_participants") drawRequested = false;
        const latest = await get("/site_giveaway_draws?select=id,winner_name,drawn_at,scheduled_at&id=eq." + encodeURIComponent(DRAW_ID) + "&limit=1");
        draw = Array.isArray(latest) ? latest[0] : null;
      }
      if (draw?.winner_name) renderWinner(draw);
    } catch (error) {
      console.error("[Christmas giveaway]", error);
      const countNode = $("giveawayCount");
      const footer = $("giveawayCountFooter");
      const list = $("giveawayParticipantList");
      if (countNode && !entries.length) countNode.textContent = "—";
      if (footer && !entries.length) footer.textContent = "LIVE COUNT UNAVAILABLE";
      if (list && !entries.length) list.textContent = "Participant list temporarily unavailable. Please refresh shortly.";
      const status = $("giveawayStatus");
      if (status && !winnerShown) status.textContent = "UPDATING PARTICIPANTS";
      // Allow the next poll to retry a temporary network or Edge Function error.
      if (String(error?.message || "").includes("secure draw")) drawRequested = false;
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