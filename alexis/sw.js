/* Offline-friendly static app. Cache the small app shell and images after they are visited. */
const VERSION = 'my-truck-shell-v12';
const MEDIA = 'my-truck-images-v1';
const SHELL = ['./','./index.html','./styles.css','./magic.css','./dec9.css','./app.js','./icon.svg','./manifest.webmanifest'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('my-truck-') && ![VERSION,MEDIA].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(request.destination==='image' || /\.(?:png|jpe?g|webp|svg)$/i.test(url.pathname)){
    event.respondWith(caches.open(MEDIA).then(async cache => {
      const hit=await cache.match(request);
      if(hit)return hit;
      const network=await fetch(request);
      if(network.ok)cache.put(request,network.clone()).catch(()=>{});
      return network;
    }));
    return;
  }
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).then(async response=>{
      if(response.ok){const c=await caches.open(VERSION);await c.put('./index.html',response.clone());}
      return response;
    }).catch(()=>caches.match('./index.html')));
    return;
  }
  // Keep scripts and styles fresh while online; use the shell when offline.
  event.respondWith(fetch(request).then(response => {
    if(response.ok && /\.(?:css|js|webmanifest)$/i.test(url.pathname)) {
      caches.open(VERSION).then(cache => cache.put(request,response.clone())).catch(()=>{});
    }
    return response;
  }).catch(()=>caches.match(request)));
});
