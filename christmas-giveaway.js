(() => {
  "use strict";
  const API = "https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const DRAW_ID = "giveaway-2026-12-25";
  const DRAW_AT = new Date("2026-12-24T23:00:00Z");
  const $ = (id) => document.getElementById(id);
  let count = 0, busy = false, winnerShown = false;
  async function get(path) {
    const response = await fetch(API + path, {
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, Accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error("Giveaway request failed: " + response.status);
    return response.json();
  }
  function renderEntries(entries) {
    const list = $("giveawayParticipantList");
    const countNode = $("giveawayCount");
    const footer = $("giveawayCountFooter");
    const threshold = $("espChristmasThreshold");
    const countdown = $("espChristmasCountdown");
    const status = $("giveawayStatus");
    const clean = (Array.isArray(entries) ? entries : []).filter(x => String(x.name || "").trim());
    count = clean.length;
    if (countNode) countNode.textContent = String(count);
    if (footer) footer.textContent = count + " / 15 participants";
    if (list) {
      list.replaceChildren();
      clean.forEach((entry, i) => {
        const item = document.createElement("div");
        item.className = "giveaway-participant";
        const number = document.createElement("span");
        number.textContent = String(i + 1).padStart(2, "0");
        const name = document.createElement("strong");
        name.textContent = String(entry.name).trim();
        item.append(number, name);
        list.append(item);
      });
      if (!clean.length) {
        const empty = document.createElement("p");
        empty.className = "esp-no-entries";
        empty.textContent = "Participants will appear here.";
        list.append(empty);
      }
    }
    const unlocked = count >= 15;
    if (threshold) {
      threshold.hidden = unlocked;
      const strong = threshold.querySelector("strong");
      const small = threshold.querySelector("small");
      if (strong) strong.textContent = count + " / 15 PARTICIPANTS";
      if (small) small.textContent = Math.max(0, 15-count) + " more participant" + (15-count === 1 ? "" : "s") + " needed to unlock the countdown";
    }
    if (countdown) countdown.hidden = !unlocked || winnerShown;
    if (status && !winnerShown) status.textContent = unlocked ? "COUNTDOWN UNLOCKED" : "WAITING FOR 15";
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
      if (caption) caption.textContent = "DRAW MOMENT REACHED · SELECTING WINNER";
    }
  }
  function renderWinner(draw) {
    if (!draw || !draw.winner_name) return;
    winnerShown = true;
    const box = $("giveawayResult");
    const status = $("giveawayStatus");
    const countdown = $("espChristmasCountdown");
    if (countdown) countdown.hidden = true;
    if (status) status.textContent = "WINNER ANNOUNCED";
    if (!box) return;
    const label = document.createElement("span");
    label.className = "giveaway-winner-label";
    label.textContent = "🎄 WINNER";
    const name = document.createElement("strong");
    name.className = "giveaway-winner-name";
    name.textContent = draw.winner_name;
    const date = document.createElement("small");
    date.className = "giveaway-winner-date";
    date.textContent = draw.drawn_at ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" }).format(new Date(draw.drawn_at)) + " · PARIS" : "25 DECEMBER 2026";
    box.replaceChildren(label, name, date);
    box.hidden = false;
  }
  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      const [entries, draws] = await Promise.all([
        get("/site_giveaway_entries?select=id,name,created_at&order=created_at.asc"),
        get("/site_giveaway_draws?select=id,winner_name,drawn_at,scheduled_at&id=eq." + DRAW_ID + "&limit=1")
      ]);
      renderEntries(entries);
      if (draws && draws[0]) renderWinner(draws[0]);
    } catch (error) {
      console.error("[Christmas giveaway]", error);
    } finally {
      busy = false;
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else start();
  function start() {
    refresh();
    window.setInterval(refresh, 15000);
    window.setInterval(updateCountdown, 1000);
  }
})();