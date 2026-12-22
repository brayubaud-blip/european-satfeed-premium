/* EUROPEAN SATFEED PREMIUM — CINEMATIC CHRISTMAS DRAW */
(() => {
  "use strict";
  const SEEN_KEY = "esp-giveaway-reveal-giveaway-2026-12-25";
  const $ = (id, root = document) => root === document ? document.getElementById(id) : root.querySelector("#" + id);

  function compact(draw) {
    const box = $("giveawayResult");
    if (!box) return;
    box.hidden = false;
    box.classList.remove("is-revealed");
    const wrap = document.createElement("div");
    wrap.className = "esp-compact-result";
    const label = document.createElement("small");
    label.textContent = "🎄 EUROPEAN SATFEED PREMIUM · WINNER";
    const name = document.createElement("strong");
    name.textContent = draw.winner_name;
    const date = document.createElement("small");
    date.textContent = draw.drawn_at
      ? new Intl.DateTimeFormat(document.documentElement.lang || "en-GB", {
          timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short"
        }).format(new Date(draw.drawn_at)) + " · PARIS"
      : "25 DECEMBER 2026";
    wrap.append(label, name, date);
    box.replaceChildren(wrap);
  }

  function sound(type) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const notes = type === "reveal" ? [523.25, 659.25, 783.99, 1046.5] : [196, 261.63, 329.63];
      notes.forEach((hz, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type === "shake" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(hz, ctx.currentTime + i * (type === "shake" ? .035 : .13));
        gain.gain.setValueAtTime(.0001, ctx.currentTime + i * (type === "shake" ? .035 : .13));
        gain.gain.exponentialRampToValueAtTime(type === "shake" ? .035 : .09, ctx.currentTime + i * .13 + .025);
        gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + i * .13 + (type === "shake" ? .16 : .48));
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * (type === "shake" ? .035 : .13));
        osc.stop(ctx.currentTime + i * (type === "shake" ? .035 : .13) + .5);
      });
      window.setTimeout(() => ctx.close(), 1800);
    } catch (e) { console.warn("[Christmas draw audio]", e); }
  }

  function play({ draw, participants = [], onReveal = () => {} }) {
    if (!draw?.winner_name) return;
    if ($("esp-draw-scene")) return;

    const scene = document.createElement("div");
    scene.id = "esp-draw-scene";
    scene.setAttribute("role", "dialog");
    scene.setAttribute("aria-modal", "true");
    scene.setAttribute("aria-label", "European Satfeed Premium Christmas giveaway draw");
    scene.classList.toggle("is-preview", !!draw.preview);
    scene.innerHTML = `
      <div class="esp-draw-backdrop"></div>
      
      <div class="esp-draw-room">
        <div class="esp-room-wall"></div>
        <div class="esp-room-floor"></div>
        <div class="esp-room-window"><div class="esp-window-snow"></div></div>
        <div class="esp-fireplace"></div>
        <div class="esp-tree"><b>✦</b><i></i><i></i><i></i><em></em><em></em><em></em></div>
        <div class="esp-njr-mark"><span>♛</span><strong>NJR GOAT</strong><small>THE CHRISTMAS DRAW</small></div>
        <div class="esp-draw-stage">
          <div class="esp-jar-wrap">
            <div class="esp-jar-lid"></div>
            <div class="esp-jar" id="espDrawJar"></div>
            <div class="esp-jar-base"></div>
          </div>
          <div class="esp-winner-paper" id="espWinnerPaper" aria-hidden="true"></div>
          <div class="esp-gift-wrap">
            <div class="esp-gift" id="espDrawGift">
              <div class="esp-gift-body"></div>
              <div class="esp-gift-lid"></div>
              <div class="esp-gift-bow"></div>
            </div>
          </div>
        </div>
        <div class="esp-draw-controls" id="espDrawControls">
          <p id="espShakeHint">THE GIFT IS READY · 3 SHAKES TO OPEN</p>
          <button type="button" class="esp-shake-button" id="espShakeButton">SHAKE IT! · 3</button>
        </div>
        <div class="esp-draw-reveal" id="espDrawReveal">
          <span class="esp-reveal-kicker">♛ NJR GOAT PRESENTS</span>
          <div class="esp-reveal-title">THE WINNER IS</div>
          <div class="esp-reveal-name" id="espRevealName"></div>
          <div class="esp-reveal-sub">EUROPEAN SATFEED PREMIUM · CHRISTMAS 2026</div>
          <button type="button" class="esp-close-button" id="espDrawClose">CONTINUE</button>
        </div>
        <div class="esp-scene-vignette"></div>
        <div class="esp-scene-footer">EUROPEAN SATFEED PREMIUM · ONE DRAW · ONE WINNER</div>
      </div>`;
    document.body.append(scene);

    const jar = $("espDrawJar", scene);
    const safeNames = participants.map(p => String(p.name || "").trim()).filter(Boolean);
    safeNames.forEach((name, i) => {
      const slip = document.createElement("span");
      slip.className = "esp-name-slip";
      slip.textContent = name;
      slip.style.setProperty("--left", (8 + ((i * 37) % 76)) + "%");
      slip.style.setProperty("--top", (24 + ((i * 23) % 58)) + "%");
      slip.style.setProperty("--rot", (((i * 29) % 38) - 19) + "deg");
      slip.style.setProperty("--delay", ((i % 7) * -.31) + "s");
      jar.append(slip);
    });

    const winnerPaper = $("espWinnerPaper", scene);
    winnerPaper.setAttribute("aria-label", "Selected participant paper");
    const room = scene.querySelector(".esp-draw-room");
    for (let i = 0; i < 24; i++) {
      const spark = document.createElement("i");
      spark.className = "esp-ambient-spark";
      spark.style.left = (5 + Math.random() * 90) + "%";
      spark.style.bottom = (5 + Math.random() * 35) + "%";
      spark.style.animationDelay = (-Math.random() * 5) + "s";
      room.append(spark);
    }

    requestAnimationFrame(() => scene.classList.add("is-visible"));

    // Drive the key movements with the Web Animations API. This avoids the
    // site's/global OS reduced-motion CSS rules collapsing CSS animations to 0ms.
    const gift = $("espDrawGift", scene);
    const jarMotion = jar.animate([
      { transform: "rotate(-13deg) translate(-7px,5px) scale(.98)" },
      { transform: "rotate(12deg) translate(8px,-13px) scale(1.035)" },
      { transform: "rotate(-9deg) translate(-5px,3px) scale(1)" }
    ], { duration: 720, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
    const giftMotion = gift.animate([
      { transform: "translate(-5px,0) rotate(-3deg) scale(1)" },
      { transform: "translate(6px,-15px) rotate(3deg) scale(1.045)" },
      { transform: "translate(-3px,-4px) rotate(-2deg) scale(1.015)" }
    ], { duration: 850, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });

    // The jar and gift visibly move first; then the lid flies off and the
    // selected paper travels to the gift before the shake button is enabled.
    window.setTimeout(() => {
      scene.classList.add("stage-spin");
    }, 650);
    window.setTimeout(() => {
      jarMotion.cancel();
      giftMotion.cancel();
      scene.classList.add("stage-paper");
      sound("shake");
      const lid = scene.querySelector(".esp-jar-lid");
      lid.animate([
        { transform: "translateX(-50%) translateY(0) rotate(0)", opacity: 1 },
        { transform: "translateX(-50%) translate(-55px,-95px) rotate(-65deg)", opacity: 0 }
      ], { duration: 900, easing: "cubic-bezier(.15,.8,.25,1)", fill: "forwards" });
      winnerPaper.animate([
        { opacity: 0, transform: "translate(0,0) rotate(0) scale(.35)" },
        { opacity: 1, offset: .12, transform: "translate(75px,-35px) rotate(250deg) scale(1.1)" },
        { opacity: 1, offset: .72, transform: "translate(165px,95px) rotate(610deg) scale(.9)" },
        { opacity: 0, transform: "translate(245px,175px) rotate(900deg) scale(.35)" }
      ], { duration: 2800, easing: "cubic-bezier(.2,.8,.25,1)", fill: "forwards" });
      gift.animate([
        { transform: "translateY(-8px) scale(1.04)" },
        { transform: "translateY(0) scale(1)" }
      ], { duration: 800, easing: "ease-out" });
    }, 4800);
    window.setTimeout(() => {
      scene.classList.add("stage-box-closed");
      winnerPaper.style.opacity = "0";
    }, 7700);
    window.setTimeout(() => scene.classList.add("stage-ready"), 8600);

    const gift = $("espDrawGift", scene);
    const button = $("espShakeButton", scene);
    const hint = $("espShakeHint", scene);
    let shakes = 0;
    let revealed = false;

    button.addEventListener("click", () => {
      if (revealed) return;
      shakes++;
      gift.classList.remove("is-shaking", "shake-one", "shake-two", "shake-three");
      void gift.offsetWidth;
      gift.classList.add("is-shaking", ["shake-one", "shake-two", "shake-three"][Math.min(shakes - 1, 2)]);
      sound("shake");
      const left = Math.max(0, 3 - shakes);
      button.textContent = left ? "SHAKE IT! · " + left : "OPENING…";
      hint.textContent = left ? "KEEP GOING · " + left + " SHAKE" + (left === 1 ? "" : "S") + " LEFT" : "THE MOMENT HAS ARRIVED";
      if (shakes >= 3) {
        revealed = true;
        button.disabled = true;
        gift.classList.add("is-opening");
        scene.classList.remove("stage-ready");
        window.setTimeout(() => {
          $("espRevealName", scene).textContent = draw.winner_name;
          scene.classList.add("stage-revealed");
          sound("reveal");
          for (let i = 0; i < 90; i++) {
            const firework = document.createElement("i");
            firework.className = "esp-firework";
            firework.style.setProperty("--x", (5 + Math.random() * 90) + "%");
            firework.style.setProperty("--y", (8 + Math.random() * 65) + "%");
            firework.style.setProperty("--delay", (Math.random() * 1.2) + "s");
            firework.style.setProperty("--dx", ((Math.random() - .5) * 150) + "px");
            firework.style.setProperty("--dy", ((Math.random() - .5) * 150) + "px");
            scene.querySelector(".esp-draw-reveal").append(firework);
          }
          if (!draw.preview) {
            try { localStorage.setItem(SEEN_KEY, "1"); } catch (_) {}
          }
          onReveal(draw);
        }, 1050);
      }
    });

    $("espDrawClose", scene).addEventListener("click", () => {
      scene.classList.remove("is-visible");
      window.setTimeout(() => scene.remove(), 850);
    });
  }

  function preview() {
    const names = Array.from({ length: 20 }, (_, i) => ({
      name: "TEST PARTICIPANT " + String(i + 1).padStart(2, "0")
    }));
    play({
      draw: { winner_name: "CACA", preview: true },
      participants: names,
      onReveal: () => {}
    });
  }

  window.ESPChristmasDrawScene = { play, compact, preview };
})();