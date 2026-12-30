
(() => {
  "use strict";
  const root = document.getElementById("download");
  if (!root) return;
  const platformSelect = document.getElementById("esp-download-platform");
  const list = document.getElementById("esp-download-list");
  const listWrap = document.getElementById("esp-download-list-wrap");
  const platformTitle = document.getElementById("esp-download-platform-title");
  const loginButton = document.getElementById("esp-download-login");
  const message = document.getElementById("esp-download-access-message");
  const widget = document.getElementById("esp-download-telegram-widget");
  const contact = document.getElementById("esp-download-contact");
  const access = document.getElementById("esp-download-access");
  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const BOT_USERNAME = "EuropeanSatfeedManagerGrinta_Bot";
  const installers = {
    windows: [
      { title:"European Satfeed Premium — Windows x64 MSI", file:"Installer MSI (.msi)", size:"Taille à confirmer", type:"MSI", url:"" },
      { title:"European Satfeed Premium — Windows x64 NSIS", file:"Installer NSIS (.exe)", size:"Taille à confirmer", type:"EXE", url:"" }
    ],
    macos: [],
    ios: [],
    android: []
  };
  let supabaseClient = null;
  let widgetLoaded = false;
  function getClient() {
    if (supabaseClient) return supabaseClient;
    if (!window.supabase?.createClient) return null;
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:false }
    });
    return supabaseClient;
  }
  function renderPlatform() {
    const key = platformSelect.value;
    const names = {windows:"Windows downloads",macos:"macOS downloads",ios:"iOS download",android:"Android download"};
    platformTitle.textContent = names[key] || "Downloads";
    const rows = installers[key] || [];
    list.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("div");
      empty.className = "esp-download-empty";
      empty.textContent = key === "ios" ? "TestFlight / App Store — bientôt disponible." : key === "android" ? "APK Android / Play Store — bientôt disponible." : "Package macOS — bientôt disponible.";
      list.append(empty);
      return;
    }
    rows.forEach(item => {
      const card = document.createElement("article");
      card.className = "esp-download-card";
      const main = document.createElement("div");
      main.className = "esp-download-card-main";
      const icon = document.createElement("span");
      icon.className = "esp-download-file-icon";
      icon.textContent = item.type;
      const copy = document.createElement("div");
      const title = document.createElement("p");
      title.className = "esp-download-file-title";
      title.textContent = item.title;
      const meta = document.createElement("p");
      meta.className = "esp-download-file-meta";
      meta.textContent = item.file + " · " + item.size;
      copy.append(title,meta);
      main.append(icon,copy);
      const action = document.createElement("a");
      action.className = "esp-download-action";
      action.textContent = item.url ? "Download ↓" : "Coming soon";
      action.href = item.url || "#";
      if (!item.url) {
        action.setAttribute("aria-disabled","true");
        action.addEventListener("click", e => e.preventDefault());
      } else {
        action.rel = "noopener";
      }
      card.append(main,action);
      list.append(card);
    });
  }
  function setVerified(isVerified) {
    listWrap.hidden = !isVerified;
    loginButton.hidden = isVerified;
    widget.hidden = true;
    contact.hidden = isVerified;
    message.textContent = isVerified ? "Ton compte Telegram est vérifié. Les téléchargements sont déverrouillés." : "Ton compte Telegram n'est pas encore lié à un accès Premium.";
  }
  function loadTelegramWidget() {
    if (widgetLoaded) { widget.hidden = false; return; }
    widgetLoaded = true;
    widget.hidden = false;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login", BOT_USERNAME);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-onauth", "onEspTelegramAuth(user)");
    script.setAttribute("data-request-access", "write");
    widget.append(script);
    message.textContent = "Connecte-toi avec Telegram. La validation Premium est effectuée côté serveur.";
  }
  window.onEspTelegramAuth = async function(telegramUser) {
    const client = getClient();
    if (!client) {
      message.textContent = "Le service de connexion n'est pas disponible dans ce navigateur.";
      return;
    }
    loginButton.disabled = true;
    loginButton.textContent = "VÉRIFICATION TELEGRAM…";
    try {
      const response = await fetch(SUPABASE_URL + "/functions/v1/buyer-auth-link", {
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "apikey":SUPABASE_ANON_KEY
        },
        body:JSON.stringify({telegram:telegramUser})
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.linked || !result.approved || !result.token_hash || !result.email) {
        message.textContent = result.message || "Ton compte Telegram n'est pas encore lié à un accès Premium.";
        contact.hidden = false;
        widget.hidden = true;
        return;
      }
      const auth = await client.auth.verifyOtp({
        email:result.email,
        token_hash:result.token_hash,
        type:"magiclink"
      });
      if (auth.error) throw auth.error;
      const state = await client.rpc("buyer_get_my_access_state");
      if (state.error || !state.data?.linked || !state.data?.approved) {
        throw new Error("premium_access_not_confirmed");
      }
      setVerified(true);
    } catch (_) {
      message.textContent = "Impossible de terminer la vérification. Réessaie dans quelques instants.";
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "Continue with Telegram ↗";
    }
  };
  loginButton.addEventListener("click",loadTelegramWidget);
  platformSelect.addEventListener("change",renderPlatform);
  renderPlatform();

  function route() {
    const isDownload = location.hash === "#download";
    root.hidden = !isDownload;
    document.body.classList.toggle("esp-download-route",isDownload);
    if (isDownload) {
      platformSelect.value = platformSelect.value || "windows";
      renderPlatform();
      root.scrollIntoView({block:"start"});
      const client = getClient();
      if (client) {
        client.auth.getSession().then(({data}) => {
          if (data.session?.access_token) {
            client.rpc("buyer_get_my_access_state").then(({data:state,error}) => {
              if (!error && state?.linked && state?.approved) setVerified(true);
              else if (!error && state?.linked && !state?.approved) {
                loginButton.hidden = true;
                message.textContent = "Ton compte Telegram n'est pas encore lié à un accès Premium.";
                contact.hidden = false;
              }
            });
          }
        }).catch(() => {});
      }
    }
  }
  window.addEventListener("hashchange",route);
  route();
})();
