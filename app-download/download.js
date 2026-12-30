(() => {
  "use strict";
  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const TELEGRAM_BOT = "EuropeanSatfeedManagerGrinta_Bot";
  const $ = (id) => document.getElementById(id);
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  let telegramPayload = null;
  let platform = "Windows";
  let ownerMode = false;
  const show = (id) => $(id).classList.remove("hidden");
  const hide = (id) => $(id).classList.add("hidden");
  function showDenied(message) { hide("entry"); hide("gmail-step"); hide("downloads"); show("denied"); $("denied-message").textContent = message; }
  function showPackages() {
    hide("entry"); hide("gmail-step"); hide("denied"); show("downloads");
    const packages = $("packages"); packages.replaceChildren();
    const definitions = {
      Windows:[["Windows x64 Installer · MSI",".MSI","Windows Installer package"],["Windows x64 Installer · EXE",".EXE","Executable installer"]],
      macOS:[["European Satfeed Premium · macOS",".DMG","Universal macOS installer"]],
      iOS:[["European Satfeed Premium · iOS","iOS","TestFlight / App Store release"]],
      Android:[["European Satfeed Premium · Android",".APK","Android application package"]]
    };
    definitions[platform].forEach(([name,format,detail]) => {
      const card=document.createElement("article");card.className="package";
      const top=document.createElement("div");top.className="package-top";
      const copy=document.createElement("div");const h=document.createElement("h2");h.textContent=name;const p=document.createElement("p");p.textContent=detail;copy.append(h,p);
      const badge=document.createElement("span");badge.className="format";badge.textContent=format;top.append(copy,badge);
      const status=document.createElement("span");status.className="coming";status.textContent="COMING SOON";
      card.append(top,status);packages.append(card);
    });
    if(ownerMode) show("owner-panel"); else hide("owner-panel");
  }
  async function checkMembership() {
    const {data:{session}}=await supabase.auth.getSession();
    if(!session){showDenied("Aucune session Gmail confirmée. Recommence la connexion Telegram puis valide ton Gmail.");return;}
    const gmail=await supabase.rpc("buyer_sync_verified_gmail");
    if(gmail.error || gmail.data!==true){showDenied("Le Gmail n'est pas confirmé ou ne correspond pas au compte autorisé. Vérifie ton adresse puis contacte le support.");return;}
    const result=await supabase.rpc("buyer_get_my_access_state");
    const state=result.data||{};
    ownerMode=state.role==="owner" || state.is_owner===true;
    if(result.error || state.linked!==true || state.verified!==true ||
       (!ownerMode && (state.approved!==true || state.gmail_approved!==true))){
      showDenied("Accès refusé : il faut un Telegram vérifié, un buyer au statut approved et un Gmail confirmé et approuvé.");
      return;
    }
    $("access-badge").textContent=ownerMode?"OWNER":"VERIFIED MEMBER";
    showPackages();
    if(ownerMode) await loadOwnerPackages();
  }
  async function loadOwnerPackages() {
    if(!ownerMode) return;
    const host=$("owner-package-list");
    host.replaceChildren();
    const result=await supabase.rpc("buyer_owner_list_download_packages");
    if(result.error){host.textContent="Unable to load package controls: "+result.error.message;return;}
    if(!result.data?.length){host.textContent="No packages uploaded yet.";return;}
    result.data.forEach(pkg=>{
      const row=document.createElement("div");row.className="owner-package-row";
      const label=document.createElement("strong");label.textContent=pkg.platform+" · "+pkg.title+" ("+pkg.version+")";
      const select=document.createElement("select");
      [["coming_soon","Coming soon"],["published","Published"],["disabled","Hidden"]].forEach(([value,text])=>{const option=document.createElement("option");option.value=value;option.textContent=text;select.append(option);});
      select.value=pkg.status;
      const save=document.createElement("button");save.type="button";save.className="owner-save";save.textContent="Save status";
      save.addEventListener("click",async()=>{
        save.disabled=true;
        const update=await supabase.rpc("buyer_owner_upsert_download_package",{p_platform:pkg.platform,p_title:pkg.title,p_version:pkg.version,p_file_name:pkg.file_name,p_storage_path:pkg.storage_path,p_status:select.value});
        save.disabled=false;
        if(update.error){save.textContent="Error";return;}
        save.textContent="Saved";
      });
      row.append(label,select,save);host.append(row);
    });
  }
  window.onTelegramAuth = async (payload) => {
    telegramPayload=payload;
    $("entry-status").textContent="Identité Telegram reçue. Confirme maintenant le Gmail lié à ton Premium.";
    hide("entry");show("gmail-step");
  };
  $("telegram-start").addEventListener("click", () => {
    const host=$("telegram-widget");host.replaceChildren();
    const script=document.createElement("script");script.async=true;script.src="https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login",TELEGRAM_BOT);
    script.setAttribute("data-size","large");script.setAttribute("data-userpic","false");
    script.setAttribute("data-request-access","write");script.setAttribute("data-onauth","onTelegramAuth(user)");
    host.append(script);
    $("entry-status").textContent="Le widget Telegram sécurisé va s'ouvrir ci-dessus.";
  });
  $("gmail-form").addEventListener("submit",async event=>{
    event.preventDefault();
    const email=$("gmail").value.trim().toLowerCase();
    if(!/^[^\s@]+@gmail\.com$/.test(email)){ $("gmail-status").textContent="Utilise une adresse Gmail valide.";return; }
    $("gmail-status").textContent="Envoi du lien de confirmation…";
    const result=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:window.location.href}});
    if(result.error){$("gmail-status").textContent="Impossible d'envoyer le lien : "+result.error.message;return;}
    try{sessionStorage.setItem("esp-pending-telegram",JSON.stringify(telegramPayload));}catch(_){}
    $("gmail-status").textContent="Vérifie ta boîte Gmail et ouvre le lien de confirmation sur cet appareil.";
  });
  let linkingInProgress = false;
  async function finishTelegramLink() {
    if (linkingInProgress) return;
    linkingInProgress=true;
    try {
      const {data:{session}}=await supabase.auth.getSession();
      if(!session)return;
      let payload=telegramPayload;
      if(!payload){try{payload=JSON.parse(sessionStorage.getItem("esp-pending-telegram")||"null");}catch(_){}}
      if(!payload){await checkMembership();return;}
      $("gmail-status").textContent="Vérification finale des deux identités…";
      const response=await fetch(SUPABASE_URL+"/functions/v1/buyer-auth-link",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({telegram:payload})});
      const body=await response.json().catch(()=>({}));
      if(!response.ok){showDenied(body.status==="not_approved"?"Ton compte Telegram n'est pas encore approuvé. Contacte le support.":"La vérification Telegram/Gmail a échoué. Contacte le support si le problème persiste.");return;}
      ownerMode=body.role==="owner" || body.is_owner===true;
      $("access-badge").textContent=ownerMode?"OWNER":"VERIFIED MEMBER";
      const refreshed=await supabase.auth.refreshSession();
      if(refreshed.error || !refreshed.data.session){showDenied("La session sécurisée ne peut pas être actualisée. Recommence la connexion.");return;}
      const sync=await supabase.rpc("buyer_sync_verified_gmail");
      if(sync.error || sync.data!==true){showDenied("Le compte Telegram est reconnu, mais le Gmail confirmé ne peut pas être associé à ton accès.");return;}
      try{sessionStorage.removeItem("esp-pending-telegram");}catch(_){}
      await checkMembership();
    } finally {
      linkingInProgress=false;
    }
  }
  $("owner-upload-form").addEventListener("submit",async event=>{
    event.preventDefault();
    if(!ownerMode){$("owner-upload-status").textContent="Owner access required.";return;}
    const {data:{session}}=await supabase.auth.getSession();
    const file=$("package-file").files[0];
    if(!session || !file){$("owner-upload-status").textContent="Reconnect and choose a package file.";return;}
    const platformName=$("package-platform").value;
    const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
    const path="packages/"+platformName+"/"+Date.now()+"-"+safeName;
    $("owner-upload-status").textContent="Uploading to private storage…";
    const upload=await supabase.storage.from("buyer-downloads").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});
    if(upload.error){$("owner-upload-status").textContent="Upload failed: "+upload.error.message;return;}
    const saved=await supabase.rpc("buyer_owner_upsert_download_package",{
      p_platform:platformName,p_title:$("package-title").value.trim(),
      p_version:$("package-version").value.trim()||"Coming soon",
      p_file_name:file.name,p_storage_path:path,p_status:$("package-status").value
    });
    if(saved.error){$("owner-upload-status").textContent="File stored privately, but package metadata failed: "+saved.error.message;return;}
    $("owner-upload-status").textContent="Private package uploaded. It remains Coming Soon and has no public link.";
    $("owner-upload-form").reset();
    await loadOwnerPackages();
  });
  $("platforms").addEventListener("click",event=>{
    const button=event.target.closest("button[data-platform]");if(!button)return;
    platform=button.dataset.platform;
    $("platforms").querySelectorAll("button").forEach(item=>item.classList.toggle("active",item===button));
    showPackages();
  });
  supabase.auth.onAuthStateChange((_event,session)=>{if(session)setTimeout(()=>{finishTelegramLink();},0);});
  supabase.auth.getSession().then(({data})=>{if(data.session)finishTelegramLink();});
})();