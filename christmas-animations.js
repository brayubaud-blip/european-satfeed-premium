(() => {
  "use strict";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = id => document.getElementById(id);
  let audio, toggle, volume, mute;
  const DEFAULT_AUDIO = "https://commons.wikimedia.org/wiki/Special:Redirect/file/Anonimo_-_We_Wish_You_a_Merry_Christmas.ogg";
  let music = { enabled: true, url: DEFAULT_AUDIO, volume: 0.16 };
  let effects = { snow: true, garlands: true, hats: true };

  function createSnow() {
    if (reduceMotion || document.querySelector(".esp-xmas-snowfall")) return;
    const layer = document.createElement("div");
    layer.className = "esp-xmas-snowfall";
    layer.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 42; i++) {
      const flake = document.createElement("i");
      flake.style.left = (Math.random() * 100) + "%";
      flake.style.setProperty("--fall-duration", (8 + Math.random() * 15) + "s");
      flake.style.setProperty("--fall-delay", (-Math.random() * 20) + "s");
      flake.style.setProperty("--flake-size", (2 + Math.random() * 4) + "px");
      flake.style.setProperty("--flake-drift", ((Math.random() - .5) * 100) + "px");
      layer.append(flake);
    }
    document.body.append(layer);
  }

  function decorateCovers(root = document) {
    if (effects.garlands === false) return;
    root.querySelectorAll(".archive-card .cover").forEach(cover => {
      if (cover.querySelector(".esp-xmas-cover-lights")) return;
      const lights = document.createElement("span");
      lights.className = "esp-xmas-cover-lights";
      lights.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 16; i++) {
        const bulb = document.createElement("i");
        bulb.style.setProperty("--bulb-delay", (i * -0.17) + "s");
        lights.append(bulb);
      }
      cover.append(lights);
    });
  }

  function setupMusic() {
    if ($("espChristmasSoundPanel")) return;
    audio = document.createElement("audio");
    audio.id = "espChristmasAudio";
    audio.loop = true;
    audio.preload = "auto";
    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = "▶ PLAY CHRISTMAS MUSIC";
    toggle.setAttribute("aria-label", "Play Christmas music");
    const panel = document.createElement("div");
    panel.id = "espChristmasSoundPanel";
    panel.append(toggle);
    volume = document.createElement("input");
    volume.type = "range"; volume.min = "0"; volume.max = "35"; volume.value = "16";
    volume.setAttribute("aria-label", "Music volume");
    mute = document.createElement("button");
    mute.type = "button"; mute.textContent = "MUTE";
    panel.append(volume, mute);
    document.body.append(audio, panel);
    toggle.addEventListener("click", async () => {
      if (audio.paused) {
        try {
          await audio.play();
          toggle.textContent = "Ⅱ PAUSE MUSIC";
        } catch (error) {
          toggle.textContent = "AUDIO UNAVAILABLE";
          console.warn("[Christmas music] Playback failed", error);
        }
      } else {
        audio.pause();
        toggle.textContent = "▶ PLAY CHRISTMAS MUSIC";
      }
    });
    volume.addEventListener("input", () => { audio.volume = Number(volume.value) / 100; });
    mute.addEventListener("click", () => {
      audio.muted = !audio.muted;
      mute.textContent = audio.muted ? "UNMUTE" : "MUTE";
    });
  }

  function apply() {
    document.body.classList.toggle("esp-xmas-snow-off", effects.snow === false);
    document.body.classList.toggle("esp-xmas-garlands-off", effects.garlands === false);
    document.body.classList.toggle("esp-xmas-hats-off", effects.hats === false);
    if (effects.snow !== false) createSnow();
    else document.querySelector(".esp-xmas-snowfall")?.remove();
    decorateCovers();
    setupMusic();
    const url = (music.url || DEFAULT_AUDIO).trim();
    if (audio.src !== url) audio.src = url;
    audio.volume = Math.max(0, Math.min(.35, Number(music.volume ?? .16)));
    panelVisibility();
  }

  function panelVisibility() {
    const panel = $("espChristmasSoundPanel");
    if (panel) panel.hidden = music.enabled === false;
  }

  async function loadSettings() {
    try {
      const endpoint = "https://afipejmgjkigcbohsxkt.supabase.co/rest/v1/site_settings?select=content&id=eq.public&limit=1";
      const response = await fetch(endpoint, {
        headers: { apikey: "sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z", Authorization: "Bearer sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z" },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Settings HTTP " + response.status);
      const rows = await response.json();
      const visual = rows?.[0]?.content?.visual || {};
      music = { ...music, ...(visual.christmasMusic || {}) };
      effects = { ...effects, ...(visual.christmasEffects || {}) };
    } catch (error) {
      console.warn("[Christmas effects] Using built-in defaults:", error);
    }
    apply();
  }

  window.addEventListener("esp:christmas-settings", event => {
    music = { ...music, ...(event.detail?.music || {}) };
    effects = { ...effects, ...(event.detail?.effects || {}) };
    apply();
  });
  const observer = new MutationObserver(() => decorateCovers());
  function init() {
    loadSettings();
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();