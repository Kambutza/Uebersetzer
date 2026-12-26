// Hält die App offline bereit. Wörterbuch, Stimme, Übersetzungsmodelle und Texterkennung kommen beim ersten Benutzen dazu.
const APP='uebersetzer-app-15',DATEN='uebersetzer-daten-1';
const TEILE=['./','index.html','style.css','app.js','manifest.webmanifest','icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(TEILE.map(t=>new Request(t,{cache:'reload'})))).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('uebersetzer-')&&n!==APP&&n!==DATEN).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(/\/(daten|texterkennung|stimme|modelle)\//.test(u.pathname)){
    e.respondWith(caches.open(DATEN).then(async c=>{const da=await c.match(e.request);if(da)return da;const r=await fetch(e.request);if(r.ok)e.waitUntil(c.put(e.request,r.clone()));return r}));
    return;
  }
  // Immer beim Server nachfragen, damit neue Versionen sofort ankommen.
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(APP).then(c=>c.put(e.request,k)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
