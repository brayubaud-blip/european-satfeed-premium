(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z";
  const PLAYLIST_ID="7l4sdtYsHVypensTVz8rb3";
  const $=id=>document.getElementById(id);
  let music={enabled:true},effects={snow:true,garlands:true,hats:true};
  let playlistFrame=null,playlistButton=null,playlistOpen=false;
  const motionPathOK=!!(window.CSS&&CSS.supports&&CSS.supports("offset-path: inset(2px round 8px)")&&CSS.supports("offset-distance: 100%"));
  const reduceMotion=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function createSnow(){
    if(reduceMotion)return;
    let layer=document.querySelector(".esp-xmas-snowfall");
    if(!layer){layer=document.createElement("div");layer.className="esp-xmas-snowfall";layer.setAttribute("aria-hidden","true");document.body.append(layer);}
    if(layer.childElementCount)return;
    for(let i=0;i<16;i++){
      const flake=document.createElement("i"),duration=14000+Math.random()*12000,drift=(Math.random()-.5)*65;
      flake.style.left=Math.random()*100+"%";flake.style.width=flake.style.height=(1+Math.random()*1.5)+"px";
      flake.style.opacity=(.22+Math.random()*.28).toFixed(2);flake.style.filter="drop-shadow(0 0 1px #dff4ff)";
      flake.animate([{transform:"translate3d(0,-5vh,0)",opacity:0},{transform:"translate3d("+drift*.35+"px,45vh,0)",opacity:1,offset:.48},{transform:"translate3d("+drift+"px,110vh,0)",opacity:0}],{duration,delay:-Math.random()*duration,iterations:Infinity,easing:"linear"});
      layer.append(flake);
    }
  }
  function decorateCovers(root=document){
    if(effects.garlands===false)return;
    const covers=[];if(root.matches?.(".archive-card .cover"))covers.push(root);
    root.querySelectorAll?.(".archive-card .cover").forEach(el=>covers.push(el));
    covers.forEach(cover=>{
      if(cover.querySelector(".esp-xmas-cover-lights"))return;
      const trim=document.createElement("span");trim.className="esp-xmas-cover-lights";trim.setAttribute("aria-hidden","true");
      const runner=document.createElement("span");runner.className="esp-xmas-light-runner";trim.append(runner);cover.append(trim);
      if(!motionPathOK&&!reduceMotion)trim.dataset.jsMotion="1";
    });
  }
  function fallbackRunnerFrame(){
    if(motionPathOK||reduceMotion)return;
    const now=performance.now()/1000;
    document.querySelectorAll('.esp-xmas-cover-lights[data-js-motion="1"]').forEach(trim=>{
      const runner=trim.firstElementChild,cover=trim.parentElement;
      if(!runner||!cover)return;
      const rect=cover.getBoundingClientRect();
      if(rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth)return;
      const w=rect.width-4,h=rect.height-4;
      if(w<8||h<8)return;
      const perimeter=2*(w+h),d=(now*48+(Number(trim.dataset.phase)||0))%perimeter;
      let x,y,angle;
      if(d<w){x=2+d;y=2;angle=0;}
      else if(d<w+h){x=rect.width-2;y=2+d-w;angle=90;}
      else if(d<2*w+h){x=rect.width-2-(d-w-h);y=rect.height-2;angle=180;}
      else{x=2;y=rect.height-2-(d-2*w-h);angle=270;}
      runner.style.transform="translate3d("+x+"px,"+y+"px,0) translate(-50%,-50%) rotate("+angle+"deg)";
    });
    requestAnimationFrame(fallbackRunnerFrame);
  }
  function buildMusic(){
    if($("espChristmasSoundPanel"))return;
    const panel=document.createElement("section");panel.id="espChristmasSoundPanel";panel.className="esp-spotify-panel";
    panel.innerHTML='<div class="esp-spotify-heading"><span>🎄 CHRISTMAS PLAYLIST</span><button type="button" id="espSpotifyToggle" aria-expanded="false">OPEN PLAYLIST ＋</button></div><div class="esp-spotify-frame-wrap" id="espSpotifyFrameWrap" hidden></div>';
    document.body.append(panel);
    playlistButton=$("espSpotifyToggle");
    playlistButton.addEventListener("click",()=>{
      playlistOpen=!playlistOpen;
      const wrap=$("espSpotifyFrameWrap");
      if(playlistOpen&&!playlistFrame){
        playlistFrame=document.createElement("iframe");
        playlistFrame.title="European Satfeed Christmas Spotify playlist";
        playlistFrame.src="https://open.spotify.com/embed/playlist/"+PLAYLIST_ID+"?utm_source=generator&theme=0&autoplay=1";
        playlistFrame.width="100%";playlistFrame.height="352";playlistFrame.style.border="0";
        playlistFrame.allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
        playlistFrame.loading="lazy";playlistFrame.setAttribute("allowfullscreen","");
        wrap.append(playlistFrame);
      }
      wrap.hidden=!playlistOpen;
      playlistButton.textContent=playlistOpen?"HIDE PLAYLIST −":"OPEN PLAYLIST ＋";
      playlistButton.setAttribute("aria-expanded",String(playlistOpen));
      panel.classList.toggle("is-open",playlistOpen);
    });
  }
  function apply(){
    document.body.classList.toggle("esp-xmas-snow-off",effects.snow===false);document.body.classList.toggle("esp-xmas-garlands-off",effects.garlands===false);document.body.classList.toggle("esp-xmas-hats-off",effects.hats===false);
    if(effects.snow===false)document.querySelector(".esp-xmas-snowfall")?.remove();else createSnow();
    decorateCovers();document.querySelectorAll(".esp-xmas-cover-lights").forEach((el,i)=>el.dataset.phase=String(i*17));
    if(!playlistButton){buildMusic();playlistButton.click();}
    $("espChristmasSoundPanel").hidden=music.enabled===false;
  }
  async function loadSettings(){
    try{const r=await fetch(API+"/site_settings?select=content&id=eq.public&limit=1",{headers:{apikey:KEY,Authorization:"Bearer "+KEY},cache:"no-store"});if(!r.ok)throw Error("Settings HTTP "+r.status);const rows=await r.json(),v=rows?.[0]?.content?.visual||{};music={...music,...(v.christmasMusic||{})};effects={...effects,...(v.christmasEffects||{})};}catch(e){console.warn("[Christmas settings] Defaults used",e);}
    apply();
  }
  window.addEventListener("esp:christmas-settings",e=>{music={...music,...(e.detail?.music||{})};effects={...effects,...(e.detail?.effects||{})};apply();});
  const observer=new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)decorateCovers(n);})));
  function init(){loadSettings();observer.observe(document.body,{childList:true,subtree:true});if(!motionPathOK&&!reduceMotion)requestAnimationFrame(fallbackRunnerFrame);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();