/* EUROPEAN SATFEED — COMPLETED GIVEAWAY, SMALL SECTION-ONLY REVEAL */
(() => {
  "use strict";
  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const DRAW_ID = "giveaway-2026-12-03";
  const $ = (s,r=document) => r.querySelector(s);
  async function boot() {
    const status = $("#giveawayStatus");
    if (status) { status.textContent = "GIVEAWAY COMPLETED"; status.dataset.i18n = "giveawayEnded"; }
    const countdown = $("#giveawayCountdown");
    if (countdown) countdown.remove();
    try {
      const url = new URL(SUPABASE_URL + "/rest/v1/site_giveaway_draws");
      url.searchParams.set("id", "eq." + DRAW_ID);
      url.searchParams.set("select", "winner_name,drawn_at");
      url.searchParams.set("limit", "1");
      const response = await fetch(url,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY},cache:"no-store"});
      if (!response.ok) throw new Error("Giveaway result " + response.status);
      const rows = await response.json();
      const draw = rows && rows[0];
      if (!draw || !draw.winner_name) return;
      const result = $("#giveawayResult");
      if (!result) return;
      const safe = String(draw.winner_name).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
      const date = draw.drawn_at ? new Date(draw.drawn_at) : new Date("2026-12-03T18:25:44.952774Z");
      const lang = document.documentElement.lang || "en";
      const locales = {fr:"fr-FR",en:"en-GB",es:"es-ES",uk:"uk-UA",zh:"zh-CN",ar:"ar"};
      const dateText = new Intl.DateTimeFormat(locales[lang] || "en-GB",{timeZone:"Europe/Paris",dateStyle:"long",timeStyle:"short"}).format(date);
      const labels = {fr:"GAGNANT",en:"WINNER",es:"GANADOR",uk:"ПЕРЕМОЖЕЦЬ",zh:"获奖者",ar:"الفائز"};
      const dates = {fr:"TIRAGE EFFECTUÉ LE",en:"DRAWN ON",es:"SORTEO REALIZADO EL",uk:"ДАТА РОЗІГРАШУ",zh:"开奖日期",ar:"تاريخ السحب"};
      result.innerHTML = '<span class="giveaway-winner-label">' + (labels[lang] || labels.en) + '</span><strong class="giveaway-winner-name">' + safe + '</strong><small class="giveaway-winner-date">' + (dates[lang] || dates.en) + ' · ' + dateText + ' · PARIS</small>';
      result.classList.add("has-winner","winner-compact-reveal");
      result.hidden = false;
    } catch (error) { console.warn("Could not load completed giveaway:",error); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",boot,{once:true}); else boot();
})();
