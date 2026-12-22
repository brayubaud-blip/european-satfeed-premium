/* EUROPEAN SATFEED PREMIUM — PUBLIC SITE */
"use strict";

(() => {
  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";

  const GITHUB_COVERS_URL =
    "https://api.github.com/repos/brayubaud-blip/european-satfeed-premium/contents/covers";

  const $ = (selector, root = document) => root.querySelector(selector);

  const LANGUAGE_OPTIONS = [
    { code:"fr", name:"Français", native:"Français", flag:"🇫🇷" },
    { code:"en", name:"English", native:"English", flag:"🇬🇧" },
    { code:"es", name:"Español", native:"Español", flag:"🇪🇸" },
    { code:"uk", name:"Українська", native:"Українська", flag:"🇺🇦" },
    { code:"zh", name:"中文", native:"中文", flag:"🇨🇳" },
    { code:"ar", name:"العربية", native:"العربية", flag:"🌙" }
  ];
  let language = (() => {
    try {
      const saved = localStorage.getItem("esp-language");
      if (LANGUAGE_OPTIONS.some(item => item.code === saved)) return saved;
    } catch (_) {}
    return "en";
  })();
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  let activeFilter = "all";
  window.ESP_ACTIVE_CATALOGUE_FILTER = activeFilter;
  const CATALOGUE_PAGE_SIZE = 4;
  let cardsLimit = CATALOGUE_PAGE_SIZE;
  let catalogueExpanded = false;
  let catalogueItems = [];
  let loadingPromise = null;
  let viewerItems = [];
  let viewerIndex = 0;
  let lightbox = null;
  const FAVORITES_STORAGE_KEY = "esp-cover-favorites";
  let favoriteIds = (() => {
    try {
      const stored = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]");
      return new Set(Array.isArray(stored) ? stored.map(String) : []);
    } catch (_) {
      return new Set();
    }
  })();

  function favoriteKey(item) {
    return String(item.source || "supabase") + ":" + String(item.id);
  }

  function saveFavoriteIds() {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favoriteIds]));
      return true;
    } catch (error) {
      console.warn("Impossible d'enregistrer les favoris sur cet appareil :", error);
      return false;
    }
  }

  function favoriteLabel(isFavorite) {
    if (language === "fr") return isFavorite ? t("favorited") : t("favorite");
    return isFavorite ? t("favorited") : t("favorite");
  }

  const EDIT_REACTION_OPTIONS = ["❤️","🔥","🐐","👏","😍"];
  const EDIT_REACTION_SESSION_KEY = "esp-public-edit-reaction-session";
  let editReactionSession = "";
  let editReactionCounts = new Map();
  let myEditReactions = new Map();

  function getEditReactionSession() {
    if (editReactionSession) return editReactionSession;
    try {
      editReactionSession = localStorage.getItem(EDIT_REACTION_SESSION_KEY) || "";
      if (!editReactionSession) {
        editReactionSession = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + "-" + Math.random().toString(36).slice(2)) + "-esp";
        localStorage.setItem(EDIT_REACTION_SESSION_KEY, editReactionSession);
      }
    } catch (_) {
      editReactionSession = "guest-" + Math.random().toString(36).slice(2) + Date.now();
    }
    return editReactionSession;
  }

  async function loadEditReactionCounts() {
    const ids = catalogueItems.filter(item => normalizeCategory(item.category) === "edits").map(item => String(item.id)).filter(Boolean);
    if (!ids.length) return;
    try {
      const url = new URL(SUPABASE_URL + "/rest/v1/site_edit_reactions");
      url.searchParams.set("select", "content_id,reaction,session_key");
      url.searchParams.set("content_id", "in.(" + ids.join(",") + ")");
      const response = await fetch(url, {headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY},cache:"no-store"});
      if (!response.ok) return;
      const rows = await response.json();
      const counts = new Map();
      const mine = new Map();
      const session = getEditReactionSession();
      rows.forEach(row => {
        const key = String(row.content_id) + "|" + row.reaction;
        counts.set(key, (counts.get(key) || 0) + 1);
        if (row.session_key === session) mine.set(String(row.content_id), row.reaction);
      });
      editReactionCounts = counts;
      myEditReactions = mine;
      document.querySelectorAll(".edit-reactions[data-content-id]").forEach(host => {
        const item = catalogueItems.find(entry => String(entry.id) === host.dataset.contentId);
        if (item) renderEditReactionBar(item, host);
      });
    } catch (error) {
      console.warn("Public edit reactions unavailable:", error);
    }
  }

  async function changeEditReaction(item, host, emoji) {
    const id = String(item.id);
    const session = getEditReactionSession();
    const current = myEditReactions.get(id);
    const url = new URL(SUPABASE_URL + "/rest/v1/site_edit_reactions");
    url.searchParams.set("content_id", "eq." + id);
    url.searchParams.set("session_key", "eq." + session);
    const headers = {apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY,"Content-Type":"application/json","x-esp-session-key":session,Prefer:"return=minimal"};
    let response;
    if (current === emoji) {
      response = await fetch(url, {method:"DELETE",headers});
    } else if (current) {
      response = await fetch(url, {method:"DELETE",headers});
      if (!response.ok) throw new Error("Suppression impossible (HTTP " + response.status + ")");
      response = await fetch(SUPABASE_URL + "/rest/v1/site_edit_reactions", {method:"POST",headers,body:JSON.stringify({content_id:id,session_key:session,reaction:emoji})});
    } else {
      response = await fetch(SUPABASE_URL + "/rest/v1/site_edit_reactions", {method:"POST",headers,body:JSON.stringify({content_id:id,session_key:session,reaction:emoji})});
    }
    if (!response.ok) throw new Error("Enregistrement impossible (HTTP " + response.status + ")");
    await loadEditReactionCounts();
    renderEditReactionBar(item, host);
  }

  function renderEditReactionBar(item, host) {
    host.replaceChildren();
    const id = String(item.id);
    const mine = myEditReactions.get(id);
    EDIT_REACTION_OPTIONS.forEach(emoji => {
      const count = editReactionCounts.get(id + "|" + emoji) || 0;
      if (!count) return;
      const pill = document.createElement(mine === emoji ? "button" : "span");
      pill.className = "edit-reaction-count" + (mine === emoji ? " is-active" : "");
      pill.textContent = emoji + " " + count;
      if (mine === emoji) {
        pill.type = "button";
        pill.title = "Retirer ma réaction";
        pill.setAttribute("aria-label", "Retirer ma réaction " + emoji);
        pill.addEventListener("click", async event => {
          event.preventDefault(); event.stopPropagation(); pill.disabled = true;
          try { await changeEditReaction(item, host, emoji); }
          catch (error) { pill.disabled = false; console.warn("Unable to remove public edit reaction:", error); window.alert("Impossible de retirer la réaction : " + error.message); }
        });
      }
      host.append(pill);
    });
    const add = document.createElement("button");
    add.type = "button";
    add.className = "edit-reaction-add";
    add.textContent = "+";
    add.setAttribute("aria-label", "Ajouter une réaction");
    add.title = "Ajouter une réaction";
    add.addEventListener("click", event => {
      event.preventDefault(); event.stopPropagation();
      let picker = host.querySelector(".edit-reaction-picker");
      if (picker) { picker.remove(); return; }
      picker = document.createElement("div");
      picker.className = "edit-reaction-picker";
      EDIT_REACTION_OPTIONS.forEach(emoji => {
        const choice = document.createElement("button");
        choice.type = "button"; choice.textContent = emoji;
        choice.setAttribute("aria-label", "Réagir " + emoji);
        choice.addEventListener("click", async pickEvent => {
          pickEvent.preventDefault(); pickEvent.stopPropagation(); choice.disabled = true;
          try { await changeEditReaction(item, host, emoji); }
          catch (error) { choice.disabled = false; console.warn("Unable to save public edit reaction:", error); window.alert("Impossible d’enregistrer la réaction : " + error.message); }
        });
        picker.append(choice);
      });
      host.append(picker);
    });
    host.append(add);
  }

  function toggleFavorite(item, button) {
    const key = favoriteKey(item);
    if (favoriteIds.has(key)) favoriteIds.delete(key);
    else favoriteIds.add(key);

    if (!saveFavoriteIds()) {
      if (favoriteIds.has(key)) favoriteIds.delete(key);
      else favoriteIds.add(key);
      return;
    }

    const active = favoriteIds.has(key);
    button.classList.toggle("is-favorite", active);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", favoriteLabel(active));
    const label = button.querySelector(".favorite-label");
    if (label) label.textContent = favoriteLabel(active);
    button.querySelector(".favorite-star").textContent = active ? "★" : "☆";
    if (!active && activeFilter === "favorites") {
      renderFilters();
      renderCards();
    } else {
      renderFilters();
    }
  }

  const grid = $("#archiveGrid");
  const filtersContainer = $("#filters");
  const searchInput = $("#catalogueSearch");
  const teamOf = item => item.team || item.club || item.team_name || "";
  const seasonOf = item => item.season || item.year || "";
  const creatorOf = item => item.creator || item.author || "";

  const categoryIcon = (type) => {
    const common = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"';
    const icons = {
      all: '<svg '+common+' aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><path d="m8.7 7.2 3.3 1.9 3.3-1.9"></path><path d="m8.7 16.8 3.3-1.9 3.3 1.9"></path><path d="M12 9.1v5.8"></path></svg>',
      comps: '<svg '+common+' aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="2.5"></rect><path d="m10 9.2 5 2.8-5 2.8z"></path></svg>',
      folders: '<svg '+common+' aria-hidden="true"><path d="M3.5 7.5h6l1.7 2h9.3v8.8h-17z"></path><path d="M3.5 7.5V6.2h5.7l2 2.1"></path></svg>',
      old: '<svg '+common+' aria-hidden="true"><path d="M5 8h14v10H5z"></path><path d="M7.5 8V5.5h9V8"></path><path d="M8.5 12h7"></path></svg>',
      edits: '<svg '+common+' aria-hidden="true"><path d="m14.5 5.5 4 4"></path><path d="m6 18 2.2-.5L18.2 7.5a1.7 1.7 0 0 0-2.4-2.4L5.8 15.1z"></path><path d="M13 7l4 4"></path></svg>',
      collections: '<svg '+common+' aria-hidden="true"><rect x="4.5" y="6.5" width="12" height="12" rx="2"></rect><path d="M7.5 4.5h10a2 2 0 0 1 2 2v10"></path><path d="M8.5 10.5h4"></path><path d="M8.5 13.5h6"></path></svg>',
      favorites: '<svg '+common+' aria-hidden="true"><path d="m12 18.7-5.2-4.5A5.1 5.1 0 0 1 12 6.6a5.1 5.1 0 0 1 5.2 7.6z"></path></svg>'
    };
    return icons[type] || icons.all;
  };

  const categories = [
    { id:"all", icon:"all", fr:"TOUT", en:"ALL", es:"TODO", uk:"УСЕ", zh:"全部", ar:"الكل" },
    { id:"comps", icon:"comps", fr:"COMPS", en:"COMPS", es:"COMPS", uk:"КОМПІЛЯЦІЇ", zh:"集锦", ar:"تجميعات" },
    { id:"folders", icon:"folders", fr:"DOSSIERS", en:"FOLDERS", es:"CARPETAS", uk:"ПАПКИ", zh:"文件夹", ar:"مجلدات" },
    { id:"old", icon:"old", fr:"ANCIEN", en:"OLD", es:"CLÁSICO", uk:"АРХІВ", zh:"经典", ar:"قديم" },
    { id:"edits", icon:"edits", fr:"EDITS", en:"EDITS", es:"EDITS", uk:"ЕДІТИ", zh:"剪辑", ar:"تعديلات" },
    { id:"runs", icon:"collections", fr:"RUNS", en:"RUNS", es:"RUNS", uk:"РАНИ", zh:"跑动", ar:"جري" },
    { id:"collections", icon:"collections", fr:"COLLECTIONS", en:"COLLECTIONS", es:"COLECCIONES", uk:"КОЛЕКЦІЇ", zh:"收藏", ar:"مجموعات" },
  ];

  const translations = {
    fr: {
      topline:"FOOTBALL CULTURE. ARCHIVÉE.", navArchive:"Archive", navLatest:"Derniers drops",
      navIncluded:"Contenu", navPremium:"Premium", navFaq:"FAQ", join:"REJOINDRE PREMIUM ↗",
      eyebrow:"L'ARCHIVE FOOTBALL",
      heroCopy:"Une archive dédiée à la culture football : images, clips, edits et ressources soigneusement sélectionnés.",
      explore:"EXPLORER L'ARCHIVE", preview:"APERÇU GRATUIT ↗",
      heroMeta:"UNE NOUVELLE FAÇON DE COLLECTIONNER LE FOOTBALL",
      archiveEyebrow:"EXPLORER LA COLLECTION", archiveTitle:"L'ARCHIVE",
      archiveDesc:"Un aperçu des collections disponibles. Les fichiers complets sont réservés aux membres Premium.",
      favorite:"Favoris", favorited:"Dans les favoris", addCoverAdmin:"+ AJOUTER UNE COVER",
      archiveFoot:"DE NOUVELLES COLLECTIONS SONT AJOUTÉES RÉGULIÈREMENT.",
      latestEyebrow:"NOUVEAUTÉS DE L'ARCHIVE", latestTitle:"DERNIERS<br><span>DROPS</span>",
      latestDesc:"Les nouveautés, les sélections récentes et les prochains ajouts. Reste connecté pour ne rien manquer.",
      followTelegram:"SUIVRE LE CANAL TELEGRAM ↗", dropText:"NOUVEAU CONTENU. MÊME PASSION.",
      updating:"MIS À JOUR RÉGULIÈREMENT", includedEyebrow:"L'EXPÉRIENCE PREMIUM",
      includedTitle:"QU'Y A-T-IL<br>DANS LE PACK ?",
      includedDesc:"Tout ce qu'il faut pour nourrir ta créativité et suivre la culture football.",
      feature1Title:"DOSSIERS HAUTE QUALITÉ", feature1Desc:"Des dossiers organisés avec des images et ressources en haute qualité.",
      feature2Title:"CLIPS VIRAUX", feature2Desc:"Des clips football sélectionnés pour tes montages et tes idées.",
      feature3Title:"COMP DROPS RAPIDES", feature3Desc:"De nouvelles sélections et compilations publiées régulièrement.",
      feature4Title:"DEMANDES & PLUS", feature4Desc:"Possibilité de proposer des demandes et de découvrir d'autres contenus.",
      premiumEyebrow:"TON ACCÈS COMMENCE ICI",
      premiumDesc:"Accède au contenu complet de EUROPEAN SATFEED PREMIUM et rejoins la communauté.",
      oneTime:"/ ACCÈS", getAccess:"OBTENIR L'ACCÈS PREMIUM",
      secureNote:"Paiement via Payhip. Après l'achat, suis les instructions pour obtenir ton accès privé.",
      faqEyebrow:"BON À SAVOIR", faqDesc:"Les réponses aux questions les plus fréquentes.",
      q1:"Que comprend l'accès Premium ?",
      a1:"L'accès aux dossiers et contenus complets proposés dans le canal privé, selon les publications disponibles.",
      q2:"Comment obtenir l'accès après le paiement ?",
      a2:"Effectue ton achat via Payhip, puis suis les instructions indiquées après le paiement. En cas de problème, contacte le support Telegram.",
      q3:"Le contenu est-il gratuit ?",
      a3:"Les aperçus sont publics. Les dossiers et contenus complets sont réservés aux membres Premium.",
      q4:"Comment contacter le support ?",
      a4:"Tu peux contacter le support sur Telegram : @Njr_edit_10.",
      footerLine:"LA CULTURE FOOTBALL, COLLECTIONNÉE.",
      loading:"Chargement du catalogue…", empty:"Aucun contenu disponible dans cette catégorie.",
      error:"Impossible de charger le catalogue.", browseCategories:"CATÉGORIES",
      searchPlaceholder:"Rechercher dans l’archive...", allTeams:"Toutes les équipes",
      allSeasons:"Toutes les saisons", allCreators:"Tous les créateurs",
      noResults:"Aucun résultat pour cette recherche.", refreshCatalogue:"ACTUALISER",
      refreshing:"ACTUALISATION…", refreshDone:"Catalogue actualisé.",
      refreshError:"Impossible d'actualiser le catalogue.", prevCover:"Cover précédente",
      nextCover:"Cover suivante", closePreview:"Fermer l'aperçu", chooseLanguage:"Choisir la langue",
      languageHeading:"CHOISIR UNE LANGUE",
      heroTitle:"DES IMAGES FOOT<br><span>POUR TES ÉDITS</span>",
      heroScroll:"FAIS DÉFILER POUR DÉCOUVRIR ↓",
      tickerArchive:"ARCHIVE FOOTBALL", tickerPremium:"CONTENU PREMIUM",
      tickerDrops:"NOUVEAUX DROPS", tickerCulture:"CULTURE FOOTBALL",
      premiumTitle:"PASSE EN<br><span>PREMIUM</span>", faqTitle:"FAQ",
      footerBuild:"CRÉÉ POUR LA CULTURE FOOTBALL.",
      payhipLink:"PAYHIP ↗", supportLink:"SUPPORT ↗",
      navReviews:"Avis", showMore:"AFFICHER PLUS",
      reviewsEyebrow:"AVIS DES ACHETEURS", reviewsTitle:"LA COMMUNAUTÉ<br><span class=\"yellow\">S'EXPRIME.</span>",
      reviewsDescription:"Les retours partagés par les personnes qui ont rejoint European Satfeed Premium.",
      buyersSoFar:"ACHETEURS AU TOTAL", nextDropTitle:"PREMIER OBJECTIF ATTEINT",
      unlockMessage:"20 acheteurs atteints ! Les 6 comps gratuits sont débloqués pour le teaser public. Prochain objectif : 35 acheteurs — prochaine récompense annoncée bientôt.",
      joinTeaser:"SUIVRE LE TEASER PUBLIC ↗",
      visitorsToday:"VISITEURS AUJ.",
      homeWelcome:"BIENVENUE CHEZ",
      homeDescription:"Rejoins European Satfeed Premium : des comps en 50 FPS, des dossiers de haute qualité issus de championnats du monde entier, des clips récents et bien plus. Tout est facile à retrouver dans un espace Telegram privé.",
      homeBenefit1:"Comps de football en 50 FPS",
      homeBenefit2:"Dossiers haute qualité de différents championnats",
      homeBenefit3:"Nouveaux clips et ajouts réguliers",
      homeBenefit4:"Demandes de joueurs, d'équipes et de matchs",
      viewPreviews:"VOIR LES APERÇUS",
      browseArchive:"PARCOURIR L'ARCHIVE",
      oneTimePayment:"PAIEMENT UNIQUE",
      checkoutDescription:"Un seul paiement donne accès à la collection Premium sur Telegram.",
      payWithPayhip:"PAYER AVEC PAYHIP",
      secureCheckout:"Paiement sécurisé · 4,50 €",
      payWithPaypal:"PAYER AVEC PAYPAL",
      paypalContact:"Contacter @Njr_edit_10 sur Telegram",
      checkoutNote:"Après le paiement, suis les instructions pour rejoindre le groupe privé.",
      christmasEyebrow:"🎄 ÉDITION SPÉCIALE DE NOËL · 2026",
      christmasHeading:"GIVEAWAY<br><span class=\"yellow\">DE NOËL</span>",
      christmasDescription:"Un membre chanceux remportera un accès gratuit à European Satfeed Premium. Le tirage aura lieu à minuit, le 25 décembre, dès que 15 participants au minimum auront rejoint le giveaway.",
      countdownCaption:"COMPTE À REBOURS AVANT LE TIRAGE",
      days:"JOURS", hours:"H", minutes:"MIN", seconds:"SEC",
      thresholdUnlocked:"16 / 15 PARTICIPANTS",
      countdownUnlocked:"COMPTE À REBOURS DÉBLOQUÉ",
      joinTeaserChannel:"REJOINDRE LE CANAL TEASER ↗",
      christmasCardTitle:"🎄 GIVEAWAY DE NOËL",
      winFreePremium:"GAGNE UN ACCÈS PREMIUM",
      oneWinner:"Un gagnant · Un accès offert",
      participantsLabel:"✧ PARTICIPANTS",
      visitorsTotal:"VISITEURS AU TOTAL",
      onlineNow:"EN LIGNE",
      footballFootage:"VIDÉOS DE FOOTBALL",
      madeForEditors:"CONÇU POUR LES MONTEURS",
      compsFoldersClips:"COMPS / DOSSIERS / CLIPS",
      giveawayMilestone:"OBJECTIF DU GIVEAWAY",
      giveawayCopy:"Le tirage de Noël aura lieu le 25 décembre à 00 h 00 (heure de Paris). Le compte à rebours est activé dès que le minimum de 15 participants est atteint.",
      goGiveaway:"VOIR LE GIVEAWAY ↓",
      buyerFeedback:"AVIS D'ACHETEUR",
      participantsEmpty:"Les participants apparaîtront ici.",
      participantsNeeded:"participant(s) supplémentaire(s) nécessaire(s) pour débloquer le compte à rebours",
      countdownUnlocked:"COMPTE À REBOURS DÉBLOQUÉ",
      waitingForParticipants:"EN ATTENTE DE 15 PARTICIPANTS",
      drawMomentReached:"LE TIRAGE COMMENCE · SÉLECTION DU GAGNANT",
      winnerAnnounced:"GAGNANT ANNONCÉ",
      winnerLabel:"🎄 LE GAGNANT",
      giftTitle:"TON CADEAU DE NOËL",
      giftClicks:"Trois clics. Un gagnant.",
      openGift:"OUVRIR LE CADEAU",
      openGiftLeft:"OUVRIR LE CADEAU · {n} RESTANT(S)",
      revealing:"RÉVÉLATION…",
      drawDate:"25 DÉCEMBRE 2026",
      homeNav:"Accueil", telegramLink:"TELEGRAM", closeLabel:"FERMER", openMenuLabel:"Ouvrir le menu", closeMenuLabel:"Fermer le menu", brandHomeLabel:"Accueil European Satfeed Premium", footerTagline:"BIBLIOTHÈQUE DE FOOTBALL PREMIUM", footerInfoLabel:"Informations sur le site European Satfeed", dropNumber:"NOUVEAUTÉ / 001"
    },
    en: {
      topline:"FOOTBALL CONTENT. BUILT FOR EDITORS.", navArchive:"Archive", navLatest:"Latest drops",
      navIncluded:"What's inside", navPremium:"Premium", navFaq:"FAQ", join:"GET PREMIUM ↗",
      eyebrow:"THE PREMIUM FOOTBALL ACCESS",
      heroCopy:"50FPS comps, full-match folders, rare clips and fresh drops — built for editors who want more footage, faster.",
      explore:"EXPLORE THE LIBRARY", preview:"FREE PREVIEW ↗",
      heroMeta:"50FPS COMPS · HIGH-QUALITY FOLDERS · FAST DROPS",
      archiveEyebrow:"BROWSE THE LIBRARY", archiveTitle:"THE SATFEED LIBRARY",
      archiveDesc:"Explore selected comps and folders from the archive. Open a cover to preview the collection, then unlock the full library with Premium.",
      favorite:"Favorite", favorited:"Added to favorites", addCoverAdmin:"+ ADD A COVER",
      archiveFoot:"MORE COLLECTIONS ARE ADDED REGULARLY.",
      latestEyebrow:"FRESH FROM THE COLLECTION", latestTitle:"LATEST<br><span>FOOTBALL DROPS</span>",
      latestDesc:"Nouveaux comps, nouveaux dossiers et footage football — ajoutés régulièrement pour garder ta bibliothèque à jour.",
      followTelegram:"FOLLOW THE TELEGRAM CHANNEL ↗", dropText:"NEW CONTENT. SAME PASSION.",
      updating:"REGULARLY UPDATED", includedEyebrow:"THE PREMIUM EXPERIENCE",
      includedTitle:"WHAT’S<br>INSIDE",
      includedDesc:"Everything is built around editing: clean footage, 50FPS comps, full folders, fresh drops and direct requests.",
      feature1Title:"HIGH-QUALITY FOLDERS", feature1Desc:"Full football folders packed with usable footage, organized so you can get straight to the edit.",
      feature2Title:"RARE & VIRAL CLIPS", feature2Desc:"Hard-to-find moments, key scenes and viral clips ready to give your edits more options.",
      feature3Title:"FAST COMP DROPS", feature3Desc:"Fresh 50FPS comps released regularly, so the library keeps moving instead of going stale.",
      feature4Title:"REQUESTS & MORE", feature4Desc:"Need a player, match, club or specific folder? Send a request and get it added when possible.",
      premiumEyebrow:"THE EDITOR'S FOOTBALL LIBRARY",
      premiumDesc:"One Premium space for 50FPS comps, high-quality folders, rare footage, fresh drops and member requests.",
      oneTime:"/ ONE-TIME PAYMENT", getAccess:"GET PREMIUM ACCESS",
      secureNote:"One payment. Premium access. Follow the checkout instructions and get straight into the private library.",
      faqEyebrow:"GOOD TO KNOW", faqDesc:"Les réponses essentielles avant de rejoindre Premium.",
      q1:"What is included in Premium access?",
      a1:"Access to the full folders, comps and content shared through the Premium channel, based on the available drops.",
      q2:"How do I get access after payment?",
      a2:"Complete your purchase through Payhip, then follow the instructions shown after payment. Contact Telegram support if you need help.",
      q3:"Is the content free?",
      a3:"Public previews are available for free. Full folders, comps and Premium content are reserved for members.",
      q4:"How can I contact support?",
      a4:"You can contact support on Telegram: @Njr_edit_10.",
      footerLine:"50 FPS COMPS. FOOTBALL FOOTAGE. BUILT FOR EDITS.",
      loading:"Loading catalogue…", empty:"No content available in this category.",
      error:"Unable to load the catalogue.", browseCategories:"CATEGORIES",
      searchPlaceholder:"Search the archive...", allTeams:"All teams",
      allSeasons:"All seasons", allCreators:"All creators", noResults:"No results for this search.",
      refreshCatalogue:"REFRESH", refreshing:"REFRESHING…", refreshDone:"Catalogue refreshed.",
      refreshError:"Could not refresh the catalogue.", prevCover:"Previous cover",
      nextCover:"Next cover", closePreview:"Close preview", chooseLanguage:"Choose language",
      languageHeading:"CHOOSE YOUR LANGUAGE",
      heroTitle:"FOOTBALL FOOTAGE<br><span>MADE FOR EDITS</span>",
      heroScroll:"SCROLL TO DISCOVER ↓",
      tickerArchive:"FOOTBALL ARCHIVE", tickerPremium:"PREMIUM CONTENT",
      tickerDrops:"FRESH DROPS", tickerCulture:"FOOTBALL CULTURE",
      premiumTitle:"GO<br><span>PREMIUM</span>", faqTitle:"FAQ",
      footerBuild:"BUILT FOR EDITORS WHO CARE ABOUT QUALITY.",
      payhipLink:"PAYHIP ↗", supportLink:"SUPPORT ↗",
      navReviews:"Reviews", showMore:"SHOW MORE",
      reviewsEyebrow:"REAL BUYER FEEDBACK", reviewsTitle:"THE COMMUNITY<br><span class=\"yellow\">SPEAKS.</span>",
      reviewsDescription:"Feedback shared by people who have joined European Satfeed Premium.",
      reviewQuote1:"10/10 its Worth it",
      reviewQuote2:"Absolutely 10/10, I've requested a folder and he made at next day, that was fast as fuck, quality of the comps is amazing, owner it's so kind and amazing comp maker, fast replies and a whole bunch of comps from every league itw, buy right Now 😘🥰",
      reviewQuote3:"W Guys...will recommend to buy...high quality comps and collabs.....it's soo good....10/10 for me😍",
      reviewQuote4:"This premium is SOOO GOOD, has lots of great comps, in great quality. For a very cheap price, would totally recommend buying!!",
      reviewQuote5:"W ASF PREM 🔥",
      reviewQuote6:"This prem is a absolute 100/10",
      reviewQuote7:"W prem ❤️‍🩹",
      reviewQuote8:"The premium channel is 10/10, it's incredible.",
      reviewQuote9:"Ay gng this prem gas frfr lit any player or club comps r here",
      reviewQuote10:"1000/10 premium, best quality of telegram, really really good",
      reviewQuote11:"what a prem one of the best prems ive been in 100/10 (not better than mine in 2024) 😂",
      reviewQuote12:"This premium is so good and so many comps , 10/10 🔥",
      reviewQuote13:"This premium product is one of the best I've ever purchased, Honestly, it's a 10/10 ⭐",
      buyersSoFar:"BUYERS SO FAR", nextDropTitle:"FIRST MILESTONE REACHED",
      unlockMessage:"20 buyers reached! The 6 free comps are unlocked for the public teaser. Next goal: 35 buyers — the next reward will be announced soon.",
      joinTeaser:"FOLLOW THE PUBLIC TEASER ↗",
      visitorsToday:"VISITORS TODAY",
      homeWelcome:"WELCOME TO",
      homeDescription:"Join European Satfeed Premium for 50 FPS comps, high-quality folders from leagues around the world, fresh clips and more. Everything is easy to find in one private Telegram space.",
      homeBenefit1:"50 FPS football comps", homeBenefit2:"High-quality folders from different leagues",
      homeBenefit3:"New clips and regular uploads", homeBenefit4:"Requests for players, teams and matches",
      viewPreviews:"VIEW PREVIEWS", browseArchive:"BROWSE THE ARCHIVE",
      oneTimePayment:"ONE-TIME PAYMENT",
      checkoutDescription:"One payment gives you access to the Premium collection on Telegram.",
      payWithPayhip:"PAY WITH PAYHIP", secureCheckout:"Secure checkout · €4.50",
      payWithPaypal:"PAY WITH PAYPAL", paypalContact:"Contact @Njr_edit_10 on Telegram",
      checkoutNote:"After paying, follow the instructions to join the private group.",
      christmasEyebrow:"🎄 CHRISTMAS SPECIAL · 2026",
      christmasHeading:"CHRISTMAS<br><span class=\"yellow\">GIVEAWAY</span>",
      christmasDescription:"One lucky editor will win free European Satfeed Premium. The draw takes place at midnight on 25 December, once at least 15 participants have joined.",
      countdownCaption:"COUNTDOWN TO THE DRAW", days:"DAYS", hours:"HRS", minutes:"MIN", seconds:"SEC",
      thresholdUnlocked:"16 / 15 PARTICIPANTS", countdownUnlocked:"COUNTDOWN UNLOCKED",
      joinTeaserChannel:"JOIN THE TEASER CHANNEL ↗", christmasCardTitle:"🎄 CHRISTMAS GIVEAWAY",
      winFreePremium:"WIN FREE PREMIUM", oneWinner:"One winner · One free access",
      participantsLabel:"✧ PARTICIPANTS", visitorsTotal:"VISITORS TOTAL", onlineNow:"ONLINE NOW",
      footballFootage:"FOOTBALL FOOTAGE", madeForEditors:"MADE FOR EDITORS",
      compsFoldersClips:"COMPS / FOLDERS / CLIPS", homeNav:"Home", telegramLink:"TELEGRAM",
      closeLabel:"CLOSE", openMenuLabel:"Open menu", closeMenuLabel:"Close menu", brandHomeLabel:"European Satfeed Premium home", footerTagline:"PREMIUM FOOTBALL LIBRARY", footerInfoLabel:"European Satfeed site information", dropNumber:"DROP / 001",
      participantsEmpty:"Participants will appear here.",
      participantsNeeded:"more participant(s) needed to unlock the countdown",
      waitingForParticipants:"WAITING FOR 15 PARTICIPANTS",
      drawMomentReached:"DRAW MOMENT REACHED · SELECTING WINNER",
      winnerAnnounced:"WINNER ANNOUNCED", winnerLabel:"🎄 THE WINNER",
      giftTitle:"YOUR CHRISTMAS GIFT", giftClicks:"Three clicks. One winner.",
      openGift:"OPEN THE GIFT", openGiftLeft:"OPEN THE GIFT · {n} LEFT",
      revealing:"REVEALING…", drawDate:"25 DECEMBER 2026"
    },
    es: {
      topline:"CULTURA DEL FÚTBOL. ARCHIVADA.", navArchive:"Archivo", navLatest:"Últimas novedades",
      navIncluded:"Contenido", navPremium:"Premium", navFaq:"FAQ", join:"UNIRME A PREMIUM ↗",
      eyebrow:"EL ARCHIVO DE FÚTBOL",
      heroCopy:"Un archivo dedicado a la cultura del fútbol: imágenes, clips, edits y recursos seleccionados con cuidado.",
      explore:"EXPLORAR EL ARCHIVO", preview:"VISTA PREVIA GRATIS ↗",
      heroMeta:"UNA NUEVA FORMA DE COLECCIONAR FÚTBOL",
      archiveEyebrow:"EXPLORAR LA COLECCIÓN", archiveTitle:"EL ARCHIVO",
      archiveDesc:"Una muestra de las colecciones disponibles. Los archivos completos están reservados para miembros Premium.",
      favorite:"Favorito", favorited:"Guardado en favoritos", addCoverAdmin:"+ AÑADIR COVER",
      archiveFoot:"SE AÑADEN NUEVAS COLECCIONES CON REGULARIDAD.",
      latestEyebrow:"LO ÚLTIMO DEL ARCHIVO", latestTitle:"ÚLTIMOS<br><span>DROPS</span>",
      latestDesc:"Nuevos contenidos, selecciones recientes y próximas incorporaciones. Sigue conectado.",
      followTelegram:"SEGUIR EL CANAL DE TELEGRAM ↗", dropText:"NUEVO CONTENIDO. LA MISMA PASIÓN.",
      updating:"ACTUALIZADO REGULARMENTE", includedEyebrow:"LA EXPERIENCIA PREMIUM",
      includedTitle:"¿QUÉ<br>INCLUYE?",
      includedDesc:"Todo lo que necesitas para impulsar tu creatividad y seguir la cultura del fútbol.",
      feature1Title:"CARPETAS DE ALTA CALIDAD", feature1Desc:"Carpetas organizadas con imágenes y recursos en alta calidad.",
      feature2Title:"CLIPS VIRALES", feature2Desc:"Clips de fútbol seleccionados para tus edits e ideas.",
      feature3Title:"NUEVOS COMPS RÁPIDOS", feature3Desc:"Nuevas selecciones y compilaciones publicadas regularmente.",
      feature4Title:"PETICIONES Y MÁS", feature4Desc:"Puedes proponer peticiones y descubrir otros contenidos.",
      premiumEyebrow:"TU ACCESO EMPIEZA AQUÍ",
      premiumDesc:"Accede al contenido completo de EUROPEAN SATFEED PREMIUM y únete a la comunidad.",
      oneTime:"/ ACCESO", getAccess:"OBTENER ACCESO PREMIUM",
      secureNote:"Pago a través de Payhip. Después de comprar, sigue las instrucciones para obtener tu acceso privado.",
      faqEyebrow:"INFORMACIÓN ÚTIL", faqDesc:"Respuestas a las preguntas más frecuentes.",
      q1:"¿Qué incluye el acceso Premium?",
      a1:"Acceso a las carpetas y al contenido completo del canal privado, según las publicaciones disponibles.",
      q2:"¿Cómo consigo el acceso después del pago?",
      a2:"Compra a través de Payhip y sigue las instrucciones posteriores al pago. Contacta con el soporte de Telegram si necesitas ayuda.",
      q3:"¿El contenido es gratuito?",
      a3:"Las vistas previas son públicas. Las carpetas y el contenido completo están reservados para miembros Premium.",
      q4:"¿Cómo puedo contactar con soporte?",
      a4:"Puedes contactar con soporte por Telegram: @Njr_edit_10.",
      footerLine:"LA CULTURA DEL FÚTBOL, COLECCIONADA.",
      loading:"Cargando catálogo…", empty:"No hay contenido disponible en esta categoría.",
      error:"No se puede cargar el catálogo.", browseCategories:"CATEGORÍAS",
      searchPlaceholder:"Buscar en el archivo...", allTeams:"Todos los equipos",
      allSeasons:"Todas las temporadas", allCreators:"Todos los creadores",
      noResults:"No hay resultados para esta búsqueda.", refreshCatalogue:"ACTUALIZAR",
      refreshing:"ACTUALIZANDO…", refreshDone:"Catálogo actualizado.",
      refreshError:"No se pudo actualizar el catálogo.", prevCover:"Cover anterior",
      nextCover:"Cover siguiente", closePreview:"Cerrar vista previa", chooseLanguage:"Elegir idioma",
      languageHeading:"ELIGE TU IDIOMA",
      heroTitle:"EL JUEGO<br><span>MÁS ALLÁ</span> DEL CAMPO",
      heroScroll:"DESLIZA PARA DESCUBRIR ↓",
      tickerArchive:"ARCHIVO DE FÚTBOL", tickerPremium:"CONTENIDO PREMIUM",
      tickerDrops:"NUEVAS PUBLICACIONES", tickerCulture:"CULTURA DEL FÚTBOL",
      premiumTitle:"PÁSATE A<br><span>PREMIUM</span>", faqTitle:"PREGUNTAS FRECUENTES",
      footerBuild:"HECHO PARA LA CULTURA DEL FÚTBOL.",
      payhipLink:"PAYHIP ↗", supportLink:"SOPORTE ↗",
      navReviews:"Opiniones", showMore:"MOSTRAR MÁS",
      reviewsEyebrow:"OPINIONES DE COMPRADORES", reviewsTitle:"LA COMUNIDAD<br><span class=\"yellow\">OPINA.</span>",
      reviewsDescription:"Opiniones compartidas por quienes se han unido a European Satfeed Premium.",
      buyersSoFar:"COMPRADORES EN TOTAL", nextDropTitle:"PRIMER OBJETIVO ALCANZADO",
      unlockMessage:"¡20 compradores alcanzados! Los 6 comps gratuitos están desbloqueados para el teaser público. Próximo objetivo: 35 compradores; pronto anunciaremos la siguiente recompensa.",
      joinTeaser:"SEGUIR EL TEASER PÚBLICO ↗",
      visitorsToday:"VISITANTES HOY"
    },
    uk: {
      topline:"ФУТБОЛЬНА КУЛЬТУРА. В АРХІВІ.", navArchive:"Архів", navLatest:"Нові надходження",
      navIncluded:"Вміст", navPremium:"Преміум", navFaq:"Питання", join:"ОТРИМАТИ PREMIUM ↗",
      eyebrow:"ФУТБОЛЬНИЙ АРХІВ",
      heroCopy:"Архів футбольної культури: ретельно відібрані зображення, кліпи, едіти та матеріали.",
      explore:"ВІДКРИТИ АРХІВ", preview:"БЕЗКОШТОВНИЙ ПЕРЕГЛЯД ↗",
      heroMeta:"НОВИЙ СПОСІБ КОЛЕКЦІОНУВАТИ ФУТБОЛ",
      archiveEyebrow:"ПЕРЕГЛЯНУТИ КОЛЕКЦІЮ", archiveTitle:"АРХІВ",
      archiveDesc:"Огляд доступних колекцій. Повні файли доступні лише учасникам Premium.",
      favorite:"В обране", favorited:"Додано в обране", addCoverAdmin:"+ ДОДАТИ ОБКЛАДИНКУ",
      archiveFoot:"НОВІ КОЛЕКЦІЇ ДОДАЮТЬСЯ РЕГУЛЯРНО.",
      latestEyebrow:"НОВЕ В АРХІВІ", latestTitle:"ОСТАННІ<br><span>ДОДАВАННЯ</span>",
      latestDesc:"Новий контент, свіжі добірки та майбутні оновлення. Залишайся на зв'язку.",
      followTelegram:"СТЕЖИТИ ЗА TELEGRAM-КАНАЛОМ ↗", dropText:"НОВИЙ КОНТЕНТ. ТА САМА ПРИСТРАСТЬ.",
      updating:"РЕГУЛЯРНЕ ОНОВЛЕННЯ", includedEyebrow:"PREMIUM-ДОСВІД",
      includedTitle:"ЩО<br>ВСЕРЕДИНІ?",
      includedDesc:"Усе необхідне для творчості та знайомства зі світом футбольної культури.",
      feature1Title:"ПАПКИ ВИСОКОЇ ЯКОСТІ", feature1Desc:"Упорядковані папки із зображеннями та матеріалами високої якості.",
      feature2Title:"ВІРУСНІ КЛІПИ", feature2Desc:"Відібрані футбольні кліпи для твоїх монтажів та ідей.",
      feature3Title:"ШВИДКІ COMP-ДОБІРКИ", feature3Desc:"Нові добірки та компіляції публікуються регулярно.",
      feature4Title:"ЗАПИТИ ТА ІНШЕ", feature4Desc:"Можна пропонувати запити й відкривати для себе новий контент.",
      premiumEyebrow:"ТВІЙ ДОСТУП ПОЧИНАЄТЬСЯ ТУТ",
      premiumDesc:"Отримай повний доступ до EUROPEAN SATFEED PREMIUM та приєднуйся до спільноти.",
      oneTime:"/ ДОСТУП", getAccess:"ОТРИМАТИ PREMIUM",
      secureNote:"Оплата через Payhip. Після покупки дотримуйся інструкцій, щоб отримати приватний доступ.",
      faqEyebrow:"КОРИСНО ЗНАТИ", faqDesc:"Відповіді на найпоширеніші запитання.",
      q1:"Що входить до Premium-доступу?",
      a1:"Доступ до повних папок і матеріалів у приватному каналі відповідно до доступних публікацій.",
      q2:"Як отримати доступ після оплати?",
      a2:"Здійсни покупку через Payhip і виконай інструкції після оплати. За потреби звернися до підтримки Telegram.",
      q3:"Контент безкоштовний?",
      a3:"Попередній перегляд відкритий. Повні папки та матеріали доступні лише учасникам Premium.",
      q4:"Як зв'язатися з підтримкою?",
      a4:"Напиши до підтримки в Telegram: @Njr_edit_10.",
      footerLine:"ФУТБОЛЬНА КУЛЬТУРА, ЗІБРАНА В АРХІВІ.",
      loading:"Завантаження каталогу…", empty:"У цій категорії поки немає контенту.",
      error:"Не вдалося завантажити каталог.", browseCategories:"КАТЕГОРІЇ",
      searchPlaceholder:"Пошук в архіві...", allTeams:"Усі команди",
      allSeasons:"Усі сезони", allCreators:"Усі автори",
      noResults:"За цим запитом нічого не знайдено.", refreshCatalogue:"ОНОВИТИ",
      refreshing:"ОНОВЛЕННЯ…", refreshDone:"Каталог оновлено.",
      refreshError:"Не вдалося оновити каталог.", prevCover:"Попередня обкладинка",
      nextCover:"Наступна обкладинка", closePreview:"Закрити перегляд", chooseLanguage:"Обрати мову",
      languageHeading:"ОБЕРИ МОВУ",
      heroTitle:"ГРА<br><span>БІЛЬШЕ</span> ЗА ФУТБОЛ",
      heroScroll:"ГОРТАЙ, ЩОБ ВІДКРИТИ ↓",
      tickerArchive:"ФУТБОЛЬНИЙ АРХІВ", tickerPremium:"PREMIUM-КОНТЕНТ",
      tickerDrops:"НОВІ ДОДАВАННЯ", tickerCulture:"ФУТБОЛЬНА КУЛЬТУРА",
      premiumTitle:"ОБИРАЙ<br><span>PREMIUM</span>", faqTitle:"ПИТАННЯ ТА ВІДПОВІДІ",
      footerBuild:"СТВОРЕНО ДЛЯ ФУТБОЛЬНОЇ КУЛЬТУРИ.",
      payhipLink:"PAYHIP ↗", supportLink:"ПІДТРИМКА ↗",
      navReviews:"Відгуки", showMore:"ПОКАЗАТИ БІЛЬШЕ",
      reviewsEyebrow:"ВІДГУКИ ПОКУПЦІВ", reviewsTitle:"ДУМКА<br><span class=\"yellow\">СПІЛЬНОТИ.</span>",
      reviewsDescription:"Відгуки людей, які приєдналися до European Satfeed Premium.",
      buyersSoFar:"ПОКУПЦІВ ЗАГАЛОМ", nextDropTitle:"ПЕРШУ ЦІЛЬ ДОСЯГНУТО",
      unlockMessage:"Досягнуто 20 покупців! 6 безкоштовних компіляцій розблоковано для публічного тизера. Наступна ціль: 35 покупців — про наступну винагороду повідомимо пізніше.",
      joinTeaser:"СТЕЖИТИ ЗА ВІДКРИТИМ КАНАЛОМ ↗",
      visitorsToday:"ВІДВІДУВАЧІ СЬОГОДНІ"
    },
    zh: {
      topline:"足球文化 · 精选典藏", navArchive:"档案", navLatest:"最新更新",
      navIncluded:"内容", navPremium:"高级会员", navFaq:"常见问题", join:"加入高级会员 ↗",
      eyebrow:"足球影像档案",
      heroCopy:"专注足球文化的精选档案：图片、短片、混剪和优质素材。",
      explore:"探索档案", preview:"免费预览 ↗",
      heroMeta:"收藏足球的全新方式",
      archiveEyebrow:"探索精选", archiveTitle:"足球档案。",
      archiveDesc:"这里展示部分精选内容。完整素材仅向 Premium 会员开放。",
      favorite:"收藏", favorited:"已加入收藏", addCoverAdmin:"+ 添加封面",
      archiveFoot:"我们会定期加入新的精选内容。",
      latestEyebrow:"档案最新内容", latestTitle:"最新<br><span>发布。</span>",
      latestDesc:"查看新内容、近期精选和即将更新的素材。记得持续关注。",
      followTelegram:"关注 TELEGRAM 频道 ↗", dropText:"新内容，同样的热爱。",
      updating:"定期更新", includedEyebrow:"PREMIUM 专属体验",
      includedTitle:"包含<br>哪些内容？",
      includedDesc:"为你的创作提供灵感，持续探索足球文化。",
      feature1Title:"高清素材文件夹", feature1Desc:"分类整理的文件夹，包含高清图片和创作素材。",
      feature2Title:"热门足球短片", feature2Desc:"为你的剪辑和创意精选的足球短片。",
      feature3Title:"快速 COMP 更新", feature3Desc:"定期发布新的精选内容和混剪合集。",
      feature4Title:"定制请求及更多", feature4Desc:"你可以提出素材需求，发现更多内容。",
      premiumEyebrow:"从这里开启你的访问",
      premiumDesc:"获取 EUROPEAN SATFEED PREMIUM 完整内容，加入我们的社区。",
      oneTime:"/ 访问权限", getAccess:"获取 PREMIUM 权限",
      secureNote:"通过 Payhip 付款。购买后请按照说明获取私人访问权限。",
      faqEyebrow:"你需要了解", faqDesc:"常见问题解答。",
      q1:"Premium 权限包含什么？",
      a1:"可访问私人频道中提供的完整文件夹和内容，具体以实际发布为准。",
      q2:"付款后如何获得访问权限？",
      a2:"通过 Payhip 完成购买，并按照付款后的说明操作。如需帮助，请联系 Telegram 客服。",
      q3:"内容是免费的吗？",
      a3:"预览内容公开开放。完整文件夹和素材仅供 Premium 会员使用。",
      q4:"如何联系客服？",
      a4:"你可以通过 Telegram 联系客服：@Njr_edit_10。",
      footerLine:"收藏足球文化。",
      loading:"正在加载档案…", empty:"此分类暂时没有可用内容。",
      error:"无法加载档案。", browseCategories:"浏览分类",
      searchPlaceholder:"搜索足球档案...", allTeams:"所有球队",
      allSeasons:"所有赛季", allCreators:"所有创作者",
      noResults:"没有找到符合条件的内容。", refreshCatalogue:"刷新",
      refreshing:"正在刷新…", refreshDone:"档案已更新。",
      refreshError:"暂时无法刷新档案。", prevCover:"上一张封面",
      nextCover:"下一张封面", closePreview:"关闭预览", chooseLanguage:"选择语言",
      languageHeading:"选择你的语言",
      heroTitle:"热爱这场比赛。<br><span>不止</span> 于球场。",
      heroScroll:"向下探索 ↓",
      tickerArchive:"足球档案", tickerPremium:"高级会员内容",
      tickerDrops:"最新发布", tickerCulture:"足球文化",
      premiumTitle:"解锁<br><span>PREMIUM</span>", faqTitle:"常见问题。",
      footerBuild:"为足球文化而打造。",
      payhipLink:"PAYHIP ↗", supportLink:"客服 ↗",
      navReviews:"买家评价", showMore:"显示更多",
      reviewsEyebrow:"真实买家反馈", reviewsTitle:"社区<br><span class=\"yellow\">怎么说。</span>",
      reviewsDescription:"来自已加入 European Satfeed Premium 用户的反馈。",
      buyersSoFar:"累计买家", nextDropTitle:"首个目标已达成",
      unlockMessage:"买家人数已达 20！为公开预览频道准备的 6 个免费 comps 已解锁。下一个目标：35 位买家；下一份奖励稍后公布。",
      joinTeaser:"关注公开预览频道 ↗",
      visitorsToday:"今日访客"
    },
    ar: {
      topline:"ثقافة كرة القدم. محفوظة في الأرشيف.", navArchive:"الأرشيف", navLatest:"أحدث الإضافات",
      navIncluded:"المحتوى", navPremium:"بريميوم", navFaq:"الأسئلة الشائعة", join:"انضم إلى بريميوم ↗",
      eyebrow:"أرشيف كرة القدم",
      heroCopy:"أرشيف مخصص لثقافة كرة القدم: صور ومقاطع ومونتاجات وموارد مختارة بعناية.",
      explore:"استكشف الأرشيف", preview:"معاينة مجانية ↗",
      heroMeta:"طريقة جديدة لجمع محتوى كرة القدم",
      archiveEyebrow:"استكشف المجموعة", archiveTitle:"الأرشيف",
      archiveDesc:"نظرة على المجموعات المتاحة. الملفات الكاملة مخصصة لأعضاء بريميوم.",
      favorite:"المفضلة", favorited:"أُضيفت إلى المفضلة", addCoverAdmin:"+ إضافة غلاف",
      archiveFoot:"تُضاف مجموعات جديدة بانتظام.",
      latestEyebrow:"أحدث محتوى الأرشيف", latestTitle:"أحدث<br><span>الإضافات</span>",
      latestDesc:"اكتشف المحتوى الجديد والاختيارات الأخيرة والإضافات القادمة. تابعنا باستمرار.",
      followTelegram:"تابع قناة تيليجرام ↗", dropText:"محتوى جديد. الشغف نفسه.",
      updating:"تحديثات منتظمة", includedEyebrow:"تجربة بريميوم",
      includedTitle:"ماذا<br>تتضمن؟",
      includedDesc:"كل ما تحتاجه لإلهام إبداعك ومتابعة ثقافة كرة القدم.",
      feature1Title:"مجلدات عالية الجودة", feature1Desc:"مجلدات منظمة تضم صوراً وموارد عالية الجودة.",
      feature2Title:"مقاطع رائجة", feature2Desc:"مقاطع كرة قدم مختارة لمونتاجاتك وأفكارك.",
      feature3Title:"إضافات COMP سريعة", feature3Desc:"اختيارات وتجميعات جديدة تُنشر بانتظام.",
      feature4Title:"طلبات والمزيد", feature4Desc:"يمكنك اقتراح طلبات واكتشاف محتوى إضافي.",
      premiumEyebrow:"ابدأ وصولك من هنا",
      premiumDesc:"احصل على محتوى EUROPEAN SATFEED PREMIUM الكامل وانضم إلى المجتمع.",
      oneTime:"/ وصول", getAccess:"احصل على وصول بريميوم",
      secureNote:"الدفع عبر Payhip. بعد الشراء، اتبع التعليمات للحصول على وصولك الخاص.",
      faqEyebrow:"معلومات مهمة", faqDesc:"إجابات عن الأسئلة الأكثر شيوعاً.",
      q1:"ماذا يشمل وصول بريميوم؟",
      a1:"الوصول إلى المجلدات والمحتوى الكامل المنشور في القناة الخاصة، وفقاً للمنشورات المتاحة.",
      q2:"كيف أحصل على الوصول بعد الدفع؟",
      a2:"اشترِ عبر Payhip واتبع التعليمات بعد الدفع. تواصل مع دعم تيليجرام عند الحاجة.",
      q3:"هل المحتوى مجاني؟",
      a3:"المعاينات متاحة للجميع. المجلدات والملفات الكاملة مخصصة لأعضاء بريميوم.",
      q4:"كيف أتواصل مع الدعم؟",
      a4:"يمكنك التواصل مع الدعم عبر تيليجرام: @Njr_edit_10.",
      footerLine:"ثقافة كرة القدم في مجموعة واحدة.",
      loading:"جارٍ تحميل الأرشيف…", empty:"لا يوجد محتوى متاح في هذه الفئة.",
      error:"تعذّر تحميل الأرشيف.", browseCategories:"تصفّح الفئات",
      searchPlaceholder:"ابحث في الأرشيف...", allTeams:"كل الفرق",
      allSeasons:"كل المواسم", allCreators:"كل المنشئين",
      noResults:"لم يتم العثور على نتائج لهذا البحث.", refreshCatalogue:"تحديث",
      refreshing:"جارٍ التحديث…", refreshDone:"تم تحديث الأرشيف.",
      refreshError:"تعذّر تحديث الأرشيف.", prevCover:"الغلاف السابق",
      nextCover:"الغلاف التالي", closePreview:"إغلاق المعاينة", chooseLanguage:"اختر اللغة",
      languageHeading:"اختر لغتك",
      heroTitle:"اللعبة<br><span>أبعد</span> من الملعب",
      heroScroll:"مرّر لاكتشاف المزيد ↓",
      tickerArchive:"أرشيف كرة القدم", tickerPremium:"محتوى بريميوم",
      tickerDrops:"إضافات جديدة", tickerCulture:"ثقافة كرة القدم",
      premiumTitle:"انتقل إلى<br><span>بريميوم</span>", faqTitle:"الأسئلة الشائعة",
      footerBuild:"صُمّم لعشاق ثقافة كرة القدم.",
      payhipLink:"PAYHIP ↗", supportLink:"الدعم ↗",
      navReviews:"آراء المشترين", showMore:"عرض المزيد",
      reviewsEyebrow:"آراء المشترين", reviewsTitle:"المجتمع<br><span class=\"yellow\">يتحدث.</span>",
      reviewsDescription:"آراء الأشخاص الذين انضموا إلى European Satfeed Premium.",
      buyersSoFar:"إجمالي المشترين", nextDropTitle:"تم تحقيق الهدف الأول",
      unlockMessage:"وصلنا إلى 20 مشتريًا! تم فتح 6 تجميعات مجانية لقناة المعاينة العامة. الهدف التالي: 35 مشتريًا — سيتم الإعلان عن المكافأة القادمة لاحقًا.",
      joinTeaser:"تابع قناة المعاينة العامة ↗",
      visitorsToday:"زوار اليوم"
    }
  };



  const uiTranslations = {
    fr: {
      cardArchive:"ARCHIVE FOOTBALL", includedPremium:"INCLUS AVEC PREMIUM", video:"VIDÉO",
      viewCoverPrefix:"Agrandir la cover : ", itemsShown:"contenu(s) affiché(s).", unclassified:"NON CLASSÉ", foldersLabel:"DOSSIERS",
      giveawayMilestone:"OBJECTIF GIVEAWAY", giveawayCopy:"Le premier giveaway est terminé. Félicitations à notre gagnant ! Le prochain tirage spécial arrive le 25 décembre.",
      goGiveaway:"ALLER AU GIVEAWAY ↓", giveawayLabel:"GIVEAWAY PRÉCÉDENT", giveawayNotOpen:"PAS ENCORE OUVERT",
      adminAdded:"TON NOM EST AJOUTÉ PAR L'ADMIN", adminAddedDesc:"Réponds au message du giveaway dans le canal Telegram avec ton nom. Après vérification, il apparaîtra ici.",
      participants:"PARTICIPANTS", noParticipants:"Aucun participant ajouté pour le moment.", drawWinner:"TIRER LE GAGNANT",
      membersOnly:"RÉSERVÉ AUX MEMBRES", buyerFeedback:"AVIS D'ACHETEUR", giveawayTitle:"LE PREMIER TIRAGE EST TERMINÉ", giveawayPrize:"UN GAGNANT.<br><span class=\"yellow\">UN ACCÈS PREMIUM OFFERT.</span>", giveawayRule1:"Réponds à l'annonce du giveaway dans le canal avec ton nom.", giveawayRule2:"Ton nom sera ajouté à la liste des participants par l'admin.", giveawayRule3:"Reste actif sur le site et attends le tirage.", giveawayEnded:"TERMINÉ", giveawayEndedSub:"LE GAGNANT A ÉTÉ ANNONCÉ", giveawayCopy:"Le premier giveaway est terminé. Félicitations à notre gagnant ! Le prochain tirage spécial arrive le 25 décembre.", christmasNext:"PROCHAIN RENDEZ-VOUS · 25 DÉCEMBRE 2026", christmasTitle:"GIVEAWAY DE NOËL 🎄", christmasCopy:"Une nouvelle chance de gagner Premium. Rejoins le canal teaser et participe au sondage.", pollPrompt:"VOTER DANS LE SONDAGE TEASER ↗", winnerDatePrefix:"TIRAGE EFFECTUÉ LE", winner:"GAGNANT"
    },
    en: {
      cardArchive:"FOOTBALL ARCHIVE", includedPremium:"INCLUDED WITH PREMIUM", video:"VIDEO",
      viewCoverPrefix:"View cover: ", itemsShown:"item(s) shown.", unclassified:"UNCLASSIFIED", foldersLabel:"FOLDERS",
      giveawayMilestone:"GIVEAWAY MILESTONE", giveawayCopy:"The first giveaway is over. Congratulations to our winner! The next special draw is coming on 25 December.",
      goGiveaway:"GO TO THE GIVEAWAY ↓", giveawayLabel:"PREVIOUS GIVEAWAY", giveawayNotOpen:"NOT OPEN YET",
      adminAdded:"YOUR NAME IS ADDED BY THE ADMIN", adminAddedDesc:"Reply to the giveaway message in the Telegram channel with your name. Once verified, it will appear here.",
      participants:"PARTICIPANTS", noParticipants:"No participants added yet.", drawWinner:"DRAW WINNER",
      membersOnly:"MEMBERS ONLY", buyerFeedback:"BUYER FEEDBACK", giveawayTitle:"THE FIRST DRAW IS COMPLETE", giveawayPrize:"ONE WINNER.<br><span class=\"yellow\">ONE FREE PREMIUM.</span>", giveawayRule1:"Reply to the giveaway announcement in the channel with your name.", giveawayRule2:"Your name will be added to the participant list by the admin.", giveawayRule3:"Stay active on the site and wait for the draw.", giveawayEnded:"COMPLETED", giveawayEndedSub:"THE WINNER HAS BEEN ANNOUNCED", giveawayCopy:"The first giveaway is over. Congratulations to our winner! The next special draw is coming on 25 December.", christmasNext:"UP NEXT · 25 DECEMBER 2026", christmasTitle:"CHRISTMAS GIVEAWAY 🎄", christmasCopy:"A new chance to win free Premium access. Join the teaser channel and take part in the poll.", pollPrompt:"VOTE IN THE TEASER POLL ↗", winnerDatePrefix:"DRAWN ON", winner:"WINNER"
    },
    es: {
      cardArchive:"ARCHIVO DE FÚTBOL", includedPremium:"INCLUIDO CON PREMIUM", video:"VÍDEO",
      viewCoverPrefix:"Ampliar cover: ", itemsShown:"elemento(s) mostrados.", unclassified:"SIN CLASIFICAR", foldersLabel:"CARPETAS",
      giveawayMilestone:"OBJETIVO DEL GIVEAWAY", giveawayCopy:"Al llegar a 30 compradores, una persona del canal recibirá acceso Premium gratis. Mantente activo en el sitio y no te pierdas el giveaway.",
      goGiveaway:"IR AL GIVEAWAY ↓", giveawayLabel:"SORTEO ANTERIOR", giveawayNotOpen:"AÚN NO ABIERTO",
      adminAdded:"TU NOMBRE LO AÑADE EL ADMIN", adminAddedDesc:"Responde al mensaje del giveaway en el canal de Telegram con tu nombre. Una vez verificado, aparecerá aquí.",
      participants:"PARTICIPANTES", noParticipants:"Todavía no hay participantes.", drawWinner:"ELEGIR GANADOR",
      membersOnly:"SOLO PARA MIEMBROS", buyerFeedback:"OPINIONES DE COMPRADORES", giveawayTitle:"EL PRIMER SORTEO HA TERMINADO", giveawayPrize:"UN GANADOR.<br><span class=\"yellow\">PREMIUM GRATIS.</span>", giveawayRule1:"Responde al anuncio del giveaway en el canal con tu nombre.", giveawayRule2:"El admin añadirá tu nombre a la lista de participantes.", giveawayRule3:"Mantente activo en el sitio y espera el sorteo.", giveawayEnded:"FINALIZADO", giveawayEndedSub:"EL GANADOR YA FUE ANUNCIADO", giveawayCopy:"El primer giveaway ha terminado. ¡Felicidades al ganador! El próximo sorteo especial será el 25 de diciembre.", christmasNext:"PRÓXIMA CITA · 25 DE DICIEMBRE DE 2026", christmasTitle:"SORTEO DE NAVIDAD 🎄", christmasCopy:"Una nueva oportunidad de ganar Premium. Únete al canal teaser y participa en la encuesta.", pollPrompt:"VOTA EN LA ENCUESTA DEL TEASER ↗", winnerDatePrefix:"SORTEO REALIZADO EL", winner:"GANADOR"
    },
    uk: {
      cardArchive:"ФУТБОЛЬНИЙ АРХІВ", includedPremium:"ВХОДИТЬ ДО PREMIUM", video:"ВІДЕО",
      viewCoverPrefix:"Відкрити обкладинку: ", itemsShown:"елементів показано.", unclassified:"БЕЗ КАТЕГОРІЇ", foldersLabel:"ПАПКИ",
      giveawayMilestone:"ЦІЛЬ GIVEAWAY", giveawayCopy:"Merci à tous ceux qui ont participé. Félicitations à notre gagnant ! Une nouvelle chance de gagner arrive le 25 décembre.",
      goGiveaway:"ПЕРЕЙТИ ДО GIVEAWAY ↓", giveawayLabel:"ПОПЕРЕДНІЙ РОЗІГРАШ", giveawayNotOpen:"ЩЕ НЕ ВІДКРИТО",
      adminAdded:"ТВОЄ ІМ'Я ДОДАЄ АДМІН", adminAddedDesc:"Відповідай на повідомлення giveaway у Telegram-каналі своїм ім'ям. Після перевірки воно з'явиться тут.",
      participants:"УЧАСНИКИ", noParticipants:"Учасників ще немає.", drawWinner:"ВИЗНАЧИТИ ПЕРЕМОЖЦЯ",
      membersOnly:"ЛИШЕ ДЛЯ УЧАСНИКІВ", buyerFeedback:"ВІДГУК ПОКУПЦЯ", giveawayTitle:"ПЕРШИЙ РОЗІГРАШ ЗАВЕРШЕНО", giveawayPrize:"ОДИН ПЕРЕМОЖЕЦЬ.<br><span class=\"yellow\">PREMIUM У ПОДАРУНОК.</span>", giveawayRule1:"Відповідай на оголошення giveaway у каналі своїм ім'ям.", giveawayRule2:"Адмін додасть твоє ім'я до списку учасників.", giveawayRule3:"Будь активним на сайті та чекай на розіграш.", giveawayEnded:"ЗАВЕРШЕНО", giveawayEndedSub:"ПЕРЕМОЖЦЯ ВЖЕ ОГОЛОШЕНО", giveawayCopy:"Thank you to everyone who took part. Congratulations to our winner — the next chance to win is coming on 25 December.", christmasNext:"ДАЛІ · 25 ГРУДНЯ 2026", christmasTitle:"РІЗДВЯНИЙ РОЗІГРАШ 🎄", christmasCopy:"Новий шанс отримати Premium безкоштовно. Приєднуйся до каналу teaser та голосуй в опитуванні.", pollPrompt:"ГОЛОСУЙ В ОПИТУВАННІ TEASER ↗", winnerDatePrefix:"ДАТА РОЗІГРАШУ", winner:"ПЕРЕМОЖЕЦЬ"
    },
    zh: {
      cardArchive:"足球档案", includedPremium:"PREMIUM 专属", video:"视频",
      viewCoverPrefix:"查看封面：", itemsShown:"条内容已显示。", unclassified:"未分类", foldersLabel:"文件夹",
      giveawayMilestone:"抽奖目标", giveawayCopy:"感谢所有参与者，恭喜获奖者！下一次抽奖将于 12 月 25 日举行。",
      goGiveaway:"前往抽奖 ↓", giveawayLabel:"上一次抽奖", giveawayNotOpen:"尚未开启",
      adminAdded:"管理员会添加你的名字", adminAddedDesc:"在 Telegram 频道的抽奖消息下回复你的名字。审核后，你的名字会显示在这里。",
      participants:"参与者", noParticipants:"暂时还没有参与者。", drawWinner:"抽取获胜者",
      membersOnly:"仅限会员", buyerFeedback:"买家评价", giveawayTitle:"首轮抽奖已结束", giveawayPrize:"一位获胜者。<br><span class=\"yellow\">免费 PREMIUM。</span>", giveawayRule1:"在频道的抽奖公告下回复你的名字。", giveawayRule2:"管理员会将你的名字加入参与者名单。", giveawayRule3:"保持网站活跃并等待抽奖结果。", giveawayEnded:"已结束", giveawayEndedSub:"获奖者已公布", giveawayCopy:"感谢所有参与者，恭喜获奖者！下一次抽奖将于 12 月 25 日举行。", christmasNext:"下一场 · 2026年12月25日", christmasTitle:"圣诞抽奖 🎄", christmasCopy:"又一次免费获得 Premium 的机会。加入 teaser 频道并参与投票。", pollPrompt:"参与 TEASER 频道投票 ↗", winnerDatePrefix:"开奖日期", winner:"获胜者"
    },
    ar: {
      cardArchive:"أرشيف كرة القدم", includedPremium:"مشمول مع بريميوم", video:"فيديو",
      viewCoverPrefix:"عرض الغلاف: ", itemsShown:"تم عرض العناصر.", unclassified:"غير مصنف", foldersLabel:"مجلدات",
      giveawayMilestone:"هدف السحب", giveawayCopy:"感谢所有参与者，恭喜获奖者！下一次赢取机会将在12月25日到来。",
      goGiveaway:"اذهب إلى السحب ↓", giveawayLabel:"السحب السابق", giveawayNotOpen:"لم يُفتح بعد",
      adminAdded:"سيضيف المسؤول اسمك", adminAddedDesc:"أرسل اسمك ردًا على رسالة السحب في قناة تيليجرام. بعد التحقق سيظهر اسمك هنا.",
      participants:"المشاركون", noParticipants:"لا يوجد مشاركون حتى الآن.", drawWinner:"اختيار الفائز",
      membersOnly:"للأعضاء فقط", buyerFeedback:"آراء المشترين", giveawayTitle:"انتهى السحب الأول", giveawayPrize:"فائز واحد.<br><span class=\"yellow\">PREMIUM مجانًا.</span>", giveawayRule1:"أرسل اسمك ردًا على إعلان السحب في القناة.", giveawayRule2:"سيضيف المسؤول اسمك إلى قائمة المشاركين.", giveawayRule3:"ابقَ نشطًا على الموقع وانتظر السحب.", giveawayEnded:"مكتمل", giveawayEndedSub:"تم الإعلان عن الفائز", giveawayCopy:"شكرًا لكل من شارك، ومبروك للفائز! الفرصة القادمة للفوز ستكون في 25 ديسمبر.", christmasNext:"التالي · 25 ديسمبر 2026", christmasTitle:"سحب عيد الميلاد 🎄", christmasCopy:"فرصة جديدة للفوز بعضوية Premium مجانًا. انضم إلى قناة teaser وشارك في الاستطلاع.", pollPrompt:"صوّت في استطلاع TEASER ↗", winnerDatePrefix:"تاريخ السحب", winner:"الفائز"
    }
  };

  // PUBLIC DAILY VISITOR COUNTER
  const VISITOR_ID_STORAGE_KEY = "esp-public-visitor-id";

  function getPublicVisitorId() {
    try {
      let id = localStorage.getItem(VISITOR_ID_STORAGE_KEY);
      if (id && /^[0-9a-f-]{36}$/i.test(id)) return id;
      id = globalThis.crypto?.randomUUID?.();
      if (!id) {
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        id = [...bytes].map((value, index) =>
          ([4, 6, 8, 10].includes(index) ? "-" : "") + value.toString(16).padStart(2, "0")
        ).join("");
      }
      localStorage.setItem(VISITOR_ID_STORAGE_KEY, id);
      return id;
    } catch (error) {
      // Private browsing/storage restrictions: this visit can still be counted,
      // but the browser identity cannot be remembered for future page loads.
      return globalThis.crypto?.randomUUID?.() ||
        "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, char => {
          const random = Math.random() * 16 | 0;
          return (char === "x" ? random : (random & 3 | 8)).toString(16);
        });
    }
  }

  async function requestSiteVisitorStats() {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/site-visitor-stats`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ visitor_id: getPublicVisitorId() }),
      cache: "no-store"
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error("Site visitor stats " + response.status + (detail ? ": " + detail : ""));
    }
    const stats = await response.json();
    if (!stats || !Number.isFinite(Number(stats.today)) ||
        !Number.isFinite(Number(stats.total)) || !Number.isFinite(Number(stats.online))) {
      throw new Error("Invalid visitor statistics response");
    }
    return stats;
  }

  function initDailyVisitorCounter() {
    const todayDisplay = $("#todayVisitorCount");
    const totalDisplay = $("#footerTotalVisitorCount");
    const onlineDisplay = $("#footerOnlineCount");
    if (!todayDisplay) return;

    const dismissedKey = "esp-last-purchase-notification-id";
    let lastPurchaseNotifiedId = "";
    try {
      lastPurchaseNotifiedId = localStorage.getItem(dismissedKey) || "";
    } catch (_) {}

    let toastTimer = null;
    let requestInFlight = false;

    const formatElapsed = (value) => {
      const timestamp = new Date(value).getTime();
      if (!Number.isFinite(timestamp)) return "";
      const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
      const lang = document.documentElement.lang || "en";
      const hours = Math.floor(minutes / 60);
      const labels = {
        fr: { now:"À l’instant", min:n=>"Il y a "+n+" min", hour:n=>"Il y a "+n+" h", day:"Il y a 1 jour" },
        en: { now:"Just now", min:n=>n+" min ago", hour:n=>n+(n===1?" hour ago":" hours ago"), day:"1 day ago" },
        es: { now:"Ahora mismo", min:n=>"Hace "+n+" min", hour:n=>"Hace "+n+" h", day:"Hace 1 día" },
        uk: { now:"Щойно", min:n=>n+" хв тому", hour:n=>n+" год тому", day:"1 день тому" },
        zh: { now:"刚刚", min:n=>n+" 分钟前", hour:n=>n+" 小时前", day:"1 天前" },
        ar: { now:"الآن", min:n=>"قبل "+n+" دقيقة", hour:n=>"قبل "+n+" ساعة", day:"قبل يوم واحد" }
      };
      const words=labels[lang]||labels.en;
      if(minutes<1)return words.now;
      if(minutes<60)return words.min(minutes);
      if(hours<24)return words.hour(hours);
      return words.day;
    };

    const showPurchaseNotification = (purchase) => {
      if (!purchase || !purchase.id || !purchase.purchased_at) return;
      const purchasedAt = new Date(purchase.purchased_at).getTime();
      if (!Number.isFinite(purchasedAt) || Date.now() - purchasedAt > 24 * 60 * 60 * 1000) return;
      const purchaseId = String(purchase.id);
      if (purchaseId === lastPurchaseNotifiedId) return;

      lastPurchaseNotifiedId = purchaseId;
      try { localStorage.setItem(dismissedKey, purchaseId); } catch (_) {}

      let toast = document.querySelector(".esp-sale-toast");
      if (!toast) {
        toast = document.createElement("aside");
        toast.className = "esp-sale-toast";
        toast.setAttribute("role", "status");
        toast.setAttribute("aria-live", "polite");
        toast.innerHTML =
          '<span class="esp-sale-toast__mark" aria-hidden="true">✓</span>' +
          '<span class="esp-sale-toast__copy"><strong></strong><small></small></span>' +
          '<button class="esp-sale-toast__close" type="button" aria-label="Close notification">×</button>';
        document.body.append(toast);
        toast.querySelector(".esp-sale-toast__close").addEventListener("click", () => {
          toast.classList.remove("is-visible");
          if (toastTimer) window.clearTimeout(toastTimer);
        });
      }

      const lang = document.documentElement.lang || "en";
      const title = toast.querySelector(".esp-sale-toast__copy strong");
      const time = toast.querySelector(".esp-sale-toast__copy small");
      title.textContent = ({
        fr:"Quelqu’un a acheté European Satfeed Premium",
        en:"Someone purchased European Satfeed Premium",
        es:"Alguien ha comprado European Satfeed Premium",
        uk:"Хтось придбав European Satfeed Premium",
        zh:"有人购买了 European Satfeed Premium",
        ar:"اشترى شخص ما European Satfeed Premium"
      })[lang] || "Someone purchased European Satfeed Premium";
      time.textContent = formatElapsed(purchase.purchased_at);
      const close = toast.querySelector(".esp-sale-toast__close");
      close.setAttribute("aria-label", ({fr:"Fermer la notification",en:"Close notification",es:"Cerrar notificación",uk:"Закрити сповіщення",zh:"关闭通知",ar:"إغلاق الإشعار"})[lang] || "Close notification");

      toast.classList.remove("is-visible");
      requestAnimationFrame(() => toast.classList.add("is-visible"));
      if (toastTimer) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 9000);
    };

    const refresh = async () => {
      if (requestInFlight || document.hidden) return;
      requestInFlight = true;
      try {
        const stats = await requestSiteVisitorStats();
        const locale = document.documentElement.lang || "en";
        todayDisplay.textContent = Math.round(stats.today).toLocaleString(locale);
        todayDisplay.dataset.ready = "true";

        if (totalDisplay) {
          totalDisplay.textContent = Math.round(stats.total).toLocaleString(locale);
          totalDisplay.dataset.ready = "true";
        }
        if (onlineDisplay) {
          onlineDisplay.textContent = Math.round(stats.online).toLocaleString(locale);
          onlineDisplay.dataset.ready = "true";
        }
        showPurchaseNotification(stats.latest_purchase);
      } catch (error) {
        if (!todayDisplay.dataset.ready) todayDisplay.textContent = "—";
        if (totalDisplay && !totalDisplay.dataset.ready) totalDisplay.textContent = "—";
        if (onlineDisplay && !onlineDisplay.dataset.ready) onlineDisplay.textContent = "—";
        console.warn("Site visitor statistics unavailable:", error);
      } finally {
        requestInFlight = false;
      }
    };

    refresh();
    window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refresh();
    });
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function isVideoUrl(url) {
    return /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(String(url || ""));
  }

  function normalizeCategory(value) {
    const category = String(value || "unclassified")
      .trim().toLowerCase();

    if (category === "clips") return "edits";
    if (category === "national") return "national teams";
    return category;
  }

  function localized(value) {
    if (typeof value === "string") return value;
    return value?.[language] || value?.en || value?.fr || "";
  }

  const extendedTranslations = {"zh":{"homeWelcome":"欢迎来到","homeDescription":"50 FPS 足球混剪、来自世界各地联赛的高质量素材文件夹、最新片段等，全部集中在一个私密 Telegram 空间中。","homeBenefit1":"50 FPS 足球混剪","homeBenefit2":"来自不同联赛的高质量素材文件夹","homeBenefit3":"持续更新的全新片段","homeBenefit4":"可申请球员、球队和比赛素材","viewPreviews":"查看预览","browseArchive":"浏览档案库","oneTimePayment":"一次性付款","checkoutDescription":"一次付款即可访问 Telegram 上的 Premium 内容库。","payWithPayhip":"使用 PAYHIP 付款","secureCheckout":"安全支付 · €4.50","payWithPaypal":"使用 PAYPAL 付款","paypalContact":"通过 Telegram 联系 @Njr_edit_10","checkoutNote":"付款后请按照说明加入私人群组。","christmasEyebrow":"🎄 2026 圣诞特别活动","christmasHeading":"圣诞<br><span class=\"yellow\">抽奖活动</span>","christmasDescription":"一位成员将获得 Premium 免费权限。抽奖于 12 月 25 日午夜举行，至少需要 15 位参与者。","countdownCaption":"距离抽奖开始","days":"天","hours":"时","minutes":"分","seconds":"秒","thresholdUnlocked":"16 / 15 位参与者","countdownUnlocked":"倒计时已开启","joinTeaserChannel":"加入预告频道 ↗","christmasCardTitle":"🎄 圣诞抽奖活动","winFreePremium":"赢取 PREMIUM 权限","oneWinner":"一位获胜者 · 一份免费权限","participantsLabel":"✧ 参与者","visitorsTotal":"总访客数","onlineNow":"当前在线","footballFootage":"足球视频素材","madeForEditors":"专为视频剪辑师打造","compsFoldersClips":"混剪 / 文件夹 / 视频片段","homeNav":"首页","telegramLink":"TELEGRAM","closeLabel":"关闭","openMenuLabel":"打开菜单","closeMenuLabel":"关闭菜单","brandHomeLabel":"European Satfeed Premium 首页","footerTagline":"高品质足球素材库","footerInfoLabel":"European Satfeed Premium 网站信息","dropNumber":"最新内容 / 001","participantsEmpty":"参与者将显示在这里。","participantsNeeded":"还需要参与者才能开启倒计时","waitingForParticipants":"等待至少 15 位参与者","drawMomentReached":"抽奖开始 · 正在选择获胜者","winnerAnnounced":"获胜者已公布","winnerLabel":"🎄 获胜者","giftTitle":"你的圣诞礼物","giftClicks":"点击三次，揭晓一位获胜者。","openGift":"打开礼物","openGiftLeft":"打开礼物 · 还剩 {n} 次","revealing":"正在揭晓…","drawDate":"2026 年 12 月 25 日","reviewQuote1":"10/10，真的物超所值。","reviewQuote2":"绝对是 10/10。我申请了一个素材文件夹，第二天就做好了，速度很快。混剪质量很棒，管理员友善且回复迅速，还有来自世界各地联赛的大量混剪。值得购买！😘🥰","reviewQuote3":"兄弟们，这个真的很棒……推荐购买……高质量混剪和合作内容……10/10 😍","reviewQuote4":"这个 Premium 很棒，有很多高质量混剪，价格也很便宜。强烈推荐！","reviewQuote5":"这个 Premium 太顶了 🔥","reviewQuote6":"这个 Premium 绝对是 100/10。","reviewQuote7":"这个 Premium 太棒了 ❤️‍🩹","reviewQuote8":"Premium 频道 10/10，真的很不可思议。","reviewQuote9":"兄弟，这里有任何球员或俱乐部的混剪。","reviewQuote10":"1000/10，Telegram 上最好的画质。","reviewQuote11":"这是我加入过的最好的 Premium 之一，100/10（但还是比不上我 2024 年的那个）😂","reviewQuote12":"这个 Premium 太好了，混剪很多，10/10 🔥","reviewQuote13":"这是我买过的最好的 Premium 之一，真的 10/10 ⭐","visitorsToday":"今日访客"},"fr":{"reviewQuote1":"10/10, ça vaut vraiment le coup.","reviewQuote2":"Absolument 10/10. J’ai demandé un dossier et il était prêt le lendemain. Qualité incroyable, propriétaire sympa et réactif, avec énormément de comps du monde entier. Achetez maintenant 😘🥰","reviewQuote3":"Les gars, c’est vraiment lourd… je recommande… comps et collabs de qualité… 10/10 😍","reviewQuote4":"Ce Premium est excellent : plein de comps de qualité à petit prix. Je recommande !","reviewQuote5":"Un Premium incroyable 🔥","reviewQuote6":"Ce Premium mérite 100/10.","reviewQuote7":"Un Premium de qualité ❤️‍🩹","reviewQuote8":"Le canal Premium est 10/10, incroyable.","reviewQuote9":"Frérot, il y a des comps de tous les joueurs et clubs.","reviewQuote10":"1000/10, la meilleure qualité sur Telegram.","reviewQuote11":"L’un des meilleurs Premium que j’aie rejoints, 100/10 (mais pas mieux que le mien de 2024) 😂","reviewQuote12":"Ce Premium est génial, avec énormément de comps, 10/10 🔥","reviewQuote13":"L’un des meilleurs Premium que j’aie achetés. Franchement, 10/10 ⭐"},"es":{"reviewQuote1":"10/10, merece la pena.","reviewQuote2":"Absolutamente 10/10. Pedí una carpeta y estuvo lista al día siguiente. Calidad increíble, dueño amable y rápido, con comps de ligas de todo el mundo. ¡Cómpralo ya! 😘🥰","reviewQuote3":"Chicos, esto es buenísimo… recomiendo comprarlo… comps y collabs de calidad… 10/10 😍","reviewQuote4":"Este Premium es genial: muchos comps de calidad a muy buen precio. ¡Lo recomiendo!","reviewQuote5":"Premium brutal 🔥","reviewQuote6":"Este Premium es un 100/10.","reviewQuote7":"Un Premium increíble ❤️‍🩹","reviewQuote8":"El canal Premium es 10/10, increíble.","reviewQuote9":"Hermano, hay comps de cualquier jugador o club.","reviewQuote10":"1000/10, la mejor calidad de Telegram.","reviewQuote11":"Uno de los mejores Premium en los que he estado, 100/10 (aunque no supera al mío de 2024) 😂","reviewQuote12":"Este Premium es genial y tiene muchísimos comps, 10/10 🔥","reviewQuote13":"Uno de los mejores Premium que he comprado. Sinceramente, 10/10 ⭐","homeWelcome":"BIENVENIDO A","homeDescription":"Comps en 50 FPS, carpetas de alta calidad de ligas de todo el mundo, clips nuevos y mucho más, todo en un espacio privado de Telegram.","homeBenefit1":"Comps de fútbol en 50 FPS","homeBenefit2":"Carpetas de alta calidad de distintas ligas","homeBenefit3":"Nuevos clips y actualizaciones frecuentes","homeBenefit4":"Solicitudes de jugadores, equipos y partidos","viewPreviews":"VER VISTAS PREVIAS","browseArchive":"EXPLORAR EL ARCHIVO","oneTimePayment":"PAGO ÚNICO","checkoutDescription":"Un solo pago te da acceso a la colección Premium en Telegram.","payWithPayhip":"PAGAR CON PAYHIP","secureCheckout":"Pago seguro · 4,50 €","payWithPaypal":"PAGAR CON PAYPAL","paypalContact":"Contacta con @Njr_edit_10 en Telegram","checkoutNote":"Después del pago, sigue las instrucciones para unirte al grupo privado.","visitorsToday":"VISITAS HOY","visitorsTotal":"VISITAS TOTALES","onlineNow":"EN LÍNEA","countdownCaption":"CUENTA ATRÁS PARA EL SORTEO","days":"DÍAS","hours":"H","minutes":"MIN","seconds":"SEG","christmasDescription":"Un miembro ganará acceso gratuito a Premium. El sorteo será el 25 de diciembre a medianoche, con al menos 15 participantes.","thresholdUnlocked":"16 / 15 PARTICIPANTES","participantsLabel":"✧ PARTICIPANTES","participantsEmpty":"Los participantes aparecerán aquí.","waitingForParticipants":"ESPERANDO A 15 PARTICIPANTES","winnerLabel":"🎄 EL GANADOR","giftTitle":"TU REGALO DE NAVIDAD","openGift":"ABRIR EL REGALO","revealing":"REVELANDO…","drawDate":"25 DE DICIEMBRE DE 2026","closeLabel":"CERRAR","christmasEyebrow":"🎄 EDICIÓN ESPECIAL DE NAVIDAD · 2026","christmasHeading":"SORTEO<br><span class=\"yellow\">DE NAVIDAD</span>","countdownUnlocked":"CUENTA ATRÁS ACTIVADA","joinTeaserChannel":"UNIRSE AL CANAL TEASER ↗","christmasCardTitle":"🎄 SORTEO DE NAVIDAD","winFreePremium":"GANA ACCESO PREMIUM","oneWinner":"Un ganador · Un acceso gratuito","footballFootage":"VÍDEOS DE FÚTBOL","madeForEditors":"HECHO PARA EDITORES","compsFoldersClips":"COMPS / CARPETAS / CLIPS","homeNav":"Inicio","telegramLink":"TELEGRAM","openMenuLabel":"Abrir menú","closeMenuLabel":"Cerrar menú","brandHomeLabel":"Inicio de European Satfeed Premium","footerTagline":"BIBLIOTECA DE FÚTBOL PREMIUM","footerInfoLabel":"Información sobre European Satfeed Premium","dropNumber":"NOVEDAD / 001","participantsNeeded":"participante(s) más para activar la cuenta atrás","drawMomentReached":"COMIENZA EL SORTEO · SELECCIONANDO AL GANADOR","winnerAnnounced":"GANADOR ANUNCIADO","giftClicks":"Tres clics. Un ganador.","openGiftLeft":"ABRIR EL REGALO · QUEDAN {n}"},"uk":{"reviewQuote1":"10/10, воно того варте.","reviewQuote2":"Однозначно 10/10. Я попросив папку, і її підготували наступного дня. Якість неймовірна, власник привітний і швидко відповідає, а компіляцій із ліг усього світу дуже багато. Купуйте 😘🥰","reviewQuote3":"Хлопці, це просто топ… рекомендую… якісні компіляції та колаби… 10/10 😍","reviewQuote4":"Цей Premium чудовий: багато якісних компіляцій за низьку ціну. Рекомендую!","reviewQuote5":"Цей Premium просто топ 🔥","reviewQuote6":"Цей Premium — 100/10.","reviewQuote7":"Топовий Premium ❤️‍🩹","reviewQuote8":"Канал Premium — 10/10, неймовірно.","reviewQuote9":"Брате, тут є компіляції будь-якого гравця чи клубу.","reviewQuote10":"1000/10, найкраща якість у Telegram.","reviewQuote11":"Один із найкращих Premium, у яких я був, 100/10 (але мій у 2024 році кращий) 😂","reviewQuote12":"Цей Premium чудовий, компіляцій дуже багато, 10/10 🔥","reviewQuote13":"Один із найкращих Premium, які я купував. Чесно, 10/10 ⭐","homeWelcome":"ЛАСКАВО ПРОСИМО ДО","homeDescription":"Компіляції у 50 FPS, якісні папки з ліг усього світу, нові кліпи та багато іншого — усе в одному приватному просторі Telegram.","homeBenefit1":"Футбольні компіляції у 50 FPS","homeBenefit2":"Якісні папки з різних ліг","homeBenefit3":"Нові кліпи та регулярні оновлення","homeBenefit4":"Запити щодо гравців, команд і матчів","viewPreviews":"ПЕРЕГЛЯНУТИ ПРЕВ’Ю","browseArchive":"ПЕРЕГЛЯНУТИ АРХІВ","oneTimePayment":"ОДНОРАЗОВА ОПЛАТА","checkoutDescription":"Один платіж відкриває доступ до колекції Premium у Telegram.","payWithPayhip":"ОПЛАТИТИ ЧЕРЕЗ PAYHIP","secureCheckout":"Безпечна оплата · 4,50 €","payWithPaypal":"ОПЛАТИТИ ЧЕРЕЗ PAYPAL","paypalContact":"Напиши @Njr_edit_10 у Telegram","checkoutNote":"Після оплати виконай інструкції, щоб приєднатися до приватної групи.","visitorsToday":"ВІДВІДУВАЧІ СЬОГОДНІ","visitorsTotal":"УСЬОГО ВІДВІДУВАЧІВ","onlineNow":"ЗАРАЗ ОНЛАЙН","countdownCaption":"ВІДЛІК ДО РОЗІГРАШУ","days":"ДНІ","hours":"Г","minutes":"ХВ","seconds":"СЕК","christmasDescription":"Один учасник отримає безкоштовний доступ до Premium. Розіграш відбудеться 25 грудня опівночі за наявності щонайменше 15 учасників.","thresholdUnlocked":"16 / 15 УЧАСНИКІВ","participantsLabel":"✧ УЧАСНИКИ","participantsEmpty":"Тут з’являться учасники.","waitingForParticipants":"ОЧІКУЄМО 15 УЧАСНИКІВ","winnerLabel":"🎄 ПЕРЕМОЖЕЦЬ","giftTitle":"ТВІЙ РІЗДВЯНИЙ ПОДАРУНОК","openGift":"ВІДКРИТИ ПОДАРУНОК","revealing":"РОЗКРИТТЯ…","drawDate":"25 ГРУДНЯ 2026","closeLabel":"ЗАКРИТИ","christmasEyebrow":"🎄 РІЗДВЯНИЙ СПЕЦВИПУСК · 2026","christmasHeading":"РІЗДВЯНИЙ<br><span class=\"yellow\">РОЗІГРАШ</span>","countdownUnlocked":"ВІДЛІК РОЗПОЧАТО","joinTeaserChannel":"ПРИЄДНАТИСЯ ДО TEASER-КАНАЛУ ↗","christmasCardTitle":"🎄 РІЗДВЯНИЙ РОЗІГРАШ","winFreePremium":"ВИГРАЙ ДОСТУП PREMIUM","oneWinner":"Один переможець · Один подарунковий доступ","footballFootage":"ФУТБОЛЬНЕ ВІДЕО","madeForEditors":"СТВОРЕНО ДЛЯ МОНТАЖЕРІВ","compsFoldersClips":"КОМПІЛЯЦІЇ / ПАПКИ / КЛІПИ","homeNav":"Головна","telegramLink":"TELEGRAM","openMenuLabel":"Відкрити меню","closeMenuLabel":"Закрити меню","brandHomeLabel":"Головна сторінка European Satfeed Premium","footerTagline":"ПРЕМІАЛЬНА ФУТБОЛЬНА БІБЛІОТЕКА","footerInfoLabel":"Інформація про European Satfeed Premium","dropNumber":"НОВИНКА / 001","participantsNeeded":"учасник(и) ще потрібні, щоб увімкнути відлік","drawMomentReached":"РОЗІГРАШ ПОЧИНАЄТЬСЯ · ОБИРАЄМО ПЕРЕМОЖЦЯ","winnerAnnounced":"ПЕРЕМОЖЦЯ ОГОЛОШЕНО","giftClicks":"Три натискання. Один переможець.","openGiftLeft":"ВІДКРИТИ ПОДАРУНОК · ЗАЛИШИЛОСЯ {n}"},"ar":{"reviewQuote1":"10/10، يستحق التجربة فعلاً.","reviewQuote2":"تقييم 10/10. طلبت مجلداً وتم تجهيزه في اليوم التالي. الجودة رائعة والمالك لطيف وسريع الرد، وهناك تجميعات كثيرة من دوريات العالم. أنصح بالشراء 😘🥰","reviewQuote3":"يا جماعة، هذا رائع… أنصح بالشراء… تجميعات وتعاونات عالية الجودة… 10/10 😍","reviewQuote4":"هذا الاشتراك ممتاز، مليء بالتجميعات عالية الجودة وبسعر مناسب. أنصح به بشدة!","reviewQuote5":"اشتراك أسطوري 🔥","reviewQuote6":"هذا الاشتراك يستحق 100/10.","reviewQuote7":"اشتراك رائع ❤️‍🩹","reviewQuote8":"قناة Premium تستحق 10/10، إنها مذهلة.","reviewQuote9":"يا أخي، ستجد هنا تجميعات لأي لاعب أو نادٍ.","reviewQuote10":"1000/10، أفضل جودة على Telegram.","reviewQuote11":"من أفضل الاشتراكات التي انضممت إليها، 100/10 (لكن اشتراكي في 2024 كان أفضل) 😂","reviewQuote12":"هذا الاشتراك رائع وفيه الكثير من التجميعات، 10/10 🔥","reviewQuote13":"هذا أحد أفضل اشتراكات Premium التي اشتريتها. بصراحة، 10/10 ⭐","homeWelcome":"مرحباً بك في","homeDescription":"تجميعات كرة قدم بدقة 50 FPS، ومجلدات عالية الجودة من دوريات العالم، ومقاطع جديدة والمزيد، كل ذلك في مساحة Telegram خاصة واحدة.","homeBenefit1":"تجميعات كرة قدم بدقة 50 FPS","homeBenefit2":"مجلدات عالية الجودة من دوريات مختلفة","homeBenefit3":"مقاطع جديدة وتحديثات منتظمة","homeBenefit4":"طلبات للاعبين والفرق والمباريات","viewPreviews":"عرض المعاينات","browseArchive":"تصفح الأرشيف","oneTimePayment":"دفعة واحدة","checkoutDescription":"دفعة واحدة تمنحك الوصول إلى مجموعة Premium على Telegram.","payWithPayhip":"الدفع عبر PAYHIP","secureCheckout":"دفع آمن · €4.50","payWithPaypal":"الدفع عبر PAYPAL","paypalContact":"تواصل مع @Njr_edit_10 على Telegram","checkoutNote":"بعد الدفع، اتبع التعليمات للانضمام إلى المجموعة الخاصة.","visitorsToday":"زوار اليوم","visitorsTotal":"إجمالي الزوار","onlineNow":"متصل الآن","countdownCaption":"الوقت المتبقي حتى السحب","days":"أيام","hours":"س","minutes":"د","seconds":"ث","christmasDescription":"سيفوز عضو واحد بوصول مجاني إلى Premium. سيُجرى السحب منتصف ليل 25 ديسمبر بمشاركة 15 شخصاً على الأقل.","thresholdUnlocked":"16 / 15 مشاركاً","participantsLabel":"✧ المشاركون","participantsEmpty":"سيظهر المشاركون هنا.","waitingForParticipants":"بانتظار 15 مشاركاً","winnerLabel":"🎄 الفائز","giftTitle":"هدية عيد الميلاد الخاصة بك","openGift":"افتح الهدية","revealing":"جارٍ الكشف…","drawDate":"25 ديسمبر 2026","closeLabel":"إغلاق","christmasEyebrow":"🎄 إصدار عيد الميلاد الخاص · 2026","christmasHeading":"سحب<br><span class=\"yellow\">عيد الميلاد</span>","countdownUnlocked":"تم تفعيل العد التنازلي","joinTeaserChannel":"انضم إلى قناة المعاينة ↗","christmasCardTitle":"🎄 سحب عيد الميلاد","winFreePremium":"اربح وصول PREMIUM","oneWinner":"فائز واحد · وصول مجاني واحد","footballFootage":"مقاطع كرة القدم","madeForEditors":"مصمم للمونتيرين","compsFoldersClips":"تجميعات / مجلدات / مقاطع","homeNav":"الرئيسية","telegramLink":"TELEGRAM","openMenuLabel":"فتح القائمة","closeMenuLabel":"إغلاق القائمة","brandHomeLabel":"الصفحة الرئيسية لـ European Satfeed Premium","footerTagline":"مكتبة كرة قدم مميزة","footerInfoLabel":"معلومات موقع European Satfeed Premium","dropNumber":"إضافة جديدة / 001","participantsNeeded":"مشارك(ون) إضافيون لتفعيل العد التنازلي","drawMomentReached":"بدأ السحب · جارٍ اختيار الفائز","winnerAnnounced":"تم إعلان الفائز","giftClicks":"ثلاث نقرات. فائز واحد.","openGiftLeft":"افتح الهدية · متبقٍ {n}"}};


  function t(key) {
    return translations[language]?.[key]
      ?? extendedTranslations[language]?.[key]
      ?? uiTranslations[language]?.[key]
      ?? translations.en[key]
      ?? uiTranslations.en[key]
      ?? key;
  }
  window.ESP_T = t;

  function updateTranslations() {
    document.querySelectorAll("[data-i18n]").forEach(element => {
      const value = t(element.dataset.i18n);
      if (value) element.innerHTML = value;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
      element.placeholder = t(element.dataset.i18nPlaceholder);
    });
    document.querySelectorAll("[data-i18n-title]").forEach(element => {
      element.title = t(element.dataset.i18nTitle);
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach(element => {
      element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
    });
    updateLanguagePicker();
  }

  function updateLanguagePicker() {
    const current = LANGUAGE_OPTIONS.find(option => option.code === language) || LANGUAGE_OPTIONS[0];
    const label = $("#currentLanguageLabel");
    const trigger = $("#langToggle");
    const menu = $("#languageMenu");
    if (label) label.textContent = current.code.toUpperCase();
    if (trigger) trigger.setAttribute("aria-label", t("chooseLanguage"));
    if (!menu) return;

    menu.replaceChildren();
    const heading = document.createElement("div");
    heading.className = "language-menu-heading";
    heading.textContent = t("languageHeading");
    menu.append(heading);
    LANGUAGE_OPTIONS.forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "language-option" + (option.code === language ? " active" : "");
      button.dataset.language = option.code;
      button.setAttribute("role", "menuitemradio");
      button.setAttribute("aria-checked", String(option.code === language));
      button.innerHTML =
        '<span class="language-option-flag" aria-hidden="true">' + option.flag + '</span>' +
        '<span class="language-option-name">' + option.native + '</span>' +
        '<span class="language-option-code">' + option.code.toUpperCase() + '</span>';
      button.addEventListener("click", () => {
        setLanguage(option.code);
        closeLanguageMenu();
      });
      menu.append(button);
    });
  }

  function closeLanguageMenu() {
    const menu = $("#languageMenu");
    const trigger = $("#langToggle");
    if (menu) menu.hidden = true;
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  }

  function updateStatus(message) {
    let status = $("#archiveStatus");

    if (!status && grid) {
      status = document.createElement("p");
      status.id = "archiveStatus";
      status.className = "archive-status";
      grid.after(status);
    }

    if (status) status.textContent = message;
  }

  document.querySelectorAll("[data-quick-filter]").forEach(link => {
    link.addEventListener("click", () => {
      const filter = link.dataset.quickFilter;
      if (!filter) return;
      activeFilter = filter;
      window.ESP_ACTIVE_CATALOGUE_FILTER = filter;
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("esp:catalogue-filter-change", { detail: { category: filter } }));
      }, 0);
    });
  });

  function renderFilters() {
    if (!filtersContainer) return;
    filtersContainer.replaceChildren();
    filtersContainer.hidden = false;
    filtersContainer.style.display = "grid";
    filtersContainer.style.visibility = "visible";
    filtersContainer.style.opacity = "1";
    const filterCategories = [...categories, { id: "favorites", icon:"favorites", fr: "FAVORIS", en: "FAVORITES", es:"FAVORITES", uk:"ОБРАНЕ", zh:"收藏", ar:"المفضلة" }];
    filterCategories.forEach(category => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'filter'; button.dataset.filter = category.id;
      const count = catalogueItems.filter(item => {
        const description = typeof item.description === "string" ? item.description : (item.description?.fr || "");
        if (description.startsWith("__GITHUB_SOURCE_HIDDEN__|")) return false;
        if (item.published === false) return false;
        if (category.id === "favorites") return favoriteIds.has(favoriteKey(item));
        return category.id === "all" || normalizeCategory(item.category) === category.id;
      }).length;
      const filterIcon = category.icon || "all";
      button.innerHTML = '<span class="filter-icon filter-icon-' + category.id + '">' + categoryIcon(filterIcon) + '</span><span class="filter-label">' + category[language] + '</span><small>' + count + '</small>';
      if (category.id === activeFilter) button.classList.add('active');
      button.addEventListener('click', () => { activeFilter = category.id; window.ESP_ACTIVE_CATALOGUE_FILTER = activeFilter; window.dispatchEvent(new CustomEvent("esp:catalogue-filter-change", { detail: { category: activeFilter } })); cardsLimit = CATALOGUE_PAGE_SIZE; renderFilters(); renderCards(); });
      filtersContainer.append(button);
    });
    filtersContainer.querySelectorAll(".filter").forEach(button => { button.style.display = "grid"; button.style.visibility = "visible"; });
  }
  function refreshCatalogueControls() { renderFilters(); }


  function ensureLightbox() {
    if (lightbox) return lightbox;
    lightbox = document.createElement("div");
    lightbox.className = "cover-lightbox";
    lightbox.hidden = true;
    lightbox.innerHTML = `
      <button type="button" class="lightbox-close" aria-label="Close preview">×</button>
      <button type="button" class="lightbox-favorite" aria-label="Add to favorites"><span class="favorite-star" aria-hidden="true">☆</span></button>
      <button type="button" class="lightbox-arrow lightbox-prev" aria-label="Previous cover">‹</button>
      <figure class="lightbox-figure">
        <div class="lightbox-stage">
          <img class="lightbox-image" alt="">
        </div>
        <figcaption>
          <strong class="lightbox-title"></strong>
          <p class="lightbox-description"></p>
          <span class="lightbox-counter"></span>
        </figcaption>
      </figure>
      <button type="button" class="lightbox-arrow lightbox-next" aria-label="Next cover">›</button>
      <div class="lightbox-controls" aria-label="Image controls">
        <button type="button" class="lightbox-zoom-out" aria-label="Zoom out">−</button>
        <button type="button" class="lightbox-zoom-reset" aria-label="Reset zoom">100%</button>
        <button type="button" class="lightbox-zoom-in" aria-label="Zoom in">+</button>
      </div>
    `;
    document.body.append(lightbox);
    lightbox.querySelector(".lightbox-close").addEventListener("click", closeLightbox);
    lightbox.querySelector(".lightbox-favorite").addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      const item = viewerItems[viewerIndex];
      if (item) toggleFavorite(item, lightbox.querySelector(".lightbox-favorite"));
    });
    lightbox.querySelector(".lightbox-prev").addEventListener("click", () => stepLightbox(-1));
    lightbox.querySelector(".lightbox-next").addEventListener("click", () => stepLightbox(1));

    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    const stage = lightbox.querySelector(".lightbox-stage");

    const applyZoom = next => {
      zoom = Math.max(1, Math.min(4, Number(next.toFixed(2))));
      if (zoom === 1) { panX = 0; panY = 0; }
      const image = lightbox.querySelector(".lightbox-image");
      if (image) {
        image.style.transform = `translate3d(${panX}px,${panY}px,0) scale(${zoom})`;
        image.style.cursor = zoom > 1 ? (dragging ? "grabbing" : "grab") : "zoom-in";
      }
      const reset = lightbox.querySelector(".lightbox-zoom-reset");
      if (reset) reset.textContent = Math.round(zoom * 100) + "%";
    };

    const resetZoom = () => applyZoom(1);
    lightbox.querySelector(".lightbox-zoom-in").addEventListener("click", () => applyZoom(zoom + .25));
    lightbox.querySelector(".lightbox-zoom-out").addEventListener("click", () => applyZoom(zoom - .25));
    lightbox.querySelector(".lightbox-zoom-reset").addEventListener("click", resetZoom);

    stage.addEventListener("wheel", event => {
      event.preventDefault();
      applyZoom(zoom + (event.deltaY < 0 ? .15 : -.15));
    }, {passive:false});

    stage.addEventListener("pointerdown", event => {
      if (zoom <= 1) return;
      dragging = true;
      dragStartX = event.clientX - panX;
      dragStartY = event.clientY - panY;
      stage.setPointerCapture?.(event.pointerId);
      applyZoom(zoom);
    });
    stage.addEventListener("pointermove", event => {
      if (!dragging || zoom <= 1) return;
      panX = event.clientX - dragStartX;
      panY = event.clientY - dragStartY;
      applyZoom(zoom);
    });
    const stopDrag = () => {
      dragging = false;
      applyZoom(zoom);
    };
    stage.addEventListener("pointerup", stopDrag);
    stage.addEventListener("pointercancel", stopDrag);

    resetZoom();
    lightbox.addEventListener("click", event => {
      if (event.target === lightbox) closeLightbox();
    });
    let touchStart = null;
    lightbox.addEventListener("touchstart", event => {
      touchStart = event.changedTouches?.[0]?.screenX ?? null;
    }, {passive:true});
    lightbox.addEventListener("touchend", event => {
      const end = event.changedTouches?.[0]?.screenX;
      if (touchStart !== null && typeof end === "number") {
        const delta = end - touchStart;
        if (Math.abs(delta) > 45) stepLightbox(delta < 0 ? 1 : -1);
      }
      touchStart = null;
    }, {passive:true});
    return lightbox;
  }

  function renderLightboxItem() {
    if (!lightbox || !viewerItems.length) return;
    const item = viewerItems[viewerIndex];
    const url = item.image_url || item.image || "";
    const figure = lightbox.querySelector(".lightbox-figure");
    let media = figure.querySelector(".lightbox-image,.lightbox-video");

    if (isVideoUrl(url)) {
      if (media?.tagName !== "VIDEO") {
        const video = document.createElement("video");
        video.className = "lightbox-video";
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        if (media) media.replaceWith(video);
        else figure.prepend(video);
        media = video;
      }
      if (media.src !== url) {
        media.src = url;
        media.load();
      }
      media.play().catch(() => {});
    } else {
      if (media?.tagName !== "IMG") {
        const image = document.createElement("img");
        image.className = "lightbox-image";
        if (media) media.replaceWith(image);
        else figure.prepend(image);
        media = image;
      }
      media.src = url;
      media.alt = localized(item.title) || "Football archive";
    }

    const lightboxFavorite = lightbox.querySelector(".lightbox-favorite");
    const isFavorite = favoriteIds.has(favoriteKey(item));
    lightboxFavorite.classList.toggle("is-favorite", isFavorite);
    lightboxFavorite.setAttribute("aria-pressed", String(isFavorite));
    lightboxFavorite.setAttribute("aria-label", favoriteLabel(isFavorite));
    lightboxFavorite.querySelector(".favorite-star").textContent = isFavorite ? "★" : "☆";
    lightbox.querySelector(".lightbox-title").textContent = localized(item.title) || "";
    lightbox.querySelector(".lightbox-description").textContent = localized(item.description) || "";
    lightbox.querySelector(".lightbox-counter").textContent = (viewerIndex + 1) + " / " + viewerItems.length;
    lightbox.querySelector(".lightbox-prev").setAttribute("aria-label", t("prevCover"));
    lightbox.querySelector(".lightbox-next").setAttribute("aria-label", t("nextCover"));
    lightbox.querySelector(".lightbox-close").setAttribute("aria-label", t("closePreview"));
  }

  function openLightbox(items, index) {
    viewerItems = items.slice();
    viewerIndex = Math.max(0, Math.min(index, viewerItems.length - 1));
    ensureLightbox();
    renderLightboxItem();
    lightbox.hidden = false;
    document.body.classList.add("lightbox-open");
    lightbox.querySelector(".lightbox-close").focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    const video = lightbox.querySelector(".lightbox-video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    lightbox.hidden = true;
    document.body.classList.remove("lightbox-open");
  }

  function stepLightbox(direction) {
    if (!lightbox || lightbox.hidden || !viewerItems.length) return;
    viewerIndex = (viewerIndex + direction + viewerItems.length) % viewerItems.length;
    renderLightboxItem();
  }

  document.addEventListener("keydown", event => {
    if (!lightbox || lightbox.hidden) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepLightbox(1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeLightbox();
    }
  });

  function renderCards() {
    if (!grid) return;

    grid.replaceChildren();

    const query = (searchInput && searchInput.value || '').trim().toLocaleLowerCase();
    const visible = catalogueItems.filter(item => {
      if (item.published === false) return false;
      const category = normalizeCategory(item.category);
      if (['clubs', 'national teams', 'national'].includes(category)) return false;
      if (activeFilter !== 'all' && activeFilter !== 'favorites' && category !== activeFilter) return false;
      if (activeFilter === 'favorites' && !favoriteIds.has(favoriteKey(item))) return false;
      const haystack = [localized(item.title), localized(item.description), category, teamOf(item), seasonOf(item), creatorOf(item)].join(' ').toLocaleLowerCase();
      return !query || haystack.includes(query);
    });

    const moreWrap = $("#archiveMore");
    const moreButton = $("#catalogueShowMore");
    const remaining = $("#catalogueRemaining");
    if (moreButton && !moreButton.dataset.espBound) {
      moreButton.dataset.espBound = "true";
      moreButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        catalogueExpanded = !catalogueExpanded;
        renderCards();
        if (!catalogueExpanded) {
          document.getElementById("archiveGrid")?.scrollIntoView({behavior:"smooth",block:"start"});
        }
      });
    }
    if (!visible.length) {
      if (moreWrap) moreWrap.hidden = true;
      updateStatus(query ? t('noResults') : t('empty'));
      return;
    }

    const shown = visible.slice(0, catalogueExpanded ? visible.length : CATALOGUE_PAGE_SIZE);
    if (moreWrap) moreWrap.hidden = visible.length <= CATALOGUE_PAGE_SIZE;
    if (moreButton) {
      const label = moreButton.querySelector("[data-i18n='showMore']") || moreButton.querySelector("span");
      if (label) label.textContent = catalogueExpanded ? t("closeLabel") : t("showMore");
      moreButton.setAttribute("aria-label", catalogueExpanded ? t("closeLabel") : t("showMore"));
      moreButton.setAttribute("aria-expanded", String(catalogueExpanded));
    }
    if (remaining) remaining.textContent = !catalogueExpanded && visible.length > shown.length ? "+" + (visible.length - shown.length) : "";

    shown.forEach((item, itemIndex) => {
      const card = document.createElement("article");
      card.className = "archive-card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", t("viewCoverPrefix") + (localized(item.title) || t("cardArchive")));
      card.addEventListener("click", () => openLightbox(visible, itemIndex));
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openLightbox(visible, itemIndex);
        }
      });
      card.dataset.catalogueId = String(item.id);
      card.dataset.catalogueSource = item.source || "supabase";

      const cover = document.createElement("div");
      cover.className = "cover";

      const mediaUrl = item.image_url || item.image || "";
      let media;
      if (isVideoUrl(mediaUrl)) {
        media = document.createElement("video");
        media.className = "cover-video";
        media.src = mediaUrl;
        media.muted = true;
        media.loop = true;
        media.autoplay = true;
        media.playsInline = true;
        media.preload = "metadata";
        media.setAttribute("aria-hidden", "true");
        media.addEventListener("error", () => cover.classList.add("image-error"));
      } else {
        media = document.createElement("img");
        media.src = mediaUrl;
        media.alt = localized(item.title) || "Football archive";
        media.loading = "lazy";
        media.addEventListener("error", () => {
          media.style.display = "none";
          cover.classList.add("image-error");
        });
      }

      const tag = document.createElement("span");
      tag.className = "card-tag card-tag-" + normalizeCategory(item.category).replace(/[^a-z0-9]+/g, "-");
      tag.textContent = normalizeCategory(item.category) === "unclassified"
        ? t("unclassified")
        : (normalizeCategory(item.category) === "folders" ? t("foldersLabel") : normalizeCategory(item.category).replace("national teams", "archive").toUpperCase());

      cover.append(media, tag);
      if (isVideoUrl(mediaUrl)) {
        cover.classList.add("video-cover");
        const videoLabel = document.createElement("span");
        videoLabel.className = "card-media-type";
        videoLabel.textContent = t("video");
        cover.append(videoLabel);
      }

      const info = document.createElement("div");
      info.className = "card-info";

      const meta = document.createElement("div");
      meta.className = "card-meta";
      const categoryName = normalizeCategory(item.category);
      const season = seasonOf(item);
      const categoryLabel = categoryName === "folders" ? t("foldersLabel") :
        categoryName === "comps" ? "COMPS" :
        categoryName === "edits" ? "EDITS" :
        categoryName === "old" ? "OLD" :
        categoryName === "collections" ? "COLLECTIONS" :
        categoryName.toUpperCase();
      meta.innerHTML = '<span>' + categoryLabel + '</span>' +
        (season ? '<span>' + String(season).toUpperCase() + '</span>' : '<span>50 FPS</span>');

      const title = document.createElement("h3");
      title.className = "catalogue-title";
      title.textContent = localized(item.title) || "Untitled";

      const description = document.createElement("p");
      description.className = "catalogue-description";
      description.textContent = localized(item.description);

      const accessNote = document.createElement("div");
      accessNote.className = "card-access-note";
      accessNote.textContent = t("includedPremium");

      const favorite = document.createElement("button");
      const isFavorite = favoriteIds.has(favoriteKey(item));
      favorite.type = "button";
      favorite.className = "cover-favorite" + (isFavorite ? " is-favorite" : "");
      favorite.setAttribute("aria-pressed", String(isFavorite));
      favorite.setAttribute("aria-label", favoriteLabel(isFavorite));
      favorite.innerHTML = '<span class="favorite-star" aria-hidden="true">' + (isFavorite ? "★" : "☆") + '</span>';
      favorite.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        toggleFavorite(item, favorite);
      });
      favorite.addEventListener("keydown", event => event.stopPropagation());

      favorite.classList.add("cover-favorite");
      const titleRow = document.createElement("div");
      titleRow.className = "catalogue-title-row";
      titleRow.append(title, favorite);
      const reactions = document.createElement("div");
      reactions.className = "edit-reactions";
      reactions.dataset.contentId = String(item.id);
      if (categoryName === "edits") renderEditReactionBar(item, reactions);
      const enlarge = document.createElement("button");
      enlarge.type = "button";
      enlarge.className = "cover-enlarge";
      enlarge.setAttribute("aria-label", t("viewCoverPrefix") + (localized(item.title) || t("cardArchive")));
      enlarge.innerHTML = '<span aria-hidden="true">⤢</span>';
      enlarge.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        openLightbox(visible, itemIndex);
      });
      enlarge.addEventListener("keydown", event => event.stopPropagation());
      cover.append(enlarge);
      if (categoryName === "edits") info.append(meta, titleRow, reactions, accessNote, description);
      else info.append(meta, titleRow, accessNote, description);
      card.append(cover, info);
      grid.append(card);
    });

    updateStatus(`${shown.length} / ${visible.length} ${t("itemsShown")}`);
  }

  const STATIC_CATALOGUE_FALLBACK = [
    {id:"static-paris-lyon",title:{en:"Paris vs Lyon 2026-27",fr:"Paris vs Lyon 2026-27"},description:{en:"Premium football folder",fr:"Dossier football Premium"},category:"folders",image_url:"https://afipejmgjkigcbohsxkt.supabase.co/storage/v1/object/public/covers/catalogue/1794158968016-e3716677-8ee3-408e-bda1-0445e08f70d4.png",published:true,position:3},
    {id:"static-haaland-portugal",title:{en:"Haaland vs Portugal WC 2026",fr:"Haaland vs Portugal WC 2026"},description:{en:"50FPS football comp",fr:"Comp football 50FPS"},category:"comps",image_url:"https://raw.githubusercontent.com/brayubaud-blip/european-satfeed-premium/main/covers/photo_1200%4008-10-2026_07-10-03_thumb.jpg",published:true,position:99},
    {id:"static-diomande-leipzig",title:{en:"Diomande vs Leipzig 2026-27",fr:"Diomande vs Leipzig 2026-27"},description:{en:"50FPS football comp",fr:"Comp football 50FPS"},category:"comps",image_url:"https://raw.githubusercontent.com/brayubaud-blip/european-satfeed-premium/main/covers/photo_1244%4024-10-2026_23-13-07_thumb.jpg",published:true,position:100}
  ];

  async function loadSupabaseCatalogue() {
    const query = new URL(`${SUPABASE_URL}/rest/v1/catalogue`);

    query.searchParams.set(
      "select",
      "id,title,description,category,image_url,published,position"
    );
    query.searchParams.set("published", "eq.true");
    query.searchParams.set("order", "position.asc");

    const response = await fetch(query, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Supabase catalogue: ${response.status}`);
    }

    const items = await response.json();
    return Array.isArray(items) ? items.filter(item =>
      item?.description?.en !== "__GITHUB_SOURCE_HIDDEN__" &&
      item?.description?.fr !== "__GITHUB_SOURCE_HIDDEN__"
    ) : [];
  }

  async function loadGitHubCovers() {
    /*
      Public catalogue source of truth = Supabase catalogue.
      The old GitHub auto-import created generic "SATFEED 01/02/03..." cards
      from logo/placeholder images. Those are not football covers and must
      never appear as catalogue content.
    */
    return [];
  }

  let savedVisualSettings = null;

  function publicElementKey(element) {
    if (element.id) return "id:" + element.id;
    const parts = [];
    let node = element;
    while (node && node !== document.body && parts.length < 8) {
      let part = node.tagName.toLowerCase();
      const classes = [...node.classList].filter(name => !name.startsWith("esp-")).slice(0, 2);
      if (classes.length) part += "." + classes.join(".");
      const parent = node.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter(child => child.tagName === node.tagName);
        if (siblings.length > 1) part += ":nth-of-type(" + (siblings.indexOf(node) + 1) + ")";
      }
      parts.unshift(part);
      node = parent;
    }
    return parts.join(">");
  }

  function findPublicSettingElement(key) {
    if (key === "global:body") return document.body;
    if (String(key).startsWith("id:")) return document.getElementById(String(key).slice(3));
    return [...document.querySelectorAll("*")].find(element => {
      if (element.dataset.espKey === key) return true;
      const elementKey = publicElementKey(element);
      if (elementKey === key) {
        element.dataset.espKey = key;
        return true;
      }
      return false;
    }) || null;
  }

  function replacePublicText(element, value) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.trim()) textNodes.push(walker.currentNode);
    }
    if (textNodes.length) {
      textNodes[0].nodeValue = value;
      textNodes.slice(1).forEach(node => node.remove());
    } else {
      element.append(document.createTextNode(value));
    }
  }

  function applyPublicVisualSettings(visual = savedVisualSettings) {
    if (!visual || typeof visual !== "object") return;
    savedVisualSettings = visual;

    Object.entries(visual.texts || {}).forEach(([key, value]) => {
      const element = findPublicSettingElement(key);
      if (element) replacePublicText(element, String(value ?? ""));
    });

    Object.entries(visual.styles || {}).forEach(([key, saved]) => {
      const element = findPublicSettingElement(key);
      if (!element || !saved) return;
      ["color","backgroundColor","fontSize","fontFamily","fontWeight","letterSpacing",
       "opacity","boxShadow","transform","width","padding","borderRadius","display"].forEach(prop => {
        if (saved[prop] !== undefined && saved[prop] !== "") element.style[prop] = saved[prop];
      });
      if (saved.backgroundImage) {
        element.style.backgroundImage = saved.backgroundImage;
        element.style.backgroundSize = "cover";
        element.style.backgroundPosition = "center";
      }
    });

    Object.entries(visual.links || {}).forEach(([key, url]) => {
      const element = findPublicSettingElement(key);
      if (element?.tagName === "A") element.href = url;
    });
    Object.entries(visual.images || {}).forEach(([key, url]) => {
      const element = findPublicSettingElement(key);
      if (element?.tagName === "IMG") element.src = url;
    });
    const headerLogo = document.querySelector(".header .brand-mark");
    if (headerLogo) {
      headerLogo.replaceChildren();
      if (visual.logoUrl && /^https:\/\//i.test(visual.logoUrl)) {
        const image = document.createElement("img");
        image.src = visual.logoUrl;
        image.alt = "European Satfeed Premium";
        image.className = "site-logo";
        headerLogo.append(image);
        headerLogo.classList.add("has-official-logo");
        const favicon = document.querySelector('link[rel="icon"]');
        if (favicon) favicon.href = visual.logoUrl;
        const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
        if (appleIcon) appleIcon.href = visual.logoUrl;
      } else {
        headerLogo.classList.remove("has-official-logo");
      }
    }

    Object.entries(visual.logos || {}).forEach(([key, url]) => {
      const element = findPublicSettingElement(key);
      if (!element) return;
      const image = document.createElement("img");
      image.src = url;
      image.alt = "European Satfeed Premium";
      image.className = "esp-custom-logo";
      image.style.cssText = "display:block;width:auto;max-width:110px;max-height:54px;object-fit:contain";
      element.replaceChildren(image);
    });

    const heroStamp = document.querySelector(".hero-stamp");
    const hero = visual.heroStamp || {};
    if (heroStamp && Object.keys(hero).length) {
      if (hero.imageUrl) {
        heroStamp.replaceChildren();
        const image = document.createElement("img");
        image.src = hero.imageUrl;
        image.alt = "European Satfeed Premium";
        image.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;border-radius:50%;clip-path:circle(50% at 50% 50%)";
        heroStamp.style.borderRadius = "50%";
        heroStamp.append(image);
      } else {
        heroStamp.innerHTML = "<span class='esp-stamp-top'></span><b class='esp-stamp-center'></b><span class='esp-stamp-bottom'></span>";
        const top = heroStamp.querySelector(".esp-stamp-top");
        const center = heroStamp.querySelector(".esp-stamp-center");
        const bottom = heroStamp.querySelector(".esp-stamp-bottom");
        top.textContent = hero.topText ?? "EST.";
        center.textContent = hero.centerText ?? "";
        bottom.textContent = hero.bottomText ?? "PREMIUM";
        top.style.color = bottom.style.color = hero.smallColor || "#aab2bf";
        center.style.color = hero.centerColor || "#eaff00";
        top.style.fontSize = bottom.style.fontSize = (hero.smallSize || 8) + "px";
        center.style.fontSize = (hero.centerSize || 37) + "px";
        heroStamp.style.fontFamily = hero.fontFamily || "Barlow Condensed";
      }
      if (hero.diameter) { heroStamp.style.width = hero.diameter + "px"; heroStamp.style.height = hero.diameter + "px"; }
      if (hero.borderColor) heroStamp.style.borderColor = hero.borderColor;
      if (hero.borderWidth !== undefined) heroStamp.style.borderWidth = hero.borderWidth + "px";
      if (hero.backgroundColor) heroStamp.style.backgroundColor = hero.backgroundColor;
      if (hero.rotation !== undefined) heroStamp.style.transform = "rotate(" + hero.rotation + "deg)";
      if (hero.glowColor) heroStamp.style.boxShadow = "0 0 28px " + hero.glowColor + "66";
      if (hero.right !== undefined) heroStamp.style.right = hero.right + "%";
      if (hero.bottom !== undefined) heroStamp.style.bottom = hero.bottom + "%";
    }

    const premiumAside = document.querySelector(".premium-aside");
    const premium = { ...(visual.premiumStamp || {}), imageUrl: visual.premiumStamp?.imageUrl || visual.logoUrl || "" };
    if (premiumAside && Object.keys(premium).length) {
      if (!premium.enabled && !visual.logoUrl) {
        premiumAside.classList.remove("esp-premium-round");
        premiumAside.innerHTML = '<span>EUROPEAN<br>SATFEED<br>PREMIUM</span><span data-i18n="membersOnly"></span>';
        premiumAside.removeAttribute("style");
      } else {
        premiumAside.innerHTML = "";
        premiumAside.classList.add("esp-premium-round");
        const diameter = premium.diameter || 240;
        Object.assign(premiumAside.style, {
          position:"relative", boxSizing:"border-box", width:diameter+"px", height:diameter+"px",
          minWidth:diameter+"px", padding:"0", borderRadius:"50%", overflow:"hidden",
          display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"space-between",
          transform:"rotate("+(premium.rotation||0)+"deg)",
          background:premium.backgroundColor||"#080b12",
          border:(premium.borderWidth??1)+"px solid "+(premium.borderColor||"#ffffff55"),
          boxShadow:"0 0 30px "+(premium.glowColor||"#eaff00")+"66"
        });
        if (premium.imageUrl) {
          const image=document.createElement("img");
          image.src=premium.imageUrl;
          image.alt="Logo European Satfeed Premium";
          image.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;border-radius:50%;clip-path:circle(50% at 50% 50%)";
          premiumAside.append(image);
        } else {
          const center=document.createElement("b");
          center.textContent=premium.centerText||"";
          center.style.cssText="position:absolute;left:8%;right:8%;top:50%;transform:translateY(-50%);text-align:center;z-index:2;font:900 "+(premium.centerSize||82)+"px 'Barlow Condensed',sans-serif;color:"+(premium.centerColor||"#eaff00")+";line-height:.9";
          premiumAside.append(center);
        }
        if (premium.topText) {
          const top=document.createElement("span");
          top.textContent=premium.topText;
          top.style.cssText="position:absolute;top:13%;left:8%;right:8%;z-index:3;text-align:center;color:"+(premium.smallColor||"#aab2bf")+";font:700 "+(premium.smallSize||9)+"px 'DM Sans',sans-serif;letter-spacing:2px";
          premiumAside.append(top);
        }
        if (premium.bottomText) {
          const bottom=document.createElement("span");
          bottom.textContent=premium.bottomText;
          bottom.style.cssText="position:absolute;bottom:13%;left:8%;right:8%;z-index:3;text-align:center;color:"+(premium.smallColor||"#aab2bf")+";font:700 "+(premium.smallSize||9)+"px 'DM Sans',sans-serif;letter-spacing:2px";
          premiumAside.append(bottom);
        }
      }
    }

    if (visual.global?.mainColor) document.documentElement.style.setProperty("--yellow", visual.global.mainColor);
    if (visual.global?.backgroundColor) {
      document.documentElement.style.setProperty("--bg", visual.global.backgroundColor);
      document.body.style.backgroundColor = visual.global.backgroundColor;
    }
    if (visual.global?.backgroundImage) {
      document.body.style.backgroundImage = visual.global.backgroundImage;
      document.body.style.backgroundSize = visual.global.backgroundSize || "cover";
      document.body.style.backgroundPosition = visual.global.backgroundPosition || "center";
      document.body.style.backgroundAttachment = "fixed";
    }
  }

  async function loadPublicVisualSettings() {
    try {
      const query = new URL(`${SUPABASE_URL}/rest/v1/site_settings`);
      query.searchParams.set("select", "content");
      query.searchParams.set("limit", "50");
      const response = await fetch(query, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("site_settings: " + response.status);
      const rows = await response.json();
      const row = (rows || []).find(item => item.content && typeof item.content === "object");
      savedVisualSettings = row?.content?.visual || null;
      if (savedVisualSettings) applyPublicVisualSettings(savedVisualSettings);
    } catch (error) {
      console.warn("Impossible de charger les personnalisations du site :", error);
    }
  }

  async function loadDeletedGithubCoverKeys() {
    try {
      const query = new URL(`${SUPABASE_URL}/rest/v1/site_settings`);
      query.searchParams.set("select", "content");
      const response = await fetch(query, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        },
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`site_settings: ${response.status}`);
      const rows = await response.json();
      const keys = new Set();
      (rows || []).forEach(row => {
        const hidden = row?.content?.visual?.deletedGithubCovers;
        if (Array.isArray(hidden)) hidden.forEach(value => keys.add(String(value)));
      });
      return keys;
    } catch (error) {
      console.warn("Impossible de lire les covers GitHub retirées :", error);
      return new Set();
    }
  }
  async function loadCatalogue(forceRefresh = false) {
    if (loadingPromise && !forceRefresh) return loadingPromise;
    if (loadingPromise && forceRefresh) {
      const previousLoad = loadingPromise;
      try { await previousLoad; } catch (_) {}
      if (loadingPromise === previousLoad) loadingPromise = null;
    }

    loadingPromise = (async () => {
      if (forceRefresh) cardsLimit = CATALOGUE_PAGE_SIZE;
      updateStatus(t("loading"));

      const results = await Promise.allSettled([
        loadSupabaseCatalogue(),
        loadGitHubCovers()
      ]);

      let supabaseItems =
        results[0].status === "fulfilled" ? results[0].value : [];
      if (!supabaseItems.length) supabaseItems = STATIC_CATALOGUE_FALLBACK.slice();

      const githubItems =
        results[1].status === "fulfilled" ? results[1].value : [];

      results.forEach((result, index) => {
        if (result.status === "rejected") {
          console.error(
            index === 0 ? "Supabase error:" : "GitHub error:",
            result.reason
          );
        }
      });

      const knownUrls = new Set(
        supabaseItems.map(item => item.image_url).filter(Boolean)
      );
      const deletedGithubKeys = await loadDeletedGithubCoverKeys();

      catalogueItems = [
        ...supabaseItems.map(item => ({
          ...item,
          source: "supabase",
          category: normalizeCategory(item.category)
        })),
        ...githubItems.filter(item =>
          !knownUrls.has(item.image_url) &&
          !deletedGithubKeys.has(String(item.id)) &&
          !deletedGithubKeys.has(String(item.github_file)) &&
          !deletedGithubKeys.has(String(item.image_url))
        )
      ];

      catalogueItems.sort((a, b) =>
        Number(a.position || 0) - Number(b.position || 0)
      );

      window.catalogue = catalogueItems;

      refreshCatalogueControls();
      renderCards();

      if (!catalogueItems.length) updateStatus(t("error"));

      return catalogueItems;
    })();

    try {
      return await loadingPromise;
    } finally {
      loadingPromise = null;
    }
  }

  function setLanguage(nextLanguage) {
    if (!LANGUAGE_OPTIONS.some(option => option.code === nextLanguage)) return;

    language = nextLanguage;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    try { localStorage.setItem("esp-language", language); } catch (_) {}
    updateTranslations();
    applyPublicVisualSettings();
    refreshCatalogueControls();
    renderCards();
    if (lightbox && !lightbox.hidden) renderLightboxItem();
  }

  const resetCataloguePage = () => { cardsLimit = CATALOGUE_PAGE_SIZE; catalogueExpanded = false; renderCards(); };
  if (searchInput) searchInput.addEventListener('input', resetCataloguePage);
  $("#catalogueShowMore")?.addEventListener("click", () => {
    catalogueExpanded = !catalogueExpanded;
    cardsLimit = CATALOGUE_PAGE_SIZE;
    renderCards();
    if (!catalogueExpanded) grid?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#langToggle")?.addEventListener("click", event => {
    event.stopPropagation();
    const menu = $("#languageMenu");
    const trigger = $("#langToggle");
    if (!menu || !trigger) return;
    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    trigger.setAttribute("aria-expanded", String(willOpen));
  });

  document.addEventListener("click", event => {
    if (!event.target.closest(".language-picker")) closeLanguageMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeLanguageMenu();
  });

  $("#catalogueRefresh")?.addEventListener("click", async () => {
    const button = $("#catalogueRefresh");
    const label = button?.querySelector("[data-i18n]");
    if (!button || button.disabled) return;
    button.disabled = true;
    button.classList.add("is-loading");
    if (label) label.textContent = t("refreshing");
    updateStatus(t("refreshing"));
    try {
      await loadCatalogue(true);
      updateStatus(t("refreshDone"));
    } catch (error) {
      console.error("Refresh catalogue:", error);
      updateStatus(t("refreshError"));
    } finally {
      button.disabled = false;
      button.classList.remove("is-loading");
      if (label) label.textContent = t("refreshCatalogue");
    }
  });

  const menuToggle = $("#menuToggle");
  const nav = $("#nav");

  function setMobileMenu(open) {
    if (!menuToggle || !nav) return;
    nav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? t("closeMenuLabel") : t("openMenuLabel"));
    menuToggle.textContent = open ? "×" : "☰";
  }

  menuToggle?.addEventListener("click", () => {
    setMobileMenu(!nav?.classList.contains("open"));
  });

  nav?.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => setMobileMenu(false));
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") setMobileMenu(false);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 1050) setMobileMenu(false);
  });

  const GIVEAWAY_TABLE = "site_giveaway_entries";

  const GIVEAWAY_FALLBACK_ENTRIES = [
    "Vinzi","Seagull • big leagues","Azek","Wexor","Forxy","atrkxz","ando","rmfc","Catire","Kmcompshd"
  ].map((name, index) => ({ id: "fallback-" + index, name, created_at: "" }));

  async function loadGiveawayEntries() {
    try {
      const url = new URL(SUPABASE_URL + "/rest/v1/" + GIVEAWAY_TABLE);
      url.searchParams.set("select", "id,name,created_at");
      url.searchParams.set("order", "created_at.asc");
      url.searchParams.set("_t", String(Date.now()));
      const response = await fetch(url, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: "Bearer " + SUPABASE_KEY,
          Accept: "application/json"
        },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Giveaway entries: " + response.status);
      const entries = await response.json();

      // Never show an empty public list while the verified fallback exists.
      // Also reject rows without a usable name so the count and names stay consistent.
      const cleanEntries = Array.isArray(entries)
        ? entries.filter(entry => String(entry?.name || "").trim())
        : [];

      return cleanEntries.length ? cleanEntries : GIVEAWAY_FALLBACK_ENTRIES;
    } catch (error) {
      console.warn("Giveaway API unavailable, using verified participant fallback:", error);
      return GIVEAWAY_FALLBACK_ENTRIES;
    }
  }

  function renderGiveawayEntries(entries) {
    const cleanEntries = (Array.isArray(entries) ? entries : [])
      .filter(entry => String(entry?.name || "").trim());
    const visibleEntries = cleanEntries.length ? cleanEntries : GIVEAWAY_FALLBACK_ENTRIES;
    const count = visibleEntries.length;
    const countEl = $("#giveawayCount");
    const footerCountEl = $("#giveawayCountFooter");
    const list = $("#giveawayParticipantList");

    if (countEl) countEl.textContent = String(count);
    if (footerCountEl) footerCountEl.textContent = String(count);
    if (!list) return;

    list.innerHTML = visibleEntries.map((entry, index) => {
      const safeName = escapeHTML(String(entry.name || "").trim());
      return '<div class="giveaway-participant"><span>' +
        String(index + 1).padStart(2, "0") +
        '</span><strong>' + safeName + '</strong></div>';
    }).join("");
  }

  function renderGiveawayWinner(draw) {
    const result = $("#giveawayResult");
    if (!result || !draw || !draw.winner_name) return;
    const safeWinner = escapeHTML(String(draw.winner_name).trim());
    const drawnAt = draw.drawn_at ? new Date(draw.drawn_at) : new Date("2026-12-03T18:25:44.952774Z");
    const locale = ({fr:"fr-FR",en:"en-GB",es:"es-ES",uk:"uk-UA",zh:"zh-CN",ar:"ar"}[language] || "en-GB");
    const dateText = new Intl.DateTimeFormat(locale, {timeZone:"Europe/Paris",dateStyle:"long",timeStyle:"short"}).format(drawnAt);
    result.innerHTML = '<span class="giveaway-winner-label">' + escapeHTML(t("winner")) + '</span><strong class="giveaway-winner-name">' + safeWinner + '</strong><small class="giveaway-winner-date">' + escapeHTML(t("winnerDatePrefix")) + ' · ' + escapeHTML(dateText) + ' · PARIS</small>';
    result.classList.add("has-winner","winner-compact-reveal");
    result.hidden = false;
    const status = $("#giveawayStatus");
    if (status) { status.textContent = t("giveawayEnded"); status.dataset.i18n = "giveawayEnded"; }
  }

  async function loadLatestGiveawayDraw() {
    const url = new URL(SUPABASE_URL + "/rest/v1/site_giveaway_draws");
    url.searchParams.set("select", "winner_name,drawn_at,scheduled_at");
    url.searchParams.set("drawn_at", "not.is.null");
    url.searchParams.set("order", "drawn_at.desc");
    url.searchParams.set("limit", "1");
    const response = await fetch(url, {headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY,Accept:"application/json"},cache:"no-store"});
    if (!response.ok) throw new Error("Giveaway draw: " + response.status);
    const rows = await response.json();
    return rows && rows[0] ? rows[0] : null;
  }

  async function initGiveaway() {
    const drawButton = $("#giveawayDraw");
    if (drawButton) drawButton.hidden = true;
    try {
      const draw = await loadLatestGiveawayDraw();
      if (draw && draw.winner_name) renderGiveawayWinner(draw);
    } catch (error) {
      console.warn("Giveaway result unavailable:", error);
      renderGiveawayWinner({winner_name:"RMFC",drawn_at:"2026-12-03T18:25:44.952774Z"});
    }
  }

  window.ESP_CATALOGUE = {
    refresh: loadCatalogue,
    getItems: () => catalogueItems.slice(),
    getCategories: () => categories.filter(item => item.id !== "all"),
    setLanguage,
    getLanguage: () => language,
    render: renderCards
  };

  updateTranslations();
  initDailyVisitorCounter();
  loadPublicVisualSettings();
  renderFilters();
  // Christmas giveaway is managed by christmas-giveaway.js

  loadCatalogue().then(() => loadEditReactionCounts()).catch(error => {
    console.error(error);
    updateStatus(t("error"));
  });
})();
