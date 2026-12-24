/* EUROPEAN SATFEED PREMIUM — OWNER CMS */
(() => {
  "use strict";

  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const OWNER_UID = "1f2e7add-fe3d-4792-8c8c-9708e584b9d6";
  const BUCKET = "covers";

  const $ = (selector, root = document) => root.querySelector(selector);

  if (!window.supabase?.createClient) {
    const headerActions = document.querySelector(".header-actions");
    let placeholder = document.getElementById("esp-owner-entry");
    if (!placeholder && headerActions) {
      placeholder = document.createElement("button");
      placeholder.id = "esp-owner-entry";
      placeholder.type = "button";
      placeholder.className = "esp-owner-entry";
      placeholder.textContent = "OWNER";
      placeholder.disabled = true;
      placeholder.title = "Chargement du mode propriétaire…";
      headerActions.prepend(placeholder);
    }
    const sources = [
      "https://unpkg.com/@supabase/supabase-js@2",
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"
    ];
    const loadSupabase = (index) => {
      if (index >= sources.length) {
        if (placeholder) {
          placeholder.disabled = false;
          placeholder.title = "Le service de connexion est indisponible. Recharge la page.";
          placeholder.addEventListener("click", () => window.location.reload(), { once: true });
        }
        console.error("Supabase JS indisponible : mode propriétaire non initialisé.");
        return;
      }
      const loader = document.createElement("script");
      loader.src = sources[index];
      loader.async = true;
      loader.onload = () => {
        const retry = document.createElement("script");
        retry.src = "visual-editor.js?v=20261224-11";
        document.body.append(retry);
      };
      loader.onerror = () => loadSupabase(index + 1);
      document.head.append(loader);
    };
    loadSupabase(0);
    return;
  }

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const DEVICE_DB = "esp-owner-device-v1";
  const DEVICE_STORE = "keys";
  const DEVICE_KEY_ID = "owner-device-key";

  function openDeviceStore() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DEVICE_DB, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(DEVICE_STORE)) request.result.createObjectStore(DEVICE_STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function getLocalDeviceKey() {
    const store = await openDeviceStore();
    return await new Promise((resolve, reject) => {
      const request = store.transaction(DEVICE_STORE, "readonly").objectStore(DEVICE_STORE).get(DEVICE_KEY_ID);
      request.onsuccess = () => { store.close(); resolve(request.result || null); };
      request.onerror = () => { store.close(); reject(request.error); };
    });
  }
  async function saveLocalDeviceKey(key) {
    const store = await openDeviceStore();
    return await new Promise((resolve, reject) => {
      const request = store.transaction(DEVICE_STORE, "readwrite").objectStore(DEVICE_STORE).put(key, DEVICE_KEY_ID);
      request.onsuccess = () => { store.close(); resolve(true); };
      request.onerror = () => { store.close(); reject(request.error); };
    });
  }
  async function ownerDeviceCall(body) {
    const { data, error } = await db.functions.invoke("owner-device-guard", { body });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    return data;
  }
  async function ownerDeviceStatus() { return await ownerDeviceCall({ action: "status" }); }
  function bytesToBase64(bytes) {
    let binary = "";
    new Uint8Array(bytes).forEach(value => { binary += String.fromCharCode(value); });
    return btoa(binary);
  }
  async function proveOwnerDevice(purpose, privateKey, publicJwk = null) {
    const challenge = await ownerDeviceCall({ action: "challenge", purpose });
    const message = `${purpose}|${OWNER_UID}|${challenge.challenge_id}|${challenge.nonce}`;
    const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, new TextEncoder().encode(message));
    return await ownerDeviceCall({
      action: purpose, challenge_id: challenge.challenge_id, nonce: challenge.nonce,
      signature: bytesToBase64(signature), ...(publicJwk ? { public_jwk: publicJwk } : {})
    });
  }
  async function enrollThisDevice() {
    const status = await ownerDeviceStatus();
    if (status.registered) throw new Error("Un autre appareil est déjà enregistré comme appareil OWNER.");
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
    const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    await proveOwnerDevice("enroll", pair.privateKey, publicJwk);
    await saveLocalDeviceKey(pair.privateKey);
    return true;
  }
  async function verifyThisDevice() {
    const status = await ownerDeviceStatus();
    if (!status.registered) return false;
    const privateKey = await getLocalDeviceKey();
    if (!privateKey) return false;
    try { await proveOwnerDevice("verify", privateKey); return true; }
    catch (error) { console.warn("[Satfeed Owner device]", error.message); return false; }
  }
  async function syncOwnerDeviceLock() {
    try {
      const status = await ownerDeviceStatus();
      const localKey = await getLocalDeviceKey();
      document.documentElement.toggleAttribute("data-esp-device-locked", !!status.registered && !localKey);
    } catch (error) {
      // A temporary network/function error must never permanently hide the
      // OWNER entry on the enrolled PC. Privileged actions still verify the
      // owner session and device signature before opening the editor.
      document.documentElement.removeAttribute("data-esp-device-locked");
      console.warn("[Satfeed Owner device status]", error.message);
    }
  }
  async function ensureOwnerDeviceAfterLogin() {
    const status = await ownerDeviceStatus();
    if (status.registered) {
      if (!(await verifyThisDevice())) throw new Error("Ce navigateur n'est pas ton appareil OWNER autorisé. Le mode propriétaire reste bloqué ici.");
      return true;
    }
    await enrollThisDevice();
    return true;
  }


  const categories = [
    ["comps", "COMPS"],
    ["folders", "FOLDERS"],
    ["old", "OLD"],
    ["edits", "EDITS"],
    ["collections", "COLLECTIONS"],
    ["unclassified", "NON CLASSÉ"]
  ];

  let owner = false;
  let editing = false;
  let allItems = [];
  let settingsRow = null;
  let settings = { texts: {}, styles: {}, links: {} };
  let currentTab = "catalogue";
  let editingItemId = null;
  let sessionStartUndoDepth = 0;

  const css = document.createElement("style");
  css.textContent = `
    /* Fail-closed owner UI: no edit controls are rendered unless Supabase has
       verified the exact owner account in this browser session. */
    html:not([data-esp-owner="true"]) #esp-edit-controls,
    html:not([data-esp-owner="true"]) #esp-page-add-cover,
    html:not([data-esp-owner="true"]) #esp-page-add-video,
    html:not([data-esp-owner="true"]) #esp-giveaway-preview,
    html:not([data-esp-owner="true"]) .esp-context-action,
    html:not([data-esp-owner="true"]) .esp-toolbar,
    html:not([data-esp-owner="true"]) #esp-admin,
    html:not([data-esp-owner="true"]) #esp-menu {
      display:none!important;visibility:hidden!important;pointer-events:none!important;
    }
    #esp-login,#esp-admin,#esp-menu {
      font-family:"DM Sans",Arial,sans-serif;
      box-sizing:border-box;
    }
    #esp-login *,#esp-admin *,#esp-menu * {box-sizing:border-box}
    #esp-login {
      display:none;position:fixed;inset:0;z-index:1000000;
      background:#05070cf2;align-items:center;justify-content:center;
      padding:18px;color:#fff;
    }
    #esp-login.open {display:flex}
    #esp-login .esp-window {
      width:min(420px,100%);background:#101927;
      border:1px solid #eaff00;padding:25px;
    }
    #esp-login h2 {color:#eaff00}
    #esp-login input,#esp-admin input,#esp-admin textarea,
    #esp-admin select,#esp-menu input,#esp-menu textarea,
    #esp-menu select {
      width:100%;padding:12px;margin:6px 0 12px;
      color:#fff;background:#080d15;border:1px solid #39465a;
      border-radius:4px;font:inherit;
    }
    #esp-login label,#esp-admin label,#esp-menu label {
      display:block;color:#b5c0d0;font-size:12px;
    }
    #esp-admin {
      display:none;position:fixed;inset:0;z-index:999990;
      background:#080b12;color:#f4f5f7;overflow:auto;
      padding:18px;
    }
    #esp-admin.open {display:block}
    .esp-admin-inner {max-width:1200px;margin:auto}
    .esp-admin-head {
      display:flex;align-items:center;justify-content:space-between;
      gap:12px;flex-wrap:wrap;border-bottom:1px solid #30394a;
      padding:12px 0 18px;margin-bottom:18px;
    }
    .esp-admin-head h2 {margin:0;color:#eaff00;font-size:22px}
    .esp-admin-tabs {display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}
    .esp-admin-tabs button,.esp-btn {
      border:1px solid #465267;background:#172131;color:#fff;
      padding:11px 14px;border-radius:4px;cursor:pointer;
      font-weight:700;font-size:12px;
    }
    .esp-admin-tabs button.active,.esp-btn.primary {
      background:#eaff00;color:#080b12;border-color:#eaff00;
    }
    .esp-btn.danger {border-color:#a33a48;color:#ff9ba4}
    .esp-panel {
      background:#0d121c;border:1px solid #293447;
      padding:16px;margin:12px 0;border-radius:5px;
    }
    .esp-page-head {
      display:flex;align-items:center;justify-content:space-between;gap:12px;
      margin:0 0 14px;padding:0 0 12px;border-bottom:1px solid #293447;
    }
    .esp-page-head h3 {margin:0}
    .esp-page-head .esp-muted {margin:3px 0 0}
    .esp-page-actions {display:flex;gap:7px;align-items:center;flex-wrap:wrap}
    .esp-page-actions .esp-btn {min-height:42px}
    @media(max-width:650px) {
      .esp-page-head {align-items:stretch;flex-direction:column}
      .esp-page-actions {display:grid;grid-template-columns:1fr;gap:7px}
      .esp-page-actions .esp-btn {width:100%;min-height:44px}
    }
    .esp-row {
      display:flex;gap:12px;align-items:center;flex-wrap:wrap;
    }
    .esp-row > * {flex:1}
    .esp-list-item {
      display:grid;grid-template-columns:85px 1fr auto;
      gap:13px;align-items:center;padding:12px 0;
      border-bottom:1px solid #293447;
    }
    .esp-list-item img,.esp-list-item video {
      width:85px;height:65px;object-fit:cover;background:#172131;border-radius:4px;
    }
    .esp-list-item strong {display:block;font-size:13px}
    .esp-muted {font-size:11px;color:#9ba7b8;margin-top:5px}
    .esp-feedback-admin-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:16px 0}
    .esp-feedback-stat{padding:18px;border:1px solid #294b68;background:#10243a;border-radius:8px}
    .esp-feedback-stat strong{display:block;font-size:28px;color:#e8c879;margin-bottom:5px}
    .esp-feedback-stat span{font-size:11px;color:#aab8c8;letter-spacing:.7px}
    .esp-feedback-row{display:flex;align-items:center;gap:12px;margin:10px 0}
    .esp-feedback-row .esp-feedback-bar{height:8px;flex:1;background:#26384d;border-radius:20px;overflow:hidden}
    .esp-feedback-row .esp-feedback-bar i{display:block;height:100%;background:#e8c879;border-radius:20px}
    .esp-feedback-review{padding:14px 0;border-bottom:1px solid #30445a}
    .esp-feedback-review:last-child{border-bottom:0}
    .esp-feedback-review-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:#e8c879;font-weight:800}
    .esp-feedback-review p{white-space:pre-wrap;overflow-wrap:anywhere;color:#d4deea;margin:9px 0 0}
    #esp-menu .esp-help {margin:6px 0 13px;color:#93a2b5;font-size:11px;line-height:1.55}
    #esp-menu .esp-media-preview {
      display:grid;place-items:center;min-height:76px;max-height:185px;overflow:hidden;
      margin:8px 0 14px;padding:8px;border:1px dashed #40516a;border-radius:6px;
      background:#080d15;color:#77879b;font-size:11px;
    }
    #esp-menu .esp-media-preview.is-empty {min-height:55px}
    #esp-menu .esp-media-preview img,#esp-menu .esp-media-preview video {
      display:block;max-width:100%;max-height:165px;width:auto;height:auto;object-fit:contain;border-radius:4px;
    }
    #esp-menu label {margin-top:8px;font-weight:700;letter-spacing:.2px}
    #esp-menu input,#esp-menu textarea,#esp-menu select {margin:5px 0 9px}
    .esp-actions {display:flex;gap:5px;flex-wrap:wrap}
    .esp-actions button {padding:8px;font-size:10px}
    #esp-menu {
      display:none;position:fixed;z-index:1000001;
      left:50%;top:50%;transform:translate(-50%,-50%);
      width:min(420px,calc(100vw - 32px));
      max-height:80vh;overflow:auto;background:#101927;
      border:1px solid #eaff00;border-radius:8px;padding:20px;color:#fff;
      box-shadow:0 15px 55px #000d;
    }
    #esp-menu.open {display:block}
    #esp-menu h3 {color:#eaff00;margin:0 0 12px}
    .esp-toolbar {
      position:fixed;z-index:999980;right:14px;bottom:14px;
      display:none;gap:8px;align-items:center;
      background:#101927;border:1px solid #eaff00;
      padding:9px;box-shadow:0 5px 25px #000a;
    }
    .esp-toolbar button {
      background:#eaff00;color:#080b12;border:0;
      padding:10px;font-weight:800;cursor:pointer;
    }
    #esp-edit-controls button {
      padding:11px 14px;background:#101927;color:#eaff00;
      border:1px solid #eaff00;border-radius:4px;
      font:800 11px "DM Sans",Arial,sans-serif;cursor:pointer;
      box-shadow:0 5px 22px #0009;white-space:nowrap;
    }
    #esp-edit-controls button:hover {background:#eaff00;color:#080b12}
    #esp-edit-controls #esp-finish-edit-control {
      background:#eaff00;color:#080b12;border-color:#eaff00;
    }
    #esp-edit-controls #esp-finish-edit-control:hover {
      background:#fff;color:#080b12;border-color:#fff;
    }
    .esp-context-action {
      position:absolute!important;z-index:20;display:none;min-height:42px;padding:10px 14px;
      background:#101927f2;color:#eaff00;border:1px solid #eaff00;border-radius:5px;
      box-shadow:0 6px 24px #000b;font:800 11px "DM Sans",Arial,sans-serif;cursor:pointer;
      letter-spacing:.3px;
    }
    .esp-context-action:hover {background:#eaff00;color:#080b12}
    body.esp-editing .esp-context-action.is-visible {display:block}
    #esp-archive-actions {position:absolute;top:26px;right:26px;display:flex;gap:8px;z-index:25}
    @media(max-width:650px) {
      #esp-archive-actions {top:18px;right:14px;flex-direction:column;align-items:flex-end}
      .esp-context-action {min-height:40px;padding:9px 11px;font-size:9px}
    }
    .esp-owner-entry {
      display:inline-flex;align-items:center;justify-content:center;gap:7px;
      min-height:36px;padding:8px 11px;margin-right:8px;
      border:1px solid rgba(234,255,0,.62);border-radius:4px;
      background:rgba(9,24,42,.88);color:#eaff00;
      font:800 10px "DM Sans",Arial,sans-serif;letter-spacing:.8px;
      cursor:pointer;white-space:nowrap;transition:background .18s ease,color .18s ease,border-color .18s ease;
    }
    .esp-owner-entry:hover,.esp-owner-entry:focus-visible {
      background:#eaff00;color:#080b12;border-color:#eaff00;outline:none;
    }
    .esp-owner-entry span:first-child {font-size:13px;line-height:1}
    @media(max-width:650px) {
      .esp-owner-entry {min-height:34px;padding:7px 9px;margin-right:4px;font-size:9px}
      .esp-owner-entry span:last-child {display:none}
    }
    body.esp-editing .premium-aside {
      outline:1px dashed #eaff00;outline-offset:7px;cursor:pointer;
    }
    body.esp-editing [data-esp-editable="true"] {
      outline:1px dashed #eaff00;outline-offset:3px;cursor:pointer;
    }
    body.esp-editing .archive-card {
      outline:1px dashed #eaff00;outline-offset:3px;
    }
    @media(max-width:650px) {
      body.esp-editing #esp-edit-controls {display:grid!important}
      #esp-admin {padding:10px}
      .esp-list-item {grid-template-columns:65px 1fr}
      .esp-list-item img,.esp-list-item video {width:65px;height:58px}
      .esp-list-item .esp-actions {grid-column:1/-1}
      .esp-toolbar {left:8px;right:8px;top:8px;bottom:auto;justify-content:center}
      .esp-toolbar button {flex:1;padding:11px 5px;font-size:10px}
      .esp-admin-head h2 {font-size:18px}
      .esp-admin-head>.esp-row {width:100%;display:grid!important;grid-template-columns:1fr}
      .esp-admin-head>.esp-row .esp-btn {width:100%;min-height:44px}
      .esp-admin-tabs {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
      .esp-admin-tabs button,.esp-btn {min-height:44px}
      .esp-panel {padding:12px}
      #esp-menu {
        left:50%;top:50%;bottom:auto;
        transform:translate(-50%,-50%);
        width:min(410px,calc(100vw - 24px));
        max-height:88dvh;padding:15px 16px 18px;border-radius:12px;
        overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
      }
      #esp-menu input,#esp-menu textarea,#esp-menu select {min-height:44px;font-size:16px}
      #esp-menu input[type="file"] {min-height:52px;padding:11px;background:#172131}
      #esp-menu .esp-btn {width:100%;min-height:46px;margin:5px 0}
      #esp-login {padding:12px}
      #esp-login .esp-window {padding:20px;max-height:calc(100dvh - 24px);overflow:auto}
      #esp-login input {min-height:46px;font-size:16px}
      #esp-login .esp-btn {width:100%;min-height:46px;margin-top:7px}
    }
  `;
  css.textContent += `
    /* Owner mode: compact, calm blue workspace instead of repeated yellow panels. */
    #esp-login .esp-window,#esp-admin,#esp-menu {border-color:#5b86aa}
    #esp-login .esp-window {background:#10243a}
    #esp-login h2,#esp-admin .esp-admin-head h2,#esp-admin .esp-admin-tabs button.active,
    #esp-menu h3 {color:#c8e5fb}
    #esp-admin {background:#081726;color:#e8f2fa}
    #esp-admin .esp-panel,#esp-menu {background:#10243a;border-color:#294b68}
    #esp-admin .esp-admin-tabs button,#esp-admin .esp-btn,#esp-menu .esp-btn {
      background:#18334d;color:#e8f2fa;border-color:#456b8a;border-radius:8px;
    }
    #esp-admin .esp-btn.primary,#esp-menu .esp-btn.primary,
    #esp-admin .esp-admin-tabs button.active {
      background:#b9daf3;color:#092039;border-color:#b9daf3;
    }
    #esp-admin .esp-btn.danger {color:#ffb6bd;border-color:#a95d68}
    #esp-admin input,#esp-admin textarea,#esp-admin select,
    #esp-menu input,#esp-menu textarea,#esp-menu select {
      background:#091b2c;border-color:#355875;border-radius:7px;
    }
    #esp-edit-controls {
      top:12px!important;left:50%!important;right:auto!important;bottom:auto!important;
      transform:translateX(-50%);width:max-content;max-width:calc(100vw - 20px);
      padding:8px;background:rgba(8,23,38,.96);border:1px solid #456b8a;
      border-radius:12px;box-shadow:0 12px 35px #0008;backdrop-filter:blur(14px);
      gap:6px!important;z-index:1000020!important;
    }
    #esp-edit-controls button {
      background:#18334d!important;color:#e8f2fa!important;border:1px solid #456b8a!important;
      border-radius:8px!important;box-shadow:none!important;padding:10px 12px!important;
      font-size:10px!important;
    }
    #esp-edit-controls button:hover {background:#294f70!important;color:#fff!important}
    #esp-edit-controls #esp-finish-edit-control {
      background:#b9daf3!important;color:#092039!important;border-color:#b9daf3!important;
    }
    #esp-edit-controls #esp-exit-owner-control {border-color:#a95d68!important;color:#ffbdc3!important}
    .esp-owner-entry {
      background:#18334d!important;color:#d9edfc!important;border-color:#456b8a!important;
      border-radius:8px!important;letter-spacing:.3px!important;
    }
    .esp-owner-entry:hover,.esp-owner-entry:focus-visible {
      background:#b9daf3!important;color:#092039!important;border-color:#b9daf3!important;
    }
    body.esp-editing .premium-aside,body.esp-editing [data-esp-editable="true"],
    body.esp-editing .archive-card {outline-color:rgba(137,190,228,.72)!important}
    .esp-context-action {background:#102b43f2!important;color:#d9edfc!important;border-color:#6f9fc5!important}
    .esp-context-action:hover {background:#b9daf3!important;color:#092039!important}
    @media(max-width:650px) {
      #esp-edit-controls {left:8px!important;right:8px!important;top:8px!important;transform:none;
        width:auto;display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));}
      #esp-edit-controls button {min-width:0;padding:10px 5px!important;font-size:9px!important}
    }
  `;
  css.textContent += `
    /* OWNER is a top navigation overlay; the public website stays visible underneath. */
    #esp-admin {
      position:fixed!important;inset:0 0 auto 0!important;
      width:100%!important;height:auto!important;max-height:76vh!important;
      padding:8px 12px!important;overflow:visible!important;
      background:transparent!important;border:0!important;border-radius:0!important;
      box-shadow:none!important;backdrop-filter:none!important;
      pointer-events:none;z-index:999990!important;
    }
    #esp-admin.open {display:block!important}
    #esp-admin .esp-admin-inner {width:100%!important;max-width:none!important;margin:0!important;pointer-events:auto}
    #esp-admin .esp-admin-head {
      position:relative!important;top:auto!important;
      display:flex;align-items:center;justify-content:space-between;gap:10px;
      margin:0!important;padding:10px 14px!important;
      background:rgba(8,23,38,.96)!important;color:#fff;
      border:1px solid #456b8a;border-radius:12px 12px 0 0;
      box-shadow:0 8px 28px #0003;
    }
    #esp-admin .esp-admin-head h2 {font-size:16px!important;color:#eaff00!important}
    #esp-admin .esp-admin-head .esp-muted {font-size:10px}
    #esp-admin .esp-admin-tabs {
      display:flex!important;flex-wrap:wrap;gap:6px!important;
      margin:0!important;padding:8px 10px!important;
      background:rgba(8,23,38,.96)!important;
      border:1px solid #456b8a;border-top:0;border-radius:0 0 12px 12px;
      box-shadow:0 8px 28px #0003;
    }
    #esp-admin .esp-admin-tabs button {padding:8px 11px!important;font-size:10px!important}
    #esp-admin section[id^="esp-tab-"]:not([hidden]) {
      display:block!important;max-height:52vh;overflow:auto;
      margin:8px 0 0!important;padding:14px!important;
      background:rgba(8,23,38,.97)!important;color:#f4f5f7!important;
      border:1px solid #456b8a;border-radius:12px;
      box-shadow:0 12px 36px #0004;pointer-events:auto;
    }
    #esp-admin section[id^="esp-tab-"][hidden] {display:none!important}
    #esp-admin .esp-panel {background:#101d2c!important;border-color:#30465d!important}
    #esp-admin .esp-page-head {border-color:#30465d!important}
    @media(max-width:700px) {
      #esp-admin {padding:6px!important;max-height:82vh!important}
      #esp-admin .esp-admin-head {padding:8px!important;gap:6px}
      #esp-admin .esp-admin-head h2 {font-size:13px!important}
      #esp-admin .esp-admin-head>.esp-row {display:flex!important;flex-wrap:wrap;gap:4px}
      #esp-admin .esp-admin-head>.esp-row .esp-btn {min-height:32px!important;padding:6px 7px!important;font-size:9px!important}
      #esp-admin .esp-admin-tabs {gap:4px!important;padding:6px!important}
      #esp-admin .esp-admin-tabs button {padding:7px 8px!important;font-size:9px!important}
      #esp-admin section[id^="esp-tab-"]:not([hidden]) {max-height:58vh;padding:9px!important}
    }
  `;
  document.head.append(css);

  const login = document.createElement("div");
  login.id = "esp-login";
  login.innerHTML = `
    <div class="esp-window">
      <h2>EUROPEAN SATFEED — OWNER</h2>
      <p>Connexion réservée au propriétaire du site.</p>
      <form id="esp-login-form">
        <label>Adresse e-mail</label>
        <input id="esp-email" type="email" required autocomplete="username">
        <label>Mot de passe</label>
        <input id="esp-password" type="password" required autocomplete="current-password">
        <button class="esp-btn primary" type="submit">SE CONNECTER</button>
        <button class="esp-btn" type="button" id="esp-login-close">ANNULER</button>
        <p id="esp-login-message"></p>
      </form>
    </div>
  `;
  document.body.append(login);

  const admin = document.createElement("div");
  admin.id = "esp-admin";
  admin.innerHTML = `
    <div class="esp-admin-inner">
      <header class="esp-admin-head">
        <div>
          <h2>MODE OWNER</h2>
          <div class="esp-muted">Menu OWNER · Gestion directe du site</div>
        </div>
        <div class="esp-row" style="flex:0 1 auto">
          <button class="esp-btn" id="esp-admin-close">FERMER</button>
          <button class="esp-btn primary" id="esp-view-site">ACTIVER LE MODE ÉDITION</button>
          <button class="esp-btn danger" id="esp-logout">SE DÉCONNECTER</button>
        </div>
      </header>

      <nav class="esp-admin-tabs" style="display:flex;flex-wrap:wrap;gap:8px">
        <button data-tab="catalogue" class="active">CATALOGUE</button>
        <button data-tab="hidden">COVERS MASQUÉES</button>
        <button data-tab="site">ÉDITER LE SITE</button>
        <button data-tab="appearance">APPARENCE</button>
        <button data-tab="christmas">NOËL & SONS</button>
        <button data-tab="ronaldo">RONALDO 3D</button>
        <button data-tab="giveaway">GIVEAWAY · MUSIQUE</button>
        <button data-tab="feedback">AVIS DU SITE</button>
        <button data-tab="draw">ANIMATION & QUESTIONNAIRE</button>
      </nav>

      <section id="esp-tab-catalogue">
        <div class="esp-page-head">
          <div>
            <h3>CATALOGUE</h3>
            <p class="esp-muted">Ajoute, modifie, masque ou supprime tes covers.</p>
          </div>
          <div class="esp-page-actions">
            <button class="esp-btn primary" type="button" id="esp-add-cover">+ AJOUTER UNE COVER</button>
          </div>
        </div>
        <div class="esp-panel">
          <div>
            <h3>TOUTES LES COVERS</h3>
            <p class="esp-muted">Gère tes covers depuis une seule liste.</p>
          </div>

          <div class="esp-panel" style="margin:16px 0;background:#101927">
            <h3>IMPORTER PLUSIEURS COVERS</h3>
            <p class="esp-muted">Ajoute plusieurs images en une fois. Tu pourras ensuite ouvrir chaque cover pour modifier son titre, sa description ou son image.</p>
            <label>Catégorie pour les covers importées</label>
            <select id="esp-bulk-category">
              ${categories.map(([id,label]) => `<option value="${id}" ${id === "edits" ? "selected" : ""}>${label}</option>`).join("")}
            </select>
            <label>Images à importer</label>
            <input id="esp-bulk-files" type="file" accept="image/*" multiple>
            <p id="esp-bulk-count" class="esp-muted">Aucune image sélectionnée.</p>
            <button class="esp-btn primary" type="button" id="esp-bulk-upload">IMPORTER LES COVERS SÉLECTIONNÉES</button>
            <progress id="esp-bulk-progress" value="0" max="100" style="display:none;width:100%;height:12px;margin-top:12px"></progress>
            <p id="esp-bulk-status" class="esp-muted" aria-live="polite"></p>
          </div>

          <input id="esp-search" placeholder="Rechercher une cover...">
          <select id="esp-filter">
            <option value="all">Toutes les catégories</option>
            ${categories.map(([id,label]) =>
              `<option value="${id}">${label}</option>`
            ).join("")}
            <option value="clubs">Anciennes données CLUBS</option>
            <option value="national teams">Anciennes données NATIONAL TEAMS</option>
          </select>
          <div id="esp-catalogue-list">Chargement...</div>
        </div>
      </section>

      <section id="esp-tab-hidden" hidden>
        <div class="esp-page-head">
          <div>
            <h3>COVERS MASQUÉES</h3>
            <p class="esp-muted">Retrouve ici les covers non publiées.</p>
          </div>
          <div class="esp-page-actions">
            <button class="esp-btn" type="button" id="esp-refresh-hidden">ACTUALISER</button>
          </div>
        </div>
        <div class="esp-panel">
          <div id="esp-hidden-list"></div>
        </div>
      </section>

      <section id="esp-tab-site" hidden>
        <div class="esp-page-head">
          <div>
            <h3>ÉDITION DIRECTE DU SITE</h3>
            <p class="esp-muted">Modifie directement les textes, boutons, images et sections du site.</p>
          </div>
          <div class="esp-page-actions">
            <button class="esp-btn primary" id="esp-toggle-edit">ACTIVER L'ÉDITION DIRECTE</button>
            <button class="esp-btn" id="esp-save-settings">ENREGISTRER</button>
          </div>
        </div>
        <div class="esp-panel">
          <p class="esp-muted">
            Active le mode édition, puis touche ou clique sur un texte,
            un titre, un bouton ou une section pour le modifier.
          </p>
          <div class="esp-panel" style="margin-top:14px;background:#101927">
            <h3>VISUEL PRINCIPAL AU-DESSUS DU PRIX</h3>
            <p class="esp-muted">Importe directement ton visuel portrait. Format conseillé : 1080 × 1440 px (ratio 3:4). L’image garde ses proportions.</p>
            <button class="esp-btn primary" type="button" id="esp-open-payment-art">AJOUTER / REMPLACER L’IMAGE</button>
          </div>
        </div>
      </section>

      <section id="esp-tab-appearance" hidden>
        <div class="esp-page-head">
          <div>
            <h3>APPARENCE GÉNÉRALE</h3>
            <p class="esp-muted">Modifie les couleurs globales du site.</p>
          </div>
          <div class="esp-page-actions">
            <button class="esp-btn primary" id="esp-save-appearance">ENREGISTRER</button>
          </div>
        </div>
        <div class="esp-panel">
          <label>Couleur principale</label>
          <input type="color" id="esp-main-color" value="#eaff00">
          <label>Couleur de fond</label>
          <input type="color" id="esp-bg-color" value="#080b12">
        </div>
      </section>

      <section id="esp-tab-christmas" hidden>
        <div class="esp-page-head">
          <div>
            <h3>AMBIANCE DE NOËL</h3>
            <p class="esp-muted">Gère la musique et les effets visibles sur le site.</p>
          </div>
          <div class="esp-page-actions">
            <button class="esp-btn primary" id="esp-save-christmas">ENREGISTRER</button>
          </div>
        </div>
        <div class="esp-panel">
          <div class="esp-divider"></div>
          <label><input id="esp-christmas-music-enabled" type="checkbox" style="width:auto;margin-right:8px">Activer la musique de Noël</label>
          <label>URL du fichier audio (MP3 / OGG)</label>
          <input id="esp-christmas-music-url" type="url" placeholder="https://.../christmas.mp3">
          <label>Volume initial (%)</label>
          <input id="esp-christmas-music-volume" type="number" min="0" max="35" value="12">
          <p class="esp-muted">Les navigateurs bloquent souvent le démarrage automatique du son. Les visiteurs pourront lancer la musique avec le bouton 🎵, régler le volume ou couper le son.</p>
          <label><input id="esp-christmas-snow-enabled" type="checkbox" checked style="width:auto;margin-right:8px">Flocons de neige</label>
          <label><input id="esp-christmas-garlands-enabled" type="checkbox" checked style="width:auto;margin-right:8px">Guirlandes animées autour des covers</label>
          <label><input id="esp-christmas-hats-enabled" type="checkbox" checked style="width:auto;margin-right:8px">Chapeaux de Noël sur les titres</label>
        </div>
      </section>

      <section id="esp-tab-ronaldo" hidden>
        <div class="esp-page-head"><div><h3>PERSONNAGE 3D · REMPLACER RONALDO</h3><p class="esp-muted">Importe ton personnage en GLB ou FBX. Le nouveau modèle remplacera celui actuellement utilisé dans la scène.</p></div></div>
        <div class="esp-panel">
          <h3>IMPORTER LE NOUVEAU PERSONNAGE</h3>
          <p class="esp-muted">Choisis ton fichier .glb ou .fbx : il sera envoyé dans le stockage du site et chargé après actualisation. Pour les textures externes du FBX, importe aussi le ZIP Sketchfab.</p>
          <input id="esp-ronaldo-zip" type="file" accept=".zip,application/zip" hidden>
          <input id="esp-ronaldo-glb" type="file" accept=".glb,.fbx,model/gltf-binary,application/octet-stream" hidden>
          <button class="esp-btn primary" type="button" id="esp-ronaldo-glb-pick">＋ IMPORTER LE PERSONNAGE (.GLB / .FBX)</button>
          <button class="esp-btn" type="button" id="esp-ronaldo-pick">ZIP SKETCHFAB (OPTIONNEL)</button>
          <p class="esp-muted" id="esp-ronaldo-status" aria-live="polite">Aucun modèle importé.</p>
          <progress id="esp-ronaldo-progress" value="0" max="100" style="display:none;width:100%;height:12px;margin-top:12px"></progress>
        </div>
      </section>

      <section id="esp-tab-giveaway" hidden>
        <div class="esp-panel esp-draw-music-panel">
          <h3>MUSIQUE DU GIVEAWAY</h3>
          <p class="esp-muted">Importe directement un fichier MP3, M4A ou MP4 contenant une piste audio. Il sera envoyé au site et utilisé pendant le giveaway.</p>
          <input id="esp-christmas-draw-audio-file" type="file" accept=".mp3,.m4a,.mp4,audio/mpeg,audio/mp4,video/mp4" hidden>
          <button type="button" class="esp-btn primary" id="esp-christmas-draw-audio-pick">＋ IMPORTER UN FICHIER AUDIO</button>
          <p class="esp-muted" id="esp-christmas-draw-audio-status">Aucun fichier audio ajouté.</p>
          <button type="button" class="esp-btn" id="esp-christmas-draw-audio-remove">RETIRER LE MP3</button>
          <button type="button" class="esp-btn primary" id="esp-giveaway-draw-preview">▶ TESTER L’ANIMATION</button>
        </div>
      </section>

      <section id="esp-tab-draw" hidden>
        <div class="esp-page-head"><div><h3>ANIMATION & QUESTIONNAIRE</h3><p class="esp-muted">Tous les éléments du tirage réunis ici. Les réglages sont privés et enregistrés pour la prochaine animation.</p></div><div class="esp-page-actions"><button class="esp-btn primary" type="button" id="esp-save-draw-options">ENREGISTRER LES EFFETS</button></div></div>
        <div class="esp-panel">
          <h3>ÉLÉMENTS DE L’ANIMATION</h3>
          <label><input id="esp-draw-gift" type="checkbox" checked style="width:auto;margin-right:8px">Cadeau animé</label>
          <label><input id="esp-draw-paper" type="checkbox" checked style="width:auto;margin-right:8px">Papiers dans le bocal</label>
          <label><input id="esp-draw-ticket" type="checkbox" checked style="width:auto;margin-right:8px">Ticket gagnant et révélation</label>
          <label><input id="esp-draw-sparkles" type="checkbox" checked style="width:auto;margin-right:8px">Paillettes lumineuses</label>
          <p class="esp-muted">Les flocons restent indépendants. Les options désactivées retirent uniquement l’élément correspondant de l’animation.</p>
        </div>
        <div class="esp-panel">
          <h3>AJOUTER LES CONTENUS</h3>
          <div class="esp-page-actions">
            
            <button class="esp-btn primary" type="button" id="esp-draw-open-audio">＋ IMPORTER MP3</button>
            <button class="esp-btn" type="button" id="esp-draw-open-ronaldo">＋ IMPORTER CR7 3D</button>
          </div>
          <p class="esp-muted">Les deux boutons ouvrent directement les outils d’import déjà disponibles dans OWNER.</p>
        </div>
        <div class="esp-panel">
          <h3>APERÇU COMPLET & QUESTIONNAIRE</h3>
          <p class="esp-muted">Lance un aperçu privé : tu peux secouer le cadeau, voir le ticket puis accéder à la page questionnaire. Aucun vrai tirage n’est effectué.</p>
          <button class="esp-btn primary" type="button" id="esp-draw-preview">TESTER L’ANIMATION + QUESTIONNAIRE</button>
        </div>
      </section>

      <section id="esp-tab-feedback" hidden>
        <div class="esp-page-head"><div><h3>AVIS DU SITE</h3><p class="esp-muted">Consulte les notes et commentaires laissés par les visiteurs sur le site.</p></div><div class="esp-page-actions"><button class="esp-btn primary" type="button" id="esp-feedback-refresh">ACTUALISER LES AVIS</button></div></div>
        <p class="esp-muted" id="esp-feedback-admin-status" aria-live="polite">Chargement des statistiques…</p>
        <div id="esp-feedback-stats" class="esp-feedback-admin-stats"></div>
        <div class="esp-panel"><h3>RÉPARTITION DES NOTES</h3><div id="esp-feedback-distribution"></div></div>
        <div class="esp-panel"><h3>TOUS LES COMMENTAIRES & NOTES INDIVIDUELS</h3><div id="esp-feedback-reviews"></div></div>
      </section>

    </div>
  `;
  document.body.append(admin);

  // Replacer les outils AVIS et GIVEAWAY dans les vraies sections du site.
  const ownerGiveawayTools = document.createElement("div");
  ownerGiveawayTools.className = "esp-owner-only-tools esp-owner-giveaway-tools";
  ownerGiveawayTools.hidden = true;
  const giveawayToolsSection = $("#esp-tab-giveaway");
  const ronaldoToolsSection = $("#esp-tab-ronaldo");
  const liveGiveawaySection = $("#giveaway");
  if (giveawayToolsSection && liveGiveawaySection) {
    giveawayToolsSection.hidden = false;
    ownerGiveawayTools.append(giveawayToolsSection);
    if (ronaldoToolsSection) {
      ronaldoToolsSection.hidden = false;
      ownerGiveawayTools.append(ronaldoToolsSection);
    }
    liveGiveawaySection.append(ownerGiveawayTools);
  }
  const ownerFeedbackTools = document.createElement("div");
  ownerFeedbackTools.className = "esp-owner-only-tools esp-owner-feedback-tools";
  ownerFeedbackTools.hidden = true;
  const feedbackToolsSection = $("#esp-tab-feedback");
  const liveReviewsSection = $("#reviews");
  if (feedbackToolsSection && liveReviewsSection) {
    feedbackToolsSection.hidden = false;
    ownerFeedbackTools.append(feedbackToolsSection);
    liveReviewsSection.append(ownerFeedbackTools);
  }

  $("#esp-open-payment-art").addEventListener("click", openPaymentArtworkEditor);

  const toolbar = document.createElement("div");
  toolbar.className = "esp-toolbar";
  toolbar.hidden = true;
  toolbar.style.display = "none";
  document.body.append(toolbar);

  const editControls = document.createElement("div");
  editControls.id = "esp-edit-controls";
  editControls.style.cssText = "display:none;position:fixed;z-index:999970;top:78px;left:0;right:0;width:100%;padding:8px 14px;gap:7px;align-items:center;justify-content:center;flex-wrap:wrap;max-width:100vw;box-sizing:border-box;background:rgba(5,14,24,.97);border-bottom:1px solid #294158;backdrop-filter:blur(14px);";
  const undoControl = document.createElement("button");
  undoControl.id = "esp-undo-control";
  undoControl.type = "button";
  undoControl.textContent = "↶ RETOUR";
  const backgroundControl = document.createElement("button");
  backgroundControl.id = "esp-background-control";
  backgroundControl.type = "button";
  backgroundControl.textContent = "FOND";
  backgroundControl.setAttribute("aria-label", "Modifier le fond du site ou choisir une image du téléphone");
  const finishEditControl = document.createElement("button");
  finishEditControl.id = "esp-finish-edit-control";
  finishEditControl.type = "button";
  finishEditControl.textContent = "TERMINER";
  const saveEditControl = document.createElement("button");
  saveEditControl.id = "esp-save-edit-control";
  saveEditControl.type = "button";
  saveEditControl.textContent = "ENREGISTRER";
  const resetEditControl = document.createElement("button");
  resetEditControl.id = "esp-reset-edit-control";
  resetEditControl.type = "button";
  resetEditControl.textContent = "ANNULER LA SESSION";
  const addCoverControl = document.createElement("button");
  addCoverControl.id = "esp-add-cover-control";
  addCoverControl.type = "button";
  addCoverControl.textContent = "+ COVER";
  const addVideoControl = document.createElement("button");
  addVideoControl.id = "esp-add-video-control";
  addVideoControl.type = "button";
  addVideoControl.textContent = "+ VIDÉO";
  const manageCatalogueControl = document.createElement("button");
  manageCatalogueControl.id = "esp-manage-catalogue-control";
  manageCatalogueControl.type = "button";
  manageCatalogueControl.textContent = "GÉRER";
  const exitOwnerControl = document.createElement("button");
  exitOwnerControl.id = "esp-exit-owner-control";
  exitOwnerControl.type = "button";
  exitOwnerControl.textContent = "QUITTER OWNER";
  manageCatalogueControl.textContent = "ARCHIVE";
  editControls.append(addCoverControl, addVideoControl, manageCatalogueControl, undoControl, saveEditControl, resetEditControl, finishEditControl, exitOwnerControl);
  document.body.append(editControls);

  const archiveSection = $("#archive");
  const giveawaySection = $("#giveaway");

  if (archiveSection) {
    archiveSection.style.position = "relative";
    const archiveActions = document.createElement("div");
    archiveActions.id = "esp-archive-actions";

    const addCoverPageButton = document.createElement("button");
    addCoverPageButton.id = "esp-page-add-cover";
    addCoverPageButton.className = "esp-context-action";
    addCoverPageButton.type = "button";
    addCoverPageButton.textContent = "+ COVER";
    addCoverPageButton.title = "Ajouter une cover au catalogue";

    const addVideoPageButton = document.createElement("button");
    addVideoPageButton.id = "esp-page-add-video";
    addVideoPageButton.className = "esp-context-action";
    addVideoPageButton.type = "button";
    addVideoPageButton.textContent = "AJOUTER UNE VIDÉO";
    addVideoPageButton.title = "Importer une vidéo depuis ce téléphone ou cet ordinateur dans la catégorie EDITS";

    archiveActions.append(addCoverPageButton, addVideoPageButton);
    archiveSection.append(archiveActions);

    addCoverPageButton.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();
      if (!(await checkOwner()) || !editing) return;
      await loadCatalogueAdmin();
      await loadSettings();
      openCoverEditor(null);
    });

    addVideoPageButton.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();
      if (!(await checkOwner()) || !editing) return;
      await loadCatalogueAdmin();
      await loadSettings();
      openCoverEditor(null, { forceCategory: "edits", videoOnly: true });
    });
  }

  if (giveawaySection) {
    giveawaySection.style.position = "relative";
    const publicDraw = $("#giveawayDraw");
    if (publicDraw) publicDraw.style.display = "none";
  }

  function updateContextualActions() {
    const addCover = $("#esp-page-add-cover");
    const addVideo = $("#esp-page-add-video");
    const giveawayPreview = $("#esp-giveaway-preview");
    const isActive = !!owner && !!editing && !admin.classList.contains("open");
    if (ownerGiveawayTools) ownerGiveawayTools.hidden = !isActive;
    if (ownerFeedbackTools) ownerFeedbackTools.hidden = !isActive;

    if (addCover) addCover.classList.toggle("is-visible", isActive);
    if (addVideo) {
      const isEdits = window.ESP_ACTIVE_CATALOGUE_FILTER === "edits";
      addVideo.classList.toggle("is-visible", isActive && isEdits);
    }
    if (giveawayPreview) giveawayPreview.classList.toggle("is-visible", isActive);
    const publicDraw = $("#giveawayDraw");
    if (publicDraw) publicDraw.style.display = "none";
  }

  window.addEventListener("esp:catalogue-filter-change", updateContextualActions);
  updateContextualActions();

  backgroundControl.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    if (owner && editing) openSectionEditor(document.body);
  });
  const menu = document.createElement("div");
  menu.id = "esp-menu";
  document.body.append(menu);

  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "image/*";
  picker.hidden = true;
  document.body.append(picker);

  function message(text) {
    window.alert(text);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function getText(value, lang = "fr") {
    if (typeof value === "string") return value;
    return value?.[lang] || value?.fr || value?.en || "";
  }

  // Détection des médias vidéo : utilisée par les aperçus et les formulaires
  // du catalogue. Les URLs signées peuvent contenir des paramètres après l'extension.
  function isVideoUrl(value) {
    const url = String(value || "").trim();
    if (!url) return false;
    return /\.(?:mp4|webm|mov|m4v|ogv)(?:$|[?#])/i.test(url);
  }

  function isVideoFile(file) {
    if (!file) return false;
    const type = String(file.type || "").toLowerCase();
    if (type.startsWith("video/")) return true;
    return /\.(?:mp4|webm|mov|m4v|ogv)$/i.test(String(file.name || ""));
  }

  function isOwnerSession(session) {
    return !!session?.user && session.user.id === OWNER_UID;
  }

  function showLogin() {
    login.classList.add("open");
  }

  function closeMenu() {
    const preview = menu.querySelector("#esp-cover-preview");
    if (preview?.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
    menu.classList.remove("open");
    menu.innerHTML = "";
  }

  function showMenu(html) {
    menu.innerHTML = html;
    menu.classList.add("open");
  }

  async function checkOwner() {
    // Récupère d'abord la session locale : getUser() seul peut renvoyer
    // "Auth session missing" lorsque le navigateur n'a plus de session.
    const { data: sessionData, error: sessionError } = await db.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData?.session) {
      owner = false;
      document.documentElement.removeAttribute("data-esp-owner");
      admin.classList.remove("open");
      toolbar.style.display = "none";
      editing = false;
      document.body.classList.remove("esp-editing");
      editControls.style.display = "none";
      return false;
    }

    const { data, error } = await db.auth.getUser();
    if (error) {
      if (/auth session missing|session missing/i.test(error.message || "")) {
        await db.auth.signOut({ scope: "local" }).catch(() => {});
        owner = false;
        document.documentElement.removeAttribute("data-esp-owner");
        admin.classList.remove("open");
        toolbar.style.display = "none";
        editing = false;
        document.body.classList.remove("esp-editing");
        editControls.style.display = "none";
        return false;
      }
      throw error;
    }

    owner = data?.user?.id === OWNER_UID;
    if (owner) owner = await verifyThisDevice();
    if (owner) document.documentElement.setAttribute("data-esp-owner", "true");
    else document.documentElement.removeAttribute("data-esp-owner");
    if (!owner) {
      admin.classList.remove("open");
      toolbar.style.display = "none";
      editing = false;
      document.body.classList.remove("esp-editing");
      editControls.style.display = "none";
    }
    return owner;
  }

  async function loadSettings() {
    const { data, error } = await db
      .from("site_settings")
      .select("id,content,updated_at")
      .eq("id", "public")
      .maybeSingle();

    if (error) throw error;
    settingsRow = data || null;
    settings = settingsRow?.content?.visual || {
      texts: {}, styles: {}, links: {}
    };

    settings.texts ||= {};
    settings.styles ||= {};
    settings.links ||= {};
    settings.images ||= {};
    settings.logos ||= {};
    settings.undoStack ||= [];

    window.ESP_CHRISTMAS_DRAW_MUSIC_URL = settings.christmasDrawMusicUrl || "";
    window.ESP_CHRISTMAS_DRAW_VOLUME = settings.christmasDrawMusicVolume ?? settings.christmasMusic?.volume ?? 0.12;
    const drawAudioStatus = $("#esp-christmas-draw-audio-status");
    if (drawAudioStatus) drawAudioStatus.textContent = settings.christmasDrawMusicUrl ? "Un MP3 est déjà enregistré pour le giveaway ✓" : "Aucun MP3 ajouté pour le moment.";
    applySettings();
    applyPaymentArtworkSettings();
  }

  async function saveSettings(silent = false) {
    if (!owner) throw new Error("Accès propriétaire requis.");

    const content = {
      ...(settingsRow?.content || {}),
      visual: settings
    };

    // UPSERT évite l'erreur duplicate key si la ligne "public" existe déjà
    // mais que l'éditeur n'avait pas encore chargé sa référence.
    const { data, error } = await db
      .from("site_settings")
      .upsert({ id: "public", content, updated_at: new Date().toISOString() }, { onConflict: "id" })
      .select("id,content,updated_at")
      .single();

    if (error) throw error;
    settingsRow = data;

    if (!silent) message("Modifications enregistrées.");
  }

  function elementKey(element) {
    if (element.id) return `id:${element.id}`;

    const parts = [];
    let node = element;

    while (node && node !== document.body && parts.length < 8) {
      let part = node.tagName.toLowerCase();
      const classes = [...node.classList]
        .filter(name => !name.startsWith("esp-"))
        .slice(0, 2);

      if (classes.length) part += "." + classes.join(".");

      const parent = node.parentElement;
      if (parent) {
        const siblings = [...parent.children]
          .filter(child => child.tagName === node.tagName);

        if (siblings.length > 1) {
          part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
        }
      }

      parts.unshift(part);
      node = parent;
    }

    return parts.join(">");
  }

  function prepareEditableElements() {
    document.querySelectorAll(
      "h1,h2,h3,p,a,button,summary,.brand-name,.brand-mark,.brand img"
    ).forEach(element => {
      if (element.closest("#esp-admin,#esp-login,#esp-menu,.esp-toolbar,#esp-edit-controls")) return;
      element.dataset.espEditable = "true";
      element.dataset.espKey ||= elementKey(element);
    });
  }

  function findElement(key) {
    return [...document.querySelectorAll("[data-esp-key]")]
      .find(element => element.dataset.espKey === key);
  }

  function replaceTextSafely(element, value) {
    const textNodes = [];
    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT
    );

    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.trim()) {
        textNodes.push(walker.currentNode);
      }
    }

    if (textNodes.length) {
      textNodes[0].nodeValue = value;
      textNodes.slice(1).forEach(node => node.remove());
    } else {
      element.append(document.createTextNode(value));
    }
  }

  function applyPaymentArtworkSettings() {
    const slot = $(".esp-home-art");
    if (!slot) return;
    const saved = settings.images?.["hero-art-media"] || ((settings.images?.["hero-art-media"]?.url || settings.images?.["payment-art"]) ? {url:settings.images["payment-art"],type:"image"} : null);
    slot.replaceChildren();
    slot.classList.toggle("has-custom-media", !!saved?.url);
    if (saved?.url) {
      if (saved.type === "video") {
        const video = document.createElement("video");
        video.src = saved.url; video.autoplay = true; video.muted = true; video.loop = true; video.playsInline = true;
        slot.append(video);
      } else {
        const image = document.createElement("img");
        image.src = saved.url; image.alt = "European Satfeed Premium artwork";
        slot.append(image);
      }
    } else {
      const placeholder = document.createElement("span");
      placeholder.className = "esp-home-art-placeholder";
      placeholder.textContent = "PREMIUM VISUAL";
      slot.append(placeholder);
    }
    if (owner && editing) {
      const edit = document.createElement("button");
      edit.type = "button"; edit.className = "esp-payment-art-edit";
      edit.textContent = saved?.url ? "MODIFIER LE VISUEL" : "+ AJOUTER UN VISUEL";
      edit.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); openPaymentArtworkEditor(); });
      slot.append(edit);
    }
  }

  function openPaymentArtworkEditor() {
    const savedMedia = settings.images?.["hero-art-media"] || null;
    const current = savedMedia?.url || settings.images?.["payment-art"] || "";
    showMenu(`
      <h3>VISUEL PRINCIPAL AU-DESSUS DU PRIX</h3>
      <p class="esp-help">L’image conserve automatiquement ses proportions : portrait, paysage ou carré. Elle ne sera pas étirée.</p>
      ${current ? (savedMedia?.type === "video" ? '<video src="' + escapeHTML(current) + '" controls muted playsinline style="display:block;width:100%;max-height:240px;margin:8px 0 14px"></video>' : '<img src="' + escapeHTML(current) + '" alt="" style="display:block;width:100%;height:auto;max-height:240px;object-fit:contain;margin:8px 0 14px;border:1px solid #39465a;border-radius:6px">') : '<div class="esp-media-preview is-empty">Aucun visuel ajouté.</div>'}
      <label>Importer une image ou une vidéo depuis ton appareil</label>
      <input type="file" id="esp-payment-art-file" accept="image/*,video/mp4,video/webm,video/quicktime,.mov">
      <div id="esp-payment-art-preview" class="esp-media-preview is-empty">Aperçu de l’image · image conseillée : 1080 × 1440 px · vidéo MP4, WebM ou MOV (50 Mo max)</div>
      <button class="esp-btn primary" id="esp-payment-art-save">ENREGISTRER LE VISUEL</button>
      ${current ? '<button class="esp-btn danger" id="esp-payment-art-remove">SUPPRIMER LE VISUEL</button>' : ''}
      <button class="esp-btn" id="esp-payment-art-cancel">ANNULER</button>
    `);
    $("#esp-payment-art-cancel").onclick = closeMenu;
    $("#esp-payment-art-file").addEventListener("change", () => {
      const file = $("#esp-payment-art-file").files?.[0];
      const preview = $("#esp-payment-art-preview");
      if (!file) { preview.textContent = "Aperçu du média · image 1080 × 1440 px ou vidéo"; preview.classList.add("is-empty"); return; }
      if (!file.type.startsWith("image/") && !isVideoFile(file)) { preview.textContent = "Choisis une image ou une vidéo MP4, WebM ou MOV."; preview.classList.add("is-empty"); return; }
      const url = URL.createObjectURL(file);
      if (file.type.startsWith("image/")) {
        const image = new Image();
        image.onload = () => { preview.classList.remove("is-empty"); preview.innerHTML = '<img src="' + url + '" alt="Aperçu du visuel"><span class="esp-help">' + image.naturalWidth + ' × ' + image.naturalHeight + ' px · ' + (file.size / 1024 / 1024).toFixed(2) + ' Mo</span>'; };
        image.onerror = () => { URL.revokeObjectURL(url); preview.textContent = "Impossible de lire cette image."; };
        image.src = url;
      } else {
        preview.classList.remove("is-empty");
        preview.innerHTML = '<video src="' + url + '" controls muted playsinline style="max-width:100%;max-height:165px"></video><span class="esp-help">' + (file.size / 1024 / 1024).toFixed(2) + ' Mo · vidéo</span>';
      }
    });
    $("#esp-payment-art-save").onclick = async () => {
      const file = $("#esp-payment-art-file").files?.[0];
      if (!file) { message("Choisis une image."); return; }
      const button = $("#esp-payment-art-save");
      button.disabled = true;
      button.textContent = "ENVOI…";
      try {
        await recordUndo("Modifier le visuel principal au-dessus du prix");
        const url = await uploadMedia(file);
        settings.images ||= {};
        settings.images["hero-art-media"] = {url, type:file.type.startsWith("image/") ? "image" : "video"};
        delete settings.images["payment-art"];
        await saveSettings(true);
        applyPaymentArtworkSettings();
        closeMenu();
        message("Image ajoutée et enregistrée.");
      } catch (error) {
        message("Impossible d’enregistrer l’image : " + error.message);
        button.disabled = false;
        button.textContent = "ENREGISTRER L’IMAGE";
      }
    };
    $("#esp-payment-art-remove")?.addEventListener("click", async () => {
      try {
        await recordUndo("Supprimer le visuel principal au-dessus du prix");
        delete settings.images["payment-art"];
        delete settings.images["hero-art-media"];
        await saveSettings(true);
        applyPaymentArtworkSettings();
        closeMenu();
        message("Image supprimée.");
      } catch (error) { message("Suppression impossible : " + error.message); }
    });
  }

  function applySettings() {
    prepareEditableElements();

    Object.entries(settings.texts || {}).forEach(([key, value]) => {
      const element = findElement(key);
      if (element) replaceTextSafely(element, value);
    });

    Object.entries(settings.styles || {}).forEach(([key, saved]) => {
      const element = findElement(key);
      if (!element || !saved) return;

      if (saved.color) element.style.color = saved.color;
      if (saved.backgroundColor) element.style.backgroundColor = saved.backgroundColor;
      if (saved.fontSize) element.style.fontSize = saved.fontSize;
      if (saved.fontFamily) element.style.fontFamily = saved.fontFamily;
      if (saved.fontWeight) element.style.fontWeight = saved.fontWeight;
      if (saved.letterSpacing) element.style.letterSpacing = saved.letterSpacing;
      if (saved.opacity) element.style.opacity = saved.opacity;
      if (saved.boxShadow) element.style.boxShadow = saved.boxShadow;
      if (saved.transform) element.style.transform = saved.transform;
      if (saved.width) element.style.width = saved.width;
      if (saved.padding) element.style.padding = saved.padding;
      if (saved.borderRadius) element.style.borderRadius = saved.borderRadius;
      if (saved.display) element.style.display = saved.display;

      if (saved.backgroundImage) {
        element.style.backgroundImage = saved.backgroundImage;
        element.style.backgroundSize = "cover";
        element.style.backgroundPosition = "center";
      }
    });

    Object.entries(settings.links || {}).forEach(([key, url]) => {
      const element = findElement(key);
      if (element?.tagName === "A") element.href = url;
    });
    Object.entries(settings.images || {}).forEach(([key, url]) => {
      const element = findElement(key);
      if (element?.tagName === "IMG") element.src = url;
    });
    Object.entries(settings.logos || {}).forEach(([key, url]) => {
      const element = findElement(key);
      if (element) {
        const logoImage = document.createElement("img");
        logoImage.src = url;
        logoImage.alt = "European Satfeed Premium";
        logoImage.className = "esp-custom-logo";
        logoImage.style.cssText = "display:block;width:auto;max-width:110px;max-height:54px;object-fit:contain";
        element.replaceChildren(logoImage);
        if (element.matches(".brand-mark")) {
          const favicon = document.querySelector('link[rel="icon"]');
          const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
          if (favicon) favicon.href = url;
          if (appleIcon) appleIcon.href = url;
        }
      }
    });
    const mainBrandMark = document.querySelector(".header .brand-mark");
    if (mainBrandMark && settings.logoUrl && !Object.keys(settings.logos || {}).some(key => findElement(key) === mainBrandMark)) {
      const mainLogo = document.createElement("img");
      mainLogo.src = settings.logoUrl;
      mainLogo.alt = "European Satfeed Premium";
      mainLogo.className = "esp-custom-logo";
      mainLogo.style.cssText = "display:block;width:58px;height:58px;max-width:58px;max-height:58px;object-fit:contain";
      mainBrandMark.replaceChildren(mainLogo);
      const favicon = document.querySelector('link[rel="icon"]');
      const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
      if (favicon) favicon.href = settings.logoUrl;
      if (appleIcon) appleIcon.href = settings.logoUrl;
    }
    applyHeroStampSettings();
    applyPremiumStampSettings();
    applyPaymentArtworkSettings();
    if (settings.global?.mainColor) document.documentElement.style.setProperty("--yellow", settings.global.mainColor);
    if (settings.global?.backgroundColor) {
      document.documentElement.style.setProperty("--bg", settings.global.backgroundColor);
      document.body.style.backgroundColor = settings.global.backgroundColor;
    }
    if (settings.global?.backgroundImage) {
      document.body.style.backgroundImage = settings.global.backgroundImage;
      document.body.style.backgroundSize = settings.global.backgroundSize || "cover";
      document.body.style.backgroundPosition = settings.global.backgroundPosition || "center";
      document.body.style.backgroundAttachment = "fixed";
    }
  }

  function cloneEditorState() {
    return JSON.parse(JSON.stringify({
      texts: settings.texts || {},
      styles: settings.styles || {},
      links: settings.links || {},
      images: settings.images || {},
      logos: settings.logos || {},
      heroStamp: settings.heroStamp || {},
      premiumStamp: settings.premiumStamp || {},
      deletedGithubCovers: settings.deletedGithubCovers || [],
      global: settings.global || {}
    }));
  }

  async function recordUndo(label, meta = null) {
    if (!owner) throw new Error("Accès propriétaire requis.");
    settings.undoStack ||= [];
    settings.undoStack.push({ label, snapshot: cloneEditorState(), meta });
    settings.undoStack = settings.undoStack.slice(-100);
    await saveSettings(true);
  }

  async function undoLastChange() {
    if (!owner) return;
    const entry = settings.undoStack?.pop();
    if (!entry) {
      message("Aucune modification à annuler pour le moment.");
      return;
    }
    if (entry.meta?.kind === "catalogue") {
      try {
        const meta = entry.meta;
        if (meta.action === "restoreMany" && Array.isArray(meta.rows)) {
          for (const row of meta.rows) {
            const { error } = await db.from("catalogue").upsert(row);
            if (error) throw error;
          }
        } else if (meta.action === "restore" && meta.row) {
          if (Array.isArray(meta.removeIds) && meta.removeIds.length) {
            const { error: tombstoneError } = await db.from("catalogue").delete().in("id", meta.removeIds);
            if (tombstoneError) throw tombstoneError;
          }
          const { error } = await db.from("catalogue").upsert(meta.row);
          if (error) throw error;
        } else if (meta.action === "deleteIds" && Array.isArray(meta.ids) && meta.ids.length) {
          const { error } = await db.from("catalogue").delete().in("id", meta.ids);
          if (error) throw error;
        }
        const snapshot = entry.snapshot || {};
        settings.texts = snapshot.texts || {};
        settings.styles = snapshot.styles || {};
        settings.links = snapshot.links || {};
        settings.images = snapshot.images || {};
        settings.logos = snapshot.logos || {};
        settings.heroStamp = snapshot.heroStamp || {};
        settings.premiumStamp = snapshot.premiumStamp || {};
        settings.deletedGithubCovers = snapshot.deletedGithubCovers || [];
        settings.global = snapshot.global || {};
        await saveSettings(true);
        applySettings();
        await refreshAdminAndPublic();
        message("Dernière action sur le catalogue annulée.");
        return;
      } catch (error) {
        settings.undoStack.push(entry);
        message("Impossible d'annuler cette action du catalogue : " + error.message);
        return;
      }
    }
    const snapshot = entry.snapshot || {};
    settings.texts = snapshot.texts || {};
    settings.styles = snapshot.styles || {};
    settings.links = snapshot.links || {};
    settings.images = snapshot.images || {};
    settings.logos = snapshot.logos || {};
    settings.heroStamp = snapshot.heroStamp || {};
    settings.premiumStamp = snapshot.premiumStamp || {};
    settings.deletedGithubCovers = snapshot.deletedGithubCovers || [];
    settings.global = snapshot.global || {};
    try {
      await saveSettings(true);
      applySettings();
      await window.ESP_CATALOGUE?.refresh?.();
      message("Dernière modification annulée : " + (entry.label || "modification") + ".");
    } catch (error) {
      settings.undoStack.push(entry);
      message("Impossible d'annuler : " + error.message);
    }
  }

  async function loadCatalogueAdmin() {
    const { data, error } = await db
      .from("catalogue")
      .select("*")
      .order("position", { ascending: true });

    if (error) throw error;

    allItems = data || [];
    renderAdminCatalogue();
    renderHidden();
  }

  function renderAdminCatalogue() {
    const container = $("#esp-catalogue-list");
    if (!container) return;

    const search = ($("#esp-search")?.value || "").toLowerCase();
    const filter = $("#esp-filter")?.value || "all";

    const filtered = allItems.filter(item => {
      const description = getText(item.description, "fr");
      if (description.startsWith("__GITHUB_SOURCE_HIDDEN__|")) return false;
      const title = getText(item.title).toLowerCase();
      const category = String(item.category || "").toLowerCase();

      return (filter === "all" || category === filter) &&
        title.includes(search);
    });

    container.replaceChildren();

    if (!filtered.length) {
      container.textContent = "Aucune cover trouvée.";
      return;
    }

    filtered.forEach(item => {
      const row = document.createElement("div");
      row.className = "esp-list-item";

      let preview;
      if (isVideoUrl(item.image_url)) {
        preview = document.createElement("video");
        preview.src = item.image_url || "";
        preview.muted = true;
        preview.loop = true;
        preview.autoplay = true;
        preview.playsInline = true;
        preview.preload = "metadata";
      } else {
        preview = document.createElement("img");
        preview.src = item.image_url || "";
        preview.alt = getText(item.title);
      }

      const details = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = getText(item.title) || "Sans titre";

      const meta = document.createElement("div");
      meta.className = "esp-muted";
      meta.textContent =
        `${item.category || "Non classé"} · ${item.published ? "Publiée" : "Masquée"}`;

      details.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "esp-actions";

      const edit = makeButton("REMPLACER / MODIFIER", () => openCoverEditor(item));
      const rename = makeButton("RENOMMER", () => renameCatalogueItem(item));
      const category = document.createElement("select");
      category.className = "esp-btn";
      category.setAttribute("aria-label", "Changer la catégorie");
      category.innerHTML = categorySelect(item.category || "unclassified");
      category.value = item.category || "unclassified";
      category.addEventListener("change", () => {
        updateCatalogueItem(item, { category: category.value }, "Changer la catégorie");
      });
      const up = makeButton("↑", () => moveCatalogueItem(item, -1));
      const down = makeButton("↓", () => moveCatalogueItem(item, 1));
      up.title = "Déplacer vers le haut";
      down.title = "Déplacer vers le bas";
      const hide = makeButton(
        item.published ? "MASQUER" : "PUBLIER",
        () => togglePublished(item)
      );
      const remove = makeButton("SUPPRIMER LA COVER", () => deleteCover(item), "danger");

      actions.append(edit, rename, category, up, down, hide, remove);
      row.append(preview, details, actions);
      container.append(row);
    });
  }

  async function updateCatalogueItem(item, changes, label) {
    if (!item || item.source === "github") {
      message("Cette cover d'archive doit être modifiée depuis son éditeur.");
      return;
    }
    try {
      await recordUndo(label, { kind:"catalogue", action:"restore", row:item });
      const { error } = await db.from("catalogue").update(changes).eq("id", item.id);
      if (error) throw error;
      await refreshAdminAndPublic();
    } catch (error) {
      message("Modification impossible : " + error.message);
    }
  }

  async function renameCatalogueItem(item) {
    const current = getText(item.title, "en") || getText(item.title, "fr");
    const next = prompt("Nouveau nom de la cover :", current);
    if (next === null || !next.trim() || next.trim() === current) return;
    const value = next.trim();
    const title = { ...(item.title && typeof item.title === "object" ? item.title : {}), fr:value, en:value };
    await updateCatalogueItem(item, { title }, "Renommer une cover");
  }

  async function moveCatalogueItem(item, direction) {
    const ordered = [...allItems]
      .filter(entry => !getText(entry.description, "fr").startsWith("__GITHUB_SOURCE_HIDDEN__|"))
      .sort((a,b) => Number(a.position || 0) - Number(b.position || 0));
    const index = ordered.findIndex(entry => String(entry.id) === String(item.id));
    const other = ordered[index + direction];
    if (!other || item.source === "github" || other.source === "github") return;
    try {
      await recordUndo("Déplacer une cover", {
        kind:"catalogue", action:"restoreMany", rows:[item, other]
      });
      const firstPosition = Number(item.position || 0);
      const secondPosition = Number(other.position || 0);
      const first = await db.from("catalogue").update({ position: secondPosition }).eq("id", item.id);
      if (first.error) throw first.error;
      const second = await db.from("catalogue").update({ position: firstPosition }).eq("id", other.id);
      if (second.error) throw second.error;
      await refreshAdminAndPublic();
    } catch (error) {
      message("Déplacement impossible : " + error.message);
    }
  }

  function makeButton(label, callback, type = "") {
    const button = document.createElement("button");
    button.className = `esp-btn ${type}`;
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", callback);
    return button;
  }

  function renderHidden() {
    const container = $("#esp-hidden-list");
    if (!container) return;

    container.replaceChildren();

    const hidden = allItems.filter(item => item.published === false && !getText(item.description, "fr").startsWith("__GITHUB_SOURCE_HIDDEN__|"));

    if (!hidden.length) {
      container.textContent = "Aucune cover masquée.";
      return;
    }

    hidden.forEach(item => {
      const row = document.createElement("div");
      row.className = "esp-list-item";

      let preview;
      if (isVideoUrl(item.image_url)) {
        preview = document.createElement("video");
        preview.src = item.image_url || "";
        preview.muted = true;
        preview.loop = true;
        preview.autoplay = true;
        preview.playsInline = true;
        preview.preload = "metadata";
      } else {
        preview = document.createElement("img");
        preview.src = item.image_url || "";
      }

      const title = document.createElement("strong");
      title.textContent = getText(item.title) || "Sans titre";

      const publish = makeButton("REPUBLIER", () => togglePublished(item));
      row.append(preview, title, publish);
      container.append(row);
    });
  }

  function categorySelect(selected) {
    return categories.map(([id, label]) =>
      `<option value="${id}" ${id === selected ? "selected" : ""}>${label}</option>`
    ).join("");
  }

  function newCatalogueId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, char => {
      const random = Math.random() * 16 | 0;
      return (char === "x" ? random : (random & 3 | 8)).toString(16);
    });
  }


  async function translateCoverText(text, fromLanguage) {
    const clean = String(text || "").trim();
    if (!clean) return "";
    const source = fromLanguage === "en" ? "en" : "fr";
    const target = source === "fr" ? "en" : "fr";
    const chunks = [];
    let remaining = clean;
    while (remaining.length > 0) {
      let cut = Math.min(350, remaining.length);
      if (cut < remaining.length) {
        const lastSpace = remaining.lastIndexOf(" ", cut);
        if (lastSpace > 100) cut = lastSpace;
      }
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
    }

    const translated = [];
    for (const chunk of chunks) {
      const params = new URLSearchParams({
        q: chunk,
        langpair: source + "|" + target
      });
      const response = await fetch("https://api.mymemory.translated.net/get?" + params.toString());
      if (!response.ok) throw new Error("Le service de traduction est indisponible (" + response.status + ").");
      const data = await response.json();
      if (Number(data.responseStatus) !== 200 || !data.responseData?.translatedText) {
        throw new Error(data.responseDetails || "La traduction automatique n'a pas abouti.");
      }
      const decoded = document.createElement("textarea");
      decoded.innerHTML = data.responseData.translatedText;
      translated.push(decoded.value);
    }
    return translated.join(" ");
  }

  function openCoverEditor(item = null, options = {}) {
    editingItemId = item?.id ?? null;
    const forceCategory = options.forceCategory || "";
    const videoOnly = !!options.videoOnly;

    const currentLanguage = window.ESP_CATALOGUE?.getLanguage?.() || "fr";
    const titleValue = getText(item?.title, currentLanguage);
    const descriptionValue = getText(item?.description, currentLanguage);
    const languageName = currentLanguage === "en" ? "anglais" : "français";
    const existingUrl = item?.image_url || "";
    const existingVideo = isVideoUrl(existingUrl);

    showMenu(`
      <h3>${item ? "MODIFIER LE MÉDIA" : "AJOUTER AU CATALOGUE"}</h3>
      <p class="esp-muted">Le titre peut être détecté depuis l'image. Tu choisis ensuite la catégorie manuellement. La traduction française/anglaise est générée à l'enregistrement.</p>

      <label>${item ? "Remplacer le média" : "Image ou vidéo"}</label>
      <input type="file" id="esp-cover-file" accept="${videoOnly ? "video/mp4,video/webm,video/quicktime,video/x-m4v" : "image/*,video/mp4,video/webm,video/quicktime,video/x-m4v"}" ${item || videoOnly ? "" : "multiple"}>
      <p class="esp-help">Les vidéos sont réservées à la catégorie EDITS. Formats conseillés : MP4, WebM ou MOV · maximum 50 Mo sur le stockage actuel. Pour plusieurs fichiers, sélectionne uniquement des images.</p>
      ${item ? "" : '<p id="esp-cover-file-count" class="esp-muted">Tu peux sélectionner plusieurs images : une cover sera créée pour chaque fichier.</p>'}
      <div id="esp-cover-preview" class="esp-media-preview" aria-live="polite"></div>

      <label>Titre (LANG)</label>
      <div class="esp-title-row"><input id="esp-cover-title" value="${escapeHTML(titleValue)}"></div>

      <label>Description (LANG)</label>
      <textarea id="esp-cover-description" rows="3">${escapeHTML(descriptionValue)}</textarea>

      <label>Catégorie</label>
      <select id="esp-cover-category" ${forceCategory ? "disabled" : ""}>
        ${categorySelect(forceCategory || item?.category || "edits")}
      </select>

      <label>Position dans le catalogue</label>
      <input type="number" min="0" id="esp-cover-position"
        value="${Number(item?.position ?? allItems.length)}">

      <p id="esp-cover-translation-status" class="esp-muted" aria-live="polite"></p>
      <button class="esp-btn primary" id="esp-cover-save">ENREGISTRER</button>
      ${item ? '<button class="esp-btn" id="esp-cover-duplicate">DUPLIQUER</button><button class="esp-btn" id="esp-cover-hide">' + (item.published === false ? 'REPUBLIER' : 'MASQUER') + '</button><button class="esp-btn danger" id="esp-cover-delete">SUPPRIMER</button>' : ''}
      <button class="esp-btn" id="esp-cover-cancel">ANNULER</button>
    `);

    $("#esp-cover-cancel").onclick = closeMenu;
    const coverFileInput = $("#esp-cover-file");
    const preview = $("#esp-cover-preview");
    let previewObjectUrl = null;

    const renderMediaPreview = () => {
      if (!preview) return;
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
        delete preview.dataset.objectUrl;
      }
      preview.replaceChildren();
      const selected = coverFileInput?.files?.[0] || null;
      const url = selected ? (previewObjectUrl = URL.createObjectURL(selected)) : existingUrl;
      if (previewObjectUrl) preview.dataset.objectUrl = previewObjectUrl;
      const video = selected ? isVideoFile(selected) : existingVideo;
      if (!url) {
        preview.textContent = "Aucun média sélectionné.";
        preview.classList.add("is-empty");
        return;
      }
      preview.classList.remove("is-empty");
      if (video) {
        const player = document.createElement("video");
        player.src = url;
        player.controls = true;
        player.playsInline = true;
        player.preload = "metadata";
        preview.append(player);
      } else {
        const image = document.createElement("img");
        image.src = url;
        image.alt = "Aperçu du média";
        preview.append(image);
      }
    };
    renderMediaPreview();

    if (!item && coverFileInput) {
      coverFileInput.addEventListener("change", () => {
        const selected = Array.from(coverFileInput.files || []);
        const counter = $("#esp-cover-file-count");
        if (counter) {
          const videos = selected.filter(isVideoFile).length;
          counter.textContent = selected.length
            ? selected.length + " fichier(s) sélectionné(s)" + (videos ? " · " + videos + " vidéo(s)" : "") + ". Une seule vidéo à la fois."
            : "Tu peux sélectionner plusieurs images : une cover sera créée pour chaque fichier.";
        }
        renderMediaPreview();
      });
    } else if (coverFileInput) {
      coverFileInput.addEventListener("change", renderMediaPreview);
    }

    const ocrButton = $("#esp-cover-ocr");
    const ocrStatus = $("#esp-cover-ocr-status");
    const runOcr = async () => {
      const selected = coverFileInput?.files?.[0];
      const source = selected && selected.type.startsWith("image/") ? selected : (!existingVideo ? existingUrl : "");
      if (!source) {
        if (ocrStatus) ocrStatus.textContent = "Sélectionne une image.";
        return;
      }
      if (ocrButton) ocrButton.disabled = true;
      const detected = await detectCoverTitleFromImage(selected, ocrStatus);
      if (detected && $("#esp-cover-title")) $("#esp-cover-title").value = detected;
      if (ocrButton) ocrButton.disabled = false;
    };
    ocrButton?.addEventListener("click", runOcr);
    if (!item && coverFileInput) {
      coverFileInput.addEventListener("change", async () => {
        const selected = coverFileInput.files?.[0];
        if (selected && selected.type.startsWith("image/")) await runOcr();
      });
    }

    if (item) {
      $("#esp-cover-hide").onclick = async () => { await togglePublished(item); closeMenu(); };
      $("#esp-cover-delete").onclick = async () => { closeMenu(); await deleteCover(item); };
      const duplicateButton = $("#esp-cover-duplicate");
      if (duplicateButton) duplicateButton.onclick = async () => { await duplicateCover(item); };
    }

    $("#esp-cover-save").onclick = async () => {
      const button = $("#esp-cover-save");
      const selectedFiles = Array.from($("#esp-cover-file").files || []);
      const file = selectedFiles[0];
      const titleValue = $("#esp-cover-title").value.trim();
      const descriptionValue = $("#esp-cover-description").value.trim();
      const category = forceCategory || $("#esp-cover-category").value;
      const status = $("#esp-cover-translation-status");

      if (selectedFiles.length > 1 && !item) {
        if (selectedFiles.some(isVideoFile)) {
          message("Pour ajouter une vidéo, sélectionne un seul fichier à la fois. L'import multiple accepte les images.");
          return;
        }
        if (selectedFiles.length > 100) {
          message("Maximum 100 images par ajout. Tu peux faire plusieurs lots.");
          return;
        }
        const validFiles = selectedFiles.filter(image =>
          image.type.startsWith("image/") && image.size <= 12 * 1024 * 1024
        );
        if (!validFiles.length) {
          message("Aucune image valide. Chaque fichier doit être une image de 12 Mo maximum.");
          return;
        }

        button.disabled = true;
        button.textContent = "IMPORT EN COURS…";
        status.textContent = "Préparation de " + validFiles.length + " cover(s)…";
        const createdIds = [];
        const failures = [];
        let position = Math.max(0, Number($("#esp-cover-position").value || allItems.length));
        let imported = 0;

        try {
          const translatedDescription = await translateCoverText(descriptionValue, currentLanguage);
          const description = currentLanguage === "fr"
            ? { fr: descriptionValue, en: translatedDescription }
            : { fr: translatedDescription, en: descriptionValue };

          for (let index = 0; index < validFiles.length; index++) {
            const imageFile = validFiles[index];
            try {
              const imageUrl = await uploadImage(imageFile);
              const generatedTitle = bulkTitleFromFilename(imageFile.name);
              const row = {
                id: newCatalogueId(),
                title: { fr: generatedTitle, en: generatedTitle },
                description,
                category,
                image_url: imageUrl,
                position: position++,
                published: true
              };
              const { data, error } = await db.from("catalogue")
                .insert(row).select("id").single();
              if (error) throw error;
              createdIds.push(data.id);
              imported++;
            } catch (error) {
              failures.push(imageFile.name + " : " + (error.message || "Erreur inconnue"));
            }
            status.textContent = "Import : " + (index + 1) + "/" + validFiles.length
              + " · Réussies : " + imported + " · Erreurs : " + failures.length;
          }

          if (createdIds.length) {
            await recordUndo("Ajouter " + createdIds.length + " covers", {
              kind: "catalogue", action: "deleteIds", ids: createdIds
            });
            await refreshAdminAndPublic(true);
            closeMenu();
            message(imported + " cover(s) ajoutée(s)." +
              (failures.length ? " " + failures.length + " fichier(s) en échec." : ""));
            if (failures.length) console.warn("Échecs d'ajout des covers :", failures);
          } else {
            status.textContent = "Aucune cover importée. Vérifie les fichiers et réessaie.";
            message("Aucune cover n'a pu être ajoutée.");
            button.disabled = false;
            button.textContent = "RÉESSAYER";
          }
        } catch (error) {
          status.textContent = "Import interrompu : " + (error.message || "Erreur inconnue");
          message("L'ajout multiple a échoué : " + error.message);
          button.disabled = false;
          button.textContent = "RÉESSAYER";
        }
        return;
      }

      if (!titleValue) {
        message("Ajoute un titre.");
        return;
      }
      if (videoOnly && (!file || !isVideoFile(file))) {
        message("Sélectionne une vidéo.");
        return;
      }

      const existingIsVideo = isVideoUrl(item?.image_url);
      if ((file && isVideoFile(file) || !file && existingIsVideo) && category !== "edits") {
        message("Les vidéos sont autorisées uniquement dans la catégorie EDITS.");
        return;
      }
      if (file && isVideoFile(file) && file.size > 50 * 1024 * 1024) {
        message("Vidéo trop lourde : maximum 50 Mo.");
        return;
      }

      button.disabled = true;
      button.textContent = "ENREGISTREMENT…";
      status.textContent = "Préparation du média et des traductions…";

      try {
        const translatedTitle = await translateCoverText(titleValue, currentLanguage);
        const translatedDescription = await translateCoverText(descriptionValue, currentLanguage);

        const title = currentLanguage === "fr"
          ? { fr: titleValue, en: translatedTitle }
          : { fr: translatedTitle, en: titleValue };
        const description = currentLanguage === "fr"
          ? { fr: descriptionValue, en: translatedDescription }
          : { fr: translatedDescription, en: descriptionValue };

        let imageUrl = item?.image_url || "";
        if (file) imageUrl = await uploadMedia(file);
        if (!imageUrl) throw new Error("Sélectionne une image ou une vidéo.");

        const changes = {
          title,
          description,
          category,
          image_url: imageUrl,
          position: Math.max(0, Number($("#esp-cover-position").value || 0)),
          published: item?.published ?? true
        };

        let result;
        if (item && item.source !== "github") {
          await recordUndo("Modifier une cover", {
            kind: "catalogue", action: "restore", row: item
          });
          result = await db.from("catalogue").update(changes).eq("id", item.id);
        } else {
          result = await db.from("catalogue").insert({
            id: newCatalogueId(),
            ...changes
          }).select("id").single();
        }

        if (result.error) throw result.error;
        if (!item || item.source === "github") {
          await recordUndo(item ? "Modifier une cover GitHub" : "Ajouter une cover", {
            kind: "catalogue", action: "deleteIds", ids: [result.data.id]
          });
        }

        closeMenu();
        await refreshAdminAndPublic(true);
        message("Média enregistré. Les versions française et anglaise sont prêtes.");
      } catch (error) {
        button.disabled = false;
        button.textContent = "RÉESSAYER";
        status.textContent = error.message;
        message("Erreur : " + error.message);
      }
    };
  }

  async function uploadVideo(file) {
    const extension = (file.name.split(".").pop() || "mp4")
      .toLowerCase().replace(/[^a-z0-9]/g, "");
    const inferredType = ({
      mp4:"video/mp4", m4v:"video/x-m4v", webm:"video/webm", mov:"video/quicktime"
    })[extension] || "";
    const fileType = String(file.type || inferredType).toLowerCase();
    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];
    if (!allowedTypes.includes(fileType)) {
      throw new Error("Format vidéo non pris en charge. Utilise MP4, WebM ou MOV.");
    }
    if (file.size > 50 * 1024 * 1024) {
      throw new Error("Vidéo trop lourde : maximum 50 Mo. Compresse-la en MP4 si besoin.");
    }

    const path = `catalogue/videos/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error } = await db.storage.from(BUCKET).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: fileType
    });

    if (error) {
      const detail = String(error.message || error);
      if (/mime|type|size|limit|payload/i.test(detail)) {
        throw new Error(detail + " — Vérifie dans Storage > covers que les vidéos sont autorisées (video/mp4, video/webm, video/quicktime) et que la limite dépasse la taille du fichier.");
      }
      throw error;
    }

    return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async function uploadMedia(file) {
    if (file.type.startsWith("image/")) return uploadImage(file);
    if (isVideoFile(file)) return uploadVideo(file);
    throw new Error("Choisis une image ou une vidéo MP4, WebM ou MOV.");
  }

  async function uploadImage(file) {
    if (!file.type.startsWith("image/")) {
      throw new Error("Le fichier doit être une image.");
    }

    if (file.size > 12 * 1024 * 1024) {
      throw new Error("Image trop lourde : maximum 12 Mo.");
    }

    const extension = (file.name.split(".").pop() || "jpg")
      .toLowerCase().replace(/[^a-z0-9]/g, "");

    const unique = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now();
    const path = `catalogue/${Date.now()}-${unique}.${extension}`;

    const { error } = await db.storage.from(BUCKET).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

    if (error) throw error;

    return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  // OCR TITLE DETECTOR — reads the text printed on an uploaded cover.
  let ocrWorkerPromise = null;

  async function ensureOcrWorker() {
    if (window.Tesseract) {
      if (!ocrWorkerPromise) ocrWorkerPromise = window.Tesseract.createWorker("eng");
      return ocrWorkerPromise;
    }
    await new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-esp-tesseract="true"]');
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
      script.dataset.espTesseract = "true";
      script.onload = resolve;
      script.onerror = () => reject(new Error("OCR indisponible"));
      document.head.appendChild(script);
    });
    if (!window.Tesseract) throw new Error("OCR indisponible");
    if (!ocrWorkerPromise) ocrWorkerPromise = window.Tesseract.createWorker("eng");
    return ocrWorkerPromise;
  }

  function cleanOcrTitle(text, fallback) {
    const lines = String(text || "")
      .split(/\n+/)
      .map(line => line.replace(/[^\p{L}\p{N}.'’+&:/\- ]/gu, " ").replace(/\s+/g, " ").trim())
      .filter(line => /[A-Za-zÀ-ÿ]/.test(line) && line.length >= 4 && line.length <= 120);
    if (!lines.length) return fallback;
    const keywords = /\b(vs?|versus|comp|satfeed|folder|edit|ucl|league|fc|psg|barcelona|madrid|neymar|messi|mbappe|football)\b/i;
    lines.sort((a,b) => (b.length + (keywords.test(b) ? 45 : 0)) - (a.length + (keywords.test(a) ? 45 : 0)));
    return lines[0].replace(/^[-–—•|:]+|[-–—•|:]+$/g, "").trim() || fallback;
  }

  async function detectCoverTitleFromImage(file, statusElement) {
    const sourceIsImageFile = file && typeof file !== "string" && file.type?.startsWith("image/");
    const source = file || "";
    if (!source || (typeof source !== "string" && !sourceIsImageFile)) return "";
    try {
      if (statusElement) statusElement.textContent = "Détection automatique du titre sur la cover…";
      const worker = await ensureOcrWorker();
      const result = await worker.recognize(file);
      const fallback = typeof source === "string" ? "Nouvelle cover" : bulkTitleFromFilename(source.name);
      const title = cleanOcrTitle(result?.data?.text, fallback);
      if (statusElement) statusElement.textContent = title && title !== fallback
        ? "✓ Titre détecté automatiquement — tu peux le modifier."
        : "Titre non détecté clairement — titre basé sur le fichier.";
      return title;
    } catch (error) {
      console.warn("OCR cover title:", error);
      if (statusElement) statusElement.textContent = "OCR indisponible — titre basé sur le fichier.";
      return "";
    }
  }

  function bulkTitleFromFilename(filename) {
    return String(filename || "")
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "Nouvelle cover";
  }

  async function importBulkCovers() {
    const input = $("#esp-bulk-files");
    const button = $("#esp-bulk-upload");
    const progress = $("#esp-bulk-progress");
    const status = $("#esp-bulk-status");
    const selected = Array.from(input?.files || []);
    const category = $("#esp-bulk-category")?.value || "edits";

    if (!selected.length) {
      message("Sélectionne d'abord les images à importer.");
      return;
    }
    if (selected.length > 1000) {
      message("Sélectionne au maximum 1 000 images par import. Tu peux faire plusieurs lots.");
      return;
    }

    const valid = selected.filter(file => file.type.startsWith("image/") && file.size <= 12 * 1024 * 1024);
    const rejected = selected.length - valid.length;
    if (!valid.length) {
      message("Aucune image valide. Chaque fichier doit être une image de 12 Mo maximum.");
      return;
    }

    button.disabled = true;
    input.disabled = true;
    button.textContent = "IMPORT EN COURS…";
    progress.style.display = "block";
    progress.max = valid.length;
    progress.value = 0;
    status.textContent = "Préparation de " + valid.length + " image(s)…";

    let imported = 0;
    const failures = [];
    const createdIds = [];
    let nextPosition = allItems.length;

    try {
      for (let index = 0; index < valid.length; index++) {
        const file = valid[index];
        try {
          const imageUrl = await uploadImage(file);
          const title = bulkTitleFromFilename(file.name);
          const row = {
            id: newCatalogueId(),
            title: { fr: title, en: title },
            description: { fr: "", en: "" },
            category,
            image_url: imageUrl,
            position: nextPosition++,
            published: true
          };

          const { data, error } = await db.from("catalogue").insert(row).select("id").single();
          if (error) throw error;
          createdIds.push(data.id);
          imported++;
        } catch (error) {
          failures.push(file.name + " : " + (error.message || "Erreur inconnue"));
        }

        progress.value = index + 1;
        status.textContent = "Import : " + (index + 1) + "/" + valid.length +
          " · Réussies : " + imported + " · Erreurs : " + failures.length;
      }

      if (createdIds.length) {
        await recordUndo("Importer " + createdIds.length + " covers", {
          kind: "catalogue", action: "deleteIds", ids: createdIds
        });
      }
      await refreshAdminAndPublic(true);
      const skipped = rejected ? " · Refusées (format ou taille) : " + rejected : "";
      status.textContent = "Terminé : " + imported + "/" + valid.length +
        " cover(s) importée(s)" + skipped + (failures.length ? " · Échecs : " + failures.length : "");
      if (failures.length) {
        console.warn("Erreurs d'import des covers :", failures);
        message("Import terminé avec " + failures.length + " erreur(s). Les noms concernés sont visibles dans la console du navigateur (F12).");
      } else {
        message(imported + " cover(s) importée(s) avec succès.");
      }
      input.value = "";
      $("#esp-bulk-count").textContent = "Aucune image sélectionnée.";
    } catch (error) {
      status.textContent = "Import interrompu : " + (error.message || "Erreur inconnue");
      message("L'import a été interrompu : " + error.message);
    } finally {
      button.disabled = false;
      input.disabled = false;
      button.textContent = "IMPORTER LES COVERS SÉLECTIONNÉES";
    }
  }

  async function duplicateCover(item) {
    try {
      const copy = { id:newCatalogueId(), title:item.title, description:item.description, category:item.category, image_url:item.image_url, published:false, position:allItems.length };
      const { data, error } = await db.from("catalogue").insert(copy).select("id").single();
      if (error) throw error;
      await recordUndo("Dupliquer une cover", {
        kind: "catalogue", action: "deleteIds", ids: [data.id]
      });
      closeMenu();
      await refreshAdminAndPublic();
      message("Copie créée et masquée. Tu peux la modifier avant de la publier.");
    } catch (error) { message("Duplication impossible : " + error.message); }
  }

  async function togglePublished(item) {
    try {
      await recordUndo("Changer la visibilité d'une cover", {
        kind: "catalogue", action: "restore", row: item
      });
      const { error } = await db.from("catalogue")
        .update({ published: !item.published })
        .eq("id", item.id);

      if (error) throw error;

      await refreshAdminAndPublic();
    } catch (error) {
      message("Impossible de modifier la publication : " + error.message);
    }
  }

  async function deleteCover(item) {
    const title = getText(item.title) || "cette cover";
    if (!confirm("Retirer « " + title + " » du catalogue public ?\n\nLa carte disparaîtra du site. Le fichier image source sera conservé pour permettre un retour arrière.")) return;

    try {
      const githubSourceUrl = String(item.image_url || "").includes("raw.githubusercontent.com")
        ? item.image_url : (item.source === "github" ? item.image_url : "");
      let tombstoneId = null;
      if (githubSourceUrl) {
        const marker = {
          id: newCatalogueId(),
          title: { fr: "Archive source retirée", en: "Source archive removed" },
          description: {
            fr: "__GITHUB_SOURCE_HIDDEN__|" + String(item.id || githubSourceUrl),
            en: "__GITHUB_SOURCE_HIDDEN__|" + String(item.id || githubSourceUrl)
          },
          category: "clubs",
          image_url: githubSourceUrl,
          published: true,
          position: -1
        };
        const { data: markerData, error: markerError } = await db.from("catalogue").insert(marker).select("id").single();
        if (markerError) throw markerError;
        tombstoneId = markerData.id;
      }

      if (item.source === "github" || String(item.id).startsWith("github-")) {
        if (!tombstoneId) throw new Error("Impossible de créer le marqueur de retrait de cette cover GitHub.");
        await recordUndo("Retirer une cover GitHub du catalogue", {
          kind: "catalogue", action: "deleteIds", ids: [tombstoneId]
        });
        await refreshAdminAndPublic();
        message("Cover retirée du catalogue public. Le fichier original reste conservé ; Retour arrière la restaurera.");
        return;
      }

      const undoMeta = { kind: "catalogue", action: "restore", row: item };
      if (tombstoneId) undoMeta.removeIds = [tombstoneId];
      await recordUndo("Supprimer une cover", undoMeta);
      const { error } = await db.from("catalogue").delete().eq("id", item.id);
      if (error) throw error;
      await refreshAdminAndPublic();
      message("Cover retirée du catalogue public. Le fichier image source est conservé pour permettre une restauration.");
    } catch (error) {
      message("Suppression impossible : " + error.message);
    }
  }

  async function refreshAdminAndPublic() {
    await loadCatalogueAdmin();
    await window.ESP_CATALOGUE?.refresh?.();
  }

  function openTextEditor(element) {
    const key = element.dataset.espKey;
    const oldText = element.innerText || element.textContent || "";
    const isLink = element.tagName === "A";

    showMenu(`
      <h3>MODIFIER L'ÉLÉMENT</h3>
      <label>Texte affiché</label>
      <textarea id="esp-text-value">${escapeHTML(oldText)}</textarea>
      ${isLink ? `
        <label>Adresse du lien</label>
        <input id="esp-link-value" value="${escapeHTML(element.href)}">
      ` : ""}
      <label>Couleur du texte</label>
      <input type="color" id="esp-text-color" value="${toHex(getComputedStyle(element).color)}">
      <label>Taille du texte (px)</label>
      <input type="number" min="8" max="160" id="esp-text-size" value="${parseFloat(getComputedStyle(element).fontSize) || 16}">
      <label>Police</label>
      <select id="esp-text-font">
        <option value="">Conserver la police actuelle</option>
        <option value="DM Sans">DM Sans</option>
        <option value="Barlow Condensed">Barlow Condensed</option>
        <option value="Arial">Arial</option>
        <option value="Georgia">Georgia</option>
      </select>
      <label>Graisse</label>
      <select id="esp-text-weight">
        <option value="400">Normale</option><option value="600">Semi-gras</option><option value="800">Gras</option><option value="900">Extra-gras</option>
      </select>
      <label>Couleur de fond</label>
      <input type="color" id="esp-text-bg" value="${toHex(getComputedStyle(element).backgroundColor)}">
      <label>Espacement des lettres (px)</label>
      <input type="number" min="-3" max="20" step="0.5" id="esp-text-spacing" value="${parseFloat(getComputedStyle(element).letterSpacing) || 0}">
      <label>Déplacement horizontal (px)</label><input type="number" id="esp-move-x" value="0">
      <label>Déplacement vertical (px)</label><input type="number" id="esp-move-y" value="0">
      <label>Largeur (px, 0 = automatique)</label><input type="number" min="0" max="2000" id="esp-element-width" value="0">
      <label>Espacement intérieur (px)</label><input type="number" min="0" max="200" id="esp-element-padding" value="0">
      <button class="esp-btn" id="esp-reset-text-style">RESTAURER LE STYLE D'ORIGINE</button>
      <button class="esp-btn" id="esp-hide-element">MASQUER CET ÉLÉMENT</button>
      <button class="esp-btn primary" id="esp-apply-text">APPLIQUER</button>
      <button class="esp-btn" id="esp-cancel-text">ANNULER</button>
    `);

    $("#esp-cancel-text").onclick = closeMenu;
    $("#esp-reset-text-style").onclick = async () => {
      try {
        await recordUndo("Réinitialiser le style d'un texte");
        const saved = settings.styles[key] || {};
        ["color","fontSize","fontFamily","fontWeight","letterSpacing","backgroundColor","transform","width","padding"].forEach(prop => {
          delete saved[prop];
          element.style[prop] = "";
        });
        if (Object.keys(saved).length) settings.styles[key] = saved;
        else delete settings.styles[key];
        closeMenu();
        await saveSettings(true);
        message("Le style d'origine du texte a été restauré.");
      } catch (error) {
        message("Impossible de restaurer le style : " + error.message);
      }
    };

    $("#esp-apply-text").onclick = async () => {
      try { await recordUndo("Modification d'un texte"); }
      catch (error) { message("Impossible de créer le point de retour : " + error.message); return; }
      const value = $("#esp-text-value").value;
      replaceTextSafely(element, value);
      settings.texts[key] = value;

      const color = $("#esp-text-color").value;
      const size = Math.max(8, Math.min(160, Number($("#esp-text-size").value || 16)));
      const font = $("#esp-text-font").value;
      const weight = $("#esp-text-weight").value;
      const bg = $("#esp-text-bg").value;
      const spacing = Number($("#esp-text-spacing").value || 0);
      const moveX = Number($("#esp-move-x").value || 0);
      const moveY = Number($("#esp-move-y").value || 0);
      const width = Number($("#esp-element-width").value || 0);
      const padding = Number($("#esp-element-padding").value || 0);
      element.style.color = color;
      element.style.fontSize = size + "px";
      element.style.fontWeight = weight;
      element.style.letterSpacing = spacing + "px";
      if (font) element.style.fontFamily = font;
      if (bg) element.style.backgroundColor = bg;
      element.style.transform = "translate(" + moveX + "px," + moveY + "px)";
      element.style.width = width ? width + "px" : "";
      element.style.padding = padding ? padding + "px" : "";
      settings.styles[key] ||= {};
      Object.assign(settings.styles[key], {
        color, fontSize: size + "px", fontWeight: weight,
        letterSpacing: spacing + "px", transform: element.style.transform,
        width: element.style.width, padding: element.style.padding,
        ...(font ? {fontFamily:font} : {}), backgroundColor:bg
      });

      if (isLink) {
        const rawUrl = $("#esp-link-value").value.trim();

        try {
          const url = new URL(rawUrl, location.href);
          if (!["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) {
            throw new Error("Protocole non autorisé");
          }

          element.href = url.href;
          settings.links[key] = url.href;
        } catch {
          message("Lien invalide.");
          return;
        }
      }

      closeMenu();
      saveSettings(true).catch(error =>
        message("Erreur de sauvegarde : " + error.message)
      );
    };
    $("#esp-hide-element").onclick = async () => {
      if (!confirm("Masquer cet élément du site ?")) return;
      try { await recordUndo("Masquer un élément"); }
      catch (error) { message("Impossible de créer le point de retour : " + error.message); return; }
      element.style.display = "none";
      settings.styles[key] ||= {};
      settings.styles[key].display = "none";
      closeMenu();
      try { await saveSettings(true); message("Élément masqué."); }
      catch (error) { message("Erreur : " + error.message); }
    };
  }

  function toHex(color) {
    if (color.startsWith("#")) return color;
    const values = color.match(/\d+/g);
    if (!values || values.length < 3) return "#ffffff";
    return "#" + values.slice(0, 3)
      .map(value => Number(value).toString(16).padStart(2, "0"))
      .join("");
  }

  function replaceTextSafely(element, value) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let first = null;
    const rest = [];

    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.trim()) {
        if (!first) first = walker.currentNode;
        else rest.push(walker.currentNode);
      }
    }

    if (first) {
      first.nodeValue = value;
      rest.forEach(node => node.remove());
    } else {
      element.append(document.createTextNode(value));
    }
  }


  function applyHeroStampSettings() {
    const stamp = document.querySelector(".hero-stamp");
    const saved = settings.heroStamp || {};
    if (!stamp) return;
    if (saved.imageUrl) {
      stamp.replaceChildren();
      const image = document.createElement("img");
      image.src = saved.imageUrl;
      image.alt = "European Satfeed Premium";
      image.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;border-radius:50%;clip-path:circle(50% at 50% 50%);";
      stamp.style.borderRadius = "50%";
      stamp.append(image);
    } else if (Object.keys(saved).length) {
      stamp.innerHTML = '<span class="esp-stamp-top">EST.</span><b class="esp-stamp-center">ES+</b><span class="esp-stamp-bottom">PREMIUM</span>';
      const top = stamp.querySelector(".esp-stamp-top");
      const center = stamp.querySelector(".esp-stamp-center");
      const bottom = stamp.querySelector(".esp-stamp-bottom");
      top.textContent = saved.topText ?? "EST.";
      center.textContent = saved.centerText ?? "ES+";
      bottom.textContent = saved.bottomText ?? "PREMIUM";
      top.style.color = saved.smallColor || "#aab2bf";
      bottom.style.color = saved.smallColor || "#aab2bf";
      center.style.color = saved.centerColor || "#eaff00";
      top.style.fontSize = (saved.smallSize || 8) + "px";
      bottom.style.fontSize = (saved.smallSize || 8) + "px";
      center.style.fontSize = (saved.centerSize || 37) + "px";
      stamp.style.fontFamily = saved.fontFamily || "Barlow Condensed";
    }
    if (saved.diameter) { stamp.style.width = saved.diameter + "px"; stamp.style.height = saved.diameter + "px"; }
    if (saved.borderColor) stamp.style.borderColor = saved.borderColor;
    if (saved.borderWidth !== undefined) stamp.style.borderWidth = saved.borderWidth + "px";
    if (saved.backgroundColor) stamp.style.backgroundColor = saved.backgroundColor;
    if (saved.rotation !== undefined) stamp.style.transform = "rotate(" + saved.rotation + "deg)";
    if (saved.glowColor) stamp.style.boxShadow = "0 0 28px " + saved.glowColor + "66";
    if (saved.right !== undefined) stamp.style.right = saved.right + "%";
    if (saved.bottom !== undefined) stamp.style.bottom = saved.bottom + "%";
  }

  function openHeroStampEditor(stamp) {
    const saved = settings.heroStamp || {};
    const current = stamp.querySelector(".esp-stamp-center") || stamp.querySelector("b");
    const top = stamp.querySelector(".esp-stamp-top") || stamp.querySelector("span:first-of-type");
    const bottom = stamp.querySelector(".esp-stamp-bottom") || stamp.querySelector("span:last-of-type");
    const html = [
      "<h3>MODIFIER LE LOGO CIRCULAIRE</h3>",
      "<p class='esp-muted'>Ce panneau modifie le logo EST. / ES+ / PREMIUM de la bannière, pas le petit logo du menu.</p>",
      "<label>Texte supérieur</label><input id='esp-seal-top' type='text'>",
      "<label>Texte central</label><input id='esp-seal-center' type='text'>",
      "<label>Texte inférieur</label><input id='esp-seal-bottom' type='text'>",
      "<label>Couleur du texte central</label><input id='esp-seal-center-color' type='color'>",
      "<label>Couleur des textes secondaires</label><input id='esp-seal-small-color' type='color'>",
      "<label>Taille du texte central (px)</label><input id='esp-seal-center-size' type='number' min='12' max='100'>",
      "<label>Taille des textes secondaires (px)</label><input id='esp-seal-small-size' type='number' min='6' max='40'>",
      "<label>Police</label><select id='esp-seal-font'><option value='Barlow Condensed'>Barlow Condensed</option><option value='DM Sans'>DM Sans</option><option value='Arial'>Arial</option><option value='Georgia'>Georgia</option></select>",
      "<label>Diamètre du cercle (px)</label><input id='esp-seal-diameter' type='number' min='60' max='500'>",
      "<label>Couleur du contour</label><input id='esp-seal-border' type='color'>",
      "<label>Épaisseur du contour (px)</label><input id='esp-seal-border-width' type='number' min='0' max='12'>",
      "<label>Couleur de fond</label><input id='esp-seal-background' type='color'>",
      "<label>Rotation (degrés)</label><input id='esp-seal-rotation' type='number' min='-180' max='180'>",
      "<label>Position droite (%)</label><input id='esp-seal-right' type='number' min='0' max='90'>",
      "<label>Position bas (%)</label><input id='esp-seal-bottom' type='number' min='0' max='90'>",
      "<label>Couleur du halo lumineux</label><input id='esp-seal-glow' type='color'>",
      "<label>Ou remplacer par une image complète</label><input id='esp-seal-image' type='file' accept='image/*'>",
      "<button class='esp-btn primary' id='esp-seal-save'>ENREGISTRER</button>",
      "<button class='esp-btn' id='esp-seal-reset'>RESTAURER LE LOGO ORIGINAL</button>",
      "<button class='esp-btn' id='esp-seal-cancel'>ANNULER</button>"
    ].join("");
    showMenu(html);
    $("#esp-seal-top").value = saved.topText ?? top?.textContent ?? "EST.";
    $("#esp-seal-center").value = saved.centerText ?? current?.textContent ?? "ES+";
    $("#esp-seal-bottom").value = saved.bottomText ?? bottom?.textContent ?? "PREMIUM";
    $("#esp-seal-center-color").value = saved.centerColor || "#eaff00";
    $("#esp-seal-small-color").value = saved.smallColor || "#aab2bf";
    $("#esp-seal-center-size").value = saved.centerSize || 37;
    $("#esp-seal-small-size").value = saved.smallSize || 8;
    $("#esp-seal-font").value = saved.fontFamily || "Barlow Condensed";
    $("#esp-seal-diameter").value = saved.diameter || Math.round(stamp.getBoundingClientRect().width) || 165;
    $("#esp-seal-border").value = saved.borderColor || "#ffffff";
    $("#esp-seal-border-width").value = saved.borderWidth ?? 1;
    $("#esp-seal-background").value = saved.backgroundColor || "#080b12";
    $("#esp-seal-rotation").value = saved.rotation ?? 12;
    $("#esp-seal-right").value = saved.right ?? 18;
    $("#esp-seal-bottom").value = saved.bottom ?? 15;
    $("#esp-seal-glow").value = saved.glowColor || "#eaff00";
    $("#esp-seal-cancel").onclick = closeMenu;
    $("#esp-seal-save").onclick = async () => {
      try {
        await recordUndo("Modifier le logo circulaire");
        const file = $("#esp-seal-image").files?.[0];
        const next = {
          topText: $("#esp-seal-top").value,
          centerText: $("#esp-seal-center").value,
          bottomText: $("#esp-seal-bottom").value,
          centerColor: $("#esp-seal-center-color").value,
          smallColor: $("#esp-seal-small-color").value,
          centerSize: Math.max(12, Math.min(100, Number($("#esp-seal-center-size").value || 37))),
          smallSize: Math.max(6, Math.min(40, Number($("#esp-seal-small-size").value || 8))),
          fontFamily: $("#esp-seal-font").value,
          diameter: Math.max(60, Math.min(500, Number($("#esp-seal-diameter").value || 165))),
          borderColor: $("#esp-seal-border").value,
          borderWidth: Math.max(0, Math.min(12, Number($("#esp-seal-border-width").value || 0))),
          backgroundColor: $("#esp-seal-background").value,
          rotation: Math.max(-180, Math.min(180, Number($("#esp-seal-rotation").value || 0))),
          right: Math.max(0, Math.min(90, Number($("#esp-seal-right").value || 18))),
          bottom: Math.max(0, Math.min(90, Number($("#esp-seal-bottom").value || 15))),
          glowColor: $("#esp-seal-glow").value
        };
        if (file) next.imageUrl = await uploadImage(file);
        else if (saved.imageUrl) next.imageUrl = saved.imageUrl;
        settings.heroStamp = next;
        applyHeroStampSettings();
        await saveSettings(true);
        closeMenu();
        message("Logo circulaire modifié et enregistré.");
      } catch (error) {
        message("Impossible d'enregistrer le logo : " + error.message);
      }
    };
    $("#esp-seal-reset").onclick = async () => {
      try {
        await recordUndo("Restaurer le logo circulaire");
        delete settings.heroStamp;
        stamp.innerHTML = "<span>EST.</span><b>ES+</b><span>PREMIUM</span>";
        stamp.removeAttribute("style");
        await saveSettings(true);
        closeMenu();
        message("Le logo circulaire original est restauré.");
      } catch (error) {
        message("Impossible de restaurer le logo : " + error.message);
      }
    };
  }



  function applyPremiumStampSettings() {
    const aside = document.querySelector(".premium-aside");
    const saved = settings.premiumStamp || {};
    if (!aside) return;

    if (!saved.enabled) {
      aside.classList.remove("esp-premium-round");
      aside.innerHTML = "<span>EUROPEAN<br>SATFEED<br>PREMIUM</span><b>ES+</b><span>MEMBERS ONLY</span>";
      aside.removeAttribute("style");
      return;
    }

    aside.innerHTML = "";
    aside.classList.add("esp-premium-round");
    aside.style.position = "relative";
    aside.style.boxSizing = "border-box";
    aside.style.width = (saved.diameter || 240) + "px";
    aside.style.height = (saved.diameter || 240) + "px";
    aside.style.minWidth = (saved.diameter || 240) + "px";
    aside.style.padding = "0";
    aside.style.borderRadius = "50%";
    aside.style.overflow = "hidden";
    aside.style.display = "flex";
    aside.style.flexDirection = "column";
    aside.style.alignItems = "center";
    aside.style.justifyContent = "space-between";
    aside.style.transform = "rotate(" + (saved.rotation || 0) + "deg)";
    aside.style.background = saved.backgroundColor || "#080b12";
    aside.style.border = (saved.borderWidth ?? 1) + "px solid " + (saved.borderColor || "#ffffff55");
    aside.style.boxShadow = "0 0 30px " + (saved.glowColor || "#eaff00") + "66";

    if (saved.imageUrl) {
      const image = document.createElement("img");
      image.src = saved.imageUrl;
      image.alt = "Logo European Satfeed Premium";
      image.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;border-radius:50%;clip-path:circle(50% at 50% 50%);";
      aside.append(image);
    } else {
      const center = document.createElement("b");
      center.textContent = saved.centerText || "ES+";
      center.style.cssText = "position:absolute;left:8%;right:8%;top:50%;transform:translateY(-50%);text-align:center;z-index:2;font:900 " + (saved.centerSize || 82) + "px 'Barlow Condensed',sans-serif;color:" + (saved.centerColor || "#eaff00") + ";line-height:.9;";
      aside.append(center);
    }

    if (saved.topText) {
      const top = document.createElement("span");
      top.textContent = saved.topText;
      top.style.cssText = "position:absolute;top:13%;left:8%;right:8%;z-index:3;text-align:center;color:" + (saved.smallColor || "#aab2bf") + ";font:700 " + (saved.smallSize || 9) + "px 'DM Sans',sans-serif;letter-spacing:2px;";
      aside.append(top);
    }
    if (saved.bottomText) {
      const bottom = document.createElement("span");
      bottom.textContent = saved.bottomText;
      bottom.style.cssText = "position:absolute;bottom:13%;left:8%;right:8%;z-index:3;text-align:center;color:" + (saved.smallColor || "#aab2bf") + ";font:700 " + (saved.smallSize || 9) + "px 'DM Sans',sans-serif;letter-spacing:2px;";
      aside.append(bottom);
    }
  }

  function openPremiumStampEditor(aside) {
    const saved = settings.premiumStamp || {};
    const html = [
      "<h3>MODIFIER LE LOGO ES+ DE LA SECTION PREMIUM</h3>",
      "<p class='esp-muted'>Ce réglage concerne le grand ES+ à droite de GO PREMIUM, indépendamment du logo circulaire de la bannière.</p>",
      "<label><input type='checkbox' id='esp-premium-round-enabled' style='width:auto' checked> Afficher en logo rond</label>",
      "<label>Texte supérieur (facultatif)</label><input id='esp-premium-top' type='text'>",
      "<label>Texte central</label><input id='esp-premium-center' type='text'>",
      "<label>Texte inférieur (facultatif)</label><input id='esp-premium-bottom' type='text'>",
      "<label>Image de logo complète (facultatif)</label><input id='esp-premium-image' type='file' accept='image/*'>",
      "<label>Diamètre du cercle (px)</label><input id='esp-premium-diameter' type='number' min='80' max='600'>",
      "<label>Taille du texte central (px)</label><input id='esp-premium-center-size' type='number' min='12' max='180'>",
      "<label>Taille des petits textes (px)</label><input id='esp-premium-small-size' type='number' min='6' max='30'>",
      "<label>Couleur du texte central</label><input id='esp-premium-center-color' type='color'>",
      "<label>Couleur des textes secondaires</label><input id='esp-premium-small-color' type='color'>",
      "<label>Couleur du fond</label><input id='esp-premium-background' type='color'>",
      "<label>Couleur du contour</label><input id='esp-premium-border' type='color'>",
      "<label>Épaisseur du contour (px)</label><input id='esp-premium-border-width' type='number' min='0' max='12'>",
      "<label>Couleur du halo</label><input id='esp-premium-glow' type='color'>",
      "<label>Rotation (degrés)</label><input id='esp-premium-rotation' type='number' min='-180' max='180'>",
      "<button class='esp-btn primary' id='esp-premium-save'>ENREGISTRER LE LOGO</button>",
      "<button class='esp-btn' id='esp-premium-reset'>RESTAURER LE ES+ RECTANGULAIRE</button>",
      "<button class='esp-btn' id='esp-premium-cancel'>ANNULER</button>"
    ].join("");

    showMenu(html);
    $("#esp-premium-round-enabled").checked = saved.enabled !== false;
    $("#esp-premium-top").value = saved.topText ?? "EUROPEAN SATFEED PREMIUM";
    $("#esp-premium-center").value = saved.centerText ?? "ES+";
    $("#esp-premium-bottom").value = saved.bottomText ?? "MEMBERS ONLY";
    $("#esp-premium-diameter").value = saved.diameter || 240;
    $("#esp-premium-center-size").value = saved.centerSize || 82;
    $("#esp-premium-small-size").value = saved.smallSize || 9;
    $("#esp-premium-center-color").value = saved.centerColor || "#eaff00";
    $("#esp-premium-small-color").value = saved.smallColor || "#aab2bf";
    $("#esp-premium-background").value = saved.backgroundColor || "#080b12";
    $("#esp-premium-border").value = saved.borderColor || "#ffffff";
    $("#esp-premium-border-width").value = saved.borderWidth ?? 1;
    $("#esp-premium-glow").value = saved.glowColor || "#eaff00";
    $("#esp-premium-rotation").value = saved.rotation || 0;
    $("#esp-premium-cancel").onclick = closeMenu;

    $("#esp-premium-save").onclick = async () => {
      try {
        await recordUndo("Modifier le logo ES+ de la section Premium");
        const file = $("#esp-premium-image").files?.[0];
        const next = {
          enabled: $("#esp-premium-round-enabled").checked,
          topText: $("#esp-premium-top").value.trim(),
          centerText: $("#esp-premium-center").value.trim() || "ES+",
          bottomText: $("#esp-premium-bottom").value.trim(),
          diameter: Math.max(80, Math.min(600, Number($("#esp-premium-diameter").value || 240))),
          centerSize: Math.max(12, Math.min(180, Number($("#esp-premium-center-size").value || 82))),
          smallSize: Math.max(6, Math.min(30, Number($("#esp-premium-small-size").value || 9))),
          centerColor: $("#esp-premium-center-color").value,
          smallColor: $("#esp-premium-small-color").value,
          backgroundColor: $("#esp-premium-background").value,
          borderColor: $("#esp-premium-border").value,
          borderWidth: Math.max(0, Math.min(12, Number($("#esp-premium-border-width").value || 0))),
          glowColor: $("#esp-premium-glow").value,
          rotation: Math.max(-180, Math.min(180, Number($("#esp-premium-rotation").value || 0)))
        };
        if (file) next.imageUrl = await uploadImage(file);
        else if (saved.imageUrl) next.imageUrl = saved.imageUrl;
        settings.premiumStamp = next;
        applyPremiumStampSettings();
        await saveSettings(true);
        closeMenu();
        message("Logo ES+ de la section Premium enregistré.");
      } catch (error) {
        message("Impossible d'enregistrer le logo Premium : " + error.message);
      }
    };

    $("#esp-premium-reset").onclick = async () => {
      try {
        await recordUndo("Restaurer le ES+ Premium original");
        delete settings.premiumStamp;
        applyPremiumStampSettings();
        await saveSettings(true);
        closeMenu();
        message("Le ES+ rectangulaire original est restauré.");
      } catch (error) {
        message("Impossible de restaurer le ES+ : " + error.message);
      }
    };
  }


  function openImageEditor(image) {
    const current = image.currentSrc || image.src || "";
    showMenu(`
      <h3>MODIFIER L'IMAGE / LOGO</h3>
      <img src="${escapeHTML(current)}" alt="" style="width:100%;max-height:180px;object-fit:contain;margin-bottom:12px">
      <label>Remplacer par une image</label>
      <input type="file" id="esp-image-file" accept="image/*">
      <button class="esp-btn primary" id="esp-image-save">REMPLACER</button>
      <button class="esp-btn" id="esp-image-cancel">ANNULER</button>
    `);
    $("#esp-image-cancel").onclick = closeMenu;
    $("#esp-image-save").onclick = async () => {
      const file = $("#esp-image-file").files?.[0];
      if (!file) { message("Choisis une image."); return; }
      try {
        await recordUndo("Remplacer une image");
        const url = await uploadImage(file);
        image.src = url;
        image.removeAttribute("srcset");
        const key = image.dataset.espKey ||= elementKey(image);
        settings.images ||= {};
        settings.images[key] = url;
        await saveSettings(true);
        closeMenu();
        message("Image remplacée et enregistrée.");
      } catch (error) {
        message("Remplacement impossible : " + error.message);
      }
    };
  }

  function openLogoEditor(element) {
    const key = element.dataset.espKey ||= elementKey(element);
    showMenu(`
      <h3>MODIFIER LE LOGO</h3>
      <p class="esp-muted">Choisis l’image principale du logo du site. Elle sera aussi utilisée comme icône du site.</p>
      <label>Nouvelle image du logo</label>
      <input type="file" id="esp-logo-file" accept="image/*">
      <button class="esp-btn primary" id="esp-logo-save">REMPLACER LE LOGO</button>
      <button class="esp-btn" id="esp-logo-reset">RETIRER L’IMAGE DU LOGO</button>
      <button class="esp-btn" id="esp-logo-cancel">ANNULER</button>
    `);
    $("#esp-logo-cancel").onclick = closeMenu;
    $("#esp-logo-save").onclick = async () => {
      const file = $("#esp-logo-file").files?.[0];
      if (!file) { message("Choisis une image de logo."); return; }
      try {
        await recordUndo("Remplacer le logo");
        const url = await uploadImage(file);
        settings.logos ||= {};
        settings.logos[key] = url;
        if (element.matches('.brand-mark')) settings.logoUrl = url;
        const img = document.createElement("img");
        img.src = url;
        img.alt = "European Satfeed Premium";
        img.className = "esp-custom-logo";
        img.style.cssText = "display:block;width:auto;max-width:110px;max-height:54px;object-fit:contain";
        element.replaceChildren(img);
        if (element.matches(".brand-mark")) {
          const favicon = document.querySelector('link[rel="icon"]');
          const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
          if (favicon) favicon.href = url;
          if (appleIcon) appleIcon.href = url;
        }
        await saveSettings(true);
        closeMenu();
        message("Logo remplacé et enregistré.");
      } catch (error) { message("Remplacement du logo impossible : " + error.message); }
    };
    $("#esp-logo-reset").onclick = async () => {
      try {
        await recordUndo("Restaurer le logo texte");
        delete settings.logos[key];
        if (element.matches(".brand-mark")) delete settings.logoUrl;
        element.replaceChildren();
        await saveSettings(true);
        closeMenu();
        message("Logo texte d'origine restauré.");
      } catch (error) { message("Impossible de restaurer le logo : " + error.message); }
    };
  }

  function openSectionEditor(element) {
    const isGlobalBackground = element === document.body;
    const key = isGlobalBackground ? "global:body" : (element.dataset.espKey ||= elementKey(element));
    const backgroundColor = isGlobalBackground
      ? (settings.global?.backgroundColor || getComputedStyle(element).backgroundColor)
      : getComputedStyle(element).backgroundColor;

    showMenu(`
      <h3>APPARENCE DE LA SECTION</h3>
      <label>Couleur du fond</label>
      <input type="color" id="esp-section-color" value="${toHex(backgroundColor)}">
      <p class="esp-muted">${isGlobalBackground ? "Fond général de tout le site" : "Fond de cette section"}</p>
      <label>Image de fond</label>
      <input type="file" id="esp-section-image" accept="image/*">
      <button class="esp-btn" id="esp-section-remove-image" type="button">RETIRER L'IMAGE DE FOND</button>
      <label>Opacité de la section (%)</label>
      <input type="number" min="10" max="100" id="esp-section-opacity" value="${Math.round((Number(getComputedStyle(element).opacity) || 1) * 100)}">
      <label>Effet lumineux (glow)</label>
      <input type="color" id="esp-section-glow" value="#eaff00">
      <button class="esp-btn primary" id="esp-section-save">ENREGISTRER</button>
      <button class="esp-btn" id="esp-section-cancel">FERMER</button>
    `);

    $("#esp-section-cancel").onclick = closeMenu;

    $("#esp-section-save").onclick = async () => {
      try { await recordUndo("Modifier le fond d'une section"); }
      catch (error) { message("Impossible de créer le point de retour : " + error.message); return; }
      const color = $("#esp-section-color").value;
      const opacity = Math.max(10, Math.min(100, Number($("#esp-section-opacity").value || 100))) / 100;
      const glow = $("#esp-section-glow").value;
      if (isGlobalBackground) {
        settings.global ||= {};
        settings.global.backgroundColor = color;
        document.documentElement.style.setProperty("--bg", color);
        document.body.style.backgroundColor = color;
      } else {
        element.style.backgroundColor = color;
        settings.styles[key] ||= {};
        settings.styles[key].backgroundColor = color;
        element.style.opacity = opacity;
        element.style.boxShadow = "0 0 35px " + glow + "55";
        settings.styles[key].opacity = String(opacity);
        settings.styles[key].boxShadow = element.style.boxShadow;
      }
      const file = $("#esp-section-image").files?.[0];

      try {
        if (file) {
          const imageUrl = await uploadImage(file);
          const backgroundImage = `url("${imageUrl}")`;

          element.style.backgroundImage = backgroundImage;
          element.style.backgroundSize = "cover";
          element.style.backgroundPosition = "center";

          if (isGlobalBackground) {
            settings.global ||= {};
            settings.global.backgroundImage = backgroundImage;
            settings.global.backgroundSize = "cover";
            settings.global.backgroundPosition = "center";
            document.body.style.backgroundAttachment = "fixed";
          } else {
            settings.styles[key] ||= {};
            settings.styles[key].backgroundImage = backgroundImage;
          }
        }

        await saveSettings(true);
        closeMenu();
        message("Apparence enregistrée.");
      } catch (error) {
        message("Erreur : " + error.message);
      }
    };
    $("#esp-section-remove-image").onclick = async () => {
      try {
        await recordUndo("Retirer une image de fond");
        element.style.backgroundImage = "none";
        if (isGlobalBackground) {
          settings.global ||= {};
          delete settings.global.backgroundImage;
        } else if (settings.styles[key]) {
          delete settings.styles[key].backgroundImage;
        }
        await saveSettings(true);
        message("Image de fond retirée.");
      } catch (error) {
        message("Impossible de retirer l'image : " + error.message);
      }
    };
  }


  async function loadRonaldoGlb(file) {
    const status = $("#esp-ronaldo-status");
    const progress = $("#esp-ronaldo-progress");
    if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
    const extension = String(file?.name || "").split(".").pop().toLowerCase();
    const isGlb = extension === "glb";
    const isFbx = extension === "fbx";
    if (!file || (!isGlb && !isFbx)) throw new Error("Sélectionne un fichier .glb ou .fbx.");
    if (file.size < 10000 || file.size > 100 * 1024 * 1024) throw new Error("Le modèle doit peser entre 10 Ko et 100 Mo.");
    status.textContent = "Vérification du modèle 3D…";
    progress.hidden = false; progress.style.display = "block"; progress.value = 8;
    const header = new Uint8Array(await file.slice(0, isGlb ? 12 : 32).arrayBuffer());
    if (isGlb) {
      if (header[0] !== 0x67 || header[1] !== 0x6c || header[2] !== 0x54 || header[3] !== 0x46 || header[4] !== 0x02 || header[5] !== 0x00 || header[6] !== 0x00 || header[7] !== 0x00) {
        throw new Error("Le fichier ne semble pas être un GLB glTF 2.0 valide.");
      }
    } else {
      const signature = new TextDecoder().decode(header.slice(0, 18));
      const isBinaryFbx = signature.startsWith("Kaydara FBX Binary");
      const isAsciiFbx = signature.includes("FBX") || signature.includes("; FBX");
      if (!isBinaryFbx && !isAsciiFbx) throw new Error("Le fichier ne semble pas être un FBX valide.");
    }
    status.textContent = "Envoi du " + extension.toUpperCase() + " vers le stockage du site…";
    const path = "christmas/ronaldo/" + Date.now() + "-" + crypto.randomUUID() + "." + extension;
    const { error } = await db.storage.from(BUCKET).upload(path, file, {
      cacheControl: "3600", upsert: false, contentType: "application/octet-stream"
    });
    if (error) throw error;
    const publicUrl = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    settings.christmasRonaldoModelUrl = publicUrl;
    settings.christmasRonaldoTextures = {};
    settings.christmasRonaldoModelName = file.name;
    await saveSettings(true);
    progress.value = 100;
    status.textContent = "Personnage " + extension.toUpperCase() + " importé et enregistré ✓ · Rechargement…";
    message("Nouveau personnage importé. Le site se recharge pour l'afficher dans la scène 3D.");
    window.setTimeout(() => window.location.reload(), 1100);
  }

  async function loadRonaldoZip(file) {
    const status = $("#esp-ronaldo-status");
    const progress = $("#esp-ronaldo-progress");
    if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
    if (!file || !/\.zip$/i.test(file.name)) throw new Error("Sélectionne le ZIP du modèle.");
    if (file.size > 120 * 1024 * 1024) throw new Error("Le ZIP dépasse 120 Mo.");
    status.textContent = "Préparation de l’import…";
    progress.hidden = false; progress.style.display = "block"; progress.value = 2;
    if (!window.JSZip) {
      await new Promise((resolve,reject) => {
        const script=document.createElement("script");
        script.src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
        script.onload=resolve; script.onerror=()=>reject(new Error("Impossible de charger le module ZIP."));
        document.head.append(script);
      });
    }
    const archive=await window.JSZip.loadAsync(file);
    const entries=Object.values(archive.files).filter(entry=>!entry.dir && !entry.name.split("/").some(part=>part===".." || part==="."));
    const modelEntry=entries.find(entry=>/\.fbx$/i.test(entry.name));
    if(!modelEntry)throw new Error("Aucun fichier FBX trouvé dans le ZIP.");
    const imageEntries=entries.filter(entry=>/\.(png|jpe?g|tga|webp|bmp)$/i.test(entry.name));
    if(!imageEntries.length)throw new Error("Aucune texture image trouvée dans le ZIP.");
    if((await modelEntry.async("uint8array")).byteLength<1000000)throw new Error("Le FBX semble incomplet ou corrompu.");
    const textureNames=new Set(imageEntries.map(entry=>entry.name.split("/").pop().toLowerCase()));
    const fbxText=new TextDecoder().decode(await modelEntry.async("uint8array"));
    const referencedTextures=[...new Set((fbxText.match(/texture_[0-9]+\.(?:png|jpe?g|tga|webp|bmp)/gi)||[]).map(name=>name.toLowerCase()))];
    const missingTextures=referencedTextures.filter(name=>!textureNames.has(name));
    if(missingTextures.length)throw new Error("Textures manquantes dans le ZIP : "+missingTextures.join(", "));
    const duplicateNames=imageEntries.map(entry=>entry.name.split("/").pop().toLowerCase()).filter((name,index,array)=>array.indexOf(name)!==index);
    if(duplicateNames.length)throw new Error("Noms de textures en double : "+[...new Set(duplicateNames)].join(", "));
    status.textContent="FBX validé · "+referencedTextures.length+" textures liées · préparation de l’envoi…";
    const base="christmas/ronaldo/"+Date.now()+"-"+crypto.randomUUID();
    const textureUrls={};
    const uploadList=[modelEntry,...imageEntries];
    for(let i=0;i<uploadList.length;i++){
      const entry=uploadList[i];
      const blob=await entry.async("blob");
      const filename=entry.name.split("/").pop().replace(/[^a-zA-Z0-9._-]/g,"_");
      const path=base+"/"+filename;
      const ext=filename.split(".").pop().toLowerCase();
      const type=ext==="fbx"?"application/octet-stream":ext==="png"?"image/png":(ext==="jpg"||ext==="jpeg")?"image/jpeg":ext==="webp"?"image/webp":"application/octet-stream";
      status.textContent="Envoi des fichiers… "+(i+1)+"/"+uploadList.length;
      const {error}=await db.storage.from(BUCKET).upload(path,blob,{cacheControl:"3600",upsert:false,contentType:type});
      if(error)throw error;
      const url=db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      if(entry===modelEntry)settings.christmasRonaldoModelUrl=url;
      else textureUrls[filename]=url;
      progress.value=Math.round((i+1)/uploadList.length*92);
    }
    settings.christmasRonaldoTextures=textureUrls;
    settings.christmasRonaldoModelName=modelEntry.name.split("/").pop();
    await saveSettings(true);
    progress.value=100;
    status.textContent="Modèle et "+imageEntries.length+" texture(s) importés ✓";
    message("Modèle de Ronaldo importé dans le stockage du site.");
  }

  async function loadDrawFeedback() {
    const status = $("#esp-feedback-admin-status");
    const statsBox = $("#esp-feedback-stats");
    const distributionBox = $("#esp-feedback-distribution");
    const reviewsBox = $("#esp-feedback-reviews");
    if (!status || !statsBox || !distributionBox || !reviewsBox) return;
    status.textContent = "Vérification de l’appareil propriétaire…";
    statsBox.innerHTML = ""; distributionBox.innerHTML = ""; reviewsBox.innerHTML = "";
    try {
      if (!(await checkOwner())) throw new Error("Accès propriétaire refusé.");
      const privateKey = await getLocalDeviceKey();
      if (!privateKey) throw new Error("Clé de cet appareil introuvable. Reconnecte-toi depuis ton PC OWNER.");
      const challengeResult = await db.functions.invoke("christmas-draw-feedback",{body:{action:"owner-challenge"}});
      if (challengeResult.error) throw challengeResult.error;
      const challenge = challengeResult.data;
      if (challenge && challenge.error) throw new Error(challenge.error);
      const messageToSign = "draw-feedback|" + OWNER_UID + "|" + challenge.challenge_id + "|" + challenge.nonce;
      const signature = bytesToBase64(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},privateKey,new TextEncoder().encode(messageToSign)));
      const listResult = await db.functions.invoke("christmas-draw-feedback",{body:{action:"owner-list",challenge_id:challenge.challenge_id,nonce:challenge.nonce,signature}});
      if (listResult.error) throw listResult.error;
      const data = listResult.data;
      if (data && data.error) throw new Error(data.error);
      const reviews = Array.isArray(data.reviews) ? data.reviews : [];
      const summary = data.stats || {count:reviews.length,average:0,percentage:0,distribution:[]};
      const cards = [[String(summary.percentage||0)+"%","NOTE GLOBALE"],[Number(summary.average||0).toFixed(2)+"/5","MOYENNE DES ÉTOILES"],[String(summary.count||0),"AVIS REÇUS"]];
      statsBox.innerHTML = cards.map(function(card){return '<div class="esp-feedback-stat"><strong>'+escapeHTML(card[0])+'</strong><span>'+escapeHTML(card[1])+'</span></div>';}).join("");
      const distribution = Array.isArray(summary.distribution) ? summary.distribution : [];
      distributionBox.innerHTML = distribution.map(function(item){var count=Number(item.count)||0;var percent=summary.count?Math.round(count/summary.count*100):0;return '<div class="esp-feedback-row"><strong>'+Number(item.star)+' ★</strong><div class="esp-feedback-bar"><i style="width:'+percent+'%"></i></div><span>'+count+'</span></div>';}).join("") || '<p class="esp-muted">Aucune note pour le moment.</p>';
      reviewsBox.innerHTML = reviews.length ? reviews.map(function(item){
        var date=item.created_at?new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short"}).format(new Date(item.created_at)):"";
        var rating=Math.max(0,Math.min(5,Number(item.rating)||0));
        var stars="★".repeat(rating)+"☆".repeat(5-rating);
        return '<article class="esp-feedback-review"><div class="esp-feedback-review-head"><span>'+stars+'</span><time>'+escapeHTML(date)+'</time></div><p>'+escapeHTML(item.comment||"Aucun commentaire écrit.")+'</p></article>';
      }).join("") : '<p class="esp-muted">Aucun avis reçu pour le moment.</p>';
      status.textContent = "Données privées chargées · appareil OWNER vérifié.";
    } catch (error) { status.textContent = "Impossible de charger les avis : " + (error.message || "Erreur inconnue"); }
  }
  function switchTab(tab) {
    currentTab = tab;

    document.querySelectorAll(".esp-admin-tabs button").forEach(button => {
      button.classList.toggle("active", button.dataset.tab === tab);
    });

    ["catalogue", "hidden", "site", "appearance", "christmas", "ronaldo", "giveaway", "feedback", "draw"].forEach(name => {
      const section = $(`#esp-tab-${name}`);
      if (section) section.hidden = name !== tab;
    });
  }

  async function openAdmin() {
    if (!(await checkOwner())) {
      showLogin();
      return;
    }

    admin.classList.add("open");
    toolbar.style.display = "none";
    switchTab("catalogue");

    try {
      await loadCatalogueAdmin();
      await loadSettings();
      const ronaldoStatus = $("#esp-ronaldo-status");
      if (ronaldoStatus) ronaldoStatus.textContent = settings.christmasRonaldoModelUrl ? "Modèle enregistré : " + (settings.christmasRonaldoModelName || "Ronaldo FBX") + " ✓" : "Aucun modèle importé.";
      const cm = settings.christmasMusic || {};
      const ce = settings.christmasEffects || {};
      $("#esp-christmas-draw-audio-status").textContent = settings.christmasDrawMusicUrl ? "MP3 du tirage ajouté ✓" : "Aucun MP3 ajouté.";
      $("#esp-christmas-music-enabled").checked = cm.enabled !== false;
      $("#esp-christmas-music-url").value = cm.url || "";
      $("#esp-christmas-music-volume").value = Math.round((cm.volume ?? 0.12) * 100);
      $("#esp-christmas-snow-enabled").checked = ce.snow !== false;
      $("#esp-christmas-garlands-enabled").checked = ce.garlands !== false;
      $("#esp-christmas-hats-enabled").checked = ce.hats !== false;
      const drawOptions = settings.christmasDrawOptions || {};
      $("#esp-draw-gift").checked = drawOptions.gift !== false;
      $("#esp-draw-paper").checked = drawOptions.paper !== false;
      $("#esp-draw-ticket").checked = drawOptions.ticket !== false;
      $("#esp-draw-sparkles").checked = drawOptions.sparkles !== false;
      switchTab("draw");
    } catch (error) {
      message("Erreur de chargement ADMIN : " + error.message);
    }
  }

  $("#esp-login-close").onclick = () => login.classList.remove("open");

  $("#esp-login-form").addEventListener("submit", async event => {
    event.preventDefault();

    const output = $("#esp-login-message");
    const submit = $("#esp-login-form").querySelector('[type="submit"]');
    output.textContent = "Connexion sécurisée…";
    if (submit) { submit.disabled = true; submit.textContent = "CONNEXION…"; }

    try {
      const { data, error } = await db.auth.signInWithPassword({
        email: $("#esp-email").value.trim(),
        password: $("#esp-password").value
      });

      if (error) throw error;
      if (!data?.session?.user?.id) throw new Error("Connexion établie, mais aucune session propriétaire n'a été créée.");

      if (!isOwnerSession(data.session)) {
        await db.auth.signOut();
        throw new Error("Ce compte n'est pas le compte OWNER autorisé. Connecte-toi avec l'adresse propriétaire habituelle.");
      }

      owner = true;
      document.documentElement.removeAttribute("data-esp-device-locked");
      document.documentElement.setAttribute("data-esp-owner", "true");
      login.classList.remove("open");
      await openAdmin();
      output.textContent = "";
    } catch (error) {
      console.error("[Satfeed Owner login]", error);
      output.textContent = error.message || "Connexion impossible. Réessaie.";
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = "LOGIN"; }
    }
  });

  $("#esp-logout").onclick = async () => {
    await db.auth.signOut();
    admin.classList.remove("open");
    toolbar.style.display = "none";
    editing = false;
    document.body.classList.remove("esp-editing");
    editControls.style.display = "none";
    updateContextualActions();
  };

  $("#esp-admin-close").onclick = () => {
    admin.classList.remove("open");
    if (owner) {
      editing = true;
      document.body.classList.add("esp-editing");
      prepareEditableElements();
      editControls.style.display = "flex";
      updateContextualActions();
    } else {
      editing = false;
      document.body.classList.remove("esp-editing");
      editControls.style.display = "none";
    }
    toolbar.style.display = "none";
  };

  $("#esp-view-site").onclick = async () => {
    admin.classList.remove("open");
    editing = true;
    document.body.classList.add("esp-editing");
    toolbar.style.display = "none";
    await loadCatalogueAdmin();
    await loadSettings();
    prepareEditableElements();
    editControls.style.display = "flex";

  };




  $("#esp-add-cover").addEventListener("click", async () => {
    try {
      if (!(await checkOwner())) { showLogin(); return; }
      await loadCatalogueAdmin();
      await loadSettings();
      switchTab("catalogue");
      openCoverEditor(null);
    } catch (error) {
      message("Impossible d’ouvrir l’ajout de cover : " + (error.message || "Erreur inconnue"));
    }
  });

  $("#esp-refresh-hidden").addEventListener("click", async () => {
    try {
      await loadCatalogueAdmin();
      message("Covers masquées actualisées.");
    } catch (error) {
      message("Actualisation impossible : " + (error.message || "Erreur inconnue"));
    }
  });

  // Cover creation is intentionally restricted to the ADMIN > CATALOGUE page.
  $("#esp-bulk-files").addEventListener("change", () => {
    const count = $("#esp-bulk-files").files?.length || 0;
    $("#esp-bulk-count").textContent = count
      ? count + " image(s) sélectionnée(s)."
      : "Aucune image sélectionnée.";
  });
  $("#esp-bulk-upload").onclick = importBulkCovers;

  $("#esp-search").addEventListener("input", renderAdminCatalogue);
  $("#esp-filter").addEventListener("change", renderAdminCatalogue);

  document.querySelectorAll(".esp-admin-tabs button").forEach(button => {
    button.addEventListener("click", () => {
      switchTab(button.dataset.tab);
      if (button.dataset.tab === "feedback") loadDrawFeedback();
    });
  });
  const feedbackRefreshButton = $("#esp-feedback-refresh");
  feedbackRefreshButton.setAttribute("data-esp-no-edit", "true");
  // Owner action: keep the editor's delegated handler away from this button.
  feedbackRefreshButton.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
  }, true);
  feedbackRefreshButton.addEventListener("click", async () => {
    feedbackRefreshButton.disabled = true;
    const previousLabel = feedbackRefreshButton.textContent;
    feedbackRefreshButton.textContent = "ACTUALISATION…";
    try { await loadDrawFeedback(); }
    finally {
      feedbackRefreshButton.disabled = false;
      feedbackRefreshButton.textContent = previousLabel;
    }
  });

  $("#esp-toggle-edit").onclick = () => {
    editing = !editing;
    document.body.classList.toggle("esp-editing", editing);
    $("#esp-toggle-edit").textContent = editing
      ? "TERMINER L'ÉDITION DIRECTE"
      : "ACTIVER L'ÉDITION DIRECTE";
    prepareEditableElements();
    updateContextualActions();
  };

  $("#esp-save-settings").onclick = async () => {
    try {
      await saveSettings();
    } catch (error) {
      message("Sauvegarde impossible : " + error.message);
    }
  };

  $("#esp-save-christmas").onclick = async () => {
    try { await recordUndo("Modifier l'ambiance de Noël"); }
    catch (error) { message("Impossible de créer le point de retour : " + error.message); return; }
    settings.christmasMusic = {
      enabled: $("#esp-christmas-music-enabled").checked,
      url: $("#esp-christmas-music-url").value.trim(),
      volume: Math.max(0, Math.min(35, Number($("#esp-christmas-music-volume").value || 12))) / 100
    };
    settings.christmasDrawMusicVolume = settings.christmasMusic.volume;
    window.ESP_CHRISTMAS_DRAW_VOLUME = settings.christmasDrawMusicVolume;
    settings.christmasEffects = {
      snow: $("#esp-christmas-snow-enabled").checked,
      garlands: $("#esp-christmas-garlands-enabled").checked,
      hats: $("#esp-christmas-hats-enabled").checked
    };
    try {
      await saveSettings();
      window.dispatchEvent(new CustomEvent("esp:christmas-settings", {detail:{music:settings.christmasMusic,effects:settings.christmasEffects}}));
      message("Ambiance de Noël enregistrée.");
    } catch (error) { message("Erreur : " + error.message); }
  };

  $("#esp-save-draw-options").addEventListener("click", async () => {
    try {
      if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
      await recordUndo("Modifier les éléments de l’animation");
      settings.christmasDrawOptions = {
        gift: $("#esp-draw-gift").checked,
        paper: $("#esp-draw-paper").checked,
        ticket: $("#esp-draw-ticket").checked,
        sparkles: $("#esp-draw-sparkles").checked
      };
      await saveSettings(true);
      window.ESP_CHRISTMAS_DRAW_OPTIONS = {...settings.christmasDrawOptions};
      message("Effets de l’animation enregistrés.");
    } catch (error) { message("Sauvegarde impossible : " + error.message); }
  });
  $("#esp-draw-open-ronaldo").addEventListener("click", () => switchTab("ronaldo"));
  const drawAudioShortcut = $("#esp-draw-open-audio");
  if (drawAudioShortcut) drawAudioShortcut.addEventListener("click", () => switchTab("giveaway"));
  $("#esp-giveaway-draw-preview").addEventListener("click", async event => {
    event.preventDefault();
    if (!(await checkOwner())) { showLogin(); return; }
    window.ESP_CHRISTMAS_DRAW_OPTIONS = {
      gift: $("#esp-draw-gift").checked, paper: $("#esp-draw-paper").checked,
      ticket: $("#esp-draw-ticket").checked, sparkles: $("#esp-draw-sparkles").checked
    };
    admin.classList.remove("open");
    openPrivateDrawPreview();
  });
  $("#esp-draw-preview").addEventListener("click", async () => {
    if (!(await checkOwner())) { showLogin(); return; }
    if (document.getElementById("esp-draw-scene")) return;
    window.ESP_CHRISTMAS_DRAW_OPTIONS = {
      gift: $("#esp-draw-gift").checked, paper: $("#esp-draw-paper").checked,
      ticket: $("#esp-draw-ticket").checked, sparkles: $("#esp-draw-sparkles").checked
    };
    admin.classList.remove("open");
    openPrivateDrawPreview();
  });

  $("#esp-ronaldo-pick").addEventListener("click", () => $("#esp-ronaldo-zip").click());
  $("#esp-ronaldo-glb-pick").addEventListener("click", () => $("#esp-ronaldo-glb").click());
  $("#esp-ronaldo-glb").addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    const status = $("#esp-ronaldo-status");
    try { await loadRonaldoGlb(file); }
    catch(error) { status.textContent = "Import impossible : " + (error.message || "Erreur inconnue"); message("Import Ronaldo impossible : " + (error.message || "Erreur inconnue")); }
    finally { event.target.value = ""; }
  });
  $("#esp-ronaldo-zip").addEventListener("change", async event => {
    const file=event.target.files?.[0];
    if(!file)return;
    const status=$("#esp-ronaldo-status");
    try { await loadRonaldoZip(file); }
    catch(error) { status.textContent="Import impossible : "+(error.message||"Erreur inconnue"); message("Import Ronaldo impossible : "+(error.message||"Erreur inconnue")); }
    finally { event.target.value=""; }
  });

  $("#esp-christmas-draw-audio-pick").addEventListener("click", () => $("#esp-christmas-draw-audio-file").click());
  $("#esp-christmas-draw-audio-file").addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    const status = $("#esp-christmas-draw-audio-status");
    try {
      if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
      const extension = (file.name.split(".").pop() || "").toLowerCase();
      const mediaTypes = { mp3:"audio/mpeg", m4a:"audio/mp4", mp4:"video/mp4" };
      const contentType = mediaTypes[extension];
      if (!contentType || (file.type && ![contentType,"audio/mp3","audio/x-m4a"].includes(file.type.toLowerCase()))) {
        throw new Error("Choisis un fichier MP3, M4A ou MP4 avec une piste audio.");
      }
      if (file.size > 100 * 1024 * 1024) throw new Error("Le fichier dépasse la limite de 100 Mo.");
      status.textContent = "Envoi du fichier audio…";
      const path = "christmas/draw/" + Date.now() + "-" + crypto.randomUUID() + "." + extension;
      const { error } = await db.storage.from(BUCKET).upload(path,file,{cacheControl:"3600",upsert:false,contentType});
      if (error) throw error;
      const publicUrl = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      settings.christmasDrawMusicUrl = publicUrl;
      await saveSettings(true);
      window.ESP_CHRISTMAS_DRAW_MUSIC_URL = publicUrl;
      status.textContent = "Fichier audio ajouté et enregistré ✓";
      message("Fichier audio du tirage ajouté.");
    } catch (error) {
      status.textContent = "Échec de l’ajout : " + (error.message || "Erreur inconnue");
      message("Ajout du MP3 impossible : " + (error.message || "Erreur inconnue"));
    } finally { event.target.value = ""; }
  });
  $("#esp-christmas-draw-audio-remove").addEventListener("click", async () => {
    try {
      if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
      settings.christmasDrawMusicUrl = "";
      await saveSettings(true);
      window.ESP_CHRISTMAS_DRAW_MUSIC_URL = "";
      $("#esp-christmas-draw-audio-status").textContent = "Aucun MP3 ajouté.";
      message("Fichier audio du tirage retiré des réglages.");
    } catch (error) { message("Impossible de retirer le MP3 : " + error.message); }
  });

  $("#esp-save-appearance").onclick = async () => {
    try {
      await recordUndo("Modifier l'apparence générale");
    } catch (error) {
      message("Impossible de créer le point de retour : " + error.message);
      return;
    }
    const main = $("#esp-main-color").value;
    const background = $("#esp-bg-color").value;

    document.documentElement.style.setProperty("--yellow", main);
    document.documentElement.style.setProperty("--bg", background);

    settings.global ||= {};
    settings.global.mainColor = main;
    settings.global.backgroundColor = background;

    try {
      await saveSettings();
      message("Apparence enregistrée.");
    } catch (error) {
      message("Erreur : " + error.message);
    }
  };

  document.addEventListener("click", event => {
    // Owner-only tools embedded inside the public Giveaway/Reviews sections are
    // real controls, not editable page artwork. Never route their clicks to the
    // generic "Modifier l’élément" editor (including hidden file-input clicks).
    if (event.target.closest("#esp-giveaway-preview,#esp-feedback-refresh,[data-esp-no-edit],.esp-owner-only-tools,#esp-tab-draw,#esp-tab-ronaldo")) return;
    if (!owner || !editing || admin.classList.contains("open")) return;

    if (event.target.closest("#esp-edit-controls")) return;
    if (event.target.closest("#esp-admin,#esp-login,#esp-menu,.esp-toolbar")) return;

    // The main artwork is .esp-home-art (not #esp-payment-art). Catch it
    // before the generic .hero section editor so owners can upload directly
    // from the visible frame above the €4.50 price.
    const mainPaymentArtwork = event.target.closest(".esp-home-art");
    if (mainPaymentArtwork) { event.preventDefault(); event.stopPropagation(); openPaymentArtworkEditor(); return; }

    const paymentArt = event.target.closest("#esp-payment-art");
    if (paymentArt) { event.preventDefault(); event.stopPropagation(); openPaymentArtworkEditor(); return; }

    const card = event.target.closest(".archive-card");

    if (card) {
      event.preventDefault();
      event.stopPropagation();

      const item = allItems.find(entry =>
        String(entry.id) === String(card.dataset.catalogueId)
      );

      if (item) {
        openCoverEditor(item);
      } else if (card.dataset.catalogueSource === "github") {
        const image = card.querySelector(".cover img");
        const title = card.querySelector(".catalogue-title");
        const tag = card.querySelector(".card-tag");
        openCoverEditor({
          id: card.dataset.catalogueId,
          source: "github",
          title: { fr: title?.textContent || "", en: title?.textContent || "" },
          description: { fr: "", en: "" },
          category: (tag?.textContent || "unclassified").toLowerCase(),
          image_url: image?.currentSrc || image?.src || "",
          published: true,
          position: window.ESP_CATALOGUE?.getItems?.().length || 0
        });
      } else {
        message("Cette cover n'a pas pu être identifiée.");
      }
      return;
    }

    const premiumStamp = event.target.closest(".premium-aside");
    if (premiumStamp) {
      event.preventDefault();
      event.stopPropagation();
      openPremiumStampEditor(premiumStamp);
      return;
    }

    const heroStamp = event.target.closest(".hero-stamp");
    if (heroStamp) {
      event.preventDefault();
      event.stopPropagation();
      openHeroStampEditor(heroStamp);
      return;
    }

    const logo = event.target.closest(".brand-mark");
    if (logo) {
      event.preventDefault();
      event.stopPropagation();
      openLogoEditor(logo);
      return;
    }

    const image = event.target.closest("img");
    if (image && (image.closest(".brand") || image.closest(".hero"))) {
      event.preventDefault();
      event.stopPropagation();
      openImageEditor(image);
      return;
    }

    const editable = event.target.closest('[data-esp-editable="true"]');

    if (editable) {
      event.preventDefault();
      event.stopPropagation();
      openTextEditor(editable);
      return;
    }

    const section = event.target.closest(
      ".topline,.header,.hero,.ticker,.archive-section," +
      ".latest-section,.included-section,.premium-section," +
      ".faq-section,.footer,.header,.brand,main,body"
    );

    if (section) {
      event.preventDefault();
      event.stopPropagation();
      section.dataset.espKey ||= elementKey(section);
      openSectionEditor(section);
    }
  }, true);

  // Escape ferme les fenêtres de l'éditeur ; aucun raccourci clavier réservé à Windows/Edge.
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMenu();
      login.classList.remove("open");
      admin.classList.remove("open");
    }
  }, true);

  async function startDirectEditing() {
    await loadCatalogueAdmin();
    await loadSettings();
    sessionStartUndoDepth = Array.isArray(settings.undoStack) ? settings.undoStack.length : 0;
    editing = true;
    document.body.classList.add("esp-editing");
    prepareEditableElements();
    editControls.style.display = "flex";
    updateContextualActions();
    message("Mode propriétaire activé. Clique directement sur un élément du site pour le modifier.");
  }

  // Accès propriétaire par le bouton OWNER visible dans l’en-tête.
  const ownerEntry = document.getElementById("esp-owner-entry") || document.createElement("button");
  ownerEntry.id = "esp-owner-entry";
  ownerEntry.type = "button";
  ownerEntry.className = "esp-owner-entry";
  ownerEntry.textContent = "OWNER";
  ownerEntry.disabled = false;
  ownerEntry.title = "Owner login";
  ownerEntry.setAttribute("aria-label", "Owner login");
  if (!ownerEntry.dataset.espBound) {
    ownerEntry.dataset.espBound = "true";
    ownerEntry.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();
      if (ownerEntry.disabled) return;
      const previousLabel = ownerEntry.textContent;
      ownerEntry.disabled = true;
      ownerEntry.textContent = "CHECKING…";
      try {
        if (await checkOwner()) {
          admin.classList.remove("open");
          await startDirectEditing();
          updateContextualActions();
        } else {
          showLogin();
        }
      } catch (error) {
        console.error("[Satfeed Owner]", error);
        message("Impossible d'ouvrir le mode propriétaire : " + (error.message || "erreur de connexion Supabase"));
      } finally {
        ownerEntry.disabled = false;
        ownerEntry.textContent = previousLabel || "OWNER";
      }
    });
  }
  // Bouton OWNER visible dans l’en-tête, comme demandé.
  const headerActions = $(".header-actions") || $(".header");
  if (headerActions && !ownerEntry.isConnected) headerActions.prepend(ownerEntry);

  // Le seul accès OWNER est le bouton visible dans l’en-tête.

  async function finishDirectEditing() {
    if (!owner) return;
    const button = $("#esp-finish-edit-control");
    if (button) {
      button.disabled = true;
      button.textContent = "ENREGISTREMENT…";
    }
    try {
      // Chaque panneau sauvegarde déjà ses changements ; on force une dernière
      // écriture complète avant de quitter le mode édition.
      await saveSettings(true);
      editing = false;
      document.body.classList.remove("esp-editing");
      editControls.style.display = "none";
      updateContextualActions();
      closeMenu();

      message("Modifications enregistrées. Tu peux quitter le mode OWNER.");
    } catch (error) {
      message("La sauvegarde a échoué : " + error.message + ". Le mode édition reste ouvert.");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "TERMINER";
      }
    }
  }

  addCoverControl.addEventListener("click", async () => {
    try {
      if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
      await loadCatalogueAdmin();
      await loadSettings();
      openCoverEditor(null);
    } catch (error) { message("Ajout de cover impossible : " + error.message); }
  });
  addVideoControl.addEventListener("click", async () => {
    try {
      if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
      await loadCatalogueAdmin();
      await loadSettings();
      openCoverEditor(null, { forceCategory: "edits", videoOnly: true });
    } catch (error) { message("Ajout de vidéo impossible : " + error.message); }
  });
  manageCatalogueControl.addEventListener("click", async () => {
    try {
      if (!(await checkOwner())) throw new Error("Session propriétaire expirée.");
      await loadCatalogueAdmin();
      await loadSettings();
      const archive = $("#archive");
      if (archive) archive.scrollIntoView({behavior:"smooth",block:"start"});
    } catch (error) { message("Catalogue indisponible : " + error.message); }
  });
  function openPrivateDrawPreview() {
    try {
      if (!window.ESPChristmasDrawScene || typeof window.ESPChristmasDrawScene.preview !== "function") {
        message("L’animation de Noël n’est pas chargée. Recharge la page puis réessaie.");
        return;
      }
      if (document.getElementById("esp-draw-scene")) return;
      window.ESPChristmasDrawScene.preview();
      if (!document.getElementById("esp-draw-scene")) {
        message("L’aperçu n’a pas pu s’ouvrir. Recharge la page et réessaie.");
      }
    } catch (error) {
      console.error("[ESP giveaway preview]", error);
      message("Impossible d’ouvrir l’aperçu : " + (error.message || "erreur inconnue"));
    }
  }
  const giveawayPreviewButton = document.createElement("button");
  giveawayPreviewButton.id = "esp-giveaway-preview";
  giveawayPreviewButton.className = "esp-context-action";
  giveawayPreviewButton.type = "button";
  giveawayPreviewButton.textContent = "TESTER L’ANIMATION";
  giveawayPreviewButton.title = "Prévisualiser l’animation avec le faux gagnant CACA, sans modifier le vrai tirage";
  if (giveawaySection) giveawaySection.append(giveawayPreviewButton);
  giveawayPreviewButton.addEventListener("click", async event => {
    event.preventDefault();
    event.stopPropagation();
    if (!(await checkOwner()) || !editing) return;
    openPrivateDrawPreview();
  });

  exitOwnerControl.addEventListener("click", async () => {
    const accepted = window.confirm("Quitter le mode OWNER et fermer ta session sur cet appareil ?");
    if (!accepted) return;
    await db.auth.signOut();
    owner = false; editing = false;
    document.body.classList.remove("esp-editing");
    editControls.style.display = "none";
    toolbar.style.display = "none";
    closeMenu();
    message("Session OWNER fermée.");
  });
  resetEditControl.addEventListener("click", async () => {
    if (!owner || !editing) return;
    const accepted = window.confirm("Annuler toutes les modifications faites depuis l'ouverture de cette session OWNER ? Les changements précédents resteront conservés.");
    if (!accepted) return;
    let guard = 0;
    while ((settings.undoStack?.length || 0) > sessionStartUndoDepth && guard++ < 60) {
      const before = settings.undoStack.length;
      await undoLastChange();
      if ((settings.undoStack?.length || 0) >= before) break;
    }
    message("Retour à l'état du début de cette session terminé.");
  });

  saveEditControl.addEventListener("click", async () => {
    saveEditControl.disabled = true;
    saveEditControl.textContent = "ENREGISTREMENT…";
    try { await saveSettings(); }
    catch (error) { message("Sauvegarde impossible : " + error.message); }
    finally { saveEditControl.disabled = false; saveEditControl.textContent = "ENREGISTRER"; }
  });
  finishEditControl.addEventListener("click", finishDirectEditing);
  undoControl.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    undoLastChange();
  });
  document.addEventListener("keydown", event => {
    if (owner && editing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      const active = document.activeElement;
      if (active && ["INPUT","TEXTAREA","SELECT"].includes(active.tagName)) return;
      event.preventDefault();
      undoLastChange();
    }
  });

  db.auth.onAuthStateChange((_event, session) => {
    if (!isOwnerSession(session)) {
      owner = false;
      document.documentElement.removeAttribute("data-esp-owner");
    } else {
      checkOwner().catch(error => {
        owner = false;
        document.documentElement.removeAttribute("data-esp-owner");
        console.warn("[Satfeed Owner auth state]", error.message);
      });
    }

    if (!owner) {
      admin.classList.remove("open");
      toolbar.style.display = "none";
      editing = false;
      document.body.classList.remove("esp-editing");
      editControls.style.display = "none";
    }
  });

  // Au chargement, le propriétaire conserve la navigation normale.
  // L'administration s'ouvre via le bouton discret, le raccourci ou les 5 taps mobile.
  // Charge aussi les réglages publics au démarrage : les images personnalisées
  // (dont le visuel au-dessus de PayPal) doivent apparaître pour tous les visiteurs.
  loadSettings().catch(error => {
    console.warn("SITE SETTINGS :", error.message);
  });
  checkOwner().catch(error => {
    console.warn("ADMIN :", error.message);
  });
})();
