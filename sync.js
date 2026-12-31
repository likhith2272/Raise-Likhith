(function(root){
'use strict'
const R=typeof module==='object'?require('./core.js'):root.Raise
function split(s){
 const out={created:s.created,order:s.activities.map(a=>a.id)}
 for(const k of ['name','theme','bio','avatar'])out['p:'+k]=s.profile[k]
 for(const a of s.activities)out['a:'+a.id]=a
 for(const [k,r] of Object.entries(s.records))out['r:'+k]=r
 for(const [k,j] of Object.entries(s.journals))out['j:'+k]=j
 for(const [id,item] of Object.entries(s.countdowns||{}))out['d:'+id]=item
 return out
}
function join(items,reminded={}){
 const s={version:1,profile:{},activities:[],records:{},journals:{},reminded,created:items.created}
 const order=new Map(items.order.map((id,i)=>[id,i]))
 for(const [k,v] of Object.entries(items)){
  if(v==null)continue
  const id=k.slice(2)
  if(k.startsWith('d:')){s.countdowns??={};s.countdowns[id]=v}
  if(k.startsWith('a:'))s.activities.push(v)
  if(k.startsWith('p:')&&['name','theme','bio','avatar'].includes(id))s.profile[id]=v
  if(k.startsWith('r:'))s.records[id]=v
  if(/^j:\d{4}-\d\d-\d\d$/.test(k))s.journals[id]=v
 }
 s.activities.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity))
 return R.validateState(s)
}
function canonical(x){
 return JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
const equal=(a,b)=>a===b||canonical(a)===canonical(b)
function pristine(s){
 const sample=R.makeState(s.created)
 return !Object.keys(s.records).length&&!Object.keys(s.journals).length&&equal(sample.profile,s.profile)&&
  equal(sample.activities.map(a=>a.versions),s.activities.map(a=>a.versions))&&!s.activities.some(a=>a.deleted)
}
// Absence during enrollment is never a delete. Only an established baseline
// can turn an explicit record clear into a tombstone.
function reconcile(local,base,remote,choice){
 const conflicts=[], merged={},changes={}
 const data=split(local)
 const blank=!local.activities.length&&!Object.keys(local.records).length&&!Object.keys(local.journals).length
 const fresh=remote.created&&(blank||(!base&&pristine(local)))
 const keys=new Set([...Object.keys(remote),...Object.keys(data),...Object.keys(base||{})])
 for(const k of keys){
  const prior=base?.[k]??null, cloud=remote[k]??null
  let mine=data[k]??null
  if(fresh&&!k.startsWith('d:'))mine=cloud
  if(mine===null&&prior!==null&&!(k.startsWith('r:')&&local.reminded['clear|'+k.slice(2)]))mine=prior
  let value=mine
  if(equal(mine,prior))value=cloud
  else if(!equal(mine,cloud)&&!equal(cloud,prior)){
   if(k==='created')value=mine<cloud?mine:cloud
   else if(k==='order')value=[...new Set([...(mine||[]),...(cloud||[])])]
   else if(!base&&k.startsWith('p:')&&equal(mine,R.makeState().profile[k.slice(2)]))value=cloud
   else{
    conflicts.push(k)
    if(choice!=='device')value=cloud
   }
  }
  if(value!=null)merged[k]=value
  if(!equal(value,cloud))changes[k]=value
 }
 const result=R.linkStarters(structuredClone(join(merged,local.reminded)))
 for(const id of R.refreshDailyGoals(result,R.dateKey())){
  const k='r:'+id
  if(equal(remote[k],result.records[id]))delete changes[k]
  else changes[k]=result.records[id]
 }
 for(const a of result.activities){
  const k='a:'+a.id
  if(a.mergedInto&&!equal(remote[k],a))changes[k]=a
 }
 return {result,changes,conflicts}
}
function checkpoint(owner,value){
 return new Promise((resolve,reject)=>{
  const vault=globalThis.RaiseLock
  const encoded=value&&vault?vault.pack(owner,value):value
  const open=indexedDB.open('raise-sync-v1',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('baseline')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('baseline',value?'readwrite':'readonly')
   const store=tx.objectStore('baseline')
   const req=value?store.put(encoded,owner):store.get(owner)
   tx.oncomplete=()=>{db.close();try{resolve(!value&&vault?vault.unpack(owner,req.result):req.result)}catch(e){reject(e)}}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
const api={split,join,equal,pristine,reconcile,checkpoint}
if(typeof module==='object')module.exports=api
else root.RaiseSync=api
})(globalThis)
