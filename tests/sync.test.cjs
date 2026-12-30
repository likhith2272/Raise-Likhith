const assert=require('node:assert/strict'),R=require('../core.js'),S=require('../sync.js')
const d='2026-12-28',s=R.makeState(d),next=R.shift(d,1)
const id=s.activities[0].id,key=R.recordKey(id,d)
R.log(s,s.activities[0],d,'05:30','morning')
s.journals[d]={note:'journal',mood:3}
s.profile.avatar='data:image/png;base64,AAA'
s.activities[2].deleted=true
const base=S.split(s)
assert.deepEqual(S.join(base),s)
assert.deepEqual(S.reconcile(s,null,{}).changes,base)
assert.deepEqual(S.reconcile(R.makeState(next),null,base).changes,{})
const local=structuredClone(s),cloud=structuredClone(s)
local.journals[d].note='offline'
cloud.profile.name='Other device'
let plan=S.reconcile(local,base,S.split(cloud))
assert.deepEqual(Object.keys(plan.changes),['j:'+d])
assert.equal(plan.result.profile.name,'Other device')
cloud.journals[d].note='online'
plan=S.reconcile(local,base,S.split(cloud))
assert.deepEqual(plan.conflicts,['j:'+d])
assert.equal(S.reconcile(local,base,S.split(cloud),'device').result.journals[d].note,'offline')
assert.equal(S.reconcile(local,base,S.split(cloud),'cloud').result.journals[d].note,'online')
const empty=R.makeState(next)
empty.activities=[]
assert.deepEqual(S.reconcile(empty,base,base).changes,{})
delete local.records[key]
assert(!Object.hasOwn(S.reconcile(local,base,base).changes,'r:'+key))
local.reminded['clear|'+key]=true
assert.equal(S.reconcile(local,base,base).changes['r:'+key],null)
assert(!Object.hasOwn(S.reconcile(local,null,base).changes,'r:'+key))
assert(!S.reconcile(s,base,{...base,['r:'+key]:null}).result.records[key])
console.log('PASS initial migration, independent edits, empty protection, conflicts and explicit clears')
{
 const now=R.dateKey(),state=R.makeState(now),walk=state.activities[1]
 R.log(state,walk,now,3,'Keep note')
 const before=structuredClone(S.split(state))
 R.version(walk,{...R.current(walk,now),target:5},now)
 const plan=S.reconcile(S.join(before),before,S.split(state))
 const id=R.recordKey(walk.id,now)
 assert.equal(plan.changes['r:'+id].config.target,5)
 assert.equal(plan.result.records[id].notes,'Keep note')
 assert.equal(plan.result.records[id].updatedAt,state.records[id].updatedAt)
 assert.equal(R.summary(plan.result,now).done,0)
 assert.deepEqual(S.reconcile(plan.result,S.split(plan.result),S.split(plan.result)).changes,{})
 R.version(walk,{...R.current(walk,now),unit:'m',target:5000},now)
 assert.deepEqual(R.refreshDailyGoals(state,now),[])
 assert.equal(state.records[id].config.unit,'km')
}
