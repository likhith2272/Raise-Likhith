(function(root){
const STORAGE='raise-likhith-data-v1', DAY=86400000;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const dateKey=d=>{d=d||new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const parseDate=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const shift=(s,n)=>{const d=parseDate(s);d.setDate(d.getDate()+n);return dateKey(d)};
const dayIndex=s=>(parseDate(s).getDay()+6)%7;
const week=s=>Array.from({length:7},(_,i)=>shift(s,-dayIndex(s)+i));
const range=(end,n)=>Array.from({length:n},(_,i)=>shift(end,i-n+1));
const timeMinutes=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(s))?Number(s.slice(0,2))*60+Number(s.slice(3)):null;
const prettyTime=s=>{const n=timeMinutes(s);if(n===null)return '—';return (Math.floor(n/60)%12||12)+':'+String(n%60).padStart(2,'0')+(n<720?' AM':' PM')};
const fmtNum=n=>Number(n).toLocaleString(undefined,{maximumFractionDigits:2});
const dateValid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&dateKey(parseDate(s))===s;
const types=['check','number','duration','time','distance'];
const icons=['🌱','☀️','👟','💧','📚','💻','🧘','🏋️','🌙','🎯','📝','🎵','🚴','🧹','💼','🪥','🍎','🎨','💊','🙏','❤️','🕒','🧠','✨'];
const categories=['Personal','Fitness','Health','Learning','Work','Mindfulness','Other'];
const colors=['#e7efdd','#f9ebc9','#dcebf4','#eadff4','#f7e3dc','#e1edeb'];
const baseConfig={name:'',icon:'🌱',category:'Personal',type:'check',target:1,unit:'',direction:'atleast',targetTime:'06:00',days:[0,1,2,3,4,5,6],reminder:false,reminderTime:'08:00',notes:'',active:true,archived:false,color:0};
function newActivity(config,date=dateKey(),starter=false){return {...(starter?{starter:true}:{custom:true}),id:uid(),versions:[{from:date,config:{...baseConfig,...config}}]}}
function configAt(a,date){return [...a.versions].reverse().find(v=>v.from<=date)?.config||null}
function current(a,date=dateKey()){return configAt(a,date)}
function version(a,config,date=dateKey()){a.versions=a.versions.filter(v=>v.from!==date);a.versions.push({from:date,config:{...config}});a.versions.sort((x,y)=>x.from.localeCompare(y.from));}
function due(config,date){return Boolean(config&&config.active&&!config.archived&&config.days.includes(dayIndex(date)))}
function recordKey(id,date){return id+'|'+date}
// Legacy starter copies have no marker. Match their original identity
// independently of how many other starter pairs remain.
const activityName=name=>name.trim().replace(/\s+/g,' ').toLowerCase()
function linkCopies(state,main,copies){
 const ids=new Set(copies.map(a=>a.id))
 for(const a of state.activities)if(ids.has(a.id)||ids.has(a.mergedInto))a.mergedInto=main.id
}
function linkStarters(state){
 if(state.activities.length<2)return state
 const templates=makeState(state.created).activities.map(a=>a.versions[0].config)
 const buckets=templates.map(()=>[])
 for(const a of visibleActivities(state)){
  if(a.custom)continue
  const first=a.versions[0].config,last=a.versions.at(-1).config
  const i=templates.findIndex(t=>activityName(first.name)===activityName(t.name)&&
   activityName(last.name)===activityName(t.name)&&first.type===t.type&&last.type===t.type&&
   first.icon.replace(/\uFE0F/g,'')===t.icon.replace(/\uFE0F/g,'')&&
   (['time','check'].includes(t.type)||first.unit===t.unit&&last.unit===t.unit))
  if(i>=0)buckets[i].push(a)
 }
 for(const matches of buckets){
  if(matches.length<2)continue
  const rank=a=>a.deleted?3:a.versions.at(-1).config.archived?2:a.versions.length>1?0:1
  matches.sort((a,b)=>rank(a)-rank(b)||a.versions[0].from.localeCompare(b.versions[0].from)||a.id.localeCompare(b.id))
  linkCopies(state,matches[0],matches.slice(1))
 }
 return state
}
function visibleActivities(state){return state.activities.filter(a=>!a.mergedInto)}
function sources(state,id){return state.activities.filter(a=>a.id===id||a.mergedInto===id)}
function getRecord(state,id,date){
 let latest=state.records[recordKey(id,date)]||null
 for(const a of state.activities){
  if(a.mergedInto!==id)continue
  const other=state.records[recordKey(a.id,date)]
  if(other&&(!latest||other.updatedAt>latest.updatedAt))latest=other
 }
 return latest
}
function getItems(state,date,history=false){
 return visibleActivities(state).flatMap(a=>{
  let c=configAt(a,date)
  const r=getRecord(state,a.id,date)
  if(history&&r)return [{a,c:r.config||c,r}]
  if(history&&!c)c=sources(state,a.id).map(x=>configAt(x,date)).find(x=>due(x,date))
  return due(c,date)?[{a,c:r?.config||c,r}]:[]
 })
}
// Keep logged amounts and timestamps intact, including for linked device copies.
// Never reinterpret a saved amount in a different unit or measurement type.
function refreshDailyGoals(state,date){
 const changed=[]
 for(const activity of visibleActivities(state)){
  const goal=configAt(activity,date)
  const record=getRecord(state,activity.id,date)
  if(!goal||!record||goal.type==='check')continue
  const prior=record.config
  if(goal.type!==prior.type||goal.unit!==prior.unit)continue
  const field=goal.type==='time'?'targetTime':'target'
  if(goal[field]===prior[field]&&goal.direction===prior.direction)continue
  record.config={...prior,[field]:goal[field],direction:goal.direction}
  changed.push(recordKey(record.activityId,date))
 }
 return changed
}
function completion(c,r){if(!c||!r)return {done:false,pct:0,status:'Not started'};let done=false,pct=0;
 if(c.type==='check'){done=r.value===true;pct=done?100:0;}
 else if(c.type==='time'){let v=timeMinutes(r.value),t=timeMinutes(c.targetTime);if(v!==null&&t!==null){done=c.direction==='after'?v>=t:v<=t;pct=done?100:0;}}
 else{const v=Number(r.value),t=Number(c.target);if(r.value!==null&&r.value!==''&&Number.isFinite(v)&&v>=0){done=c.direction==='atmost'?v<=t:v>=t;pct=c.direction==='atmost'?(done?100:0):(t>0?Math.min(100,Math.round(v/t*100)):100);}}
 return {done,pct,status:done?'Completed':(r.value===null||r.value===''||r.value===false?'Not started':'In progress')};}
function summary(state,date){const items=getItems(state,date,true);const done=items.filter(x=>completion(x.c,x.r).done).length;return {total:items.length,done,pct:items.length?Math.round(done/items.length*100):0}}
function targetLabel(c){if(c.type==='check')return 'Complete once';if(c.type==='time')return (c.direction==='after'?'At or after ':'By ')+prettyTime(c.targetTime);return (c.direction==='atmost'?'At most ':'')+fmtNum(c.target)+(c.unit?' '+c.unit:'')}
function valueLabel(c,r){if(c.type==='check')return r?.value===true?'Completed':'Not completed';if(c.type==='time')return r?.value?prettyTime(r.value)+' · '+targetLabel(c):targetLabel(c);return (r?.value!==undefined&&r.value!==null?fmtNum(r.value):'0')+' / '+fmtNum(c.target)+(c.unit?' '+c.unit:'')}
function validSections(list){
 return list===undefined || (Array.isArray(list) && list.every(n=>typeof n==='string' && n.trim() && n.length<=80) && new Set(list.map(n=>n.toLowerCase())).size===list.length)
}
function sectionsFor(a,date,r){
 const names=configAt(a,date)?.sections||[]
 return [...new Set([...names,...(r?.checkedSections||[])])]
}
function log(state,a,date,value,notes,checkedSections){const old=getRecord(state,a.id,date),c=old?.config||configAt(a,date);if(!c)throw Error('Activity not found for that date.');state.records[recordKey(a.id,date)]={activityId:a.id,date,value,checkedSections:checkedSections??old?.checkedSections??[],notes:notes??old?.notes??'',config:structuredClone(c),updatedAt:new Date().toISOString()}}
function streak(state,today=dateKey()){let s=0;for(let i=0;i<3650;i++){const d=shift(today,-i),v=summary(state,d);if(v.total===0)break;if(v.pct===100)s++;else if(i!==0)break;}return s}
function makeState(today=dateKey()){return {version:1,profile:{name:'Likhith',theme:'system',bio:'',avatar:''},activities:[
newActivity({name:'Wake up early',icon:'☀️',category:'Personal',type:'time',targetTime:'06:00',direction:'before',color:1},today,true),
newActivity({name:'Walking',icon:'👟',category:'Fitness',type:'distance',target:3,unit:'km',color:0},today,true),
newActivity({name:'Water intake',icon:'💧',category:'Health',type:'number',target:2000,unit:'ml',color:2},today,true),
newActivity({name:'Reading',icon:'📚',category:'Learning',type:'duration',target:30,unit:'min',color:3},today,true),
newActivity({name:'Mindful moment',icon:'🧘',category:'Mindfulness',type:'check',color:4},today,true)],records:{},journals:{},reminded:{},created:today}}
function validateConfig(c){return c&&validSections(c.sections)&&typeof c.name==='string'&&c.name.trim().length>0&&c.name.length<=80&&types.includes(c.type)&&Array.isArray(c.days)&&c.days.length&&c.days.every(x=>Number.isInteger(x)&&x>=0&&x<=6)&&typeof c.active==='boolean'&&typeof c.archived==='boolean'&&typeof c.icon==='string'&&c.icon.length<=30&&typeof c.unit==='string'&&c.unit.length<=24&&typeof c.category==='string'&&typeof c.notes==='string'&&typeof c.reminder==='boolean'&&timeMinutes(c.reminderTime)!==null&&Number.isInteger(c.color)&&c.color>=0&&c.color<colors.length&&(c.type==='check'||(c.type==='time'?timeMinutes(c.targetTime)!==null&&['before','after'].includes(c.direction):Number.isFinite(c.target)&&c.target>=0&&(c.target>0||c.direction==='atmost')&&['atleast','atmost'].includes(c.direction)))}
// Convert local calendar dates to UTC midnights so DST never changes the count.
function daysUntil(target,from=dateKey()){
 if(!dateValid(target)||!dateValid(from))throw Error('Invalid countdown date.')
 return (Date.parse(target)-Date.parse(from))/DAY
}
function validateState(s){
 if(s?.countdowns!==undefined){
  const list=s.countdowns
  if(!list||typeof list!=='object'||Array.isArray(list))throw Error('Invalid countdowns.')
  for(const [id,item] of Object.entries(list)){
   if(!/^[A-Za-z0-9_-]{1,100}$/.test(id)||!item||typeof item!=='object'||Array.isArray(item)||
     (item.deleted!==true&&(typeof item.name!=='string'||!item.name.trim()||item.name.length>100||!dateValid(item.target))))throw Error('Invalid countdown.')
  }
 }
 if(!s||s.version!==1||!s.profile||typeof s.profile.name!=='string'||!['system','light','dark'].includes(s.profile.theme)||typeof s.profile.bio!=='string'||typeof s.profile.avatar!=='string'||!Array.isArray(s.activities)||!s.records||!s.journals||!s.reminded||!dateValid(s.created))throw Error('Invalid or unsupported raise Likhith backup.');const ids=new Set();for(const a of s.activities){if(typeof a.id!=='string'||! /^[A-Za-z0-9_-]{1,100}$/.test(a.id)||ids.has(a.id)||!Array.isArray(a.versions)||!a.versions.length||!a.versions.every(v=>dateValid(v.from)&&validateConfig(v.config)))throw Error('Invalid activity definitions in backup.');ids.add(a.id)}for(const [k,r] of Object.entries(s.records)){if(!r||!ids.has(r.activityId)||!dateValid(r.date)||k!==recordKey(r.activityId,r.date)||!validSections(r.checkedSections)||!validateConfig(r.config)||typeof r.notes!=='string')throw Error('Invalid daily record in backup.');const good=r.config.type==='check'?typeof r.value==='boolean':r.config.type==='time'?timeMinutes(r.value)!==null:Number.isFinite(r.value)&&r.value>=0;if(!good)throw Error('Invalid recorded value in backup.')}for(const [k,j] of Object.entries(s.journals)){if(!dateValid(k)||!j||typeof j.note!=='string'||!(j.mood===null||Number.isInteger(j.mood)&&j.mood>=0&&j.mood<=4))throw Error('Invalid journal in backup.')}return s}
function trackerStorage(){return globalThis.RaiseLock?.storage||globalThis.localStorage}
function load(){try{const raw=trackerStorage().getItem(STORAGE);return raw?linkStarters(validateState(JSON.parse(raw))):makeState()}catch{return makeState()}}
function save(s){trackerStorage().setItem(STORAGE,JSON.stringify(s))}
const api={daysUntil,refreshDailyGoals,linkCopies,activityName,linkStarters,visibleActivities,sources,sectionsFor,validSections,STORAGE,uid,dateKey,parseDate,shift,dayIndex,week,range,dateValid,timeMinutes,prettyTime,fmtNum,types,icons,categories,colors,baseConfig,newActivity,configAt,current,version,due,recordKey,getRecord,getItems,completion,summary,targetLabel,valueLabel,log,streak,makeState,validateConfig,validateState,load,save};if(typeof module!=='undefined')module.exports=api;else root.Raise=api;
})(typeof globalThis!=='undefined'?globalThis:this)
