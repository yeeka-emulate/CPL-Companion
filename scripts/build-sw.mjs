import {readdir,readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const assets=(await readdir('dist/assets')).map(n=>'./assets/'+n);const hash=createHash('sha256');for(const file of assets)hash.update(await readFile('dist/'+file));const cache='cpl-v2-'+hash.digest('hex').slice(0,12);
const files=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png',...assets];
await writeFile('dist/sw.js',`const CACHE=${JSON.stringify(cache)},FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cpl-v2-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.match('./index.html')));return}e.respondWith(caches.match(r).then(c=>c||fetch(r)))});
`);