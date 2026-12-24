(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFmaXBlam1namtpZ2Nib2hzeGt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM1NzIxMDUsImV4cCI6MjEwOTE0ODEwNX0.x_zXjpjsW44XvOgAmDUzNC3MiGldECcnCJ-rOaOu5Qw";
  const PLAYLIST_ID="7l4sdtYsHVypensTVz8rb3";
  const $=id=>document.getElementById(id);
  let music={enabled:true},effects={snow:true,garlands:true};
  let playlistButton=null,playlistOpen=false,spotifyController=null,spotifyApiPromise=null,spotifyPaused=true,spotifyControlButton=null;
  let snowLayer=null,rafId=0,lastTime=0,coverObserver=null;

  function removeLegacySnow(){
    document.querySelectorAll(".esp-snow-layer").forEach(el=>el.remove());
    document.body.classList.remove("esp-xmas-snow-off","esp-xmas-garlands-off");
  }

  function createSnow(){
    if(effects.snow===false){snowLayer?.remove();snowLayer=null;return;}
    if(!snowLayer||!snowLayer.isConnected){
      snowLayer=document.createElement("div");
      snowLayer.className="esp-xmas-snowfall";
      snowLayer.setAttribute("aria-hidden","true");
      document.body.append(snowLayer);
    }
    if(snowLayer.childElementCount)return;
    for(let i=0;i<50;i++){
      const flake=document.createElement("i");
      const duration=17000+Math.random()*14000;
      const drift=(Math.random()-.5)*58;
      flake.style.left=(Math.random()*100)+"%";
      flake.style.width=flake.style.height=(2+Math.random()*1.6)+"px";
      flake.style.opacity=(.42+Math.random()*.38).toFixed(2);
      flake.animate([
        {transform:"translate3d(0,-4vh,0)",opacity:0},
        {transform:"translate3d("+(drift*.35)+"px,48vh,0)",opacity:1,offset:.5},
        {transform:"translate3d("+drift+"px,108vh,0)",opacity:0}
      ],{duration,delay:-Math.random()*duration,iterations:Infinity,easing:"linear"});
      snowLayer.append(flake);
    }
  }

  function makeCover(cover){
    if(effects.garlands===false||cover.querySelector(".esp-xmas-cover-lights"))return;
    const overlay=document.createElement("span");
    overlay.className="esp-xmas-cover-lights";
    overlay.setAttribute("aria-hidden","true");
    const runner=document.createElement("span");
    runner.className="esp-xmas-light-runner";
    overlay.append(runner);
    cover.append(overlay);
    overlay.dataset.phase=String(Math.random()*900);
  }

  function decorate(root=document){
    if(effects.garlands===false)return;
    const covers=[];
    if(root.nodeType===1&&root.classList?.contains("cover")&&root.closest(".archive-card"))covers.push(root);
    root.querySelectorAll?.(".cover").forEach(el=>{if(el.closest(".archive-card"))covers.push(el);});
    covers.forEach(makeCover);
    if(!rafId)rafId=requestAnimationFrame(animateRunners);
  }

  // Rounded-rectangle path made of straight sections and quarter-circle arcs.
  // Position and tangent are sampled by distance, so the light never pauses at corners.
  function pointOnPath(w,h,d){
    const inset=2,r=Math.min(8,Math.max(3,Math.min(w,h)*.08));
    const x0=inset+r,x1=w-inset-r,y0=inset+r,y1=h-inset-r;
    const arcs=[
      {cx:x1,cy:y0,a:-Math.PI/2},
      {cx:x1,cy:y1,a:0},
      {cx:x0,cy:y1,a:Math.PI/2},
      {cx:x0,cy:y0,a:Math.PI}
    ];
    const segs=[
      {type:"line",x:x0,y:inset,dx:1,dy:0,len:Math.max(0,x1-x0)},
      {type:"arc",...arcs[0],len:Math.PI*r/2},
      {type:"line",x:w-inset,y:y0,dx:0,dy:1,len:Math.max(0,y1-y0)},
      {type:"arc",...arcs[1],len:Math.PI*r/2},
      {type:"line",x:x1,y:h-inset,dx:-1,dy:0,len:Math.max(0,x1-x0)},
      {type:"arc",...arcs[2],len:Math.PI*r/2},
      {type:"line",x:inset,y:y1,dx:0,dy:-1,len:Math.max(0,y1-y0)},
      {type:"arc",...arcs[3],len:Math.PI*r/2}
    ];
    const total=segs.reduce((s,v)=>s+v.len,0);
    let remaining=((d%total)+total)%total;
    for(const seg of segs){
      if(remaining<=seg.len||seg===segs[segs.length-1]){
        if(seg.type==="line")return {x:seg.x+seg.dx*remaining,y:seg.y+seg.dy*remaining,angle:Math.atan2(seg.dy,seg.dx)*180/Math.PI};
        const a=seg.a+remaining/r;
        return {x:seg.cx+Math.cos(a)*r,y:seg.cy+Math.sin(a)*r,angle:(a+Math.PI/2)*180/Math.PI};
      }
      remaining-=seg.len;
    }
    return {x:x0,y:inset,angle:0};
  }

  function animateRunners(time){
    if(document.hidden){rafId=requestAnimationFrame(animateRunners);return;}
    const now=time||performance.now();
    document.querySelectorAll(".esp-xmas-cover-lights").forEach(overlay=>{
      const cover=overlay.parentElement,runner=overlay.firstElementChild;
      if(!cover||!runner)return;
      const rect=cover.getBoundingClientRect();
      if(rect.width<24||rect.height<24||rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth)return;
      const w=rect.width,h=rect.height;
      const radius=Math.min(8,Math.max(3,Math.min(w,h)*.08));
      const perimeter=2*Math.max(0,w-4-2*radius)+2*Math.max(0,h-4-2*radius)+2*Math.PI*radius;
      const distance=((now*.052+Number(overlay.dataset.phase||0))%perimeter);
      const p=pointOnPath(w,h,distance);
      runner.style.transform="translate3d("+p.x+"px,"+p.y+"px,0) translate(-50%,-50%) rotate("+p.angle+"deg)";
    });
    rafId=requestAnimationFrame(animateRunners);
  }

  const uiLanguage=()=>document.documentElement.lang;
  const uiText=(fr,en,zh,es=en,uk=en,ar=en)=>({fr,en,zh,es,uk,ar}[uiLanguage()]||en);
  function updateMusicLabels(){
    const panel=$("espChristmasSoundPanel");
    if(!panel)return;
    const heading=panel.querySelector(".esp-spotify-heading > span");
    if(heading)heading.textContent=uiText("🎄 PLAYLIST DE NOËL","🎄 CHRISTMAS PLAYLIST","🎄 圣诞播放列表","🎄 LISTA DE NAVIDAD","🎄 РІЗДВЯНИЙ ПЛЕЙЛИСТ","🎄 قائمة تشغيل عيد الميلاد");
    if(playlistButton)playlistButton.textContent=playlistOpen?uiText("MASQUER LA PLAYLIST −","HIDE PLAYLIST −","隐藏播放列表 −","OCULTAR LISTA −","СХОВАТИ ПЛЕЙЛИСТ −","إخفاء القائمة −"):uiText("OUVRIR LA PLAYLIST ＋","OPEN PLAYLIST ＋","打开播放列表 ＋","ABRIR LISTA ＋","ВІДКРИТИ ПЛЕЙЛИСТ ＋","فتح القائمة ＋");
    const volume=panel.querySelector(":scope > .esp-spotify-volume-hint");
    if(volume)volume.innerHTML=uiText("VOLUME : UTILISE LES COMMANDES DE TON APPAREIL · ","VOLUME: USE DEVICE CONTROLS · ","音量：请使用设备音量控制 · ","VOLUMEN: USA LOS CONTROLES DEL DISPOSITIVO · ","ГУЧНІСТЬ: ВИКОРИСТОВУЙ КЕРУВАННЯ ПРИСТРОЄМ · ","الصوت: استخدم عناصر التحكم في جهازك · ")+'<a href="https://open.spotify.com/playlist/7l4sdtYsHVypensTVz8rb3" target="_blank" rel="noopener">'+uiText("OUVRIR SPOTIFY ↗","OPEN SPOTIFY ↗","打开 Spotify ↗","ABRIR SPOTIFY ↗","ВІДКРИТИ SPOTIFY ↗","فتح SPOTIFY ↗")+'</a>';
    const error=panel.querySelector("#espSpotifyFrameWrap .esp-spotify-volume-hint");
    if(error)error.textContent=uiText("Lecteur Spotify indisponible. Ouvre directement la playlist.","Spotify player unavailable. Open the playlist directly instead.","Spotify 播放器暂不可用，请直接打开播放列表。","El reproductor de Spotify no está disponible. Abre la lista directamente.","Програвач Spotify недоступний. Відкрий плейлист напряму.","مشغل Spotify غير متاح. افتح قائمة التشغيل مباشرة.");
    updateSpotifyControl();
  }

  function updateSpotifyControl(){
    if(!spotifyControlButton)return;
    spotifyControlButton.textContent=spotifyPaused?uiText("REPRENDRE","RESUME","继续播放","REANUDAR","ПРОДОВЖИТИ","استئناف"):uiText("PAUSE","PAUSE","暂停","PAUSAR","ПАУЗА","إيقاف مؤقت");
    spotifyControlButton.setAttribute("aria-label",spotifyPaused?uiText("Reprendre la lecture de la playlist","Resume playlist playback","继续播放列表","Reanudar la lista","Продовжити відтворення плейлиста","استئناف تشغيل القائمة") : uiText("Mettre la playlist en pause","Pause playlist playback","暂停播放列表","Pausar la lista","Призупинити плейлист","إيقاف القائمة مؤقتاً"));
  }

  function loadSpotifyIframeApi(){
    if(window.SpotifyIframeApi)return Promise.resolve(window.SpotifyIframeApi);
    if(spotifyApiPromise)return spotifyApiPromise;
    spotifyApiPromise=new Promise((resolve,reject)=>{
      const previous=window.onSpotifyIframeApiReady;
      window.onSpotifyIframeApiReady=api=>{
        window.SpotifyIframeApi=api;
        if(typeof previous==="function")try{previous(api);}catch(e){console.warn("[Spotify callback]",e);}
        resolve(api);
      };
      let script=document.querySelector("script[data-esp-spotify-api]");
      if(!script){
        script=document.createElement("script");
        script.src="https://open.spotify.com/embed/iframe-api/v1";
        script.async=true;
        script.dataset.espSpotifyApi="true";
        script.onerror=()=>{spotifyApiPromise=null;reject(new Error("Spotify player could not load"));};
        document.head.append(script);
      }
    });
    return spotifyApiPromise;
  }

  async function mountSpotifyPlayer(wrap){
    if(spotifyController||wrap.dataset.loading==="true")return;
    wrap.dataset.loading="true";
    try{
      const IFrameAPI=await loadSpotifyIframeApi();
      const host=document.createElement("div");
      host.id="espSpotifyEmbed";
      wrap.append(host);
      IFrameAPI.createController(host,{uri:"spotify:playlist:"+PLAYLIST_ID,width:"100%",height:"352"},controller=>{
        spotifyController=controller;
        controller.addListener("ready",()=>{spotifyControlButton.hidden=false;spotifyControlButton.disabled=false;});
        controller.addListener("playback_update",event=>{spotifyPaused=!!event.data.isPaused;updateSpotifyControl();});
        controller.addListener("playback_started",()=>{spotifyPaused=false;updateSpotifyControl();});
        spotifyControlButton.hidden=false;
        spotifyControlButton.disabled=false;
        updateSpotifyControl();
      });
    }catch(error){
      wrap.dataset.loading="false";
      const hint=document.createElement("small");
      hint.className="esp-spotify-volume-hint";
      hint.textContent=uiText("Lecteur Spotify indisponible. Ouvre directement la playlist.","Spotify player unavailable. Open the playlist directly instead.","Spotify 播放器暂不可用，请直接打开播放列表。");
      if(!wrap.querySelector(".esp-spotify-volume-hint"))wrap.append(hint);
      console.warn("[Spotify playlist]",error);
    }
  }

  function buildMusic(){
    if($("espChristmasSoundPanel"))return;
    const panel=document.createElement("section");
    panel.id="espChristmasSoundPanel";
    panel.className="esp-spotify-panel";
    panel.innerHTML='<div class="esp-spotify-heading"><span></span><div class="esp-spotify-actions"><button type="button" id="espSpotifySilence" hidden disabled>PAUSE</button><button type="button" id="espSpotifyToggle" aria-expanded="false"></button></div></div><div class="esp-spotify-frame-wrap" id="espSpotifyFrameWrap" hidden></div><small class="esp-spotify-volume-hint"></small>';
    document.body.append(panel);
    playlistButton=$("espSpotifyToggle");
    updateMusicLabels();
    spotifyControlButton=$("espSpotifySilence");
    spotifyControlButton.addEventListener("click",()=>{
      if(!spotifyController)return;
      if(spotifyPaused){spotifyController.resume();spotifyPaused=false;}
      else{spotifyController.pause();spotifyPaused=true;}
      updateSpotifyControl();
    });
    playlistButton.addEventListener("click",()=>{
      playlistOpen=!playlistOpen;
      const wrap=$("espSpotifyFrameWrap");
      if(playlistOpen&&!spotifyController)mountSpotifyPlayer(wrap);
      wrap.hidden=!playlistOpen;
      playlistButton.textContent=playlistOpen?(isFrench()?"MASQUER LA PLAYLIST −":"HIDE PLAYLIST −"):(isFrench()?"OUVRIR LA PLAYLIST ＋":"OPEN PLAYLIST ＋");
      playlistButton.setAttribute("aria-expanded",String(playlistOpen));
      panel.classList.toggle("is-open",playlistOpen);
    });
  }

  function apply(){
    removeLegacySnow();
    createSnow();
    document.querySelectorAll(".esp-xmas-cover-lights").forEach(el=>el.remove());
    decorate();
    if(!playlistButton)buildMusic();
    const musicPanel=$("espChristmasSoundPanel");
    if(musicPanel)musicPanel.hidden=music.enabled===false;
  }

  async function loadSettings(){
    try{
      const r=await fetch(API+"/site_settings?select=content&id=eq.public&limit=1",{
        headers:{apikey:KEY,Authorization:"Bearer "+KEY},cache:"no-store"
      });
      if(!r.ok)throw Error("Settings HTTP "+r.status);
      const rows=await r.json(),v=rows?.[0]?.content?.visual||{};
      music={...music,...(v.christmasMusic||{})};
      effects={...effects,...(v.christmasEffects||{})};
    }catch(e){console.warn("[Christmas settings] Defaults used",e);}
    apply();
  }

  window.addEventListener("esp:christmas-settings",e=>{
    music={...music,...(e.detail?.music||{})};
    effects={...effects,...(e.detail?.effects||{})};
    apply();
  });

  const languageObserver=new MutationObserver(updateMusicLabels);
  languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});

  function init(){
    apply();
    if("IntersectionObserver"in window){
      coverObserver=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
        if(node.nodeType===1)decorate(node);
      })));
      coverObserver.observe(document.body,{childList:true,subtree:true});
    }
    loadSettings();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();