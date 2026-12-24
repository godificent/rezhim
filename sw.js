/* Режим: the whole app lives in the phone's cache, so it opens with no internet.
   Release = change V here and APP_V in index.html to the same number. Phones pick it up by themselves:
   the page asks for a new sw.js on launch and on every return to the app, and reloads once it is ready. */
const V='rezhim-2.0';
const MARK="HOST_V='2.0'",PAGES=['index.html','money.html'];   /* both pages must carry the same mark */
const CORE=['manifest.webmanifest','icon.png'];
const LIBS=['pdf.min.js','pdf.worker.min.js'];            /* big files that do not change between releases: copied from the old cache */
const LEGACY=['rezhim-1.0'];   /* versions whose page cannot reload itself */
async function get(f){
  /* past the browser cache and the CDN copy */
  const r=await fetch(f+'?v='+V,{cache:'reload'});if(!r.ok)throw new Error(f+' '+r.status);return r;
}
async function install(){
  const H={};for(const p of PAGES){H[p]=await (await get(p)).text();if(!H[p].includes(MARK))throw new Error(p+' is not '+V+' yet');}   /* half-published: try again next time */
  const c=await caches.open(V),page=p=>new Response(H[p],{headers:{'content-type':'text/html; charset=utf-8'}});
  await Promise.all([c.put('./',page('index.html'))].concat(PAGES.map(p=>c.put(p,page(p))))
    .concat(CORE.map(async f=>c.put(f,await get(f))))
    .concat(LIBS.map(async f=>c.put(f,(await caches.match(f))||(await get(f))))));
  await self.skipWaiting();
}
async function activate(){
  const old=(await caches.keys()).filter(k=>k.startsWith('rezhim-')&&k!==V);
  await Promise.all(old.map(k=>caches.delete(k)));
  await self.clients.claim();
  if(old.some(k=>LEGACY.includes(k)))for(const w of await self.clients.matchAll({type:'window'})){if(w.navigate)w.navigate(w.url).catch(()=>{});}
}
self.addEventListener('install',e=>e.waitUntil(install()));
self.addEventListener('activate',e=>e.waitUntil(activate()));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  if(new URL(r.url).origin!==self.location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(V);
    const hit=await c.match(r,{ignoreSearch:true});if(hit)return hit;
    if(r.mode==='navigate'){const home=await c.match('./');if(home)return home;}
    return fetch(r);
  })());
});
