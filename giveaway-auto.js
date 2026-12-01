/* EUROPEAN SATFEED — AUTOMATIC GIVEAWAY DRAW */
(() => {
  "use strict";
  const SUPABASE_URL = "https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_KEY = "sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const EVENT_MS = Date.parse("2026-12-03T18:00:00Z"); // 19:00 Europe/Paris
  const DRAW_ID = "giveaway-2026-12-03";
  const $ = (s,r=document) => r.querySelector(s);

  function locale(){
    const lang = document.documentElement.lang || "en";
    return ({fr:"fr-FR",en:"en-GB",es:"es-ES",de:"de-DE",it:"it-IT",pt:"pt-PT",ar:"ar"}[lang] || navigator.language || "en-GB");
  }
  function localDateTime(){
    return new Intl.DateTimeFormat(locale(), {
      dateStyle:"full", timeStyle:"short"
    }).format(new Date(EVENT_MS));
  }
  function parisDateTime(){
    return new Intl.DateTimeFormat(locale(), {
      timeZone:"Europe/Paris", dateStyle:"full", timeStyle:"short"
    }).format(new Date(EVENT_MS));
  }
  function updateClock(){
    const box=$("#giveawayCountdown"), time=$("#giveawayCountdownTime");
    const date=$("#giveawayCountdownDate"), local=$("#giveawayCountdownLocal");
    if(!box||!time)return;
    const remaining=Math.max(0,EVENT_MS-Date.now());
    const total=Math.floor(remaining/1000);
    const d=Math.floor(total/86400), h=Math.floor(total%86400/3600), m=Math.floor(total%3600/60), s=total%60;
    time.textContent = d>0 ? `${String(d).padStart(2,"0")}:${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}` :
      `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
    date.textContent = `${parisDateTime()} · Paris time`;
    local.textContent = `Your local time: ${localDateTime()}`;
    if(remaining===0) box.classList.add("is-live");
  }

  async function getDraw(){
    const r=await fetch(`${SUPABASE_URL}/rest/v1/site_giveaway_draws?id=eq.${encodeURIComponent(DRAW_ID)}&select=id,scheduled_at,winner_name,drawn_at&limit=1`,{
      headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`},cache:"no-store"
    });
    if(!r.ok)throw new Error("Draw status "+r.status);
    const rows=await r.json(); return rows[0]||null;
  }
  async function triggerDraw(){
    const r=await fetch(`${SUPABASE_URL}/rest/v1/rpc/run_giveaway_draw_if_due`,{
      method:"POST",headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`,"Content-Type":"application/json"},body:"{}"
    });
    if(!r.ok)throw new Error("Automatic draw "+r.status);
    return (await r.json())[0]||null;
  }
  async function entries(){
    const r=await fetch(`${SUPABASE_URL}/rest/v1/site_giveaway_entries?select=id,name&order=created_at.asc`,{
      headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`},cache:"no-store"
    });
    if(!r.ok)throw new Error("Participants "+r.status);
    return (await r.json()).filter(x=>String(x?.name||"").trim());
  }

  function overlay(){
    let o=$("#esp-auto-winner-overlay");
    if(o)return o;
    o=document.createElement("div");o.id="esp-auto-winner-overlay";o.className="esp-winner-overlay";
    o.innerHTML=`
      <div class="esp-winner-card" role="dialog" aria-modal="true" aria-label="Automatic giveaway winner">
        <div class="esp-winner-gift" aria-hidden="true">
          <div class="esp-gift-box"></div><div class="esp-gift-lid"></div>
          <div class="esp-gift-ribbon-v"></div><div class="esp-gift-ribbon-h"></div><div class="esp-gift-bow"></div>
        </div>
        <div class="esp-winner-kicker">AUTOMATIC GIVEAWAY</div>
        <div class="esp-winner-name" id="esp-auto-winner-name">—</div>
        <div class="esp-winner-sub">Congratulations · Premium access unlocked</div>
      </div>`;
    document.body.append(o); return o;
  }
  function burst(o){
    for(let i=0;i<42;i++){
      const s=document.createElement("i");s.className="esp-winner-spark";
      const a=Math.random()*Math.PI*2,d=100+Math.random()*280;
      s.style.setProperty("--sx",Math.cos(a)*d+"px");s.style.setProperty("--sy",Math.sin(a)*d+"px");
      s.style.left="50%";s.style.top="45%";o.append(s);setTimeout(()=>s.remove(),1400);
    }
  }
  function revealResult(name){
    const result=$("#giveawayResult");
    if(result){
      const safe=String(name).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
      result.innerHTML='<span class="giveaway-winner-label">WINNER</span><strong>'+safe+'</strong>';
    }
    const box=$("#giveawayCountdown");
    if(box)box.classList.add("is-finished");
    const status=$("#giveawayStatus");
    if(status)status.textContent="WINNER SELECTED";
  }
  async function animateWinner(nameList,winner){
    const o=overlay(), n=$("#esp-auto-winner-name",o);
    o.classList.add("is-open"); burst(o);
    for(let i=0;i<28;i++){
      n.textContent=nameList[Math.floor(Math.random()*nameList.length)].name.trim();
      await new Promise(r=>setTimeout(r,55+i*7));
    }
    n.textContent=winner.trim(); burst(o); revealResult(winner);
    try{sessionStorage.setItem("esp-giveaway-revealed",winner)}catch(_){}
    setTimeout(()=>{o.classList.remove("is-open");setTimeout(()=>o.remove(),350)},4200);
  }

  async function boot(){
    updateClock(); setInterval(updateClock,1000);
    let shown=false, running=false;
    const check=async()=>{
      if(running)return;
      try{
        const draw=await getDraw();
        if(draw?.winner_name){
          if(!shown){
            shown=true;
            const already=(()=>{try{return sessionStorage.getItem("esp-giveaway-revealed")}catch(_){return null}})();
            if(already!==draw.winner_name){
              const list=await entries();
              await animateWinner(list.length?list:[{name:draw.winner_name}],draw.winner_name);
            } else revealResult(draw.winner_name);
          }
          return;
        }
        if(Date.now()>=EVENT_MS){
          running=true;
          const list=await entries();
          const result=await triggerDraw();
          if(result?.winner_name){
            await animateWinner(list.length?list:[{name:result.winner_name}],result.winner_name);
            shown=true;
          }
          running=false;
        }
      }catch(e){console.warn("Giveaway auto draw:",e);running=false}
    };
    check();
    setInterval(check,2000);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();