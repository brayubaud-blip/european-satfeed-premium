(() => {
  "use strict";
  const API = "https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const DRAW_ID = "giveaway-2026-12-25";
  const DRAW_AT = new Date("2026-12-24T23:00:00Z");
  const $ = (id) => document.getElementById(id);
  let count = 0, busy = false, winnerShown = false;
  const tr = (key, fallback) => window.ESP_T ? window.ESP_T(key) : fallback;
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
    const visibleTotal = $("giveawayVisibleTotal");
    const threshold = $("espChristmasThreshold");
    const countdown = $("espChristmasCountdown");
    const status = $("giveawayStatus");
    const clean = (Array.isArray(entries) ? entries : []).filter(x => String(x.name || "").trim());
    count = clean.length;
    if (countNode) countNode.textContent = String(count);
    if (visibleTotal) visibleTotal.textContent = String(count);
    if (footer) footer.textContent = "CURRENT PARTICIPANTS · " + count;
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
        empty.textContent = tr("participantsEmpty", "Participants will appear here.");
        list.append(empty);
      }
    }
    const unlocked = count >= 15;
    if (threshold) {
      threshold.hidden = unlocked;
      const strong = threshold.querySelector("strong");
      const small = threshold.querySelector("small");
      if (strong) strong.textContent = count + " PARTICIPANTS";
      if (small) small.textContent = Math.max(0, 15-count) + " " + tr("participantsNeeded", "more participant(s) needed to unlock the countdown");
    }
    if (countdown) countdown.hidden = !unlocked || winnerShown;
    if (status && !winnerShown) status.textContent = unlocked ? tr("countdownUnlocked", "COUNTDOWN UNLOCKED") : tr("waitingForParticipants", "WAITING FOR 15");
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
      if (caption) caption.textContent = tr("drawMomentReached", "DRAW MOMENT REACHED · SELECTING WINNER");
    }
  }
  function playVictorySound() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((frequency, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + index * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + index * 0.16 + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + index * 0.16 + 0.42);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.16);
        osc.stop(ctx.currentTime + index * 0.16 + 0.44);
      });
      window.setTimeout(() => ctx.close(), 1800);
    } catch (error) { console.warn("[Giveaway sound]", error); }
  }
  function showWinner(box, draw, animate) {
    const label = document.createElement("span");
    label.className = "giveaway-winner-label";
    label.textContent = tr("winnerLabel", "🎄 THE WINNER");
    const name = document.createElement("strong");
    name.className = "giveaway-winner-name";
    name.textContent = draw.winner_name;
    const date = document.createElement("small");
    date.className = "giveaway-winner-date";
    date.textContent = draw.drawn_at ? new Intl.DateTimeFormat(document.documentElement.lang || "en-GB", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" }).format(new Date(draw.drawn_at)) + " · PARIS" : tr("drawDate", "25 DECEMBER 2026");
    box.replaceChildren(label, name, date);
    box.classList.add("is-revealed");
    box.hidden = false;
    if (animate) {
      playVictorySound();
      for (let i = 0; i < 34; i++) {
        const piece = document.createElement("i");
        piece.className = "esp-gift-confetti";
        piece.style.setProperty("--x", (Math.random() * 100) + "%");
        piece.style.setProperty("--delay", (Math.random() * 0.55) + "s");
        piece.style.setProperty("--spin", (Math.random() * 720 - 360) + "deg");
        box.append(piece);
      }
    }
  }
  function renderWinner(draw) {
    if (!draw || !draw.winner_name || Date.now() < DRAW_AT.getTime()) return;
    winnerShown = true;
    const box = $("giveawayResult");
    const status = $("giveawayStatus");
    const countdown = $("espChristmasCountdown");
    if (countdown) countdown.hidden = true;
    if (status) status.textContent = tr("winnerAnnounced", "WINNER ANNOUNCED");
    if (!box) return;
    const seenKey = "esp-giveaway-reveal-" + DRAW_ID;
    let alreadySeen = false;
    try { alreadySeen = localStorage.getItem(seenKey) === "1"; } catch (_) {}
    if (alreadySeen) {
      showWinner(box, draw, false);
      return;
    }
    const gift = document.createElement("div");
    gift.className = "esp-gift-reveal";
    gift.innerHTML = '<div class="esp-gift-emoji" aria-hidden="true">🎁</div><strong>'+tr("giftTitle","YOUR CHRISTMAS GIFT")+'</strong><small>'+tr("giftClicks","Three clicks. One winner.")+'</small>';
    const button = document.createElement("button");
    button.type = "button";
    button.className = "esp-gift-open";
    let clicks = 0;
    button.textContent = tr("openGift", "OPEN THE GIFT");
    button.addEventListener("click", () => {
      if (button.disabled) return;
      clicks++;
      gift.classList.remove("is-shaking");
      void gift.offsetWidth;
      gift.classList.add("is-shaking");
      button.textContent = clicks < 3 ? tr("openGiftLeft", "OPEN THE GIFT · {n} LEFT").replace("{n}", String(3-clicks)) : tr("revealing", "REVEALING…");
      if (clicks >= 3) {
        button.disabled = true;
        gift.classList.add("is-opening");
        window.setTimeout(() => {
          try { localStorage.setItem(seenKey, "1"); } catch (_) {}
          showWinner(box, draw, true);
        }, 1050);
      }
    });
    box.replaceChildren(gift, button);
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
      const countNode = $("giveawayCount");
      const footer = $("giveawayCountFooter");
      const list = $("giveawayParticipantList");
      if (countNode) countNode.textContent = "—";
      if (footer) footer.textContent = "LIVE COUNT UNAVAILABLE";
      if (list) list.textContent = "Participant list temporarily unavailable. Please refresh shortly.";
      const status = $("giveawayStatus");
      if (status) status.textContent = "UPDATING PARTICIPANTS";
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