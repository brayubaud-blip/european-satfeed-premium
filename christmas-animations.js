(() => {
  "use strict";
  const API="https://afipejmgjkigcbohsxkt.supabase.co/rest/v1";
  const KEY="sb_publishable_MWi4y4R-uw_TfrxJJrKdS1Q_783VTF6Z";
  const PLAYLIST_ID="7l4sdtYsHVypensTVz8rb3";
  const $=id=>document.getElementById(id);
  let music={enabled:true},playlistFrame=null,playlistButton=null,playlistOpen=false;

  function removeChristmasOverlays(){
    document.body.classList.add("esp-xmas-snow-off","esp-xmas-garlands-off");
    document.querySelectorAll(".esp-xmas-snowfall,.esp-snow-layer,.esp-xmas-cover-lights,.esp-xmas-light-runner").forEach(el=>el.remove());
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
        playlistFrame.width="100%";
        playlistFrame.height="352";
        playlistFrame.style.border="0";
        playlistFrame.allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
        playlistFrame.loading="lazy";
        playlistFrame.setAttribute("allowfullscreen","");
        wrap.append(playlistFrame);
      }
      wrap.hidden=!playlistOpen;
      playlistButton.textContent=playlistOpen?"HIDE PLAYLIST −":"OPEN PLAYLIST ＋";
      playlistButton.setAttribute("aria-expanded",String(playlistOpen));
      panel.classList.toggle("is-open",playlistOpen);
    });
  }

  function apply(){
    removeChristmasOverlays();
    if(!playlistButton){
      buildMusic();
      playlistButton.click();
    }
    $("espChristmasSoundPanel").hidden=music.enabled===false;
  }

  async function loadSettings(){
    try{
      const r=await fetch(API+"/site_settings?select=content&id=eq.public&limit=1",{
        headers:{apikey:KEY,Authorization:"Bearer "+KEY},
        cache:"no-store"
      });
      if(!r.ok)throw Error("Settings HTTP "+r.status);
      const rows=await r.json();
      const v=rows?.[0]?.content?.visual||{};
      music={...music,...(v.christmasMusic||{})};
    }catch(e){
      console.warn("[Christmas settings] Defaults used",e);
    }
    apply();
  }

  window.addEventListener("esp:christmas-settings",e=>{
    music={...music,...(e.detail?.music||{})};
    apply();
  });

  function init(){apply();loadSettings();}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();