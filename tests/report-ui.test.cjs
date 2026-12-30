// Smoke-test the app/report integration without a browser or external services.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),R=require('../core.js'),RR=require('../reports.js');
const now=R.dateKey(),last=RR.latestClosed('month',now),start=last+'-01',state=R.makeState(start);
R.log(state,state.activities[0],start,'05:30');state.journals[start]={mood:4,note:'Private reflection'};
// One legacy duplicate pair, with identical 1/2 progress on each copy.
const first=R.shift(now,-1),old=R.makeState(first),copy=R.makeState(first).activities[0]
delete old.activities[0].starter
delete copy.starter
copy.versions[0].config.category='Health'
old.activities.push(copy)
R.log(old,old.activities[0],first,'05:30')
R.log(old,copy,first,'05:30')
const store=new Map([[R.STORAGE,JSON.stringify(state)]]),elements=new Map(),events={};let downloaded=null,printCalled=false;
const elem=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',hidden:id==='#modal',classList:{add(){},remove(){}},dataset:{},focus(){},addEventListener(){},style:{}});return elements.get(id)};
const context={console,Date,Math,JSON,Number,String,Boolean,Array,Object,Map,Set,RegExp,Error,Promise,structuredClone,Blob,
 localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
 document:{querySelector:elem,querySelectorAll:()=>[],documentElement:{dataset:{}},body:{style:{}},addEventListener:(n,fn)=>events[n]=fn,createElement:()=>({href:'',download:'',click(){downloaded=this.download}})},
 window:{addEventListener(){},removeEventListener(){},scrollTo(){},print(){printCalled=true}},
 location:{hash:'#insights',protocol:'https:'},navigator:{},matchMedia:()=>({matches:false,addEventListener(){}}),
 URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,
 fetch:async()=>({ok:true,text:async()=>fs.readFileSync('reports.css','utf8')}),crypto:require('node:crypto').webcrypto
};vm.createContext(context);
const scripts=['core.js','sync.js','reports.js','report-ui.js','app.js']
function runInsights(data){
 store.set(R.STORAGE,JSON.stringify(data))
 const env=vm.createContext({...context,window:{...context.window}})
 for(const f of scripts)vm.runInContext(fs.readFileSync(f,'utf8'),env,{filename:f})
 return elem('#main').innerHTML
}
const html=runInsights(old)
assert.equal(html.split('<h3>Wake up early</h3>').length-1,1)
assert.match(html,/<h3>Wake up early<\/h3><small>1 \/ 2 days/)
assert.equal(JSON.parse(store.get(R.STORAGE)).activities.filter(a=>a.mergedInto).length,1)
copy.custom=true
assert.match(runInsights(old),/Review duplicates: Wake up early/)
store.set(R.STORAGE,JSON.stringify(state))
console.log('PASS single legacy pair in rendered Insights and custom duplicate review')
for(const f of ['core.js','sync.js','reports.js','report-ui.js','app.js'])vm.runInContext(fs.readFileSync(f,'utf8'),context,{filename:f});
function click(action,fields={}){return events.click({target:{closest:()=>({dataset:{action,...fields},disabled:false,tagName:'BUTTON',type:'button'})}})}
(async()=>{
const renamed=R.makeState(R.shift(now,-1)),walk=renamed.activities[1]
R.log(renamed,walk,R.shift(now,-1),2)
R.log(renamed,walk,now,3)
R.version(walk,{...R.current(walk,now),name:'Walking and exercise',target:5},now)
context.location.hash='#today'
elem('#dialog').querySelector=()=>null
assert.match(runInsights(renamed),/<h3>Walking and exercise<[/]h3><small>3 [/] 5 km/)
await click('log',{id:walk.id,date:now})
assert.match(elem('#dialog').innerHTML,/Walking and exercise/)
assert.match(elem('#dialog').innerHTML,/5 km/)
const snapshot=JSON.parse(store.get(R.STORAGE))
assert.equal(R.summary(snapshot,now).done,0)
assert.equal(R.getRecord(snapshot,walk.id,R.shift(now,-1)).config.target,3)
assert.equal(R.getRecord(snapshot,walk.id,now).config.target,5)
assert.equal(R.completion(R.current(walk,now),R.getRecord(snapshot,walk.id,now)).pct,60)
await click('log',{id:walk.id,date:R.shift(now,-1)})
assert.match(elem('#dialog').innerHTML,/<h3>Walking<[/]h3>/)
assert.equal(JSON.parse(store.get(R.STORAGE)).records[R.recordKey(walk.id,now)].config.name,'Walking')
context.location.hash='#insights'
runInsights(state)
assert(elem('#main').innerHTML.includes('Monthly & yearly reports'));
const selectPeriod=value=>events.change({target:{id:'reportPeriod',value}})
selectPeriod('last-month')
assert.match(elem('#main').innerHTML,/Wake up early<\/h3><small>1 \/ /)
selectPeriod('month')
assert.match(elem('#main').innerHTML,/Wake up early<\/h3><small>0 \/ /)
selectPeriod('custom')
assert(elem('#main').innerHTML.includes('id="insightDates"'))
await events.submit({preventDefault(){},target:{id:'insightDates',elements:{start:{value:start},end:{value:start}}}})
assert(elem('#main').innerHTML.includes('1 / 1 days'))
assert(elem('#main').innerHTML.includes('20%'))
selectPeriod('7')
await click('open-report',{kind:'month',key:last});assert(elem('#main').innerHTML.includes('Monthly review'));assert(elem('#main').innerHTML.includes('Complete activity ledger'));assert(elem('#main').innerHTML.includes('Completed period'));assert(!elem('#main').innerHTML.includes('Private reflection'));
events.change({target:{id:'includeReportNotes',checked:true}});assert(elem('#main').innerHTML.includes('Private reflection'));
await click('report-html');assert.equal(downloaded,'Raise-Likhith-month-'+last+'.html');
await click('report-csv');assert.equal(downloaded,'Raise-Likhith-month-'+last+'.csv');
await click('report-print');assert(printCalled);
await click('open-report',{kind:'year'});assert(elem('#main').innerHTML.includes('Year in review'));
await click('report-overview');assert(elem('#main').innerHTML.includes('Monthly & yearly reports'));
console.log('PASS: report navigation, calendar period selection, private notes, digital export, CSV export, print invocation and overview return.');})().catch(e=>{console.error(e);process.exitCode=1});
