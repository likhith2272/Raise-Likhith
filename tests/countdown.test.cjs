const R=require('../core.js'),S=require('../sync.js'),assert=require('node:assert/strict')
const day='2026-12-31',target=R.shift(day,100)
assert.equal(R.daysUntil(target,day),100)
assert.equal(R.daysUntil(target,'2027-01-01'),99)
assert.equal(R.daysUntil(target,target),0)
assert.equal(R.daysUntil(target,R.shift(target,1)),-1)
assert.equal(R.daysUntil('2028-03-01','2028-02-28'),2)
const s=R.makeState(day),base=S.split(s),summary=R.summary(s,day)
s.countdowns={first:{name:'Job switching',target}}
assert.deepEqual(R.summary(s,day),summary)
assert.deepEqual(S.join(S.split(s)),s)
assert.deepEqual(S.reconcile(s,base,base).changes,{'d:first':s.countdowns.first})
const phone=R.makeState(day)
phone.countdowns={second:{name:'Course',target}}
assert.equal(Object.keys(S.reconcile(phone,null,S.split(s)).result.countdowns).length,2)
const synced=S.split(s)
s.countdowns.first={deleted:true}
assert.deepEqual(S.reconcile(s,synced,synced).changes,{'d:first':{deleted:true}})
assert.throws(()=>R.validateState({...s,countdowns:{bad:{name:'Invalid',target:'2027-02-29'}}}))
