/* EUROPEAN SATFEED — UX V7
   Interaction layer: safe CTA routing and archive browsing helpers. */
(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);

  function normalizeNonTelegramActions() {
    document.querySelectorAll("a[href*='t.me']").forEach(anchor => {
      const text = (anchor.textContent || "").trim().toUpperCase();
      const intentional = /PREVIEW|FOLLOW|TELEGRAM|SUPPORT|CHANNEL/.test(text);
      if (!intentional && anchor.closest(".header,.hero,.premium-section,.archive-section")) {
        anchor.removeAttribute("target");
        anchor.href = "#archive";
      }
    });
  }

  function bind() {
    normalizeNonTelegramActions();
    const observer = new MutationObserver(normalizeNonTelegramActions);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind, { once: true });
  } else {
    bind();
  }
})();
