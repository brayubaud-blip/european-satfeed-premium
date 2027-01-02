import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
const dist = new URL('../dist/', import.meta.url);
const indexPath = new URL('index.html', dist);
if (!existsSync(indexPath)) throw new Error('Expo web export did not create dist/index.html');
let index = await readFile(indexPath, 'utf8');
const additions = ['<link rel="manifest" href="./manifest.webmanifest">','<meta name="theme-color" content="#080F20">','<meta name="apple-mobile-web-app-capable" content="yes">','<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">','<script src="pwa-update.js" defer></script>','<script>if ("serviceWorker" in navigator) { window.addEventListener("load", function () { navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(function (error) { console.warn("PWA service worker registration failed", error); }); }); }</script>'].join('\n');
if (!index.includes('rel="manifest"')) index = index.replace('</head>', additions + '\n</head>');

const SUPABASE_URL = 'https://afipejmgjkigcbohsxkt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z';
const manifest = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
let logoUrl = '';
let logoMime = '';
try {
  const response = await fetch(SUPABASE_URL + '/rest/v1/esp_branding?id=eq.true&select=logo_path', { headers: { apikey: SUPABASE_ANON_KEY } });
  if (response.ok) {
    const rows = await response.json();
    const path = rows?.[0]?.logo_path;
    if (path) {
      logoUrl = SUPABASE_URL + '/storage/v1/object/public/esp-branding/' + path;
      const extension = path.split('.').pop()?.toLowerCase();
      logoMime = extension === 'svg' ? 'image/svg+xml' : extension === 'webp' ? 'image/webp' : extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : 'image/png';
    }
  }
} catch (error) {
  console.warn('Official logo lookup failed; using the neutral placeholder.', error);
}
if (!logoUrl) manifest.icons = [{ src: './pwa-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }, { src: './pwa-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }];
if (logoUrl) {
  manifest.icons = [{ src: logoUrl, sizes: '192x192', type: logoMime, purpose: 'any' }, { src: logoUrl, sizes: '512x512', type: logoMime, purpose: 'any maskable' }, { src: '/pwa-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }];
  const logoLinks = '<link rel="icon" href="' + logoUrl + '"><link rel="apple-touch-icon" href="' + logoUrl + '">';
  index = index.replace('</head>', logoLinks + '\n</head>');
}
await writeFile(indexPath, index);
await writeFile(new URL('manifest.webmanifest', dist), JSON.stringify(manifest, null, 2));
for (const file of ['service-worker.js', 'pwa-icon.svg', 'pwa-update.js']) await copyFile(new URL('../public/' + file, import.meta.url), new URL(file, dist));
console.log(logoUrl ? 'PWA manifest and browser icon use the uploaded official logo.' : 'PWA manifest uses the neutral replaceable icon until the official logo is uploaded.');
