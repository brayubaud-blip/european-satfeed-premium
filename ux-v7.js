/* EUROPEAN SATFEED — UX V7
   Interaction layer: safer CTA routing, smoother archive browsing and animated admin winner reveal. */
(() => {
  "use strict";
  const SUPABASE_URL="https://afipejmgjkigcbohsxkt.supabase.co";
  const SUPABASE_KEY="sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const $=(s,r=document)=>r.querySelector(s);

  function normalizeNonTelegramActions(){
    document.querySelectorAll("a[href*='t.me']").forEach(a=>{
      const text=(a.textContent||"").trim().toUpperCase();
      const intentional=/PREVIEW|FOLLOW|TELEGRAM|SUPPORT|CHANNEL/.test(text);
      if(!intentional && a.closest(".header,.hero,.premium-section,.archive-section")){
        a.removeAttribute("target");
        a.href="#archive";
      }
    });
  }

  function buildWinnerOverlay(){
    if($("#esp-winner-overlay")) return $("#esp-winner-overlay");
    const overlay=document.createElement("div");
    overlay.id="esp-winner-overlay";
    overlay.className="esp-winner-overlay";
    overlay.innerHTML=`
      <div class="esp-winner-card" role="dialog" aria-modal="true" aria-label="Giveaway winner">
        <div class="esp-winner-gift" aria-hidden="true">
          <div class="esp-gift-box"></div><div class="esp-gift-lid"></div>
          <div class="esp-gift-ribbon-v"></div><div class="esp-gift-ribbon-h"></div><div class="esp-gift-bow"></div>
        </div>
        <div class="esp-winner-kicker">GIVEAWAY WINNER</div>
        <div class="esp-winner-name" id="esp-winner-name">—</div>
        <div class="esp-winner-sub">Congratulations · Premium access unlocked</div>
      </div>`;
    document.body.append(overlay);
    overlay.addEventListener("click",e=>{if(e.target===overlay)closeWinnerOverlay()});
    return overlay;
  }
  function burst(overlay){
    for(let i=0;i<34;i++){
      const s=document.createElement("i");s.className="esp-winner-spark";
      const angle=Math.random()*Math.PI*2,distance=90+Math.random()*240;
      s.style.setProperty("--sx",Math.cos(angle)*distance+"px");
      s.style.setProperty("--sy",Math.sin(angle)*distance+"px");
      s.style.left="50%";s.style.top="46%";overlay.append(s);setTimeout(()=>s.remove(),1300);
    }
  }
  function closeWinnerOverlay(){
    const overlay=$("#esp-winner-overlay");if(!overlay)return;
    overlay.classList.remove("is-open");setTimeout(()=>overlay.remove(),320);
  }
  async function drawWinnerAnimated(event){
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    const button=$("#esp-giveaway-admin-draw");if(!button||button.dataset.drawing==="1")return;
    button.dataset.drawing="1";button.disabled=true;button.textContent="DRAWING…";
    try{
      const client=window.ESP_SUPABASE_CLIENT || (window.ESP_SUPABASE_CLIENT = window.supabase?.createClient?.(SUPABASE_URL,SUPABASE_KEY));
      if(!client)throw new Error("Supabase indisponible.");
      const {data:sessionData}=await client.auth.getSession();
      if(sessionData?.session?.user?.id!=="1f2e7add-fe3d-4792-8c8c-9708e584b9d6")throw new Error("Accès propriétaire requis.");
      const {data,error}=await client.from("site_giveaway_entries").select("id,name,created_at").order("created_at",{ascending:true});
      if(error)throw error;
      const entries=(data||[]).filter(x=>String(x?.name||"").trim());
      if(!entries.length)throw new Error("Aucun participant dans le giveaway.");

      const overlay=buildWinnerOverlay(),nameEl=$("#esp-winner-name",overlay);
      overlay.classList.add("is-open");burst(overlay);
      const winner=entries[Math.floor(Math.random()*entries.length)];
      for(let i=0;i<20;i++){
        nameEl.textContent=String(entries[Math.floor(Math.random()*entries.length)].name).trim();
        await new Promise(resolve=>setTimeout(resolve,70+i*9));
      }
      nameEl.textContent=String(winner.name).trim();burst(overlay);

      const {data:rows,error:readError}=await client.from("site_settings").select("*").limit(50);
      if(readError)throw readError;
      const row=(rows||[]).find(x=>x.content&&typeof x.content==="object");
      const content={...(row?.content||{}),visual:{...(row?.content?.visual||{}),giveawayWinner:String(winner.name).trim()}};
      let saveError;
      if(row?.id){const result=await client.from("site_settings").update({content}).eq("id",row.id);saveError=result.error}
      else{const result=await client.from("site_settings").insert({id:"public",content});saveError=result.error}
      if(saveError)throw saveError;

      const result=$("#giveawayResult");
      if(result){
        const safe=String(winner.name).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
        result.innerHTML='<span class="giveaway-winner-label">WINNER</span><strong>'+safe+'</strong>';
      }
      button.textContent="WINNER SELECTED";
      await new Promise(resolve=>setTimeout(resolve,2800));
      closeWinnerOverlay();button.textContent="DRAW WINNER";
    }catch(error){
      closeWinnerOverlay();window.alert("Tirage impossible : "+(error.message||"Erreur inconnue"));button.textContent="DRAW WINNER";
    }finally{
      button.disabled=false;button.dataset.drawing="0";
    }
  }
  function bind(){
    normalizeNonTelegramActions();
    document.addEventListener("click",e=>{
      const draw=e.target.closest("#esp-giveaway-admin-draw");
      if(draw)drawWinnerAnimated(e);
    },true);
    const observer=new MutationObserver(normalizeNonTelegramActions);
    observer.observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();