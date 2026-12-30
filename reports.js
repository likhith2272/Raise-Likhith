(function(root){
'use strict';
const R=typeof module!=='undefined'?require('./core.js'):root.Raise;
const kinds=['month','year'];
function period(kind,key,asOf=R.dateKey()){
  if(!kinds.includes(kind))throw Error('Invalid report type.');
  if(!R.dateValid(asOf))throw Error('Invalid report date.');
  const valid=kind==='month'?/^\d{4}-(0[1-9]|1[0-2])$/:/^\d{4}$/;
  if(!valid.test(key))throw Error('Invalid period.');
  const start=kind==='month'?key+'-01':key+'-01-01';
  if(!R.dateValid(start)||start>asOf)throw Error('Future or invalid report period.');
  const end=kind==='month'?R.dateKey(new Date(Number(key.slice(0,4)),Number(key.slice(5,7)),0,12)):key+'-12-31';
  return {kind,key,start,end,through:end<asOf?end:asOf,closed:asOf>end,asOf};
}
function previous(kind,key){
  if(kind==='year')return String(Number(key)-1).padStart(4,'0');
  const d=R.parseDate(key+'-01');d.setMonth(d.getMonth()-1);
  return R.dateKey(d).slice(0,7);
}
function latestClosed(kind,asOf=R.dateKey()){return previous(kind,kind==='month'?asOf.slice(0,7):asOf.slice(0,4))}
function earliest(state){
 let dates=[state.created,...Object.keys(state.journals),...state.activities.flatMap(x=>x.versions.map(v=>v.from)),...Object.values(state.records).map(r=>r.date)].filter(R.dateValid);
 return dates.sort()[0]||R.dateKey();
}
const ratio=(a,b)=>b?Math.round(a/b*100):null;
function summarize(state,p){
 const by=new Map(),byMonth=new Map(),days=[],entries=[],moodCounts=[0,0,0,0,0];
 let scheduled=0,completed=0,missed=0,pending=0,logged=0,loggedDays=0,perfectDays=0,scheduledDays=0,streak=0,longest=0,checkins=0,reflectionCount=0;
 for(let d=p.start;d<=p.through;d=R.shift(d,1)){
   const dateItems=R.getItems(state,d,true),j=state.journals[d],mood=j?.mood;
   const day={date:d,scheduled:dateItems.length,completed:0,logged:0,missed:0,pending:0,mood:Number.isInteger(mood)&&mood>=0&&mood<=4?mood:null,note:j?.note||''};
   if(day.mood!==null){moodCounts[day.mood]++;checkins++}
   if(day.note.trim())reflectionCount++;
   for(const {a,c,r} of dateItems){
      if(!c)continue;
      const done=R.completion(c,r).done,isPast=d<p.asOf;
      day.completed+=Number(done);day.logged+=Number(!!r);
      if(!done){if(isPast)day.missed++;else day.pending++}
      // Historical definitions and record snapshots preserve targets that applied on each day.
      let v=by.get(a.id);
      if(!v){v={id:a.id,name:c.name,icon:c.icon,category:c.category,scheduled:0,completed:0,logged:0,missed:0,pending:0,measurements:new Map(),times:new Map()};by.set(a.id,v)}
      v.name=c.name;v.icon=c.icon;v.category=c.category;
      v.scheduled++;v.completed+=Number(done);v.logged+=Number(!!r);
      if(!done){if(isPast)v.missed++;else v.pending++}
      if(r&&['number','duration','distance'].includes(c.type)&&Number.isFinite(r.value)){
         const k=c.type+'|'+c.unit;
         let m=v.measurements.get(k)||{type:c.type,unit:c.unit,count:0,total:0};
         m.total+=r.value;m.count++;v.measurements.set(k,m);
      }else if(r&&c.type==='time'){
         const t=R.timeMinutes(r.value);
         if(t!==null){let m=v.times.get(c.direction)||{direction:c.direction,count:0,totalMinutes:0};m.count++;m.totalMinutes+=t;v.times.set(c.direction,m)}
      }
      entries.push({date:d,activity:c.name,category:c.category,target:R.targetLabel(c),type:c.type,unit:c.unit,value:r?r.value:null,status:done?'Completed':isPast?'Missed / incomplete':'Pending',logged:!!r,notes:r?.notes||''});
   }
   day.pct=ratio(day.completed,day.scheduled);days.push(day);
   scheduled+=day.scheduled;completed+=day.completed;logged+=day.logged;missed+=day.missed;pending+=day.pending;
   if(day.scheduled)scheduledDays++;
   if(day.logged)loggedDays++;
   if(day.scheduled&&day.completed===day.scheduled){perfectDays++;streak++;longest=Math.max(longest,streak)}else streak=0;
   const key=d.slice(0,7),m=byMonth.get(key)||{key,scheduled:0,completed:0,logged:0,perfectDays:0,missed:0,pending:0,days:0};
   m.scheduled+=day.scheduled;m.completed+=day.completed;m.logged+=day.logged;m.missed+=day.missed;m.pending+=day.pending;m.perfectDays+=Number(day.scheduled>0&&day.completed===day.scheduled);m.days++;byMonth.set(key,m);
 }
 const activities=[...by.values()].map(v=>({...v,pct:ratio(v.completed,v.scheduled),measurements:[...v.measurements.values()],times:[...v.times.values()]})).sort((a,b)=>b.completed-a.completed||b.scheduled-a.scheduled||a.name.localeCompare(b.name));
 const months=[...byMonth.values()].map(m=>({...m,pct:ratio(m.completed,m.scheduled)}));
 return {period:p,scheduled,completed,missed,pending,logged,loggedDays,perfectDays,scheduledDays,longest,checkins,reflectionCount,moodCounts,pct:ratio(completed,scheduled),activities,days,months,entries};
}
function reviewAlerts(date,hour,created){
 const tomorrow=R.shift(date,1)
 return ['month','year'].map(kind=>{
  const size=kind==='month'?7:4
  const current=date.slice(0,size)
  const ending=hour>=20 && current!==tomorrow.slice(0,size)
  return {kind,key:ending?current:latestClosed(kind,date),ending}
 }).filter(x=>x.key>=created.slice(0,x.key.length))
}
function insightRange(state,choice,asOf=R.dateKey(),custom){
 if(['7','30','90'].includes(choice))return {start:R.shift(asOf,1-Number(choice)),end:asOf}
 if(choice==='all')return {start:earliest(state),end:asOf}
 if(choice==='custom'){
  if(!custom||!R.dateValid(custom.start)||!R.dateValid(custom.end)||custom.start>custom.end||custom.end>asOf)
   throw Error('Choose a start date on or before the end date, with both dates no later than today.')
  return {start:custom.start,end:custom.end}
 }
 if(!['month','last-month','year','last-year'].includes(choice))throw Error('Unknown range.')
 const kind=choice.endsWith('month')?'month':'year'
 const key=choice.startsWith('last-')?latestClosed(kind,asOf):asOf.slice(0,kind==='month'?7:4)
 const p=period(kind,key,asOf)
 return {start:p.start,end:p.through}
}
const api={insightRange,reviewAlerts,period,previous,latestClosed,earliest,summarize,ratio};
if(typeof module!=='undefined')module.exports=api;else root.RaiseReports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
