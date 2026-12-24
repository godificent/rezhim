/* Режим: the whole app lives in the phone's cache, so it opens with no internet.
   Release = change V here and APP_V in index.html to the same number. Phones pick it up by themselves:
   the page asks for a new sw.js on launch and on every return to the app, and reloads once it is ready. */
const V='rezhim-1.1';
const MARK="APP_V='1.1'";
const CORE=['manifest.webmanifest','icon.png'];
const LIBS=[];            /* big files that do not change between releases: copied from the old cache */
const LEGACY=['rezhim-1.0'];   /* versions whose page cannot reload itself */
async function get(f){
  /* past the browser cache and the CDN copy */
  const r=await fetch(f+'?v='+V,{cache:'reload'});if(!r.ok)throw new Error(f+' '+r.status);return r;
}
async function install(){
  const html=await (await get('index.html')).text();
  if(!html.includes(MARK))throw new Error('index.html is not 1.1 yet');   /* half-published: try again next time */
  const c=await caches.open(V),page=()=>new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}});
  await Promise.all([c.put('./',page()),c.put('index.html',page())]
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
