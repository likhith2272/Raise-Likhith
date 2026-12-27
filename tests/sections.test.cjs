const assert=require('node:assert/strict'), R=require('../core.js')
const date='2026-12-27', next=R.shift(date,1), state=R.makeState(date)
for(const a of state.activities){
 const config=R.current(a,date)
 const value=config.type==='time'?'06:00':config.type==='check'?true:10
 R.log(state,a,date,value)
 R.version(a,{...config,sections:['Books','Java']},date)
 const record=()=>R.getRecord(state,a.id,date)
 assert.deepEqual(R.sectionsFor(a,date,record()),['Books','Java'])
 R.log(state,a,date,value,'',['Java'])
 R.log(state,a,date,value)
 assert.deepEqual(record().checkedSections,['Java'])
 R.version(a,{...config,sections:['Books']},next)
 assert.deepEqual(R.sectionsFor(a,next),['Books'])
 assert.deepEqual(R.sectionsFor(a,date,record()),['Books','Java'])
}
assert.equal(R.validSections(['Java','java']),false)
assert.deepEqual(R.validateState(JSON.parse(JSON.stringify(state))),state)
