(() => {
  "use strict";
  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const TELEGRAM_BOT = "EuropeanSatfeedManagerGrinta_Bot";
  const $ = (id) => document.getElementById(id);
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const nativeMode = new URLSearchParams(window.location.search).get("native") === "1";
  let telegramPayload = null;
  let platform = "Windows";
  let ownerMode = false;
  let nativeHandoffStarted = false;

  const show = (id) => $(id).classList.remove("hidden");
  const hide = (id) => $(id).classList.add("hidden");
  function showDenied(message) {
    hide("entry"); hide("gmail-step"); hide("downloads"); show("denied");
    $("denied-message").textContent = message;
  }
  function packageFormat(fileName) {
    const ext = String(fileName || "").split(".").pop().toUpperCase();
    return ext && ext !== String(fileName).toUpperCase() ? "." + ext : "PACKAGE";
  }
  function renderPackageList(items) {
    const host = $("packages");
    host.replaceChildren();
    const available = items.filter(pkg => pkg.platform === platform);
    const visible = ownerMode ? available : available.filter(pkg => pkg.status === "published");
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "intro";
      empty.textContent = ownerMode ? "No packages for this platform yet." : "No published packages yet.";
      host.append(empty);
      return;
    }
    visible.forEach(pkg => {
      const card = document.createElement("article");
      card.className = "package";
      const top = document.createElement("div"); top.className = "package-top";
      const copy = document.createElement("div");
      const title = document.createElement("h2"); title.textContent = pkg.title;
      const subtitle = document.createElement("p"); subtitle.textContent = (pkg.version || "") + (pkg.file_name ? " · " + pkg.file_name : "");
      copy.append(title, subtitle);
      const format = document.createElement("span"); format.className = "format"; format.textContent = packageFormat(pkg.file_name);
      top.append(copy, format);
      card.append(top);
      if (pkg.status === "published") {
        const button = document.createElement("button");
        button.type = "button"; button.className = "primary"; button.textContent = "Download";
        button.addEventListener("click", () => downloadPackage(pkg.id, button));
        card.append(button);
      } else {
        const status = document.createElement("span");
        status.className = "coming";
        status.textContent = pkg.status === "disabled" ? "HIDDEN" : "COMING SOON";
        card.append(status);
      }
      host.append(card);
    });
  }
  async function loadPackages() {
    const result = await supabase.rpc(ownerMode ? "buyer_owner_list_download_packages" : "buyer_list_download_packages");
    if (result.error) {
      $("packages").textContent = "Unable to load packages. Please try again.";
      return;
    }
    renderPackageList(result.data || []);
  }
  async function downloadPackage(packageId, button) {
    const previous = button.textContent;
    button.disabled = true; button.textContent = "Preparing secure link…";
    try {
      const result = await supabase.functions.invoke("buyer-package-download", { body: { package_id: packageId } });
      if (result.error || !result.data?.signed_url) throw new Error(result.data?.error || result.error?.message || "download_unavailable");
      window.location.assign(result.data.signed_url);
    } catch (error) {
      button.disabled = false; button.textContent = previous;
      $("entry-status").textContent = "Download unavailable: " + (error.message || "Please try again.");
    }
  }
  async function loadOwnerPackages() {
    if (!ownerMode) return;
    const host = $("owner-package-list"); host.replaceChildren();
    const result = await supabase.rpc("buyer_owner_list_download_packages");
    if (result.error) { host.textContent = "Unable to load package controls."; return; }
    if (!result.data?.length) { host.textContent = "No packages uploaded yet."; return; }
    result.data.forEach(pkg => {
      const row = document.createElement("div"); row.className = "owner-package-row";
      const label = document.createElement("strong");
      label.textContent = pkg.platform + " · " + pkg.title + " · " + pkg.version;
      const select = document.createElement("select");
      [["coming_soon","Coming Soon"],["published","Published"],["disabled","Hidden"]].forEach(([value,text]) => {
        const option = document.createElement("option"); option.value = value; option.textContent = text; select.append(option);
      });
      select.value = pkg.status;
      const save = document.createElement("button"); save.type = "button"; save.className = "owner-save"; save.textContent = "Save";
      save.addEventListener("click", async () => {
        save.disabled = true;
        const update = await supabase.rpc("buyer_owner_set_package_status", { p_package_id: pkg.id, p_status: select.value });
        save.disabled = false;
        if (update.error) { save.textContent = "Error"; return; }
        save.textContent = "Saved";
        await loadPackages();
        await loadOwnerPackages();
      });
      row.append(label, select, save); host.append(row);
    });
  }
  async function showPackages() {
    hide("entry"); hide("gmail-step"); hide("denied"); show("downloads");
    $("access-badge").textContent = ownerMode ? "OWNER" : "VERIFIED MEMBER";
    if (ownerMode) show("owner-panel"); else hide("owner-panel");
    await loadPackages();
    if (ownerMode) await loadOwnerPackages();
    if (nativeMode) await handoffNativeSession();
  }
  async function handoffNativeSession() {
    if (nativeHandoffStarted) return;
    nativeHandoffStarted = true;
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) { nativeHandoffStarted = false; return; }
    $("entry-status").textContent = "Opening the verified session in the app…";
    const result = await supabase.functions.invoke("buyer-native-handoff", { body: { action: "create" } });
    if (result.error || !result.data?.redirect_url) {
      nativeHandoffStarted = false;
      $("entry-status").textContent = "The app handoff could not be completed. Continue in this portal.";
      return;
    }
    window.location.replace(result.data.redirect_url);
  }
  async function checkMembership() {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      showDenied("No confirmed Gmail session. Start Telegram verification and confirm your Gmail.");
      return;
    }
    const gmail = await supabase.rpc("buyer_sync_verified_gmail");
    if (gmail.error || gmail.data !== true) {
      showDenied("The Gmail address is not confirmed or linked to this account.");
      return;
    }
    const result = await supabase.rpc("buyer_get_my_access_state");
    const state = result.data || {};
    ownerMode = state.role === "owner" || state.is_owner === true;
    if (state.status === "pending") { showDenied("Your access request is still pending approval."); return; }
    if (state.status === "banned") { showDenied("Your access has been restricted. DM @Njr_edit_10."); return; }
    if (state.status === "unlinked" || state.status === "not_registered") {
      showDenied("You are not a European Satfeed Premium buyer yet. DM @Njr_edit_10 to buy."); return;
    }
    if (result.error || state.linked !== true || state.verified !== true ||
        (!ownerMode && (state.approved !== true || state.gmail_approved !== true)) ||
        (ownerMode && state.gmail_approved !== true)) {
      showDenied("Access requires a verified Telegram identity and confirmed Gmail. Buyers must also be approved.");
      return;
    }
    await showPackages();
  }
  window.onTelegramAuth = async (payload) => {
    telegramPayload = payload;
    $("entry-status").textContent = "Telegram identity received. Confirm the linked Gmail address.";
    hide("entry"); show("gmail-step");
  };
  function mountTelegramWidget() {
    const host = $("telegram-widget"); host.replaceChildren();
    const script = document.createElement("script"); script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login", TELEGRAM_BOT);
    script.setAttribute("data-size", "large"); script.setAttribute("data-userpic", "false");
    script.setAttribute("data-request-access", "write"); script.setAttribute("data-onauth", "onTelegramAuth(user)");
    host.append(script);
    $("entry-status").textContent = "Sign in securely with Telegram.";
  }
  mountTelegramWidget();
  $("gmail-form").addEventListener("submit", async event => {
    event.preventDefault();
    const email = $("gmail").value.trim().toLowerCase();
    if (!/^[^\s@]+@gmail\.com$/.test(email)) { $("gmail-status").textContent = "Enter a valid Gmail address."; return; }
    $("gmail-status").textContent = "Sending the confirmation link…";
    const result = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href } });
    if (result.error) { $("gmail-status").textContent = "Unable to send the link: " + result.error.message; return; }
    try { sessionStorage.setItem("esp-pending-telegram", JSON.stringify(telegramPayload)); } catch (_) {}
    $("gmail-status").textContent = "Open the confirmation link sent to your Gmail on this device.";
  });
  let linkingInProgress = false;
  async function finishTelegramLink() {
    if (linkingInProgress) return;
    linkingInProgress = true;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) return;
      let payload = telegramPayload;
      if (!payload) { try { payload = JSON.parse(sessionStorage.getItem("esp-pending-telegram") || "null"); } catch (_) {} }
      if (!payload) { await checkMembership(); return; }
      $("gmail-status").textContent = "Verifying Telegram and Gmail…";
      const response = await fetch(SUPABASE_URL + "/functions/v1/buyer-auth-link", {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + sessionData.session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ telegram: payload })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages = {
          not_registered: "You are not a European Satfeed Premium buyer yet. DM @Njr_edit_10 to buy.",
          not_approved: "You are not a European Satfeed Premium buyer yet. DM @Njr_edit_10 to buy.",
          pending: "Your access request is still pending approval.",
          banned: "Your access has been restricted. DM @Njr_edit_10."
        };
        showDenied(messages[body.status] || "Telegram and Gmail verification failed. Please try again.");
        return;
      }
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error || !refreshed.data.session) { showDenied("The secure session could not be refreshed. Sign in again."); return; }
      const sync = await supabase.rpc("buyer_sync_verified_gmail");
      if (sync.error || sync.data !== true) { showDenied("The confirmed Gmail could not be linked to this membership."); return; }
      try { sessionStorage.removeItem("esp-pending-telegram"); } catch (_) {}
      await checkMembership();
    } finally { linkingInProgress = false; }
  }
  $("owner-upload-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!ownerMode) { $("owner-upload-status").textContent = "Owner access required."; return; }
    const { data: sessionData } = await supabase.auth.getSession();
    const file = $("package-file").files[0];
    if (!sessionData.session || !file) { $("owner-upload-status").textContent = "Reconnect and choose a package file."; return; }
    const platformName = $("package-platform").value;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = "packages/" + platformName + "/" + Date.now() + "-" + safeName;
    $("owner-upload-status").textContent = "Uploading to private storage…";
    const upload = await supabase.storage.from("buyer-downloads").upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" });
    if (upload.error) { $("owner-upload-status").textContent = "Upload failed: " + upload.error.message; return; }
    const saved = await supabase.rpc("buyer_owner_upsert_download_package", {
      p_platform: platformName, p_title: $("package-title").value.trim(),
      p_version: $("package-version").value.trim() || "Coming Soon",
      p_file_name: file.name, p_storage_path: path, p_status: $("package-status").value
    });
    if (saved.error) { $("owner-upload-status").textContent = "Private file stored, but package details could not be saved."; return; }
    $("owner-upload-status").textContent = "Package uploaded to private storage.";
    $("owner-upload-form").reset();
    await loadPackages(); await loadOwnerPackages();
  });
  $("platforms").addEventListener("click", event => {
    const button = event.target.closest("button[data-platform]");
    if (!button) return;
    platform = button.dataset.platform;
    $("platforms").querySelectorAll("button").forEach(item => item.classList.toggle("active", item === button));
    loadPackages();
  });
  supabase.auth.onAuthStateChange((_event, session) => { if (session) setTimeout(() => { finishTelegramLink(); }, 0); });
  supabase.auth.getSession().then(({ data }) => { if (data.session) finishTelegramLink(); });
})();
