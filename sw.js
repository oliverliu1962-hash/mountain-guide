// Taiwan Mountain Guide – offline support
const SHELL="tmg-shell-v1", TILES="tmg-tiles";
const LIBS=["https://unpkg.com/leaflet@1.9.4/dist/leaflet.css","https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"];

self.addEventListener("install",e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(SHELL);
    await c.addAll(["./","./index.html"]).catch(()=>{});
    for(const u of LIBS){try{await c.put(u,await fetch(u,{mode:"cors"}))}catch(err){}}
    self.skipWaiting();
  })());
});
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));

const tileKey=u=>u.replace(/^https:\/\/[abc]\.tile\.opentopomap\.org\//,"https://a.tile.opentopomap.org/");

self.addEventListener("fetch",e=>{
  const req=e.request, url=req.url;
  if(req.method!=="GET")return;

  // Map tiles: saved copy first, otherwise download and keep it
  if(/\.tile\.opentopomap\.org\//.test(url)){
    e.respondWith((async()=>{
      const c=await caches.open(TILES), k=tileKey(url);
      const hit=await c.match(k); if(hit)return hit;
      try{const r=await fetch(req); if(r.ok||r.type==="opaque")c.put(k,r.clone()); return r;}
      catch(err){return new Response("",{status:504});}
    })());
    return;
  }
  // Star catalogue (d3-celestial open data): saved copy first, keep it for offline use
  if(url.startsWith("https://cdn.jsdelivr.net/npm/d3-celestial@")){
    e.respondWith((async()=>{
      const c=await caches.open("tmg-sky"),hit=await c.match(url);if(hit)return hit;
      const r=await fetch(req);if(r.ok)c.put(url,r.clone());return r;
    })());
    return;
  }
  // 3D terrain tiles: saved copy first, keep what you have viewed or saved for offline use
  if(url.startsWith("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/")){
    e.respondWith((async()=>{
      const c=await caches.open(TILES),hit=await c.match(url);if(hit)return hit;
      try{const r=await fetch(req);if(r.ok)c.put(url,r.clone());return r}catch(err){return new Response("",{status:504})}
    })());
    return;
  }
  // 3D map library: saved copy first
  if(url.startsWith("https://unpkg.com/maplibre-gl@")){
    e.respondWith((async()=>{const c=await caches.open(SHELL),hit=await c.match(url);if(hit)return hit;const r=await fetch(req);if(r.ok||r.type==="opaque")c.put(url,r.clone());return r})());
    return;
  }
  // Leaflet library: saved copy first
  if(url.startsWith("https://unpkg.com/leaflet@1.9.4/")){
    e.respondWith(caches.match(url).then(h=>h||fetch(req)));
    return;
  }
  // The app page itself: newest version when online, saved copy when offline
  if(req.mode==="navigate"||new URL(url).origin===self.location.origin){
    e.respondWith((async()=>{
      try{const r=await fetch(req); if(r.ok){const c=await caches.open(SHELL); c.put(req,r.clone());} return r;}
      catch(err){return (await caches.match(req))||(await caches.match("./index.html"))||(await caches.match("./"));}
    })());
  }
  // Weather / CWA / OpenStreetMap requests go straight to the network (the app keeps its own saved copies).
});
