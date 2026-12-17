(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const DRAW_AT=new Date("2026-12-24T23:00:00Z");
  const $=id=>document.getElementById(id);
  async function refresh(){
    try{
      const headers={apikey:KEY,Authorization:"Bearer "+KEY,Accept:"application/json"};
      const pair=await Promise.all([
        fetch(API+"/site_giveaway_entries?select=name",{headers,cache:"no-store"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}),
        fetch(API+"/site_giveaway_draws?select=winner_name,drawn_at&id=eq.giveaway-2026-12-25&limit=1",{headers,cache:"no-store"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})
      ]);
      const count=pair[0].filter(x=>String(x.name||"").trim()).length;
      if($("hubGiveawayCount"))$("hubGiveawayCount").textContent=count+" / 15";
      if($("hubGiveawayStatus"))$("hubGiveawayStatus").textContent=count>=15?"COUNTDOWN UNLOCKED · "+count+" PARTICIPANTS":"WAITING FOR 15 · "+count+" PARTICIPANTS";
      const draw=pair[1][0];
      if(draw&&draw.winner_name){
        if($("hubGiveawayTimer"))$("hubGiveawayTimer").textContent="WINNER · "+draw.winner_name;
        if($("hubGiveawayStatus"))$("hubGiveawayStatus").textContent="WINNER ANNOUNCED";
      }
    }catch(e){console.warn("Giveaway panel unavailable",e)}
  }
  function tick(){
    const node=$("hubGiveawayTimer");if(!node)return;
    const left=Math.max(0,DRAW_AT.getTime()-Date.now());
    const d=Math.floor(left/86400000),h=Math.floor(left%86400000/3600000),m=Math.floor(left%3600000/60000),s=Math.floor(left%60000/1000);
    if(left>0)node.textContent="DRAW IN "+d+"D "+String(h).padStart(2,"0")+"H "+String(m).padStart(2,"0")+"M "+String(s).padStart(2,"0")+"S · 25 DEC · 00:00 PARIS";
  }
  refresh();tick();window.setInterval(refresh,15000);window.setInterval(tick,1000);
})();
