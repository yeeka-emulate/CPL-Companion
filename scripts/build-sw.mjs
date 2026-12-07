import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const assets=(await readdir('dist/assets')).sort().map(n=>'./assets/'+n);
const files=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png',...assets];
const hash=createHash('sha256');for(const file of files.filter(x=>x!=='./'))hash.update(file).update(await readFile('dist/'+file));
await writeFile('dist/sw.js',`const PREFIX='cpl-v2:'+self.registration.scope+':',CACHE=PREFIX+${JSON.stringify(hash.digest('hex').slice(0,12))},FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;
 const ownMatch=async key=>(await caches.open(CACHE)).match(key);
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(async response=>{if(response.ok)(await caches.open(CACHE)).put(new URL('./index.html',self.registration.scope),response.clone());return response}).catch(()=>ownMatch(new URL('./index.html',self.registration.scope))));return}
 e.respondWith(ownMatch(r).then(c=>c||fetch(r)))});
`);
