(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z";
  const PLAYLIST_ID="7l4sdtYsHVypensTVz8rb3";
  const $=id=>document.getElementById(id);
  let music={enabled:true},effects={snow:true,garlands:true,hats:true};
  let playlistFrame=null,playlistButton=null,playlistOpen=false;
  function createSnow(){
    let layer=document.querySelector(".esp-xmas-snowfall");
    if(!layer){layer=document.createElement("div");layer.className="esp-xmas-snowfall";layer.setAttribute("aria-hidden","true");document.body.append(layer);}
    if(layer.childElementCount)return;
    for(let i=0;i<68;i++){
      const flake=document.createElement("i"),duration=8500+Math.random()*10500,drift=(Math.random()-.5)*150;
      flake.style.left=Math.random()*100+"%";flake.style.width=flake.style.height=(2+Math.random()*3)+"px";
      flake.style.opacity=(.5+Math.random()*.5).toFixed(2);flake.style.filter="drop-shadow(0 0 3px #dff4ff)";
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
    });
  }
  function animateBands(){
    const now=performance.now()/1000;
    document.querySelectorAll(".esp-xmas-cover-lights").forEach(trim=>{
      const runner=trim.firstElementChild;if(!runner)return;
      const w=trim.clientWidth,h=trim.clientHeight;if(w<8||h<8)return;
      const inset=2,ww=w-inset*2,hh=h-inset*2,perimeter=2*(ww+hh);
      const distance=(now*48+(Number(trim.dataset.phase)||0))%perimeter;
      let x,y,angle;
      if(distance<ww){x=inset+distance;y=inset;angle=0;}
      else if(distance<ww+hh){x=w-inset;y=inset+(distance-ww);angle=90;}
      else if(distance<2*ww+hh){x=w-inset-(distance-ww-hh);y=h-inset;angle=180;}
      else{x=inset;y=h-inset-(distance-2*ww-hh);angle=270;}
      runner.style.left=x+"px";runner.style.top=y+"px";runner.style.transform="translate(-50%,-50%) rotate("+angle+"deg)";
    });
    requestAnimationFrame(animateBands);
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
        playlistFrame.src="https://open.spotify.com/embed/playlist/"+PLAYLIST_ID+"?utm_source=generator&theme=0";
        playlistFrame.width="100%";playlistFrame.height="352";playlistFrame.style.border="0";
        playlistFrame.allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
        playlistFrame.loading="lazy";playlistFrame.setAttribute("allowfullscreen","");
        wrap.append(playlistFrame);
      }
      wrap.hidden=!playlistOpen;
      playlistButton.textContent=playlistOpen?"CLOSE PLAYLIST −":"OPEN PLAYLIST ＋";
      playlistButton.setAttribute("aria-expanded",String(playlistOpen));
      panel.classList.toggle("is-open",playlistOpen);
    });
  }
  function apply(){
    document.body.classList.toggle("esp-xmas-snow-off",effects.snow===false);document.body.classList.toggle("esp-xmas-garlands-off",effects.garlands===false);document.body.classList.toggle("esp-xmas-hats-off",effects.hats===false);
    if(effects.snow===false)document.querySelector(".esp-xmas-snowfall")?.remove();else createSnow();
    decorateCovers();document.querySelectorAll(".esp-xmas-cover-lights").forEach((el,i)=>el.dataset.phase=String(i*17));
    if(!playlistButton)buildMusic();
    $("espChristmasSoundPanel").hidden=music.enabled===false;
  }
  async function loadSettings(){
    try{const r=await fetch(API+"/site_settings?select=content&id=eq.public&limit=1",{headers:{apikey:KEY,Authorization:"Bearer "+KEY},cache:"no-store"});if(!r.ok)throw Error("Settings HTTP "+r.status);const rows=await r.json(),v=rows?.[0]?.content?.visual||{};music={...music,...(v.christmasMusic||{})};effects={...effects,...(v.christmasEffects||{})};}catch(e){console.warn("[Christmas settings] Defaults used",e);}
    apply();
  }
  window.addEventListener("esp:christmas-settings",e=>{music={...music,...(e.detail?.music||{})};effects={...effects,...(e.detail?.effects||{})};apply();});
  const observer=new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)decorateCovers(n);})));
  function init(){loadSettings();observer.observe(document.body,{childList:true,subtree:true});requestAnimationFrame(animateBands);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();