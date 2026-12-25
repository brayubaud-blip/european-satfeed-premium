/* EUROPEAN SATFEED PREMIUM — CINEMATIC CHRISTMAS DRAW */
(() => {
  "use strict";
  // CLOSE V12: one-time reset for every browser, then persist each visitor's CLOSE choice.
  const CLOSE_V13_KEY = "esp-giveaway-animation-closed-v13-2026-12-25";
  const CLOSE_V12_MIGRATION_KEY = "esp-giveaway-animation-v13-migrated-2026-12-25";
  try {
    if (localStorage.getItem(CLOSE_V12_MIGRATION_KEY) !== "1") {
      localStorage.removeItem("esp-giveaway-animation-closed-v12-2026-12-25");
      localStorage.removeItem("esp-giveaway-animation-v12-migrated-2026-12-25");
      localStorage.removeItem("esp-giveaway-animation-closed-v11-2026-12-25");
      localStorage.removeItem("esp-giveaway-animation-v11-migrated-2026-12-25");
      localStorage.removeItem("esp-giveaway-animation-closed-v10-fix-2026-12-25");
      localStorage.removeItem("esp-giveaway-animation-closed-v4-2027-01-28");
      localStorage.removeItem("esp-giveaway-animation-closed-v3-2027-01-28");
      localStorage.setItem(CLOSE_V12_MIGRATION_KEY, "1");
    }
  } catch (error) {
    console.warn("[CLOSE V13] Could not migrate local close markers.", error);
  }
  console.log("[CLOSE V13] christmas-draw-scene.js loaded; scene controller ready.", {
    alreadyClosed: (() => { try { return localStorage.getItem(CLOSE_V13_KEY) === "1"; } catch (_) { return false; } })()
  });
  const $ = (id, root = document) => root === document ? document.getElementById(id) : root.querySelector("#" + id);

  // Keep listening until playback really succeeds. A gesture that happens
  // before the draw/audio element exists must NEVER consume the unlock.
  let firstDocumentGestureCaptured = false;
  let drawAudioGestureCallback = null;
  const firstDocumentGestureTypes = ["pointerdown", "touchstart", "keydown"];
  const captureFirstDocumentGesture = async event => {
    if (firstDocumentGestureCaptured || !event?.isTrusted) return;
    const audio = document.getElementById("espChristmasAudio");
    console.log("[Christmas music] GLOBAL GESTURE HANDLER FIRED.", {
      event: event.type,
      audioExistsInDOM: !!audio,
      preload: audio?.preload || null,
      readyState: audio?.readyState ?? null,
      callbackReady: typeof drawAudioGestureCallback === "function"
    });
    if (typeof drawAudioGestureCallback !== "function") {
      console.log("[Christmas music] Gesture retained: draw audio is not mounted yet; listener stays active.");
      return;
    }
    const started = await drawAudioGestureCallback(event);
    if (!started) {
      console.warn("[Christmas music] Playback did not start; global listeners remain active for the NEXT gesture.");
      return;
    }
    firstDocumentGestureCaptured = true;
    firstDocumentGestureTypes.forEach(type => document.removeEventListener(type, captureFirstDocumentGesture, true));
    document.removeEventListener("click", captureFirstDocumentGesture, false);
    console.log("[Christmas music] GLOBAL PLAYBACK UNLOCK CONFIRMED; listeners removed.");
  };
  firstDocumentGestureTypes.forEach(type => {
    document.addEventListener(type, captureFirstDocumentGesture, { capture: true, passive: true });
  });
  // Bubble click executes after the page button handler, so a click that opens the draw can unlock the audio mounted by that handler.
  document.addEventListener("click", captureFirstDocumentGesture, { capture: false, passive: true });

  function isVisitorCloseLocked() {
    try { return localStorage.getItem("esp-giveaway-animation-closed-v13-2026-12-25") === "1"; }
    catch (error) { console.error("[CLOSE V13] Could not read close lock.", error); return true; }
  }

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
      : "25 DECEMBER 2026 · 00:00 CET";
    wrap.append(label, name, date);
    box.replaceChildren(wrap);
  }

  let drawAudioContext = null;
  function unlockDrawSound() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      drawAudioContext ||= new Ctx();
      if (drawAudioContext.state === "suspended") drawAudioContext.resume();
    } catch (e) { console.info("[Christmas draw audio] Audio context unlock unavailable.", e); }
  }

  function sound(type) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      drawAudioContext ||= new Ctx();
      const ctx = drawAudioContext;
      if (ctx.state === "suspended") ctx.resume();
      const notes = type === "reveal" ? [523.25, 659.25, 783.99, 1046.5] : [196, 261.63, 329.63];
      notes.forEach((hz, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const delay = i * (type === "shake" ? .035 : .13);
        osc.type = type === "shake" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(hz, ctx.currentTime + delay);
        gain.gain.setValueAtTime(.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(type === "shake" ? .035 : .09, ctx.currentTime + delay + .025);
        gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + delay + (type === "shake" ? .16 : .48));
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + .5);
      });
    } catch (e) { console.warn("[Christmas draw audio]", e); }
  }

  function ensureFeedbackStyles() {
    if (document.getElementById("esp-feedback-styles")) return;
    const style = document.createElement("style");
    style.id = "esp-feedback-styles";
    style.textContent = `
      .esp-draw-reveal .esp-close-button{visibility:hidden!important;opacity:0!important;pointer-events:none!important;transition:opacity .35s ease}
      #esp-draw-scene.stage-continue-ready .esp-draw-reveal .esp-close-button{visibility:visible!important;opacity:1!important;pointer-events:auto!important}
      .esp-feedback-screen{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:22px;background:rgba(5,9,15,.985);color:#f7f8fb;overflow:auto;pointer-events:auto!important}
      .esp-feedback-screen[hidden]{display:none!important}
      #esp-draw-scene.feedback-active .esp-feedback-screen{display:grid!important;visibility:visible!important;opacity:1!important}
      .esp-snowfall-layer{position:absolute;inset:0;z-index:36;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .55s ease}
      .esp-snowfall-layer.is-active{opacity:1}
      .esp-snowflake{position:absolute;top:-12px;left:0;line-height:1;color:rgba(255,255,255,.78);font-family:Arial,sans-serif;font-size:var(--snow-size);opacity:.7;animation:esp-snowfall var(--snow-duration) linear var(--snow-delay) infinite;animation-play-state:paused;will-change:transform}
      .esp-snowflake::before{content:"❄";text-shadow:none}
      .esp-snowfall-layer.is-active .esp-snowflake{animation-play-state:running}
      @keyframes esp-snowfall{0%{transform:translate3d(0,-5vh,0) rotate(0deg);opacity:0}12%{opacity:.68}100%{transform:translate3d(var(--snow-drift),112vh,0) rotate(300deg);opacity:.18}}
      .esp-feedback-card{position:relative;width:min(560px,100%);padding:clamp(22px,4vw,42px);border:1px solid rgba(220,190,115,.48);background:linear-gradient(145deg,#172536,#0b1420);box-shadow:0 24px 80px #0009;text-align:center}
      .esp-feedback-thanks{display:grid;gap:14px;justify-items:center;padding:24px 0}
      .esp-feedback-thanks-mark{display:grid;place-items:center;width:64px;height:64px;border:1px solid #e8c879;border-radius:50%;color:#e8c879;font-size:30px}
      .esp-feedback-close{position:fixed;top:20px;right:22px;z-index:2147483647;padding:11px 17px;border:1px solid rgba(232,200,121,.8);background:#101b28;color:#f5d98d;font-weight:800;letter-spacing:1px;cursor:pointer;box-shadow:0 8px 26px #0008}
      .esp-feedback-close:hover{background:#e8c879;color:#17130a}
      .esp-feedback-kicker{font-size:10px;letter-spacing:3px;color:#e5c77e;font-weight:800}
      .esp-feedback-card h2{margin:14px 0 8px;font:700 clamp(24px,4vw,36px)/1.1 Georgia,serif;letter-spacing:1px}
      .esp-feedback-card p{color:#c3ccd8;font-size:14px;line-height:1.55}
      .esp-feedback-stars{display:flex;justify-content:center;gap:8px;margin:22px 0}
      .esp-feedback-stars button{border:0;background:transparent;color:#536174;font-size:clamp(34px,6vw,48px);cursor:pointer;padding:2px;transition:transform .15s,color .15s}
      .esp-feedback-stars button{position:relative;z-index:2147483647;pointer-events:auto!important;touch-action:manipulation}
      .esp-feedback-stars button[aria-pressed="true"],.esp-feedback-stars button.is-active{color:#f4c96b}
      .esp-feedback-stars button:hover{transform:translateY(-3px)}
      .esp-feedback-card label{display:block;text-align:left;color:#e7edf5;font-size:11px;font-weight:800;letter-spacing:1px;margin:12px 0 7px}
      .esp-feedback-card label span{color:#8291a3;font-weight:500}
      .esp-feedback-card textarea{display:block;width:100%;resize:vertical;min-height:100px;padding:13px;border:1px solid #46566a;background:#08111c;color:#fff;font:14px/1.5 Arial,sans-serif;box-sizing:border-box}
      .esp-feedback-submit{position:relative;z-index:2147483647;pointer-events:auto!important;width:100%;margin-top:14px;padding:15px;border:0;background:#e8c879;color:#17130a;font-weight:900;letter-spacing:1px;cursor:pointer}
      .esp-feedback-submit:disabled{opacity:.42;cursor:not-allowed}
      .esp-feedback-private{display:block;margin-top:14px;color:#8796a8;font-size:10px;line-height:1.5}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-stage{visibility:visible!important;opacity:1!important}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-props{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:clamp(12px,5vw,70px);width:100%;height:100%;padding-bottom:7%}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-jar{position:relative;flex:0 0 clamp(92px,18vw,190px);height:clamp(145px,27vw,250px);border:4px solid rgba(218,237,235,.78);border-top-width:7px;border-radius:20px 20px 34px 34px;background:linear-gradient(90deg,rgba(218,240,238,.18),rgba(255,255,255,.52) 18%,rgba(150,202,198,.12) 76%,rgba(255,255,255,.3));box-shadow:inset 0 0 25px #e8ffff35,0 18px 36px #0008;animation:esp-fallback-jar-float 3.6s ease-in-out infinite}
      #esp-draw-scene.esp-css-draw-fallback .esp-jar-rim{position:absolute;left:-9px;right:-9px;top:-12px;height:17px;border:4px solid #d5e7dc;border-radius:50%;background:linear-gradient(#f7f1df,#aabfb3)}
      #esp-draw-scene.esp-css-draw-fallback .esp-jar-label{position:absolute;left:8%;right:8%;top:48%;padding:8px 2px;background:#d9c18c;color:#59472d;text-align:center;font:900 12px Georgia;letter-spacing:3px}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-paper{position:absolute;left:36%;bottom:18%;width:30%;height:26%;border:2px solid #bca77d;background:linear-gradient(135deg,#fff8e6,#d7c69e);box-shadow:0 4px 12px #0006;transform:rotate(-12deg)}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-gift{position:relative;flex:0 0 clamp(108px,21vw,220px);height:clamp(110px,21vw,205px);display:flex;align-items:flex-end;justify-content:center}
      #esp-draw-scene.esp-css-draw-fallback .esp-gift-box{position:relative;display:block;width:100%;height:72%;border:3px solid #e8c879;border-radius:7px;background:linear-gradient(90deg,#7c1424,#c22a39 45%,#7d1424);box-shadow:0 18px 34px #0009,inset 0 0 25px #fff2}
      #esp-draw-scene.esp-css-draw-fallback .esp-gift-box i{position:absolute;left:42%;top:0;bottom:0;width:16%;background:linear-gradient(90deg,#f8e3a2,#b88a3c,#fff0bd)}
      #esp-draw-scene.esp-css-draw-fallback .esp-gift-box b{position:absolute;left:0;right:0;top:42%;height:16%;background:linear-gradient(#fff0bd,#b88a3c,#f8e3a2)}
      #esp-draw-scene.esp-css-draw-fallback .esp-gift-lid{position:absolute;z-index:2;left:-5%;top:15%;width:110%;height:24%;border:3px solid #f1d38b;border-radius:6px;background:linear-gradient(90deg,#861728,#d33a49,#861728);transform-origin:12% 100%;box-shadow:0 8px 16px #0008}
      #esp-draw-scene.esp-css-draw-fallback .esp-gift-bow{position:absolute;z-index:3;top:0;left:50%;transform:translateX(-50%);color:#ffe7a4;font-size:clamp(36px,6vw,64px);text-shadow:0 0 18px #f4d68a}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-props.is-shaking{animation:esp-fallback-shake .38s ease-in-out}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-paper.is-flying{z-index:9;animation:esp-fallback-paper-flight 3.6s cubic-bezier(.2,.8,.2,1) forwards}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-gift.is-opening .esp-gift-lid{animation:esp-fallback-lid-open 1.15s ease-out forwards}
      #esp-draw-scene.esp-css-draw-fallback .esp-draw-gift.is-opening .esp-gift-bow{animation:esp-fallback-bow-pop 1s ease-out forwards}
      @keyframes esp-fallback-jar-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
      @keyframes esp-fallback-shake{0%,100%{transform:translateX(0) rotate(0)}20%{transform:translateX(-12px) rotate(-1.5deg)}45%{transform:translateX(11px) rotate(1.5deg)}70%{transform:translateX(-7px) rotate(-.8deg)}}
      @keyframes esp-fallback-paper-flight{0%{left:36%;bottom:18%;width:30%;height:26%;transform:rotate(-12deg) scale(1);opacity:1}55%{left:145%;bottom:40%;width:38%;height:30%;transform:rotate(350deg) scale(1.08);opacity:1}100%{left:65%;bottom:55%;width:48%;height:35%;transform:rotate(720deg) scale(1.12);opacity:1}}
      @keyframes esp-fallback-lid-open{0%{transform:rotate(0)}100%{transform:rotate(-105deg) translateY(-10px)}}
      @keyframes esp-fallback-bow-pop{0%{transform:translate(-50%,0) scale(1)}100%{transform:translate(-50%,-34px) scale(1.3);opacity:.2}}
      @media(max-width:700px){#esp-draw-scene.esp-css-draw-fallback .esp-draw-stage{width:100%;height:47%;bottom:12%}#esp-draw-scene.esp-css-draw-fallback .esp-draw-props{gap:10px;padding-bottom:4%}#esp-draw-scene.esp-css-draw-fallback .esp-draw-jar{flex-basis:clamp(88px,27vw,140px);height:clamp(140px,40vw,190px)}#esp-draw-scene.esp-css-draw-fallback .esp-draw-gift{flex-basis:clamp(105px,32vw,155px);height:clamp(108px,35vw,165px)}}

      .esp-feedback-error{min-height:18px;margin:8px 0 0;color:#ff9e9e!important;font-size:12px!important}
      @media(max-width:600px){.esp-feedback-screen{padding:12px}.esp-feedback-card{padding:22px 17px}}
    `;

    document.head.append(style);
  }

  function ensureWinnerStyles() {
    if (document.getElementById("esp-winner-highlight-styles")) return;
    const style = document.createElement("style");
    style.id = "esp-winner-highlight-styles";
    style.textContent = "\n.esp-draw-reveal .esp-reveal-name{display:block;position:relative;margin:clamp(18px,3.8vh,38px) auto;padding:clamp(15px,2.4vh,26px) clamp(18px,4vw,42px);width:fit-content;max-width:min(92vw,1000px);font:900 clamp(34px,8.5vw,88px)/1.02 Georgia,serif;letter-spacing:clamp(1px,.35vw,4px);color:#fff1b7;text-transform:none;text-shadow:0 2px 0 #80501a,0 5px 18px #000,0 0 24px #f4c65e,0 0 54px #d99a32;overflow-wrap:anywhere;filter:drop-shadow(0 10px 24px #0009)}\n      .esp-draw-reveal .esp-reveal-name::before{content:\"\";position:absolute;inset:0;border:1px solid rgba(255,224,151,.8);background:linear-gradient(110deg,rgba(255,226,157,.04),rgba(255,211,113,.18),rgba(255,226,157,.04));box-shadow:0 0 28px rgba(235,184,80,.2),inset 0 0 24px rgba(255,221,145,.08);pointer-events:none}\n      #esp-draw-scene.stage-name-revealed .esp-reveal-name{animation:espWinnerNameReveal 1.15s cubic-bezier(.16,1,.3,1) both}\n      @keyframes espWinnerNameReveal{0%{opacity:0;transform:translateY(22px) scale(.82);filter:blur(8px)}65%{opacity:1;transform:translateY(-3px) scale(1.035)}100%{opacity:1;transform:translateY(0) scale(1);filter:drop-shadow(0 10px 24px #0009)}}\n      @media(max-width:600px){.esp-draw-reveal .esp-reveal-name{font-size:clamp(30px,10vw,54px);padding:14px 16px;max-width:94vw}}\n";
    document.head.append(style);
  }

  function play({ draw, participants = [], onReveal = () => {}, autoStart = false }) {
    if (!draw?.preview && isVisitorCloseLocked()) {
      console.info("[CLOSE V13] play() blocked: visitor has already closed the animation.");
      return false;
    }
    console.log("[CLOSE V13] play() called; mounting Christmas draw scene.", {
      winner: draw?.winner_name || null,
      existingScene: !!$("esp-draw-scene"),
      autoStart
    });
    if (!draw?.winner_name || $("esp-draw-scene")) {
      console.warn("[CLOSE V13] Scene mount skipped: missing winner or scene already exists.");
      return false;
    }
    if (draw.preview && document.documentElement.dataset.espOwner !== "true") {
      console.warn("[CLOSE V13] Scene mount skipped: preview draw requested outside verified OWNER mode.");
      return false;
    }

    const drawOpenedAt = performance.now();
    const scene = document.createElement("div");
    scene.id = "esp-draw-scene";
    scene.setAttribute("role", "dialog");
    scene.setAttribute("aria-modal", "true");
    scene.setAttribute("aria-label", "European Satfeed Premium Christmas giveaway draw");
    scene.classList.toggle("is-preview", !!draw.preview);
    scene.innerHTML = `
      <div class="esp-draw-backdrop"></div>
      <div class="esp-audio-control" aria-label="Christmas music controls">
        <audio id="espChristmasAudio" preload="auto" loop></audio>
        <button type="button" id="espAudioToggle" data-esp-no-edit aria-label="Play or pause Christmas music" title="Play music">♫</button>
        <button type="button" id="espAudioMute" data-esp-no-edit aria-label="Mute Christmas music" aria-pressed="false" title="Mute">🔇</button>
        <label class="esp-audio-volume" for="espAudioVolume"><span>VOL</span><input id="espAudioVolume" data-esp-no-edit type="range" min="0" max="0.5" step="0.01" value="0.12" aria-label="Music volume"></label>
      </div>
      <div class="esp-draw-room">
        <div class="esp-njr-mark"><span>♛</span><strong>NJR GOAT</strong><small>THE CHRISTMAS DRAW</small></div>

        <!-- Empty mount point for the WebGL renderer; retired DOM 2D props removed. -->
        <div class="esp-draw-stage" aria-hidden="true">
          <div class="esp-draw-props">
            <div class="esp-draw-jar"><span class="esp-jar-rim"></span><span class="esp-jar-label">SATFEED</span><i class="esp-draw-paper"></i></div>
            <div class="esp-draw-gift"><span class="esp-gift-lid"></span><span class="esp-gift-box"><i></i><b></b></span><span class="esp-gift-bow">✦</span></div>
          </div>
        </div>
        <div class="esp-draw-controls" id="espDrawControls"><p id="espShakeHint">THE GIFT IS READY · 3 SHAKES TO OPEN</p><button type="button" class="esp-shake-button" id="espShakeButton" data-esp-no-edit>SHAKE IT! · 3</button></div>
        <div class="esp-draw-reveal" id="espDrawReveal"><span class="esp-reveal-kicker">♛ NJR GOAT PRESENTS</span><div class="esp-reveal-title">THE WINNER IS</div><div class="esp-reveal-name" id="espRevealName"></div><div class="esp-reveal-sub">EUROPEAN SATFEED PREMIUM · CHRISTMAS 2026</div><button type="button" class="esp-close-button" id="espDrawClose" data-esp-no-edit>CONTINUE</button></div>
      <section class="esp-feedback-screen" id="espFeedbackScreen" hidden aria-labelledby="espFeedbackTitle"><div class="esp-feedback-card"><span class="esp-feedback-kicker">EUROPEAN SATFEED PREMIUM</span><h2 id="espFeedbackTitle">HOW WAS THE ANIMATION?</h2><p>Your feedback helps us make the next experience even better.</p><p class="esp-feedback-test-note" id="espFeedbackTestNote" hidden>OWNER TEST MODE · Feedback is not saved.</p><div class="esp-feedback-stars" role="group" aria-label="Choose a rating"><button type="button" data-rating="1" aria-label="1 star">★</button><button type="button" data-rating="2" aria-label="2 stars">★</button><button type="button" data-rating="3" aria-label="3 stars">★</button><button type="button" data-rating="4" aria-label="4 stars">★</button><button type="button" data-rating="5" aria-label="5 stars">★</button></div><label for="espFeedbackComment">YOUR COMMENT <span>(OPTIONAL)</span></label><textarea id="espFeedbackComment" maxlength="800" rows="4" placeholder="What did you think? What could we improve?"></textarea><p class="esp-feedback-error" id="espFeedbackError" role="alert"></p><button type="button" class="esp-feedback-submit" id="espFeedbackSubmit" disabled>SUBMIT FEEDBACK</button><small class="esp-feedback-private">Your rating and comment are private and visible only to the site owner.</small></div><button type="button" class="esp-feedback-close" id="espFeedbackClose" hidden>✕ CLOSE</button></section>
        <div class="esp-scene-vignette"></div><div class="esp-scene-footer">EUROPEAN SATFEED PREMIUM · ONE DRAW · ONE WINNER</div>
      </div>`;
    ensureFeedbackStyles();
    ensureWinnerStyles();
    const revealPanel = scene.querySelector("#espDrawReveal");
    const revealKicker = revealPanel?.querySelector(".esp-reveal-kicker");
    const revealTitle = revealPanel?.querySelector(".esp-reveal-title");
    const revealName = scene.querySelector("#espRevealName");
    const revealSub = revealPanel?.querySelector(".esp-reveal-sub");
    if (revealPanel) {
      revealPanel.style.setProperty("color", "#fff4d2", "important");
      revealPanel.style.setProperty("text-align", "center", "important");
    }
    for (const [node, size] of [[revealKicker, "clamp(13px,2.2vw,18px)"], [revealTitle, "clamp(22px,4.2vw,38px)"], [revealSub, "clamp(11px,1.8vw,15px)"]]) {
      if (!node) continue;
      node.style.setProperty("color", "#f4d58c", "important");
      node.style.setProperty("font-size", size, "important");
      node.style.setProperty("font-weight", "900", "important");
      node.style.setProperty("letter-spacing", "2px", "important");
      node.style.setProperty("text-transform", "uppercase", "important");
      node.style.setProperty("text-shadow", "0 2px 12px #000", "important");
    }
    if (revealName) {
      revealName.style.setProperty("display", "block", "important");
      revealName.style.setProperty("width", "fit-content", "important");
      revealName.style.setProperty("max-width", "92vw", "important");
      revealName.style.setProperty("margin", "24px auto", "important");
      revealName.style.setProperty("padding", "18px 30px", "important");
      revealName.style.setProperty("font-family", "Georgia,serif", "important");
      revealName.style.setProperty("font-size", "clamp(42px,10vw,104px)", "important");
      revealName.style.setProperty("font-weight", "900", "important");
      revealName.style.setProperty("line-height", "1", "important");
      revealName.style.setProperty("letter-spacing", "3px", "important");
      revealName.style.setProperty("color", "#fff0ad", "important");
      revealName.style.setProperty("text-shadow", "0 3px 0 #80501a,0 6px 24px #000,0 0 28px #ffd36d,0 0 64px #d99a32", "important");
      revealName.style.setProperty("text-transform", "none", "important");
      revealName.style.setProperty("border", "1px solid rgba(255,224,151,.9)", "important");
      revealName.style.setProperty("background", "linear-gradient(110deg,rgba(255,226,157,.04),rgba(255,211,113,.2),rgba(255,226,157,.04))", "important");
      revealName.style.setProperty("box-shadow", "0 0 32px rgba(235,184,80,.28),inset 0 0 24px rgba(255,221,145,.1)", "important");
      revealName.style.setProperty("overflow-wrap", "anywhere", "important");
    }
    if (window.matchMedia("(max-width: 600px)").matches && revealName) {
      revealName.style.setProperty("font-size", "clamp(36px,11vw,60px)", "important");
      revealName.style.setProperty("padding", "15px 18px", "important");
    }
    document.body.append(scene);
    console.log("[CLOSE V13] Christmas draw scene mounted in document.", { connected: scene.isConnected, sceneId: scene.id });

    // Lightweight DOM snow, independent from WebGL; it begins at the ticket-front cue.
    const snowLayer = document.createElement("div");
    snowLayer.className = "esp-snowfall-layer";
    snowLayer.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 64; i++) {
      const flake = document.createElement("i");
      flake.className = "esp-snowflake";
      flake.style.left = (Math.random() * 100) + "%";
      flake.style.setProperty("--snow-size", (5 + Math.random() * 4) + "px");
      flake.style.setProperty("--snow-duration", (7 + Math.random() * 6) + "s");
      flake.style.setProperty("--snow-delay", (-Math.random() * 12) + "s");
      flake.style.setProperty("--snow-drift", ((Math.random() - .5) * 90) + "px");
      snowLayer.append(flake);
    }
    scene.append(snowLayer);
    const sparkleLayer = document.createElement("div");
    sparkleLayer.className = "esp-draw-sparkles";
    sparkleLayer.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 34; i++) {
      const sparkle = document.createElement("i");
      sparkle.textContent = "✦";
      sparkle.style.left = (Math.random() * 100) + "%";
      sparkle.style.top = (Math.random() * 100) + "%";
      sparkle.style.setProperty("--sparkle-duration", (1.8 + Math.random() * 2.8) + "s");
      sparkle.style.setProperty("--sparkle-delay", (-Math.random() * 4) + "s");
      sparkleLayer.append(sparkle);
    }
    const sparkleStyle = document.createElement("style");
    sparkleStyle.textContent = ".esp-draw-sparkles{position:absolute;inset:0;z-index:18;pointer-events:none;overflow:hidden}.esp-draw-sparkles i{position:absolute;color:#ffe7a0;font-style:normal;font-size:12px;text-shadow:0 0 8px #fff0a8,0 0 18px #f7c75e;opacity:0;animation:espDrawSparkle var(--sparkle-duration) ease-in-out var(--sparkle-delay) infinite;animation-play-state:paused}.esp-draw-sparkles.is-active i{animation-play-state:running}@keyframes espDrawSparkle{0%,100%{opacity:0;transform:scale(.35) rotate(0)}45%{opacity:.9;transform:scale(1.15) rotate(65deg)}}";
    if (!document.getElementById("esp-draw-sparkle-style")) { sparkleStyle.id = "esp-draw-sparkle-style"; document.head.append(sparkleStyle); }
    const initialDrawOptions = window.ESP_CHRISTMAS_DRAW_OPTIONS || {};
    sparkleLayer.hidden = initialDrawOptions.sparkles === false;
    scene.append(sparkleLayer);
    scene.addEventListener("esp:draw-options", event => {
      sparkleLayer.hidden = event.detail?.sparkles === false;
    });
    // Snow and sparkles begin together with THE WINNER IS, not during the room intro.
    scene.addEventListener("esp:draw-ticket-front", () => {
      sound("reveal");
      snowLayer.classList.add("is-active");
      sparkleLayer.classList.add("is-active");
      // Start both finale cues from the exact frame the ticket reaches the viewer.
      window.setTimeout(() => {
        if (!scene.isConnected) return;
        scene.classList.add("stage-continue-ready");
        const continueButton=$("espDrawClose",scene);
        continueButton.style.visibility="visible";
        continueButton.style.opacity="1";
        continueButton.style.pointerEvents="auto";
      }, 2000);
    }, { once: true });

    const christmasAudio = $("espChristmasAudio", scene);
    const audioToggle = $("espAudioToggle", scene);
    const audioVolume = $("espAudioVolume", scene);
    const audioMute = $("espAudioMute", scene);
    const configuredMusicUrl = String(window.ESP_CHRISTMAS_DRAW_MUSIC_URL || "").trim();
    console.info("[Christmas music] Audio element mounted:", {
      inDOM: christmasAudio.isConnected,
      preload: christmasAudio.preload,
      configuredUrlPresent: !!configuredMusicUrl,
      configuredUrl: configuredMusicUrl || null
    });
    const initialVolume = Math.max(0,Math.min(.5,Number(window.ESP_CHRISTMAS_DRAW_VOLUME ?? .12)));
    audioVolume.value = String(initialVolume);
    christmasAudio.preload = "auto";
    christmasAudio.volume = initialVolume;
    christmasAudio.muted = false;
    let muted = false, previousVolume = initialVolume || .12;
    if (configuredMusicUrl) {
      try {
        christmasAudio.src = configuredMusicUrl;
        christmasAudio.load();
        console.info("[Christmas music] Audio preload started.", {src:configuredMusicUrl,volume:christmasAudio.volume,muted:christmasAudio.muted});
      } catch (error) {
        console.error("[Christmas music] Audio source/load failed.", {src:configuredMusicUrl,error});
      }
      christmasAudio.addEventListener("loadedmetadata", () => {
        console.info("[Christmas music] Audio metadata loaded.", {src:christmasAudio.currentSrc,duration:christmasAudio.duration});
      }, { once:true });
      christmasAudio.addEventListener("error", () => {
        console.error("[Christmas music] Audio file failed to load.", {src:christmasAudio.currentSrc || configuredMusicUrl,mediaError:christmasAudio.error?.code,networkState:christmasAudio.networkState});
      }, { once:true });
    } else {
      audioToggle.disabled = true;
      audioToggle.title = "Le propriétaire n’a pas encore ajouté le MP3";
      console.warn("[Christmas music] No audio URL was available when the draw opened.");
    }
    let musicStarted = false;
    let musicStartPending = false;
    let musicStartPromise = null;
    let musicGestureGranted = false;
    const startDrawMusic = () => {
      if (!configuredMusicUrl || muted) return Promise.resolve(false);
      if (musicStarted || !christmasAudio.paused) return Promise.resolve(true);
      // Every event from one physical click shares the SAME pending promise.
      // A pending play() must never be mistaken for successful playback.
      if (musicStartPromise) return musicStartPromise;
      musicStartPending = true;
      musicStartPromise = (async () => {
        try {
          if (musicGestureGranted && christmasAudio.currentTime === 0 && Number.isFinite(christmasAudio.duration) && christmasAudio.duration > 0) {
            const elapsed = Math.max(0, (performance.now() - drawOpenedAt) / 1000);
            christmasAudio.currentTime = Math.min(elapsed, Math.max(0, christmasAudio.duration - .25));
          }
          console.info("[Christmas music] Calling audio.play().", {
            audioExistsInDOM: christmasAudio.isConnected,
            preload: christmasAudio.preload,
            src: configuredMusicUrl,
            readyState: christmasAudio.readyState,
            networkState: christmasAudio.networkState,
            muted: christmasAudio.muted,
            volume: christmasAudio.volume
          });
          await christmasAudio.play();
          musicStarted = true;
          audioToggle.classList.add("is-playing");
          audioToggle.title = "Pause music";
          console.info("[Christmas music] audio.play() resolved successfully.");
          return true;
        } catch (error) {
          console.error("[Christmas music] audio.play() rejected.", {
            name: error?.name || "Error",
            message: error?.message || String(error),
            code: error?.code ?? null,
            readyState: christmasAudio.readyState,
            networkState: christmasAudio.networkState,
            mediaError: christmasAudio.error?.code ?? null,
            src: christmasAudio.currentSrc || configuredMusicUrl
          }, error);
          return false;
        } finally {
          musicStartPending = false;
          musicStartPromise = null;
        }
      })();
      return musicStartPromise;
    };
    // Called synchronously from the trusted global gesture handler. Keep
    // returning false on failure so the next pointer/touch/key gesture retries.
    const retryMusicFromGesture = event => {
      if (musicStarted || muted || !christmasAudio.isConnected || !configuredMusicUrl) return false;
      if (event && event.isTrusted === false) return false;
      musicGestureGranted = true;
      christmasAudio.preload = "auto";
      console.log("[Christmas music] Calling audio.play() from GLOBAL gesture handler.", {
        event: event?.type || "unknown",
        audioExistsInDOM: christmasAudio.isConnected,
        preload: christmasAudio.preload,
        src: configuredMusicUrl,
        readyState: christmasAudio.readyState
      });
      return startDrawMusic();
    };
    drawAudioGestureCallback = retryMusicFromGesture;
    // Real browser-side HTTP check; the console reports the actual response
    // status seen by this visitor's Edge browser.
    if (configuredMusicUrl) {
      fetch(configuredMusicUrl, { method: "HEAD", cache: "no-store" })
        .then(response => console.log("[Christmas music] MP3 HTTP status:", response.status, "URL:", configuredMusicUrl))
        .catch(error => console.error("[Christmas music] MP3 HTTP check failed:", configuredMusicUrl, error));
    }
    christmasAudio.addEventListener("playing", () => {
      musicStarted = true;
      audioToggle.classList.add("is-playing");
      audioToggle.title = "Pause music";
      console.info("[Christmas music] MP3 playback confirmed.", {src:christmasAudio.currentSrc,volume:christmasAudio.volume,muted:christmasAudio.muted});
    });
    christmasAudio.addEventListener("canplay", () => {
      if (musicGestureGranted && !musicStarted && !muted) startDrawMusic();
    });
    christmasAudio.addEventListener("canplaythrough", () => {
      if (musicGestureGranted && !musicStarted && !muted) startDrawMusic();
    });
    // Do not attempt autoplay while mounting the scene. A pending autoplay
    // rejection could otherwise make the first real user gesture look successful
    // and consume the global unlock listener before playback actually starts.
    // Playback is started only from a trusted document gesture or the audio button.
    audioToggle.addEventListener("click", async () => {
      if (!configuredMusicUrl) return;
      if (christmasAudio.paused) {
        try {
          await christmasAudio.play();
          musicStarted = true;
          audioToggle.classList.add("is-playing");
          audioToggle.title = "Pause music";
        } catch (error) { console.warn("[Christmas music] Lecture impossible.", error); }
      } else {
        christmasAudio.pause();
        musicStarted = false;
        audioToggle.classList.remove("is-playing");
        audioToggle.title = "Play music";
      }
    });
    const syncMuteControl = () => {
      audioMute.classList.toggle("is-muted", muted);
      audioMute.setAttribute("aria-pressed", String(muted));
      audioMute.textContent = muted ? "🔈" : "🔇";
      audioMute.title = muted ? "Unmute music" : "Mute music";
    };
    let mutePointerHandled = false;
    const toggleDrawMute = event => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      event?.stopImmediatePropagation?.();
      muted = !christmasAudio.muted;
      christmasAudio.muted = muted;
      if (muted) {
        if (christmasAudio.volume > 0) previousVolume = christmasAudio.volume;
        christmasAudio.volume = 0;
      } else {
        christmasAudio.volume = Math.max(.01, Math.min(.5, Number(audioVolume.value) || previousVolume || .12));
      }
      syncMuteControl();
    };
    // Pointer-first handling avoids owner-editor click delegation intercepting this control.
    audioMute.addEventListener("pointerdown", event => {
      mutePointerHandled = true;
      toggleDrawMute(event);
      window.setTimeout(() => { mutePointerHandled = false; }, 700);
    }, true);
    audioMute.addEventListener("click", event => {
      if (mutePointerHandled) { event.preventDefault(); event.stopImmediatePropagation(); return; }
      toggleDrawMute(event); // keyboard activation fallback
    }, true);
    audioVolume.addEventListener("input", () => {
      const next = Math.max(0, Math.min(.5, Number(audioVolume.value) || 0));
      if (next > 0) {
        previousVolume = next;
        muted = false;
        christmasAudio.muted = false;
        christmasAudio.volume = next;
      } else {
        muted = true;
        christmasAudio.muted = true;
        christmasAudio.volume = 0;
      }
      syncMuteControl();
    });
    syncMuteControl();
    const feedbackScreen = $("espFeedbackScreen",scene);
    const feedbackStars = Array.from(feedbackScreen.querySelectorAll("[data-rating]"));
    const feedbackSubmit = $("espFeedbackSubmit",scene);
    const feedbackError = $("espFeedbackError",scene);
    let selectedRating = 0;
    const feedbackTestNote = $("espFeedbackTestNote",scene);
    if (draw.preview) { feedbackTestNote.hidden = false; feedbackSubmit.textContent = "TEST SUBMISSION · NOT SAVED"; }
    const chooseRating = value => {
      selectedRating = Math.max(1,Math.min(5,Number(value)||0));
      feedbackStars.forEach(item => {
        const active = Number(item.dataset.rating) <= selectedRating;
        item.classList.toggle("is-active",active);
        item.setAttribute("aria-pressed",String(Number(item.dataset.rating)===selectedRating));
      });
      feedbackSubmit.disabled = false;
      feedbackError.textContent = "";
    };
    // Use delegated pointer + click handling so the stars remain selectable even
    // when the scene's decorative layers or browser pointer synthesis interfere.
    const starsGroup=feedbackScreen.querySelector(".esp-feedback-stars");
    starsGroup.style.position="relative";
    starsGroup.style.zIndex="2147483647";
    starsGroup.style.pointerEvents="auto";
    starsGroup.addEventListener("pointerdown",event=>{
      const star=event.target.closest("[data-rating]");
      if(!star)return;
      event.preventDefault();
      chooseRating(star.dataset.rating);
    },true);
    starsGroup.addEventListener("click",event=>{
      const star=event.target.closest("[data-rating]");
      if(star)chooseRating(star.dataset.rating);
    },true);
    const continueButton = $("espDrawClose", scene);
    const closeEntireScene = event => {
      event?.preventDefault?.(); event?.stopPropagation?.(); event?.stopImmediatePropagation?.();
      try {
        localStorage.setItem(CLOSE_V13_KEY, "1");
        console.info("[CLOSE V13] Visitor close choice saved BEFORE overlay dismissal.", {
          key: CLOSE_V13_KEY,
          stored: localStorage.getItem(CLOSE_V13_KEY) === "1"
        });
      } catch (error) {
        console.error("[CLOSE V13] Could not persist visitor close choice.", error);
      }
      christmasAudio.pause(); christmasAudio.currentTime = 0;
      scene.dataset.closed = "1";
      scene.querySelectorAll("*").forEach(node => {
        if (typeof node.getAnimations === "function") node.getAnimations().forEach(animation => animation.cancel());
      });
      scene.classList.remove("feedback-active","is-visible","stage-revealed","stage-name-revealed","stage-continue-ready");
      scene.style.pointerEvents = "none"; scene.style.transition = "opacity .25s ease"; scene.style.opacity = "0";
      window.setTimeout(() => { if (scene.isConnected) scene.remove(); }, 280);
    };
    const feedbackClose = $("espFeedbackClose",feedbackScreen);
    feedbackClose.hidden = false;
    feedbackClose.addEventListener("pointerdown",closeEntireScene,true);
    feedbackClose.addEventListener("click",closeEntireScene,true);
    const activateContinue = event => {
      console.info("[Christmas draw] CONTINUE click handler executed.", {
        event:event?.type || "unknown",
        target:event?.target?.id || event?.target?.className || event?.target?.tagName || "unknown",
        buttonConnected:continueButton.isConnected,
        feedbackScreenPresent:!!feedbackScreen
      });
      event?.preventDefault?.();
      event?.stopPropagation?.();
      if (!scene.isConnected || scene.dataset.closed === "1" || continueButton.dataset.activated === "1") {
        console.warn("[Christmas draw] CONTINUE ignored by guard.", {connected:scene.isConnected,closed:scene.dataset.closed,alreadyActivated:continueButton.dataset.activated});
        return;
      }
      continueButton.dataset.activated = "1";
      christmasAudio.pause();
      const revealScreen = $("espDrawReveal", scene);
      revealScreen.hidden = true;
      revealScreen.style.display = "none";
      feedbackScreen.hidden = false;
      feedbackScreen.removeAttribute("hidden");
      feedbackScreen.setAttribute("aria-hidden", "false");
      scene.classList.add("feedback-active");
      feedbackScreen.style.display = "grid";
      feedbackScreen.style.visibility = "visible";
      feedbackScreen.style.opacity = "1";
      feedbackScreen.style.pointerEvents = "auto";
      feedbackScreen.style.zIndex = "2147483647";
      requestAnimationFrame(() => {
        const comment = feedbackScreen.querySelector("textarea");
        if (comment) comment.focus({ preventScroll: true });
      });
    };
    // CONTINUE is activated only by its own button. Never infer a click from
    // screen coordinates: that rectangle can overlap SHAKE IT on some layouts.
    Object.assign(continueButton.style, { pointerEvents: "auto", zIndex: "2147483647", position: "absolute", bottom: "4%", left: "50%", transform: "translateX(-50%)" });
    // Keep a real click listener on the button. Avoid preventDefault on
    // pointerdown/touchstart, which can suppress the synthesized mobile click.
    continueButton.addEventListener("click", activateContinue, { capture: true });
    // No document-level coordinate recovery: it could mistake a SHAKE IT
    // click for CONTINUE while the hidden reveal button still has a layout box.
    // CONTINUE is intentionally activated only by its own real button click.
    let submitPointerHandled=false;
    const submitFeedback=async()=>{
      if(feedbackSubmit.disabled)return;
      if(!selectedRating){
        feedbackError.style.color="#ff9e9e";
        feedbackError.textContent="PLEASE SELECT A STAR RATING FIRST.";
        return;
      }
      feedbackSubmit.disabled=true;
      feedbackSubmit.textContent=draw.preview?"TESTING…":"SENDING…";
      feedbackError.textContent="";
      try {
        if (draw.preview) {
          const feedbackCard=feedbackScreen.querySelector(".esp-feedback-card");
          feedbackCard.innerHTML='<span class="esp-feedback-kicker">EUROPEAN SATFEED PREMIUM</span><div class="esp-feedback-thanks"><span class="esp-feedback-thanks-mark" aria-hidden="true">✓</span><h2>TEST COMPLETE</h2><p>Your test rating was not sent or saved.</p></div>';
          feedbackClose.focus({preventScroll:true});
          return;
        }
        {
          let participantToken="";
          try {
            participantToken=localStorage.getItem("esp-draw-feedback-token")||"";
            if(!participantToken){participantToken=crypto.randomUUID();localStorage.setItem("esp-draw-feedback-token",participantToken);}
          } catch (_) { participantToken=crypto.randomUUID(); }
          const response=await fetch("https://afipejmgjkigcbohsxkt.supabase.co/functions/v1/christmas-draw-feedback",{
            method:"POST",
            headers:{"Content-Type":"application/json","apikey":"sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z"},
            body:JSON.stringify({action:"submit",participant_token:participantToken,rating:selectedRating,comment:$("espFeedbackComment",scene).value})
          });
          const result=await response.json().catch(()=>({}));
          if(!response.ok||!result.ok)throw new Error(result.error||"Could not send your feedback. Please try again.");
        }
        const feedbackCard=feedbackScreen.querySelector(".esp-feedback-card");
        feedbackCard.innerHTML='<span class="esp-feedback-kicker">EUROPEAN SATFEED PREMIUM</span><div class="esp-feedback-thanks"><span class="esp-feedback-thanks-mark" aria-hidden="true">✓</span><h2>THANK YOU!</h2><p>'+"Your feedback has been recorded successfully. We appreciate your support."+'</p></div>';
        feedbackClose.focus({preventScroll:true});
      } catch(error) {
        feedbackError.style.color="#ff9e9e";
        feedbackError.textContent=error.message||"Sending failed. Please try again.";
        feedbackSubmit.disabled=false;
        feedbackSubmit.textContent="TRY AGAIN";
      }
    };
    // Keep the submit control live; capture the press before site-wide delegates.
    feedbackSubmit.disabled=false;
    feedbackSubmit.addEventListener("click",event=>{
      event.preventDefault();event.stopPropagation();submitFeedback();
    },true);
    scene.addEventListener("pointerdown",event=>{
      const target=event.target instanceof Element?event.target:null;
      if(target?.closest("#espFeedbackSubmit")){
        event.preventDefault();event.stopPropagation();
        if(!feedbackSubmit.disabled)submitFeedback();
      }
    },true);
    feedbackStars.forEach(star=>{
      star.addEventListener("pointerdown",event=>{
        event.preventDefault();event.stopPropagation();chooseRating(star.dataset.rating);
      },true);
    });
    const safeNames = participants.map(p => String(p.name || "").trim()).filter(Boolean);
    scene.dataset.participants = JSON.stringify(safeNames);
    scene.dataset.selectedWinner = String(draw.winner_name || "");
    // No DOM jar, paper, gift or lid remains: the 3D module owns every prop.
    // Oversized ambient sparkles removed; only subtle snowfall remains.
    // Show the draw only after the first complete WebGL frame is ready.
    // The preloader stays fully invisible; visitors never see a still jar/gift screen.
    scene.addEventListener("esp:draw-3d-ready", () => {
      requestAnimationFrame(() => { if(scene.isConnected) scene.classList.add("is-visible"); });
    }, { once: true });
    scene.addEventListener("esp:draw-3d-failed", () => {
      requestAnimationFrame(() => { if(scene.isConnected) scene.classList.add("is-visible"); });
    }, { once: true });

    // The WebGL scene owns the jar, floating paper and gift animation.
    // Do not start the old DOM animation in parallel.
    
    // Reveal the control only when the gift has finished its entrance and is fully closed.
    scene.classList.remove("stage-ready");

    const button = $("espShakeButton", scene);
    const hint = $("espShakeHint", scene);
    let shakes = 0;
    let revealed = false;
    // Capture the interaction at the scene level so decorative layers or other page handlers cannot swallow it.
    button.disabled = true;
    button.setAttribute("disabled", "disabled");
    const startAutomaticSequence = () => {
      if (!scene.isConnected || scene.dataset.closed === "1" || revealed || scene.dataset.autoSequenceStarted === "1") return;
      scene.dataset.webglReady = "1";
      scene.dataset.autoSequenceStarted = "1";
      // Wait for the full room/paper intro. The visitor then presses SHAKE IT;
      // no automatic shakes are scheduled in the public experience.
      const introDuration = scene.dataset.drawFallback === "1" ? 5200 : 16000;
      window.setTimeout(() => {
        if (!scene.isConnected || scene.dataset.closed === "1" || revealed) return;
        scene.classList.add("stage-ready");
        button.disabled = false;
        button.removeAttribute("disabled");
        button.setAttribute("aria-disabled", "false");
        hint.textContent = "THE GIFT IS READY · PRESS SHAKE IT 3 TIMES";
      }, introDuration);
    };
    scene.addEventListener("esp:draw-3d-ready", startAutomaticSequence, { once: true });
    scene.addEventListener("esp:draw-shake", event => { scene.dataset.shakes = String(event.detail?.count || 0); });
    scene.addEventListener("esp:draw-3d-failed", () => {
      // WebGL failure is a static-result fallback only. Never expose the retired 2D scene.
      scene.dataset.drawFallback = "static";
      scene.classList.remove("esp-css-draw-fallback");
      const room = scene.querySelector(".esp-draw-room");
      const stage = scene.querySelector(".esp-draw-stage");
      const controls = scene.querySelector(".esp-draw-controls");
      const reveal = scene.querySelector("#espDrawReveal");
      if (stage) stage.hidden = true;
      if (controls) controls.hidden = true;
      if (reveal) {
        reveal.hidden = false;
        reveal.style.display = "grid";
        reveal.style.visibility = "visible";
        reveal.style.opacity = "1";
      }
      // The static fallback must reveal the winner too; normal 3D classes
      // otherwise leave the name at opacity: 0.
      scene.classList.add("stage-revealed", "stage-name-revealed", "stage-continue-ready");
      const name = scene.querySelector("#espRevealName");
      if (name) name.textContent = String(draw.winner_name || "Ae.Vortex");
      const close = scene.querySelector("#espDrawClose");
      if (close) {
        close.style.visibility = "visible";
        close.style.opacity = "1";
        close.style.pointerEvents = "auto";
      }
      room?.classList.remove("esp-webgl-loading","esp-webgl-room-ready","esp-webgl-fallback");
    }, { once: true });
    scene.addEventListener("esp:draw-shake", () => {
      const props = scene.querySelector(".esp-draw-props");
      if (!props || scene.dataset.drawFallback !== "1") return;
      props.classList.remove("is-shaking");
      void props.offsetWidth;
      props.classList.add("is-shaking");
    });
    scene.addEventListener("esp:draw-reveal", () => {
      if (scene.dataset.drawFallback !== "1") return;
      scene.querySelector(".esp-draw-paper")?.classList.add("is-flying");
      scene.querySelector(".esp-draw-gift")?.classList.add("is-opening");
    });
    // If the 3D script itself fails to load, preserve a readable winner result.
    window.setTimeout(() => {
      if (scene.isConnected && scene.dataset.webglReady !== "1" && scene.dataset.drawFallback !== "1" && scene.dataset.drawFallback !== "static") {
        scene.dispatchEvent(new CustomEvent("esp:draw-3d-failed"));
      }
    }, 24000);
    // Listen only to SHAKE IT so CONTINUE can never be intercepted.
    const handleShake = async event => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      if (!scene.isConnected || scene.dataset.closed === "1") return;
      if (revealed || button.disabled || shakes >= 3) return;
      // The first tap starts the soundtrack from the user gesture. The actual
      // shake counter/visual begins only when playback is ready (or rejected),
      // keeping audio and animation on one shared start instant.
      if (shakes === 0) {
        unlockDrawSound();
        button.disabled = true;
        button.setAttribute("aria-disabled", "true");
        // Never hold the visual shake while the soundtrack buffers.
        startDrawMusic();
        if (!scene.isConnected || scene.dataset.closed === "1" || revealed) return;
      }
      shakes++;
      const thisShake = Math.min(shakes - 1, 2);
      const left = Math.max(0, 3 - shakes);
      // One press equals exactly one shake. Lock briefly so the three
      // deliberate presses can never collapse into a single rapid burst.
      button.disabled = true;
      button.setAttribute("aria-disabled", "true");

      // Update the actual draw state first: the interaction must never depend on
      // Web Animations support to count a shake or trigger the reveal.
      button.textContent = left ? "SHAKE IT! · " + left : "OPENING…";
      hint.textContent = left ? "KEEP GOING · " + left + " SHAKE" + (left === 1 ? "" : "S") + " LEFT" : "THE MOMENT HAS ARRIVED";
      scene.dataset.shakes = String(shakes);
      scene.dispatchEvent(new CustomEvent("esp:draw-shake",{detail:{count:shakes}}));
      sound("shake");

      // No automatic sound: visitors choose whether to enable music.
      if (shakes < 3) {
        window.setTimeout(() => {
          if (!scene.isConnected || revealed) return;
          button.disabled = false;
          button.removeAttribute("aria-disabled");
        }, [720, 860, 1000][thisShake]);
      }

      if (shakes >= 3) {
        if (scene.dataset.ticketRevealStarted === "1") return;
        scene.dataset.ticketRevealStarted = "1";
        revealed = true;
        button.disabled = true;
        scene.classList.remove("stage-ready");
        window.setTimeout(() => {
          // Let the golden ticket fly out, approach the camera and unfold first.
          scene.dispatchEvent(new CustomEvent("esp:draw-reveal",{detail:{winnerName:draw.winner_name}}));
          window.setTimeout(() => {
            if (!scene.isConnected) return;
            scene.classList.add("stage-revealed");
            scene.dispatchEvent(new CustomEvent("esp:draw-ticket-front"));
      // No automatic sound: visitors choose whether to enable music.
            // The ticket stays fully readable before the winner title appears.
            window.setTimeout(() => {
              if (!scene.isConnected) return;
              $("espRevealName", scene).textContent = draw.winner_name;
              scene.classList.add("stage-name-revealed");
            }, 1250);
          }, 3600);
          // No fireworks or oversized glowing particles.

          onReveal(draw);
        }, 1250);
      }
    };
    button.addEventListener("click", handleShake, true);

  }

  function preview() {
    if (document.documentElement.dataset.espOwner !== "true") return false;
    const names = ["azek","Devilzz","blanco","Mystic","aepcunha","zezzofa","Frenkie","Garna","Catire","ryn","passawith","mati","Tommy","Kmcompshd","Ariyan","Ae.Vortex","Wzr","Sakur","Vinzi","mist"].map(name=>({name}));
    return play({ draw: { winner_name: "TEST WINNER", preview: true }, participants: names, autoStart: true, onReveal: () => {} });
  }

  const safePlay = options => {
    try { return play(options); }
    catch (error) {
      document.getElementById("esp-draw-scene")?.remove();
      console.warn("[Christmas draw] Scene failed safely; the site remains available.", error);
      return false;
    }
  };
  const safePreview = () => {
    if (document.documentElement.dataset.espOwner !== "true") return false;
    try {
      const names = ["azek","Devilzz","blanco","Mystic","aepcunha","zezzofa","Frenkie","Garna","Catire","ryn","passawith","mati","Tommy","Kmcompshd","Ariyan","Ae.Vortex","Wzr","Sakur","Vinzi","mist"].map(name=>({name}));
      return safePlay({ draw: { winner_name: "TEST WINNER", preview: true }, participants: names, autoStart: true, onReveal: () => {} });
    } catch (error) {
      document.getElementById("esp-draw-scene")?.remove();
      console.warn("[Christmas draw] Private preview failed safely.", error);
      return false;
    }
  };
  window.ESPChristmasDrawScene = { play: safePlay, compact, preview: safePreview, isClosed: isVisitorCloseLocked };
})();