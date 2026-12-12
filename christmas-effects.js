(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
  const DEFAULT_AUDIO="https://commons.wikimedia.org/wiki/Special:Redirect/file/Anonimo_-_We_Wish_You_a_Merry_Christmas.ogg";
  const $=id=>document.getElementById(id);
  let audio,button,slider,mute,config={enabled:true,url:DEFAULT_AUDIO,volume:.12},effects={snow:true,garlands:true,hats:true};
  function buildControls(){
    if($("espChristmasAudio")) return;
    audio=document.createElement("audio"); audio.id="espChristmasAudio"; audio.loop=true; audio.preload="none"; audio.crossOrigin="anonymous";
    button=document.createElement("button"); button.type="button"; button.id="espChristmasSoundToggle"; button.textContent="🎵 PLAY";
    button.setAttribute("aria-label","Play Christmas background music");
    const panel=document.createElement("div"); panel.id="espChristmasSoundPanel";
    panel.append(button);
    slider=document.createElement("input"); slider.type="range"; slider.min="0"; slider.max="35"; slider.step="1"; slider.value="12"; slider.setAttribute("aria-label","Music volume");
    mute=document.createElement("button"); mute.type="button"; mute.id="espChristmasMute"; mute.textContent="MUTE";
    panel.append(slider,mute);
    document.body.append(audio,panel);
    button.addEventListener("click",async()=>{
      if(audio.paused){try{await audio.play();button.textContent="Ⅱ MUSIC";button.setAttribute("aria-label","Pause Christmas music");}catch(e){button.textContent="▶ RETRY";}}
      else {audio.pause();button.textContent="🎵 PLAY";}
    });
    slider.addEventListener("input",()=>{audio.volume=Number(slider.value)/100;try{localStorage.setItem("esp-xmas-volume",slider.value);}catch(_){}});
    mute.addEventListener("click",()=>{audio.muted=!audio.muted;mute.textContent=audio.muted?"UNMUTE":"MUTE";try{localStorage.setItem("esp-xmas-muted",String(audio.muted));}catch(_){}});
    audio.addEventListener("ended",()=>{button.textContent="🎵 PLAY";});
  }
  function apply(){
    buildControls();
    if(config.enabled===false && audio && !audio.paused){audio.pause();button.textContent="🎵 PLAY";}
    const url=(config.url||DEFAULT_AUDIO).trim();
    if(audio.src!==url) audio.src=url;
    let vol=config.volume??.12;
    try{const saved=localStorage.getItem("esp-xmas-volume");if(saved!==null)vol=Number(saved)/100;}catch(_){}
    slider.value=String(Math.round(vol*100));audio.volume=vol;
    try{audio.muted=localStorage.getItem("esp-xmas-muted")==="true";}catch(_){}
    mute.textContent=audio.muted?"UNMUTE":"MUTE";
    panelVisibility();
    document.body.classList.toggle("esp-xmas-snow-off",effects.snow===false);
    document.body.classList.toggle("esp-xmas-garlands-off",effects.garlands===false);
    document.body.classList.toggle("esp-xmas-hats-off",effects.hats===false);
    panelVisibility();
  }
  function panelVisibility(){const p=$("espChristmasSoundPanel");if(p)p.hidden=config.enabled===false;}
  async function load(){
    try{
      const u=new URL(API+"/site_settings");u.searchParams.set("select","content");u.searchParams.set("id","eq.public");u.searchParams.set("limit","1");
      const r=await fetch(u,{headers:{apikey:KEY,Authorization:"Bearer "+KEY},cache:"no-store"});
      if(!r.ok)throw Error("settings "+r.status);
      const rows=await r.json();const visual=rows?.[0]?.content?.visual||{};
      config={...config,...(visual.christmasMusic||{})};effects={...effects,...(visual.christmasEffects||{})};
    }catch(e){console.warn("[Christmas effects]",e);}
    apply();
  }
  window.addEventListener("esp:christmas-settings",e=>{config={...config,...(e.detail?.music||{})};effects={...effects,...(e.detail?.effects||{})};apply();});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load,{once:true});else load();
})();