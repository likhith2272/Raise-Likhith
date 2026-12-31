// Optional, requires fake-indexeddb and @electric-sql/pglite on NODE_PATH.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const R=require('../core.js'),{IDBFactory}=require('fake-indexeddb')
const {PGlite}=require('@electric-sql/pglite')
const read=f=>fs.readFileSync(f,'utf8')
const uid='11111111-1111-1111-1111-111111111111'
const day=R.dateKey(),url='https://example.supabase.co',config='raise-likhith-cloud-v1'
const db=new PGlite(),writes=[]
function device(s,configured=true){
 const store=new Map(),events={},el=new Map(),win={}
 if(s)store.set(R.STORAGE,JSON.stringify(s))
 if(configured)store.set(config,JSON.stringify({url,key:'sample',session:{user:{id:uid,email:'test@example.com'},access_token:'abc',expires_at:Date.now()/1000+1000,refresh_token:'abc'}}))
 const elem=id=>{
  if(!el.has(id))el.set(id,{hidden:id==='#modal',innerHTML:'',classList:{add(){},remove(){}},focus(){},addEventListener(){},querySelector:()=>null})
  return el.get(id)
 }
 const c={matchMedia:()=>({matches:false,addEventListener(){}}),Date,console,structuredClone,crypto:require('crypto').webcrypto,confirm:()=>true,
  indexedDB:new IDBFactory(),localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  window:{addEventListener:(k,f)=>win[k]=f,scrollTo(){}},location:{hash:'#profile',protocol:'https:'},
  document:{querySelector:elem,querySelectorAll:()=>[],addEventListener:(k,f)=>events[k]=f,body:{style:{}},documentElement:{dataset:{}}},
  navigator:{onLine:true},setInterval(){},setTimeout:(f,ms)=>{if(ms===0)c.timer=f},clearTimeout(){},
  fetch:async(path,opt)=>{
   assert.equal(path,url+'/rest/v1/rpc/raise_sync')
   const a=JSON.parse(opt.body)
   if(a.changes)writes.push(a.changes)
   const q=await db.query('select public.raise_sync($1,$2,$3) as reply',[a.since_rev??0,a.changes?JSON.stringify(a.changes):null,a.restore_rev??null])
   return {ok:true,text:async()=>JSON.stringify(q.rows[0].reply)}
  }
 }
 vm.createContext(c)
 for(const f of ['core.js','sync.js','reports.js','report-ui.js','app.js'])vm.runInContext(read(f),c,{filename:f})
 const click=(action,opts={})=>events.click({target:{closest:()=>({dataset:{action,...opts}})}})
 return {c,click,elem,win,events,get:()=>JSON.parse(store.get(R.STORAGE)),config:()=>JSON.parse(store.get(config))}
}
;(async()=>{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
 insert into auth.users values('${uid}');create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;`)
 await db.exec(read('supabase.sql'))
 const phone=device(null,false)
 await phone.click('cloud')
 assert.match(phone.elem('#dialog').innerHTML,/id="cloudAuth"/)
 phone.elem('#cloudEmail').value='test@example.com'
 phone.elem('#cloudPassword').value='test-only'
 phone.c.fetch=async(path,opt)=>{
  assert.equal(path,'https://feosrjyntdrqqkzluwks.supabase.co/auth/v1/token?grant_type=password')
  assert.match(opt.headers.apikey,/^sb_publishable_/)
  return {ok:true,text:async()=>JSON.stringify({user:{id:uid,email:'test@example.com'},access_token:'mock'})}
 }
 await phone.events.submit({preventDefault(){},target:{id:'cloudAuth'},submitter:{value:'signin'}})
 assert.equal(phone.config().session.user.id,uid)
 assert.match(phone.elem('#dialog').innerHTML,/Enable automatic sync/)
 console.log('PASS fresh browser sign-in without manual setup')
 const s=R.makeState(day)
 R.log(s,s.activities[0],day,'05:55')
 const a=device(s)
 await a.click('cloud');await a.click('sync-start')
 assert(a.config().saved,a.elem('#cloudError').textContent)
 const b=device()
 await b.click('sync-start')
 assert.deepEqual(b.get().records,s.records)
 assert.equal(writes.length,1)
 a.c.navigator.onLine=false
 a.elem('#journalText').value='offline note'
 await a.click('journal');await a.click('sync-now')
 assert.equal(writes.length,1)
 a.c.navigator.onLine=true
 a.win.online();await a.c.timer()
 assert.deepEqual(Object.keys(writes[1]),['j:'+day])
 await b.click('sync-now')
 assert.equal(b.get().journals[day].note,'offline note')
 for(const x of [a,b]){
  x.elem('#journalText').value=x===a?'device A':'device B'
  await x.click('journal');await x.click('sync-now')
 }
 assert.equal(writes.length,3)
 await b.click('cloud')
 assert.match(b.elem('#dialog').innerHTML,/Keep device edits/)
 await b.click('sync-device')
 await a.click('sync-now')
 assert.equal(a.get().journals[day].note,'device B')
 await a.click('clear-log',{id:s.activities[0].id,date:day})
 await a.click('sync-now');await b.click('sync-now')
 assert.deepEqual(b.get().records,{})
 // Simulate an existing v1 manual snapshot plus unsynced local entries.
 await db.exec('truncate public.raise_items,public.raise_history')
 await db.query("insert into public.raise_backups(user_id,payload) values($1,$2)",[uid,JSON.stringify(s)])
 const local=structuredClone(s)
 local.records={}
 local.journals[day]={mood:1,note:'local only'}
 const legacy=device(local)
 await legacy.click('sync-start')
 assert.deepEqual(legacy.get().records,s.records)
 assert.equal(legacy.get().journals[day].note,'local only')
 const fresh=device()
 await fresh.click('sync-start')
 assert.deepEqual(fresh.get().records,s.records)
 assert.equal(fresh.get().journals[day].note,'local only')
 const old=await db.query('select payload from public.raise_backups')
 assert.deepEqual(old.rows[0].payload,s)
 console.log('PASS old snapshot merged, original preserved')
 fresh.c.location.hash='#today'
 fresh.win.hashchange()
 await fresh.click('cloud')
 const countdown=legacy.elem('#countdownDays')
 countdown.value='100'
 legacy.elem('#countdownMode').value='days'
 legacy.elem('#countdownDate').min=day
 legacy.elem('#countdownName').value='Interview preparation'
 await legacy.events.submit({preventDefault(){},target:{id:'countdownForm',dataset:{}}})
 await legacy.click('sync-now')
 fresh.events.visibilitychange()
 await fresh.c.timer()
 assert.match(fresh.elem('#main').innerHTML,/Interview preparation/)
 assert.equal(fresh.config().cloudCount,1)
 assert.equal(legacy.config().cloudCount,1)
 const saved=fresh.config().saved,checked=fresh.config().checked
 await new Promise(resolve=>setTimeout(resolve,10))
 await fresh.click('sync-now')
 assert.equal(fresh.config().saved,saved)
 assert.notEqual(fresh.config().checked,checked)
 console.log('PASS foreground countdown refresh with dialog open and distinct check time')
 assert.deepEqual(fresh.get().countdowns,legacy.get().countdowns)
 const [id]=Object.keys(fresh.get().countdowns)
 assert.equal(fresh.get().countdowns[id].target,R.shift(day,100))
 assert.deepEqual(Object.keys(writes.at(-1)),['d:'+id])
 await fresh.click('countdown-delete',{id})
 await fresh.click('sync-now');await legacy.click('sync-now')
 assert.equal(legacy.get().countdowns[id].deleted,true)
 console.log('PASS countdown upload and deletion across devices')
 const fetch=legacy.c.fetch
 legacy.c.fetch=async(...args)=>{
  const result=await fetch(...args)
  const body=JSON.parse(await result.text())
  delete body.countdowns
  return {...result,text:async()=>JSON.stringify(body)}
 }
 await legacy.events.submit({preventDefault(){},target:{id:'countdownForm',dataset:{}}})
 const count=writes.length
 await legacy.click('sync-now')
 assert.equal(writes.length,count)
 assert.equal(legacy.config().countdownSupport,false)
 legacy.c.fetch=fetch
 await legacy.click('sync-now')
 assert.equal(writes.length,count+1)
 assert.equal(legacy.config().cloudCount,1)
 console.log('PASS countdown stays local until upgraded SQL is available')
 await db.close()
 console.log('PASS app to PostgreSQL migration, second device, offline replay, conflict review, clear')
})().catch(e=>{console.error(e);process.exitCode=1})