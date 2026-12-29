// Smoke-test the app/report integration without a browser or external services.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),R=require('../core.js'),RR=require('../reports.js');
const now=R.dateKey(),last=RR.latestClosed('month',now),start=last+'-01',state=R.makeState(start);
R.log(state,state.activities[0],start,'05:30');state.journals[start]={mood:4,note:'Private reflection'};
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
for(const f of ['core.js','sync.js','reports.js','report-ui.js','app.js'])vm.runInContext(fs.readFileSync(f,'utf8'),context,{filename:f});
function click(action,fields={}){return events.click({target:{closest:()=>({dataset:{action,...fields},disabled:false,tagName:'BUTTON',type:'button'})}})}
(async()=>{assert(elem('#main').innerHTML.includes('Monthly & yearly reports'));await click('open-report',{kind:'month',key:last});assert(elem('#main').innerHTML.includes('Monthly review'));assert(elem('#main').innerHTML.includes('Complete activity ledger'));assert(elem('#main').innerHTML.includes('Completed period'));assert(!elem('#main').innerHTML.includes('Private reflection'));
events.change({target:{id:'includeReportNotes',checked:true}});assert(elem('#main').innerHTML.includes('Private reflection'));
await click('report-html');assert.equal(downloaded,'Raise-Likhith-month-'+last+'.html');
await click('report-csv');assert.equal(downloaded,'Raise-Likhith-month-'+last+'.csv');
await click('report-print');assert(printCalled);
await click('open-report',{kind:'year'});assert(elem('#main').innerHTML.includes('Year in review'));
await click('report-overview');assert(elem('#main').innerHTML.includes('Monthly & yearly reports'));
console.log('PASS: report navigation, calendar period selection, private notes, digital export, CSV export, print invocation and overview return.');})().catch(e=>{console.error(e);process.exitCode=1});
