/* EUROPEAN SATFEED PREMIUM — CATALOGUE FAILSAFE */
(() => {
  "use strict";
  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const $ = (s) => document.querySelector(s);

  function titleOf(item) {
    const t = item?.title;
    if (typeof t === "string" && t.trim()) return t.trim();
    if (t && typeof t === "object") return String(t.en || t.fr || "").trim();
    return "";
  }
  function descriptionOf(item) {
    const d = item?.description;
    if (typeof d === "string") return d;
    if (d && typeof d === "object") return String(d.en || d.fr || "").trim();
    return "";
  }
  function makeCard(item) {
    const card = document.createElement("article");
    card.className = "archive-card esp-failsafe-card";
    const cover = document.createElement("div");
    cover.className = "cover";
    const videoUrl = /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(String(item.content_url || item.image_url || ""));
    if (videoUrl) {
      const poster = document.createElement("div");
      poster.className = "video-cover-poster";
      if (item.image_url && !/\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(String(item.image_url))) {
        const image = document.createElement("img");
        image.className = "video-cover-poster-image";
        image.src = item.image_url;
        image.alt = titleOf(item) || "Football video preview";
        poster.appendChild(image);
      } else {
        const media = document.createElement("video");
        media.className = "video-cover-poster-image";
        media.src = item.content_url || item.image_url;
        media.muted = true;
        media.playsInline = true;
        media.preload = "metadata";
        media.setAttribute("aria-hidden", "true");
        media.style.pointerEvents = "none";
        poster.appendChild(media);
      }
      const play = document.createElement("button");
      play.type = "button";
      play.className = "video-cover-play";
      play.textContent = "▶";
      play.setAttribute("aria-label", "Lire " + (titleOf(item) || "la vidéo"));
      play.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        const player = document.createElement("video");
        player.controls = true;
        player.playsInline = true;
        player.src = item.content_url || item.image_url;
        cover.replaceChildren(player);
        player.play().catch(error => console.warn("Catalogue video playback blocked:", error));
      });
      cover.append(poster, play);
    } else {
      const img = document.createElement("img");
      img.src = item.image_url || "";
      img.alt = titleOf(item) || "European Satfeed football cover";
      img.loading = "lazy";
      img.decoding = "async";
      cover.appendChild(img);
    }
    const info = document.createElement("div");
    info.className = "card-info";
    const meta = document.createElement("div");
    meta.className = "card-meta";
    meta.innerHTML = '<span>' + String(item.category || "comps").toUpperCase() + '</span><span>50 FPS</span>';
    const title = document.createElement("h3");
    title.textContent = titleOf(item) || "European Satfeed";
    const desc = document.createElement("p");
    desc.textContent = descriptionOf(item) || "Premium football footage for editors.";
    info.append(meta, title, desc);
    card.append(cover, info);
    return card;
  }
  async function fetchCatalogue() {
    const url = new URL(SUPABASE_URL + "/rest/v1/catalogue");
    url.searchParams.set("select", "id,title,description,category,image_url,content_url,published,position");
    url.searchParams.set("order", "position.asc");
    const res = await fetch(url, {
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY },
      cache: "no-store"
    });
    if (!res.ok) throw new Error("Catalogue HTTP " + res.status);
    return await res.json();
  }
  async function ensureCatalogue() {
    const grid = $("#archiveGrid");
    if (!grid || grid.children.length) return;
    try {
      const items = await fetchCatalogue();
      if (!grid.children.length && Array.isArray(items) && items.length) {
        const fragment = document.createDocumentFragment();
        items.forEach(item => fragment.appendChild(makeCard(item)));
        grid.appendChild(fragment);
        const status = $("#archiveStatus");
        if (status) status.textContent = "";
      }
    } catch (error) {
      console.warn("Catalogue failsafe:", error);
    }
  }
  window.setTimeout(ensureCatalogue, 1400);
  window.setTimeout(ensureCatalogue, 3500);
})();
