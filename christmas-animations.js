(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z";
  const $=id=>document.getElementById(id);
  let music={enabled:true,url:"",volume:.16},effects={snow:true,garlands:true,hats:true};
  let audioContext=null, masterGain=null, musicTimer=null, musicPlaying=false, nextNoteTime=0, noteIndex=0, volumeInput,playButton,muteButton,muted=false;
  const melody=[659,659,659,659,659,659,659,784,523,587,659,698,698,698,698,698,659,659,659,659,587,587,659,587,784];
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
  function ensureAudio(){
    if(!audioContext){
      const Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx)throw new Error("Audio is not supported by this browser");
      audioContext=new Ctx();
      masterGain=audioContext.createGain();
      masterGain.gain.value=muted?0:Number(volumeInput?.value||16)/100;
      masterGain.connect(audioContext.destination);
    }
    if(audioContext.state==="closed")throw new Error("Audio context is closed");
  }
  function scheduleNote(){
    if(!musicPlaying||!audioContext)return;
    const beat=.34;
    while(nextNoteTime<audioContext.currentTime+.18){
      const freq=melody[noteIndex%melody.length],osc=audioContext.createOscillator(),gain=audioContext.createGain();
      osc.type="sine";osc.frequency.setValueAtTime(freq,nextNoteTime);
      gain.gain.setValueAtTime(.0001,nextNoteTime);gain.gain.exponentialRampToValueAtTime(.18,nextNoteTime+.025);gain.gain.exponentialRampToValueAtTime(.0001,nextNoteTime+beat*.88);
      osc.connect(gain);gain.connect(masterGain);osc.start(nextNoteTime);osc.stop(nextNoteTime+beat);
      noteIndex++;nextNoteTime+=beat;
    }
  }
  async function toggleMusic(){
    if(!playButton)return;
    playButton.disabled=true;
    try{
      ensureAudio();
      if(audioContext.state!=="running")await audioContext.resume();
      if(audioContext.state!=="running")throw new Error("Audio is still suspended");
      if(musicPlaying){
        musicPlaying=false;clearInterval(musicTimer);musicTimer=null;playButton.textContent="▶ MUSIC";
      }else{
        musicPlaying=true;nextNoteTime=audioContext.currentTime+.05;
        scheduleNote();musicTimer=setInterval(scheduleNote,90);playButton.textContent="Ⅱ PAUSE";
      }
    }catch(e){
      musicPlaying=false;clearInterval(musicTimer);musicTimer=null;
      playButton.textContent="▶ TAP TO RETRY";
      console.warn("[Christmas music]",e);
    }finally{playButton.disabled=false;}
  }
  function buildMusic(){
    if($("espChristmasSoundPanel")){$("espChristmasSoundPanel").remove();}
    const panel=document.createElement("div");panel.id="espChristmasSoundPanel";
    panel.innerHTML='<span class="esp-xmas-music-note" aria-hidden="true">♫</span><button type="button" id="espChristmasSoundToggle">▶ MUSIC</button><input id="espChristmasVolume" type="range" min="0" max="35" value="16" aria-label="Music volume"><button type="button" id="espChristmasMute">MUTE</button>';
    document.body.append(panel);playButton=$("espChristmasSoundToggle");volumeInput=$("espChristmasVolume");muteButton=$("espChristmasMute");
    playButton.addEventListener("click",toggleMusic);
    volumeInput.addEventListener("input",()=>{if(masterGain&&!muted)masterGain.gain.setTargetAtTime(Number(volumeInput.value)/100,audioContext.currentTime,.04);try{localStorage.setItem("esp-xmas-volume",volumeInput.value);}catch(_){}});
    muteButton.addEventListener("click",()=>{muted=!muted;if(masterGain)masterGain.gain.setTargetAtTime(muted?0:Number(volumeInput.value)/100,audioContext.currentTime,.04);muteButton.textContent=muted?"UNMUTE":"MUTE";try{localStorage.setItem("esp-xmas-muted",String(muted));}catch(_){}});
  }
  function apply(){
    document.body.classList.toggle("esp-xmas-snow-off",effects.snow===false);document.body.classList.toggle("esp-xmas-garlands-off",effects.garlands===false);document.body.classList.toggle("esp-xmas-hats-off",effects.hats===false);
    if(effects.snow===false)document.querySelector(".esp-xmas-snowfall")?.remove();else createSnow();
    decorateCovers();document.querySelectorAll(".esp-xmas-cover-lights").forEach((el,i)=>el.dataset.phase=String(i*17));
    if(!playButton)buildMusic();
    let vol=Number(music.volume??.16);try{const saved=localStorage.getItem("esp-xmas-volume");if(saved!==null)vol=Number(saved)/100;muted=localStorage.getItem("esp-xmas-muted")==="true";}catch(_){}
    volumeInput.value=String(Math.round(Math.max(0,Math.min(.35,vol))*100));muteButton.textContent=muted?"UNMUTE":"MUTE";
    if(masterGain)masterGain.gain.value=muted?0:Number(volumeInput.value)/100;
    $("espChristmasSoundPanel").hidden=music.enabled===false;
    if(music.enabled===false&&musicPlaying){musicPlaying=false;clearInterval(musicTimer);playButton.textContent="▶ MUSIC";}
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