// Device-only settings. Never include lock metadata or keys in sync or exports.
// assets/cipher.js bundles @noble/ciphers 2.1.1 (see assets/cipher-LICENSE.txt).
(function(){
'use strict'
const META='raise-device-lock-v1', DATA=Raise.STORAGE, CLOUD='raise-likhith-cloud-v1'
const raw=window.localStorage, prefix='sealed:v1:', fields=[DATA,CLOUD]
const enc=new TextEncoder(),dec=new TextDecoder()
const random=n=>crypto.getRandomValues(new Uint8Array(n))
function encode(bytes){
 let text=''
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(text)
}
const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
function seal(secret,context,bytes){
 const nonce=random(24)
 const body=RaiseCipher.xchacha20poly1305(secret,nonce,enc.encode(context)).encrypt(bytes)
 return prefix+encode(nonce)+encode(body)
}
function open(secret,context,value){
 if(!value?.startsWith(prefix))throw Error('Unreadable encrypted data.')
 const data=decode(value.slice(prefix.length))
 return RaiseCipher.xchacha20poly1305(secret,data.subarray(0,24),enc.encode(context)).decrypt(data.subarray(24))
}
async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:decode(salt),iterations:600000,hash:'SHA-256'},base,256)
 return new Uint8Array(bits)
}
let meta=JSON.parse(raw.getItem(META)||'null'),key=null,changing=false,closed=false
function check(){
 if(closed||changing||JSON.stringify(meta)!==(raw.getItem(META)||'null')||(meta&&!key))throw Error('Device lock changed. Reopen the tracker.')
}
function read(name,value){
 if(!fields.includes(name)||value===null)return value
 check()
 if(!meta&&!value.startsWith(prefix))return value
 return dec.decode(open(key,name,value))
}
const storage={
 getItem:name=>read(name,raw.getItem(name)),
 setItem(name,value){
  if(fields.includes(name)){
   check()
   if(meta)value=seal(key,name,enc.encode(value))
  }
  raw.setItem(name,value)
 }
}
function pack(id,v){
 check()
 return meta?seal(key,'checkpoint:'+id,enc.encode(JSON.stringify(v))):v
}
function unpack(id,v){
 check()
 if(v===undefined||!meta)return v
 return JSON.parse(dec.decode(open(key,'checkpoint:'+id,v)))
}
// Re-encrypt all saved sync baselines together in a single IndexedDB transaction.
function migrateBaselines(encrypt){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('raise-sync-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('baseline')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('baseline','readwrite')
   const cursor=tx.objectStore('baseline').openCursor()
   cursor.onsuccess=()=>{
    const row=cursor.result
    if(!row)return
    try{
     const v=row.value,ctx='checkpoint:'+row.key
     if(encrypt&&typeof v!=='string')row.update(seal(key,ctx,enc.encode(JSON.stringify(v))))
     if(!encrypt&&typeof v==='string')row.update(JSON.parse(dec.decode(open(key,ctx,v))))
     row.continue()
    }catch{tx.abort()}
   }
   tx.oncomplete=()=>{db.close();resolve()}
   tx.onabort=()=>{db.close();reject(Error('Unable to update local sync storage.'))}
  }
 })
}
async function migrate(encrypt){
 changing=true
 try{
  for(const name of fields){
   const value=raw.getItem(name)
   if(value===null)continue
   if(encrypt&&!value.startsWith(prefix))raw.setItem(name,seal(key,name,enc.encode(value)))
   if(!encrypt&&value.startsWith(prefix))raw.setItem(name,dec.decode(open(key,name,value)))
  }
  await migrateBaselines(encrypt)
 }finally{changing=false}
}
async function auth(project,path,body,token){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(project.url))throw Error('Invalid project address.')
 const response=await fetch(project.url+'/auth/v1/'+path,{
  method:token?'PUT':'POST',redirect:'error',cache:'no-store',
  headers:{apikey:project.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
  body:JSON.stringify(body)
 })
 const data=await response.json()
 if(!response.ok)throw Error(data.msg||data.message||data.error_description||'Account verification failed.')
 return data
}
async function verify(project,password){
 const result=await auth(project,'token?grant_type=password',{email:project.email,password})
 if(result.user?.id!==project.uid)throw Error('Use the account that enabled the lock.')
 return result
}
function requestReset(project,email){
 return auth(project,'recover?redirect_to='+encodeURIComponent(location.origin+location.pathname),{email})
}
async function available(){
 if(!isSecureContext||/^([0-9.]+|\[.*\])$/.test(location.hostname))return false
 try{return window.isSecureContext&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()}catch{return false}
}
function prfOptions(settings){
 return {prf:{eval:{first:decode(settings.salt)}}}
}
async function deviceKey(settings){
 const cred=await navigator.credentials.get({publicKey:{
  challenge:random(32),userVerification:'required',timeout:60000,
  allowCredentials:[{type:'public-key',id:decode(settings.credential)}],
  extensions:prfOptions(settings)
 }})
 const bytes=cred?.getClientExtensionResults().prf?.results?.first
 if(!bytes||!(new Uint8Array(cred.response.authenticatorData)[32]&4))throw Error('This device cannot unlock encrypted storage with a passkey. Use your password or recovery code.')
 return new Uint8Array(bytes)
}
async function register(settings){
 const cred=await navigator.credentials.create({publicKey:{
  challenge:random(32),rp:{name:'raise Likhith'},
  user:{id:random(32),name:settings.email,displayName:'raise Likhith'},
  pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
  authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},
  timeout:60000,extensions:prfOptions(settings)
 }})
 settings.credential=encode(new Uint8Array(cred.rawId))
 // Test a real unlock before changing local storage.
 return deviceKey(settings)
}

const $=id=>document.getElementById(id)
const panel=$('devicePanel')
let working=false,pending=null,started=false,recoveryToken='',startApp
const OPTIONS=[[0,'Immediately on leaving'],[1,'After 1 minute'],[5,'After 5 minutes'],[15,'After 15 minutes'],[-1,'Never automatically']]
const timing=value=>'<label>Auto-lock<select name="minutes">'+OPTIONS.map(([n,label])=>'<option value="'+n+'" '+(n===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'
const pass='<label>Account password<input type="password" name="password" autocomplete="current-password" required></label>'
const button=(action,label,primary=false)=>'<button type="button" data-lock="'+action+'" class="'+(primary?'primary':'secondary')+'">'+label+'</button>'
const submit=text=>'<button class="primary">'+text+'</button>'
const form=(name,body)=>'<form class="form" data-lock-form="'+name+'">'+body+'</form>'
function show(title,body,canClose=false){
 panel.innerHTML='<div class="lock-brand"><img src="./assets/icon-192.png" alt="" width="36" height="36">raise Likhith</div><h2 id="lockHeading">'+title+'</h2><div class="form">'+body+'<p role="status" id="lockStatus"></p>'+(canClose?button('cancel','Cancel'):'')+'</div>'
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
function notice(text){$('lockStatus').textContent=text}
function lockScreen(){
 show('Your tracker is locked',
  (meta.device?button('unlock','Unlock with device',true)+'<p class="caption">Use your fingerprint, face or screen lock if your device offers it.</p>':'')+
  form('password',pass+submit('Unlock with account password'))+
  '<p class="caption">Password verification needs internet. After a password change, use your device or recovery code and set up the lock again.</p>'+
  button('recover','Use offline recovery code')+button('forgot','Forgot password?'))
}
function setup(){
 const cloud=JSON.parse(storage.getItem(CLOUD)||'null')
 if(!cloud?.session?.user?.email){
  show('Sign in first','<p>Sign in under Profile &rarr; Cloud settings to set up password recovery on this device.</p>',true)
  return
 }
 const {id:uid,email}=cloud.session.user
 pending={settings:{uid,email,url:cloud.url,key:cloud.key,salt:encode(random(32)),minutes:1}}
 show('Protect this device','<p>Only this browser will lock. Your phone decides whether to offer a fingerprint, face scan or screen PIN. You may see two device prompts during setup.</p>'+
  button('enroll','Set up device unlock',true)+button('passwordOnly','Use password only')+
  '<p class="caption">Save a JSON backup first. Keep exports private, as they are not encrypted. Other tabs will reload when the lock changes.</p>',true)
 available().then(ok=>{
  const b=panel.querySelector('[data-lock="enroll"]')
  if(b&&!ok){b.disabled=true;notice('Device unlock needs a supported phone and browser on your HTTPS website. You can still use a password lock here.')}
 })
}
function confirmSetup(){
 pending.code=random(32)
 const code=encode(pending.code).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 show('Save your recovery code',
  '<p>Keep this code in a password manager or another safe place. It can unlock this browser offline. Resetting your account password alone cannot recover encrypted data.</p>'+
  '<code class="lock-code">'+code+'</code>'+
  form('enable','<label class="check"><input type="checkbox" required> I saved my recovery code</label>'+pass+timing(1)+submit('Enable app lock')),true)
}
async function enable(values){
 const {settings,device,code}=pending
 const password=values.get('password')
 const session=await verify(settings,password)
 const wrap=await derive(password,settings.salt)
 const cloud=JSON.parse(storage.getItem(CLOUD))
 if(cloud?.session?.user?.id!==settings.uid||cloud.url!==settings.url)throw Error('Account changed. Restart setup.')
 Raise.validateState(JSON.parse(storage.getItem(DATA)))
 settings.minutes=Number(values.get('minutes'))
 key=random(32)
 settings.password=seal(wrap,'password',key)
 settings.recovery=seal(code,'recovery',key)
 if(device)settings.device=seal(device,'device',key)
 const next=JSON.stringify(settings)
 storage.setItem(CLOUD,JSON.stringify({...cloud,session}))
 raw.setItem(META,next)
 meta=settings
 try{await migrate(true)}catch(e){
  await migrate(false)
  raw.removeItem(META);meta=null;key=null
  throw e
 }
 pending=null
 relock()
}
async function unlock(secret,method,session){
 try{key=open(secret,method,meta[method])}
 catch{throw Error('Unable to unlock. Try the original device or your saved recovery code.')}
 if(fields.some(n=>raw.getItem(n)&&!raw.getItem(n).startsWith(prefix)))await migrate(true)
 Raise.validateState(JSON.parse(storage.getItem(DATA)))
 const cloud=JSON.parse(storage.getItem(CLOUD))
 if(session&&cloud?.session?.user?.id===meta.uid)storage.setItem(CLOUD,JSON.stringify({...cloud,session}))
 panel.close();panel.replaceChildren()
 launch()
}
async function disable(){
 if(!confirm('Remove the lock and store tracker data unencrypted in this browser?'))return
 check()
 try{await migrate(false)}catch(e){await migrate(true);throw e}
 raw.removeItem(META);meta=null;key=null
 relock()
}
async function act(action,values){
 if(working)return
 working=true
 try{
  if(action==='setup'){setup();return}
  if(action==='lock'){relock();return}
  if(action==='cancel'){pending=null;panel.close();panel.replaceChildren();return}
  notice('Please wait...')
  switch(action){
   case 'enroll':
    pending.device=await register(pending.settings)
    confirmSetup();break
   case 'passwordOnly':
    delete pending.device;delete pending.settings.credential
    confirmSetup();break
   case 'enable':await enable(values);break
   case 'unlock':await unlock(await deviceKey(meta),'device');break
   case 'password':{
    const password=values.get('password')
    const session=await verify(meta,password)
    await unlock(await derive(password,meta.salt),'password',session)
    break
   }
   case 'recover':
    show('Offline recovery',form('code','<label>Recovery code<input type="password" name="code" autocomplete="off" required></label>'+submit('Unlock'))+button('back','Back'))
    break
   case 'code':{
    const code=values.get('code').replace(/\s/g,'').replaceAll('-','+').replaceAll('_','/')
    if(!/^[A-Za-z0-9+/]{43}$/.test(code))throw Error('Check your recovery code.')
    await unlock(decode(code),'recovery')
    break
   }
   case 'back':lockScreen();break
   case 'forgot':
    await requestReset(meta,meta.email)
    notice('Check your account email. After a reset, use device unlock or your recovery code, then disable and re-enable the lock with the new password.')
    break
   case 'reset':
    if(values.get('new')!==values.get('again'))throw Error('Passwords must match.')
    await auth(meta||startApp.project,'user',{password:values.get('new')},recoveryToken)
    recoveryToken=''
    show('Password updated','<p>Sign in with the new password. For an existing device lock, unlock using your device or recovery code, then set up the lock again.</p>'+button('reload','Continue',true))
    break
   case 'reload':location.reload();break
   case 'timeout':{
    const next={...meta,minutes:Number(values.get('minutes'))}
    check()
    raw.setItem(META,JSON.stringify(next))
    meta=next;panel.close();panel.replaceChildren()
    break
   }
   case 'disable':await disable();if(!closed)notice('');break
  }
 }catch(e){
  if(!started)key=null
  const message=e.name==='NotAllowedError'?'Verification cancelled or unavailable. Try another unlock method.':e.name==='QuotaExceededError'?'Not enough space. Export a backup before freeing storage.':e.message
  if($('lockStatus'))notice(message)
  else alert(message)
 }finally{working=false}
}

function profile(){
 return '<section class="panel"><h2>Security &amp; privacy</h2><p class="caption">'+
 (meta?(meta.device?'Device unlock enabled':'Password lock enabled')+' in this browser. Locking pauses sync and reminders until you return.':'App lock is off in this browser. Other devices have their own settings.')+
 '</p><div class="button-stack">'+(meta?button('lock','Lock now',true)+button('manage','Lock settings'):button('setup','Set up app lock'))+'</div></section>'
}
let idle=Date.now(),hiddenAt=0
const HANDOFF='raise-reload-ticket'
function deadline(last){
 return meta.minutes>0?last+meta.minutes*60000:Infinity
}
function passToReload(){
 if(!meta||!started||closed||changing||!key||meta.minutes===0)return
 const worker=navigator.serviceWorker?.controller
 const now=Date.now()
 if(!worker||now<idle||now>=deadline(idle))return
 try{
  check()
  const ticket=encode(random(32))
  sessionStorage.setItem(HANDOFF,ticket)
  worker.postMessage({type:'raise:handoff',ticket,salt:meta.salt,key,idle,until:Math.min(now+15000,deadline(idle))})
 }catch{} // If session storage or the worker is unavailable, require verification.
}
function takeTicket(){
 try{
  const ticket=sessionStorage.getItem(HANDOFF)
  sessionStorage.removeItem(HANDOFF)
  return ticket
 }catch{return null}
}
async function resumeReload(ticket){
 try{
  const worker=navigator.serviceWorker?.controller
  if(!worker||!ticket||meta.minutes===0||performance.getEntriesByType('navigation')[0]?.type!=='reload')return lockScreen()
  const reply=await new Promise((resolve,reject)=>{
   const channel=new MessageChannel()
   const timer=setTimeout(()=>{channel.port1.close();resolve(null)},1500)
   channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)}
   worker.postMessage({type:'raise:resume',ticket,salt:meta.salt},[channel.port2])
  })
  const now=Date.now()
  if(!reply||!Number.isFinite(reply.idle)||now<reply.idle||now>=deadline(reply.idle))return lockScreen()
  key=reply.key
  Raise.validateState(JSON.parse(storage.getItem(DATA)))
  idle=reply.idle
 }catch{
  key=null
  return lockScreen()
 }
 launch(idle)
}
function relock(){
 if(closed)return
 closed=true
 takeTicket()
 document.documentElement.classList.add('lock-cover')
 panel.close();panel.replaceChildren()
 if(key)key.fill(0)
 key=null
 location.reload()
}
function checkTime(){
 if(!started||!meta||closed)return
 if((meta.minutes===0&&hiddenAt)||(meta.minutes>0&&Date.now()-idle>=meta.minutes*60000))relock()
}
function touch(event){
 if(event.type==='keydown'&&(event.key==='F5'||((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='r')))return
 if(!started||!meta||closed||document.hidden)return
 checkTime()
 idle=Date.now()
}
function launch(lastActivity=Date.now()){
 if(started)return
 started=true
 idle=lastActivity
 startApp()
 if(meta)setInterval(checkTime,1000)
}
document.addEventListener('visibilitychange',()=>{
 if(!meta||!started)return
 if(document.hidden){
  hiddenAt=Date.now()
  document.documentElement.classList.add('lock-cover')
  checkTime()
 }else{
  checkTime()
  if(!closed){hiddenAt=0;document.documentElement.classList.remove('lock-cover')}
 }
})
for(const event of ['keydown','pointerdown','input','wheel','touchmove'])document.addEventListener(event,touch,{capture:true,passive:true})
window.addEventListener('pagehide',event=>{
 if(!event.persisted)passToReload()
 if(meta&&started)document.documentElement.classList.add('lock-cover')
})
window.addEventListener('pageshow',e=>{if(e.persisted&&meta&&started)relock()})
window.addEventListener('storage',e=>{if(e.key===META||e.key===null)relock()})
panel.addEventListener('cancel',e=>{
 e.preventDefault()
 if(started&&!working)act('cancel')
})
panel.addEventListener('submit',e=>{
 e.preventDefault()
 e.stopPropagation()
 const f=e.target
 const values=new FormData(f)
 for(const el of f.querySelectorAll('input[type=password]'))el.value=''
 act(f.dataset.lockForm,values)
})
document.addEventListener('click',e=>{
 const buttonEl=e.target.closest('[data-lock]')
 if(!buttonEl||working)return
 const action=buttonEl.dataset.lock
 if(action==='manage'){
  show('Lock settings',form('timeout',timing(meta.minutes)+submit('Save delay'))+
   '<p class="caption">Timed locks count inactivity across refreshes. Immediate locks when you leave or reload. Closing and reopening requires verification.</p>'+button('disable','Disable app lock'),true)
 }else act(action)
})
function boot(start,project){
 startApp=start
 startApp.project=project
 const ticket=takeTicket()
 const hash=new URLSearchParams(location.hash.slice(1))
 if(hash.get('type')==='recovery'&&hash.get('access_token')){
  recoveryToken=hash.get('access_token')
  history.replaceState(null,'',location.pathname+'#profile')
  show('Reset password',form('reset','<label>New password<input type="password" name="new" minlength="8" autocomplete="new-password" required></label><label>Confirm new password<input type="password" name="again" minlength="8" autocomplete="new-password" required></label>'+submit('Save password'))+button('reload','Cancel'))
 }else if(meta)resumeReload(ticket)
 else if(fields.some(n=>raw.getItem(n)?.startsWith(prefix)))show('Lock settings missing','<p>Local data is encrypted. Use your synced account in another browser. Do not clear this browser.</p>')
 else launch()
}
window.RaiseLock={boot,requestReset,profile,storage,read,pack,unpack,active:()=>!!meta}
})()
