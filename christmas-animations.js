(() => {
  "use strict";
  const API = "https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY = "sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z";
  const DEFAULT_AUDIO = "https://commons.wikimedia.org/wiki/Special:Redirect/file/We_Wish_you_a_Merry_Christmas_%28Kevin_MacLeod_%29_%28ISRC_USUAN1100369%29.mp3";
  const $ = id => document.getElementById(id);
  let audio, playButton, volumeInput, muteButton;
  let music = { enabled: true, url: DEFAULT_AUDIO, volume: 0.16 };
  let effects = { snow: true, garlands: true, hats: true };
  let startedByGesture = false;

  function createSnow() {
    let layer = document.querySelector(".esp-xmas-snowfall");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "esp-xmas-snowfall";
      layer.setAttribute("aria-hidden", "true");
      document.body.append(layer);
    }
    if (layer.childElementCount) return;
    for (let i = 0; i < 68; i++) {
      const flake = document.createElement("i");
      flake.style.left = (Math.random() * 100) + "%";
      flake.style.setProperty("--fall-duration", (7 + Math.random() * 13) + "s");
      flake.style.setProperty("--fall-delay", (-Math.random() * 20) + "s");
      flake.style.setProperty("--flake-size", (2 + Math.random() * 4) + "px");
      flake.style.setProperty("--flake-drift", ((Math.random() - .5) * 130) + "px");
      flake.style.setProperty("--flake-opacity", (.45 + Math.random() * .55).toFixed(2));
      layer.append(flake);
    }
  }

  function decorateCovers(root = document) {
    if (effects.garlands === false) return;
    const covers = [];
    if (root.matches?.(".archive-card .cover")) covers.push(root);
    root.querySelectorAll?.(".archive-card .cover").forEach(el => covers.push(el));
    covers.forEach(cover => {
      if (cover.querySelector(".esp-xmas-cover-lights")) return;
      const trim = document.createElement("span");
      trim.className = "esp-xmas-cover-lights";
      trim.setAttribute("aria-hidden", "true");
      const wire = document.createElement("span");
      wire.className = "esp-xmas-garland-wire";
      trim.append(wire);
      for (let i = 0; i < 24; i++) {
        const bulb = document.createElement("i");
        bulb.style.setProperty("--bulb-delay", (i * -.13) + "s");
        bulb.style.setProperty("--bulb-position", (i / 24 * 100) + "%");
        trim.append(bulb);
      }
      cover.append(trim);
    });
  }

  function buildMusic() {
    if ($("espChristmasSoundPanel")) {
      audio = $("espChristmasAudio");
      playButton = $("espChristmasSoundToggle");
      volumeInput = $("espChristmasVolume");
      muteButton = $("espChristmasMute");
      return;
    }
    audio = document.createElement("audio");
    audio.id = "espChristmasAudio";
    audio.loop = true;
    audio.preload = "auto";
    audio.playsInline = true;

    const panel = document.createElement("div");
    panel.id = "espChristmasSoundPanel";
    panel.innerHTML = '<span class="esp-xmas-music-note" aria-hidden="true">♫</span><button type="button" id="espChristmasSoundToggle">▶ MUSIC</button><input id="espChristmasVolume" type="range" min="0" max="35" value="16" aria-label="Music volume"><button type="button" id="espChristmasMute">MUTE</button>';
    document.body.append(audio, panel);
    playButton = $("espChristmasSoundToggle");
    volumeInput = $("espChristmasVolume");
    muteButton = $("espChristmasMute");

    const play = async () => {
      if (!audio.paused) { audio.pause(); return; }
      try {
        await audio.play();
        playButton.textContent = "Ⅱ PAUSE";
        playButton.dataset.state = "playing";
      } catch (error) {
        playButton.textContent = "↻ RETRY";
        console.warn("[Christmas music] Playback error:", error);
      }
    };
    playButton.addEventListener("click", play);
    volumeInput.addEventListener("input", () => {
      audio.volume = Number(volumeInput.value) / 100;
      try { localStorage.setItem("esp-xmas-volume", volumeInput.value); } catch (_) {}
    });
    muteButton.addEventListener("click", () => {
      audio.muted = !audio.muted;
      muteButton.textContent = audio.muted ? "UNMUTE" : "MUTE";
      try { localStorage.setItem("esp-xmas-muted", String(audio.muted)); } catch (_) {}
    });
    audio.addEventListener("play", () => { playButton.textContent = "Ⅱ PAUSE"; });
    audio.addEventListener("pause", () => { playButton.textContent = "▶ MUSIC"; });
    audio.addEventListener("error", () => {
      playButton.textContent = "AUDIO ERROR";
      console.warn("[Christmas music] File could not be loaded:", audio.currentSrc);
    });
    // Browsers block audible autoplay. Start on the visitor's first real interaction.
    document.addEventListener("pointerdown", () => {
      if (startedByGesture || music.enabled === false) return;
      startedByGesture = true;
      if (audio.paused) play();
    }, { once: true, passive: true });
  }

  function apply() {
    document.body.classList.toggle("esp-xmas-snow-off", effects.snow === false);
    document.body.classList.toggle("esp-xmas-garlands-off", effects.garlands === false);
    document.body.classList.toggle("esp-xmas-hats-off", effects.hats === false);
    if (effects.snow === false) document.querySelector(".esp-xmas-snowfall")?.remove();
    else createSnow();
    decorateCovers();
    buildMusic();
    const url = (music.url || DEFAULT_AUDIO).trim();
    if (audio.src !== url) { audio.src = url; audio.load(); }
    let vol = Number(music.volume ?? .16);
    try {
      const saved = localStorage.getItem("esp-xmas-volume");
      if (saved !== null) vol = Number(saved) / 100;
      audio.muted = localStorage.getItem("esp-xmas-muted") === "true";
    } catch (_) {}
    audio.volume = Math.max(0, Math.min(.35, vol));
    volumeInput.value = String(Math.round(audio.volume * 100));
    muteButton.textContent = audio.muted ? "UNMUTE" : "MUTE";
    $("espChristmasSoundPanel").hidden = music.enabled === false;
    if (music.enabled === false && !audio.paused) audio.pause();
  }

  async function loadSettings() {
    try {
      const response = await fetch(API + "/site_settings?select=content&id=eq.public&limit=1", {
        headers: { apikey: KEY, Authorization: "Bearer " + KEY },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Settings HTTP " + response.status);
      const rows = await response.json();
      const visual = rows?.[0]?.content?.visual || {};
      music = { ...music, ...(visual.christmasMusic || {}) };
      effects = { ...effects, ...(visual.christmasEffects || {}) };
    } catch (error) { console.warn("[Christmas effects] Defaults used:", error); }
    apply();
  }

  window.addEventListener("esp:christmas-settings", event => {
    music = { ...music, ...(event.detail?.music || {}) };
    effects = { ...effects, ...(event.detail?.effects || {}) };
    apply();
  });
  const observer = new MutationObserver(records => {
    for (const record of records) record.addedNodes.forEach(node => {
      if (node.nodeType === 1) decorateCovers(node);
    });
  });
  function init() {
    loadSettings();
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();