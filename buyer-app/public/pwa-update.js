(function(){
 let deferredInstallPrompt=null;
 const installLabels={fr:'Installer l’application',en:'Install app',cn:'安装应用',in:'ऐप इंस्टॉल करें',pt:'Instalar aplicação'};
 function showInstall(){if(document.getElementById('satfeed-pwa-install-toast'))return;const lang=(localStorage.getItem('esp-language')||document.documentElement.lang||'en').slice(0,2);const toast=document.createElement('div');toast.id='satfeed-pwa-install-toast';Object.assign(toast.style,{position:'fixed',left:'12px',right:'12px',bottom:'max(76px,calc(env(safe-area-inset-bottom) + 76px))',zIndex:'99998',display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px',padding:'12px 14px',borderRadius:'14px',background:'#14233B',border:'1px solid #E7C94A',boxShadow:'0 8px 30px #0008',color:'#F5F7FB',font:'600 13px system-ui'});const label=document.createElement('span');label.textContent=installLabels[lang]||installLabels.en;const button=document.createElement('button');button.type='button';button.textContent=installLabels[lang]||installLabels.en;Object.assign(button.style,{border:0,borderRadius:'9px',padding:'8px 12px',background:'#E7C94A',color:'#081020',fontWeight:'900'});button.addEventListener('click',async()=>{if(!deferredInstallPrompt)return;deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;toast.remove()});toast.append(label,button);document.body.append(toast)}
 window.addEventListener('beforeinstallprompt',async event=>{event.preventDefault();deferredInstallPrompt=event;if(new URLSearchParams(location.search).get('install')==='1'){try{await event.prompt();await event.userChoice}catch(error){console.warn('PWA install prompt was not completed',error)}deferredInstallPrompt=null;history.replaceState({},'',location.pathname+location.hash);return}showInstall()});
 window.addEventListener('appinstalled',()=>{document.getElementById('satfeed-pwa-install-toast')?.remove();deferredInstallPrompt=null});
 const messages={fr:'Nouvelle version disponible — Recharger',en:'New version available — Reload',cn:'有新版本可用 — 重新加载',in:'नया संस्करण उपलब्ध — री लोड करें',pt:'Nova versão disponível — Recarregar'};
 function showUpdate(){
  if(document.getElementById('satfeed-pwa-update-toast'))return;
  const lang=(localStorage.getItem('esp-language')||document.documentElement.lang||'en').slice(0,2);
  const toast=document.createElement('div');toast.id='satfeed-pwa-update-toast';
  Object.assign(toast.style,{position:'fixed',left:'12px',right:'12px',bottom:'max(14px,env(safe-area-inset-bottom))',zIndex:'99999',display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px',padding:'12px 14px',borderRadius:'14px',background:'#14233B',border:'1px solid #E7C94A',boxShadow:'0 8px 30px #0008',color:'#F5F7FB',font:'600 13px system-ui'});
  const label=document.createElement('span');label.textContent=messages[lang]||messages.en;
  const button=document.createElement('button');button.type='button';button.textContent=lang==='fr'?'Recharger':lang==='pt'?'Recarregar':lang==='cn'?'重新加载':lang==='in'?'रीलोड':'Reload';
  Object.assign(button.style,{border:0,borderRadius:'9px',padding:'8px 12px',background:'#E7C94A',color:'#081020',fontWeight:'900',whiteSpace:'nowrap'});
  button.addEventListener('click',()=>location.reload());toast.append(label,button);document.body.append(toast);
 }
 if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',event=>{if(event.data&&event.data.type==='SATFEED_PWA_UPDATE_AVAILABLE')showUpdate()});
})();
