/* Vampir Köylü: yalnızca bu klasörde çalışır. Önce internet, olmazsa telefondaki kopya. Oyun verisine (Firebase) hiç karışmaz. */
const C='vk-sayfa-1',P='./index.html';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.add(new Request(P,{cache:'reload'}))).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('vk-sayfa-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
if(r.mode==='navigate'){const net=fetch(u.href,{cache:'no-cache',credentials:'same-origin'}).then(async x=>{if(x.ok&&!x.redirected){const c=await caches.open(C);await c.put(P,x.clone())}return x});e.waitUntil(net.catch(()=>{}));
e.respondWith(Promise.race([net.catch(()=>null),new Promise(z=>setTimeout(z,4000,null))]).then(async x=>{if(x&&x.ok)return x;const k=await caches.match(P);return k||x||net}));return}
if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)||(u.origin===location.origin&&/\.(png|json)$/.test(u.pathname)&&u.pathname.startsWith(new URL('./',location).pathname)))
e.respondWith(caches.match(r).then(k=>k||fetch(r).then(async x=>{if(x.ok||x.type==='opaque'){const c=await caches.open(C);await c.put(r,x.clone())}return x})))});
