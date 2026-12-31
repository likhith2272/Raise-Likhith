const CACHE='raise-likhith-v24';const ASSETS=['./assets/krishna-murali.png','./','./index.html','./style.css?v=23','./reports.css','./core.js?v=21','./assets/cipher.js','./device-lock.js?v=24','./sync.js?v=21','./reports.js','./report-ui.js','./app.js?v=23','./manifest.webmanifest','./assets/regular.ttf','./assets/bold.ttf','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('raise-likhith-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('./'+(e.notification.data?.route||'#today')))});

// A reload can claim one short-lived handoff from the outgoing document.
// Never write the encryption key to Cache Storage, IndexedDB or web storage.
const handoffs=new Map()
function discardHandoff(ticket){
 const entry=handoffs.get(ticket)
 if(!entry)return
 clearTimeout(entry.timer)
 entry.key.fill(0)
 handoffs.delete(ticket)
}
self.addEventListener('message',event=>{
 const data=event.data
 if(event.source?.type!=='window'||typeof data?.ticket!=='string'||data.ticket.length!==44)return
 const {ticket}=data
 if(data.type==='raise:handoff'){
  if(!(data.key instanceof Uint8Array)||data.key.length!==32||!Number.isFinite(data.idle))return
  const now=Date.now()
  const expires=Math.min(now+15000,data.until)
  if(!Number.isFinite(expires)||expires<=now||data.idle>now)return
  discardHandoff(ticket)
  const timer=setTimeout(()=>discardHandoff(ticket),expires-now)
  handoffs.set(ticket,{key:data.key,idle:data.idle,salt:data.salt,expires,timer})
 }else if(data.type==='raise:resume'&&event.ports[0]){
  const entry=handoffs.get(ticket)
  try{
   event.ports[0].postMessage(entry&&entry.salt===data.salt&&Date.now()<entry.expires
    ?{key:entry.key,idle:entry.idle}:null)
  }finally{discardHandoff(ticket)}
 }
})
