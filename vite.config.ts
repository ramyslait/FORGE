import {defineConfig} from 'vite';
import tailwind from '@tailwindcss/vite';
import {createHash} from 'node:crypto';
export default defineConfig({
 base: process.env.FORGE_BASE || './',
 plugins:[tailwind(),{
  name:'forge-offline',enforce:'post',
  generateBundle(_,bundle){
   const assets=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable.png',...Object.keys(bundle).filter(name=>name!=='index.html').map(name=>'./'+name)];
   const hash=createHash('sha256').update(JSON.stringify(bundle)).update(JSON.stringify(assets)).digest('hex').slice(0,16);
   this.emitFile({type:'asset',fileName:'sw.js',source:`
const scope=self.registration.scope;
const cachePrefix='forge-'+scope+'-';
const cacheName=cachePrefix+'${hash}';
const assets=${JSON.stringify(assets)}.map(path=>new URL(path,scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(cachePrefix)&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(scope))return;
 if(event.request.mode==='navigate')event.respondWith(caches.open(cacheName).then(cache=>cache.match(scope,{ignoreVary:true})));
 else if(assets.includes(event.request.url))event.respondWith(caches.open(cacheName).then(cache=>cache.match(event.request.url,{ignoreVary:true})).then(match=>match||fetch(event.request)));
});`});
  }
 }]
});