(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z";
  const PLAYLIST_ID="7l4sdtYsHVypensTVz8rb3";
  const $=id=>document.getElementById(id);
  const reduceMotion=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let music={enabled:true},effects={snow:true,garlands:true};
  let playlistFrame=null,playlistButton=null,playlistOpen=false;
  let snowLayer=null,rafId=0,lastTime=0,coverObserver=null;

  function removeLegacySnow(){
    document.querySelectorAll(".esp-snow-layer").forEach(el=>el.remove());
    document.body.classList.remove("esp-xmas-snow-off","esp-xmas-garlands-off");
  }

  function createSnow(){
    if(reduceMotion||effects.snow===false){snowLayer?.remove();snowLayer=null;return;}
    if(!snowLayer||!snowLayer.isConnected){
      snowLayer=document.createElement("div");
      snowLayer.className="esp-xmas-snowfall";
      snowLayer.setAttribute("aria-hidden","true");
      document.body.append(snowLayer);
    }
    if(snowLayer.childElementCount)return;
    for(let i=0;i<14;i++){
      const flake=document.createElement("i");
      const duration=17000+Math.random()*14000;
      const drift=(Math.random()-.5)*58;
      flake.style.left=(Math.random()*100)+"%";
      flake.style.width=flake.style.height=(1.5+Math.random()*1.7)+"px";
      flake.style.opacity=(.28+Math.random()*.34).toFixed(2);
      flake.animate([
        {transform:"translate3d(0,-4vh,0)",opacity:0},
        {transform:"translate3d("+(drift*.35)+"px,48vh,0)",opacity:1,offset:.5},
        {transform:"translate3d("+drift+"px,108vh,0)",opacity:0}
      ],{duration,delay:-Math.random()*duration,iterations:Infinity,easing:"linear"});
      snowLayer.append(flake);
    }
  }

  function makeCover(cover){
    if(effects.garlands===false||reduceMotion||cover.querySelector(".esp-xmas-cover-lights"))return;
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
    if(effects.garlands===false||reduceMotion)return;
    if(root.matches?.(".archive-card .cover"))makeCover(root);
    root.querySelectorAll?.(".archive-card .cover").forEach(makeCover);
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

  function buildMusic(){
    if($("espChristmasSoundPanel"))return;
    const panel=document.createElement("section");
    panel.id="espChristmasSoundPanel";
    panel.className="esp-spotify-panel";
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