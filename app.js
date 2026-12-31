(function(){
'use strict';
const defaultCloud=Object.freeze({
 url:'https://feosrjyntdrqqkzluwks.supabase.co',
 key:'sb_publishable_uWRwLfz7N2VhNadZXwmD6A_smiWMyTj'
})

const deviceLock=globalThis.RaiseLock
if(deviceLock)deviceLock.boot(startTracker,defaultCloud)
else if(typeof document.getElementById!=='function')startTracker()
else document.getElementById('main').textContent='Unable to load app lock. Refresh to try again.'
function startTracker(){
const localStorage=deviceLock?.storage||globalThis.localStorage
const R=Raise,$=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let state=R.load(),lastDay=R.dateKey(),selected=R.dateKey(),month=selected.slice(0,7),filter='all',reportPeriod='7',activePage='today',dialogKind='',lastFocus=null,deferredInstall=null,toastTimer;
const nav=[['today','⌂','Today'],['activities','☷','Activities'],['history','▦','History'],['insights','▥','Insights'],['profile','◉','Profile']];
const dayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],moods=['😞','😕','😐','🙂','😄'];
const typeNames={check:'Checkbox',number:'Quantity / count',duration:'Duration',time:'Time of day',distance:'Distance'};
const fmtDate=(d,opts={weekday:'long',month:'long',day:'numeric'})=>R.parseDate(d).toLocaleDateString('en-IN',opts);
const today=()=>R.dateKey();
const getA=id=>state.activities.find(a=>a.id===id);
const cfg=a=>R.current(a,today());
const el=(s)=>document.querySelector(s);
const journal=d=>state.journals[d]||{mood:null,note:''};
const initials=()=>state.profile.name.trim().slice(0,1).toUpperCase()||'R';
const avatar=()=>state.profile.avatar&&/^data:image\/(png|jpeg|webp);base64,/.test(state.profile.avatar)?'<img src="'+esc(state.profile.avatar)+'" alt="">':esc(initials());
const toast=(msg)=>{let t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),3400)};

function updateTheme(){const t=state.profile.theme;document.documentElement.dataset.theme=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t}
function navHtml(){return nav.map(([p,i,n])=>'<button class="nav-btn '+(activePage===p?'active':'')+'" data-action="navigate" data-page="'+p+'" '+(activePage===p?'aria-current="page"':'')+'><span class="nav-icon" aria-hidden="true">'+(p==='today'?'<span class="home-mark"></span>':i)+'</span><span>'+n+'</span></button>').join('')}
function navigate(p){if(!nav.some(x=>x[0]===p))p='today';if(location.hash.slice(1)!==p)location.hash=p;else{activePage=p;render();window.scrollTo(0,0)}}
function hashPage(){let p=location.hash.slice(1);
const review=/^insights\/(month|year)\/(\d{4}(?:-\d{2})?)$/.exec(p)
if(review){openReport(review[1],review[2]);return}
activePage=nav.some(x=>x[0]===p)?p:'today';render();window.scrollTo(0,0)}
function top(){return '<div class="topline"><a class="mobile-brand" href="#today"><img src="./assets/icon-192.png" alt="">raise Likhith</a><div class="date-line"><span class="status-dot"></span>'+esc(fmtDate(today(),{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</div><div class="top-actions"><button class="icon-btn" data-action="reminders" aria-label="View reminders" title="Reminders">🔔</button><button class="avatar" data-action="navigate" data-page="profile" aria-label="Open profile">'+avatar()+'</button></div></div>'}
const addBtn='<button class="primary" data-action="add"><span aria-hidden="true">＋</span><span>Add<span class="add-label"> Activity</span></span></button>';
function pageIntro(title,sub,button=''){return '<div class="intro"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div>'+button+'</div>'}
const itemIcon=c=>'<span class="activity-symbol" style="--tile:'+R.colors[c.color]+'">'+esc(c.icon)+'</span>';
function sectionSummary(a,date,r){
 const names=R.sectionsFor(a,date,r)
 if(!names.length)return ''
 const checked=r?.checkedSections||[]
 return '<div class="section-summary">'+checked.length+'/'+names.length+' &middot; '+names.map(n=>(checked.includes(n)?'&#10003; ':'')+esc(n)).join(' &middot; ')+'</div>'
}
function sectionFields(a,date,r){
 const names=R.sectionsFor(a,date,r)
 if(!names.length)return ''
 return '<fieldset class="subsections"><legend>Subsections</legend>'+names.map((n,i)=>
 '<div class="check"><input type="checkbox" name="section" id="section-'+i+'" value="'+esc(n)+'" '+(r?.checkedSections?.includes(n)?'checked':'')+'><label for="section-'+i+'">'+esc(n)+'</label></div>'
 ).join('')+'<p class="helper">These checks are separate from your daily goal.</p></fieldset>'
}
// Display the current name without renaming historical entries.
function displayConfig(a,date,config){
 if(date!==today()||!config)return config
 const current=R.configAt(a,date)
 return current&&current.name!==config.name?{...config,name:current.name}:config
}
function activityCard({a,c,r},d){c=displayConfig(a,d,c);const s=R.completion(c,r);return '<article class="activity">'+itemIcon(c)+'<button class="activity-info" data-action="log" data-id="'+esc(a.id)+'" data-date="'+d+'"><h3>'+esc(c.name)+'</h3><small>'+esc(R.valueLabel(c,r))+(c.reminder?' · 🔔 '+esc(R.prettyTime(c.reminderTime)):'')+'</small>'+(c.type!=='check'&&c.type!=='time'?'<div class="bar"><div style="width:'+s.pct+'%"></div></div>':'')+sectionSummary(a,d,r)+(r?.notes?'<div class="log-note">'+esc(r.notes)+'</div>':'')+'</button><div class="activity-state">'+(c.type==='check'||s.done?'<button class="track-btn '+(s.done?'done':'')+'" data-action="'+(c.type==='check'?'toggle':'log')+'" data-id="'+esc(a.id)+'" data-date="'+d+'" aria-label="'+esc(c.type==='check'?'Toggle '+c.name:'Record '+c.name)+'">'+(s.done?'✓':'&#9675;')+'</button>':'')+'<button class="tiny-btn" data-action="activity-menu" data-id="'+esc(a.id)+'" aria-label="Manage '+esc(c.name)+'">⋯</button></div></article>'}
function weekStrip(d){return '<div class="week-strip">'+R.week(d).map((x,i)=>'<button class="day '+(x===selected?'selected ':'')+(x===today()?'today':'')+'" data-action="select-date" data-date="'+x+'" '+(x>today()?'disabled':'')+'><small>'+dayNames[i]+'</small><strong>'+R.parseDate(x).getDate()+'</strong><span></span></button>').join('')+'</div>'}
function chart(days){return '<div class="weekchart">'+days.map(d=>{const s=R.summary(state,d);return '<div class="chart-col" title="'+esc(fmtDate(d))+' — '+s.pct+'%"><span class="chart-value">'+(s.total?s.pct+'%':'—')+'</span><div class="chart-track"><div class="chart-fill '+(d===today()?'current':'')+'" style="height:'+s.pct+'%"></div></div><small>'+esc(fmtDate(d,{weekday:'short'}).slice(0,3))+'</small></div>'}).join('')+'</div>'}
function metric(icon,value,label){return '<div class="metric"><span class="metric-icon">'+icon+'</span><div><strong>'+value+'</strong><span>'+label+'</span></div></div>'}
function countdownDate(date){
 return fmtDate(date,{day:'numeric',month:'short',year:'numeric'})
}
function renderCountdowns(){
 const now=today()
 const entries=Object.entries(state.countdowns||{}).filter(([,v])=>!v.deleted)
 entries.sort(([,a],[,b])=>{
  const pastA=a.target<now,pastB=b.target<now
  if(pastA!==pastB)return pastA?1:-1
  return (pastA?-1:1)*a.target.localeCompare(b.target)||a.name.localeCompare(b.name)
 })
 const add='<button class="plain" data-action="countdown-add">+ Add countdown</button>'
 if(!entries.length)return '<div class="countdown-empty">'+add+'</div>'
 const cards=entries.map(([id,item])=>{
  const left=R.daysUntil(item.target,now)
  const title=(left>0?'for ':'')+esc(item.name)
  const unit=Math.abs(left)===1?'day':'days'
  const label=left===0?'Today':Math.abs(left)+' '+unit+(left>0?' left':' ago')
  const urgency=left<0?'elapsed':left<15?'urgent':left<=30?'approaching':'on-track'
  return '<button class="countdown-card '+urgency+'" data-action="countdown-edit" data-id="'+esc(id)+'">'+
   '<span class="countdown-value">'+label+'</span> <span class="countdown-info"><strong>'+title+'</strong><small>'+countdownDate(item.target)+'</small></span><span class="countdown-edit">Edit</span></button>'
 }).join('')
 return '<section class="countdown-panel"><div class="section-bar"><h2>Countdowns</h2>'+add+'</div><div class="countdown-list">'+cards+'</div></section>'
}
function editCountdown(id=''){
 const item=state.countdowns?.[id]
 if(id&&(!item||item.deleted))return
 const current=today(),target=item?.target||'',remaining=target?R.daysUntil(target,current):0
 openDialog(item?'Edit countdown':'Add countdown',
  '<form class="form" id="countdownForm" data-id="'+esc(id)+'">'+
  '<div><label for="countdownName">What are you counting down to?</label><input id="countdownName" required maxlength="100" placeholder="Enter a name" value="'+esc(item?.name||'')+'"></div>'+
  '<div><label for="countdownMode">Set by</label><select id="countdownMode"><option value="days">Number of days</option><option value="date" '+(item?'selected':'')+'>Target date</option></select></div>'+
  '<div id="cdDaysField"><label for="countdownDays">Days from today</label><input id="countdownDays" type="number" inputmode="numeric" required min="1" step="1" value="'+(remaining>0?remaining:'')+'"></div>'+
  '<div id="cdDateField"><label for="countdownDate">Target date</label><input id="countdownDate" type="date" required min="'+(target&&target<current?target:current)+'" value="'+target+'"></div>'+
  '<p id="countdownPreview" class="notice" aria-live="polite"></p>'+
  '<div class="form-actions">'+(item?'<button type="button" class="danger" data-action="countdown-delete" data-id="'+esc(id)+'">Delete</button>':'')+
  '<button type="button" class="secondary" data-action="close">Cancel</button><button class="primary" type="submit">Save countdown</button></div></form>','countdown')
 updateCountdown()
}
function updateCountdown(){
 const byDays=$('#countdownMode').value==='days'
 const days=$('#countdownDays'),date=$('#countdownDate'),now=today()
 $('#cdDaysField').hidden=days.disabled=!byDays
 $('#cdDateField').hidden=date.disabled=byDays
 const n=Number(days.value)
 const target=byDays?(Number.isSafeInteger(n)&&n>0?R.shift(now,n):''):date.value
 const valid=R.dateValid(target)&&target>=date.min
 const left=valid?R.daysUntil(target,now):0
 const label=left===0?'Today':Math.abs(left)+(Math.abs(left)===1?' day':' days')+(left<0?' ago':' left')
 $('#countdownPreview').textContent=valid?label+' - '+countdownDate(target):'Choose a date or enter a whole number of days.'
 return valid?target:null
}
function saveCountdown(id,item){
 const previous=state.countdowns
 state.countdowns={...previous,[id]:item}
 if(!persist()){state.countdowns=previous;return}
 closeDialog();render()
 toast(item.deleted?'Countdown deleted.':'Countdown saved.')
}
document.addEventListener('input',e=>{
 if(e.target.id==='countdownDays'||e.target.id==='countdownDate')updateCountdown()
})
function renderToday(){const items=R.getItems(state,selected,selected!==today()),completed=items.filter(x=>R.completion(x.c,x.r).done).length,s={total:items.length,done:completed,pct:items.length?Math.round(completed/items.length*100):0},streak=R.streak(state),j=journal(selected),visible=items.filter(x=>filter==='all'||(filter==='done'?R.completion(x.c,x.r).done:!R.completion(x.c,x.r).done));let h=new Date().getHours(),g=h<12?'Good morning':h<18?'Good afternoon':'Good evening';let phrase=s.pct===100&&s.total?'You did it today.':s.done?'Keep showing up.':'A fresh start awaits.';
return top()+pageIntro(g+', '+(state.profile.name.trim().split(/\s+/)[0]||'there')+'.','Make today a little better than yesterday.',addBtn)+'<section class="hero"><div><div class="hero-kicker">✦ YOUR DAILY RHYTHM</div><h2>'+phrase+'</h2><p>'+ (selected===today()?'One small action at a time. Your progress adds up.':esc(fmtDate(selected))+' — review your recorded progress.')+'</p><div class="hero-count">'+s.done+' of '+s.total+' activities completed</div></div><div class="ring" style="--progress:'+s.pct+'%"><div class="ring-inner"><strong>'+s.pct+'%</strong><small>Daily goal</small></div></div></section>'+renderCountdowns()+'<div class="metrics">'+metric('✓',s.done,'Completed')+metric('◷',s.total-s.done,'Remaining')+metric('🔥',streak,'Perfect days streak')+'</div>'+reportReady()+'<div class="dashboard-grid"><div><div class="section-bar"><div><h2>'+ (selected===today()?'Today’s routine':esc(fmtDate(selected,{weekday:'short',month:'short',day:'numeric'})))+'</h2><p>'+s.total+' scheduled activities</p></div><div class="button-stack" style="margin:0"><button class="icon-btn" data-action="week" data-dir="-1" aria-label="Previous week">‹</button><button class="icon-btn" data-action="week" data-dir="1" aria-label="Next week" '+(R.week(selected)[6]>=today()?'disabled':'')+'>›</button></div></div>'+weekStrip(selected)+'<div class="filters">'+[['all','All'],['pending','To do'],['done','Completed']].map(([k,n])=>'<button class="chip '+(filter===k?'active':'')+'" data-action="filter" data-filter="'+k+'">'+n+'</button>').join('')+'</div><div class="activity-list">'+(visible.length?visible.map(x=>activityCard(x,selected)).join(''):'<div class="empty"><strong>'+ (items.length?'Nothing in this view':'Nothing scheduled')+'</strong>'+ (items.length?'Try another filter.':'Add an activity or choose another day.')+(items.length?'':addBtn)+'</div>')+'</div></div><div class="right-stack"><section class="panel"><div class="section-bar"><div><h2>This week</h2><p>Last seven days</p></div><button class="plain" data-action="navigate" data-page="insights">View</button></div>'+chart(R.range(today(),7))+'</section><section class="panel"><h2>Daily check-in</h2><p class="caption">How are you feeling?</p><div class="mood-row">'+moods.map((v,i)=>'<button class="mood '+(j.mood===i?'selected':'')+'" data-action="mood" data-mood="'+i+'" aria-label="'+['Very low','Low','Okay','Good','Great'][i]+'" aria-pressed="'+(j.mood===i)+'">'+v+'</button>').join('')+'</div><textarea id="journalText" class="journal-text" maxlength="2000" placeholder="A thought about your day…">'+esc(j.note)+'</textarea><button class="secondary" data-action="journal" style="margin-top:8px;width:100%">Save reflection</button></section><figure class="tip"><img src="./assets/krishna-murali.png" alt="Sri Krishna playing his golden murali"><blockquote>&ldquo;The process is more important than the results. And if you take care of the process, you will get the results; the result is just a by-product of the process.&rdquo;</blockquote><figcaption>Srikrishna</figcaption></figure></div></div>'}
function renderActivities(){const a=R.visibleActivities(state).filter(x=>cfg(x)&&!cfg(x).archived),arch=R.visibleActivities(state).filter(x=>cfg(x)?.archived&&!x.deleted);const row=(x,i,list)=>{const c=cfg(x);return '<article class="activity">'+itemIcon(c)+'<div class="activity-info"><h3>'+esc(c.name)+'</h3><small>'+esc(typeNames[c.type])+' · '+esc(R.targetLabel(c))+' · '+(c.days.length===7?'Daily':c.days.map(d=>dayNames[d]).join(', '))+'</small><span class="goal-tag '+(c.active?'badge-done':'')+'">'+(c.archived?'Archived':c.active?'Active':'Paused')+'</span></div><div class="activity-state">'+(!c.archived?'<button class="tiny-btn" data-action="move" data-id="'+esc(x.id)+'" data-dir="-1" aria-label="Move up" '+(i===0?'disabled':'')+'>↑</button><button class="tiny-btn" data-action="move" data-id="'+esc(x.id)+'" data-dir="1" aria-label="Move down" '+(i===list.length-1?'disabled':'')+'>↓</button>':'')+'<button class="track-btn" data-action="activity-menu" data-id="'+esc(x.id)+'" aria-label="Manage '+esc(c.name)+'">⋯</button></div></article>'};return top()+pageIntro('Your activities','Your routine, your rules. Add or edit anything.',addBtn)+'<div class="tab-page"><section><div class="section-bar"><h2>Current activities</h2><span class="caption">'+a.length+' total</span></div><div class="activity-list">'+(a.length?a.map((x,i)=>row(x,i,a)).join(''):'<div class="empty"><strong>Make it yours</strong>Add your first activity.'+addBtn+'</div>')+'</div></section>'+(arch.length?'<section><div class="section-bar"><h2>Archived</h2><span class="caption">History preserved</span></div><div class="activity-list">'+arch.map((x,i)=>row(x,i,arch)).join('')+'</div></section>':'')+'</div>'}
function renderHistory(){const first=month+'-01',num=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate(),offset=R.dayIndex(first),items=R.getItems(state,selected,true),s=R.summary(state,selected);let cells=Array.from({length:offset},()=>'<div></div>').join('');for(let i=1;i<=num;i++){let d=month+'-'+String(i).padStart(2,'0'),v=R.summary(state,d);cells+='<button class="calendar-day '+(d===selected?'selected':'')+'" data-action="select-date" data-date="'+d+'" '+(d>today()?'disabled':'')+' aria-label="'+esc(fmtDate(d))+', '+v.done+' of '+v.total+' completed">'+i+'<div class="mini"><i style="width:'+v.pct+'%"></i></div></button>'}
return top()+pageIntro('Your history','Look back at the days you showed up.')+'<div class="dashboard-grid"><section class="panel"><div class="calendar-head"><button class="icon-btn" data-action="month" data-dir="-1" aria-label="Previous month">‹</button><h2>'+esc(fmtDate(first,{month:'long',year:'numeric'}))+'</h2><button class="icon-btn" data-action="month" data-dir="1" aria-label="Next month" '+(month>=today().slice(0,7)?'disabled':'')+'>›</button></div><div class="calendar">'+dayNames.map(n=>'<div class="calendar-label">'+n+'</div>').join('')+cells+'</div></section><div class="right-stack"><section class="panel"><h2>'+esc(fmtDate(selected,{weekday:'short',month:'long',day:'numeric'}))+'</h2><p class="caption">'+s.done+' of '+s.total+' completed · '+s.pct+'%</p><div class="bar"><div style="width:'+s.pct+'%"></div></div><p class="caption" style="margin-top:12px">'+(journal(selected).mood!=null?'Mood '+moods[journal(selected).mood]:'No mood recorded')+'</p><p style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:6px">'+esc(journal(selected).note)+'</p></section></div></div><div class="section-bar" style="margin-top:22px"><h2>Daily activity records</h2></div><div class="activity-list">'+(items.length?items.map(x=>activityCard(x,selected)).join(''):'<div class="empty"><strong>No records for this day</strong>Choose a date on the calendar.</div>')+'</div>'}
let reportMode='overview',reportKey='',reportNotes=false;
const RR=RaiseReports,RUI=RaiseReportUI;
const currentReportKey=kind=>today().slice(0,kind==='month'?7:4);
const minReportKey=kind=>RR.earliest(state).slice(0,kind==='month'?7:4);
function reportKeys(kind){let keys=[],k=currentReportKey(kind),min=minReportKey(kind);if(min>k)min=k;while(k>=min&&keys.length<(kind==='month'?2400:200)){keys.push(k);k=RR.previous(kind,k)}return keys}
function reportTitle(kind,key){return RUI.periodName(RR.period(kind,key,today()))}
function openReport(kind,key){reportMode=kind;const keys=reportKeys(kind),latest=RR.latestClosed(kind,today());reportKey=key&&keys.includes(key)?key:keys.includes(latest)?latest:keys[0];reportNotes=false;navigate('insights')}
function reportReady(){const keys=['month','year'].map(kind=>({kind,key:RR.latestClosed(kind,today())})).filter(({kind,key})=>key>=minReportKey(kind));if(!keys.length)return '';return '<section class="report-ready"><span class="rp-ready-icon">▤</span><div style="flex:1"><strong>Your period reports are ready</strong><p>'+keys.map(x=>esc(reportTitle(x.kind,x.key))).join(' · ')+' — view your full review.</p></div><div class="button-stack" style="margin:0">'+keys.map(x=>'<button class="secondary" data-action="open-report" data-kind="'+x.kind+'" data-key="'+esc(x.key)+'">'+(x.kind==='month'?'Monthly':'Yearly')+'</button>').join('')+'</div></section>'}
function reportLaunch(){return '<section class="report-launch"><div><h2>Monthly & yearly reports</h2><p>Get a complete review of your routines, consistency and recorded progress.</p></div><div class="button-stack"><button class="secondary" data-action="open-report" data-kind="month">Monthly report</button><button class="secondary" data-action="open-report" data-kind="year">Yearly report</button></div></section>'}
function activeReport(){const keys=reportKeys(reportMode);if(!keys.includes(reportKey))reportKey=keys[0];return RR.summarize(state,RR.period(reportMode,reportKey,today()))}
function renderCalendarReport(){const data=activeReport(),keys=reportKeys(reportMode);return top()+pageIntro('Your report book','Review each calendar month and year.')+'<div class="report-controls"><button class="secondary" data-action="report-overview">Overview</button><button class="chip '+(reportMode==='month'?'active':'')+'" data-action="open-report" data-kind="month" aria-pressed="'+(reportMode==='month')+'">Monthly</button><button class="chip '+(reportMode==='year'?'active':'')+'" data-action="open-report" data-kind="year" aria-pressed="'+(reportMode==='year')+'">Yearly</button><div class="period-picker"><select id="calendarReportKey" aria-label="Select report period">'+keys.map(k=>'<option value="'+esc(k)+'" '+(k===reportKey?'selected':'')+'>'+esc(reportTitle(reportMode,k))+(k===currentReportKey(reportMode)?' (in progress)':'')+'</option>').join('')+'</select></div></div><div class="report-actions"><button class="primary" data-action="report-print">Print / Save PDF</button><button class="secondary" data-action="report-html">Download digital report</button><button class="secondary" data-action="report-csv">Download CSV</button><label class="check"><input type="checkbox" id="includeReportNotes" '+(reportNotes?'checked':'')+'> Include private notes</label></div>'+RUI.render(data,state.profile.name,{includeNotes:reportNotes})}
async function downloadReportHtml(){const data=activeReport();let css=RUI.fallbackCss;try{const r=await fetch('./reports.css');if(r.ok)css=await r.text()}catch{}download('Raise-Likhith-'+data.period.kind+'-'+data.period.key+'.html',RUI.htmlDocument(data,state.profile.name,reportNotes,css),'text/html;charset=utf-8');toast('Digital report downloaded.')}
function downloadReportCsv(){const data=activeReport(),quote=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"',head=['Date','Activity','Category','Tracking type','Target','Value','Status','Recorded?'],rows=[reportNotes?[...head,'Notes']:head,...data.entries.map(e=>{const row=[e.date,e.activity,e.category,e.type,e.target,RUI.actual(e),e.status,e.logged?'Yes':'No'];return reportNotes?[...row,e.notes]:row})];download('Raise-Likhith-'+data.period.kind+'-'+data.period.key+'.csv',rows.map(row=>row.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast('Full report CSV downloaded.')}
function printReport(){const ledger=$('#reportPaper details'),wasOpen=ledger?.open;if(ledger)ledger.open=true;const restore=()=>{if(ledger)ledger.open=wasOpen;window.removeEventListener('afterprint',restore)};window.addEventListener('afterprint',restore);window.print()}

function duplicateActions(list){
 const groups=new Map()
 for(const {a,c} of list){
  const key=R.activityName(c.name)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(a)
 }
 return [...groups.values()].filter(group=>group.length>1).map(group=>
  '<button class="secondary" data-action="review-copies" data-ids="'+group.map(a=>esc(a.id)).join(',')+'">Review duplicates: '+esc(cfg(group[0]).name)+'</button>'
 ).join('')
}
function reviewCopies(ids){
 const copies=ids.split(',').map(getA).filter(a=>a&&!a.mergedInto&&cfg(a))
 if(copies.length<2)return
 const buttons=copies.map(a=>{
  const c=cfg(a),label=a.deleted?'Deleted':c.archived?'Archived':c.active?'Active':'Paused'
  return '<button class="secondary" data-action="link-copies" data-id="'+esc(a.id)+'" data-ids="'+esc(ids)+'">Keep '+esc(c.name)+' ('+label+')<br><small>'+esc(R.targetLabel(c))+' &middot; '+a.versions[0].from+' &middot; '+esc(a.id.slice(-6))+'</small></button>'
 }).join('')
 openDialog('Review duplicates','<div class="form"><p>Choose the activity whose settings to keep. Linking combines the histories and counts each day once. The latest entry wins on overlapping days. Cancel if these are different activities.</p>'+buttons+'<button class="secondary" data-action="close">Cancel</button></div>')
}
const insightOptions=[['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],['month','This month'],['last-month','Last month'],['year','This year'],['last-year','Last year'],['all','All time'],['custom','Custom date range']]
const rangeKey='raise-insights-period'
let customRange
try{
 const saved=JSON.parse(localStorage.getItem(rangeKey))
 if(saved&&insightOptions.some(([id])=>id===saved.choice)){
  RR.insightRange(state,saved.choice,today(),saved.custom)
  reportPeriod=saved.choice
  customRange=saved.custom
 }
}catch{}
function choosePeriod(choice,custom){
 if(choice==='custom')customRange=custom||customRange||RR.insightRange(state,reportPeriod,today())
 reportPeriod=choice
 try{localStorage.setItem(rangeKey,JSON.stringify({choice,custom:customRange}))}catch{}
 render()
}
function insightHeader(range){
 const label=d=>fmtDate(d,{day:'numeric',month:'short',year:'numeric'})
 const dates=range.start===range.end?label(range.start):label(range.start)+' &ndash; '+label(range.end)
 const options=insightOptions.map(([id,name])=>'<option value="'+id+'" '+(id===reportPeriod?'selected':'')+'>'+name+'</option>').join('')
 let html='<div class="insight-header">'+pageIntro('Your progress','See consistency grow over time.','<div class="period-picker"><select aria-label="Report period" id="reportPeriod">'+options+'</select></div>')+'</div>'
 if(reportPeriod==='custom'){
  html+='<form id="insightDates" class="insight-dates">'+['start','end'].map(k=>'<label>'+(k==='start'?'From':'To')+'<input type="date" required name="'+k+'" value="'+range[k]+'" max="'+today()+'"></label>').join('')+'<button class="primary">Apply</button><span role="alert" id="rangeError"></span></form>'
 }
 return html+'<p class="caption insight-span" aria-live="polite">'+dates+'</p>'
}
function renderInsights(){
 if(reportMode!=='overview')return renderCalendarReport()
 const range=RR.insightRange(state,reportPeriod,today(),customRange)
 const first=RR.earliest(state)
 let tot=0,done=0,perfect=0
 const by=new Map()
 for(let d=range.start<first?first:range.start;d<=range.end;d=R.shift(d,1)){
  const items=R.getItems(state,d,true)
  let completed=0
  for(const {a,c,r} of items){
   const x=by.get(a.id)||{a,c,done:0,total:0}
   x.total++
   if(R.completion(c,r).done){x.done++;completed++}
   by.set(a.id,x)
  }
  tot+=items.length
  done+=completed
  if(items.length&&completed===items.length)perfect++
 }
 const pct=tot?Math.round(done/tot*100):0
 const list=[...by.values()].sort((a,b)=>b.done/b.total-a.done/a.total)
 return top()+insightHeader(range)+'<div class="metrics">'+metric('✓',pct+'%','Completion rate')+metric('✦',done,'Activities completed')+metric('🔥',perfect,'Perfect days')+'</div>'+reportLaunch()+'<div class="dashboard-grid"><section class="panel"><h2>Activity consistency</h2><p class="caption">Completed out of scheduled days</p>'+duplicateActions(list)+(list.length?list.map(x=>{let p=Math.round(x.done/x.total*100);return '<div class="report-row">'+itemIcon(x.c)+'<div><h3>'+esc(x.c.name)+'</h3><small>'+x.done+' / '+x.total+' days</small><div class="bar"><div style="width:'+p+'%"></div></div></div><span class="rate">'+p+'%</span></div>'}).join(''):'<div class="empty">Your tracking data will appear here.</div>')+'</section><div class="right-stack"><section class="panel"><h2>Recent rhythm</h2><p class="caption">Last seven days</p>'+chart(R.range(today(),7))+'</section><section class="panel"><h2>Current streak</h2><p style="font-size:35px;font-weight:700;letter-spacing:-1px;margin:10px 0">'+R.streak(state)+' days</p><p class="caption">Consecutive days with every scheduled habit completed.</p></section></div></div>'}
function renderProfile(){const cloud=readCloud();return top()+pageIntro('Your profile','Make raise Likhith feel like your own space.')+'<div class="tab-page"><section class="panel"><div class="profile-top"><span class="avatar">'+avatar()+'</span><div><h2>'+esc(state.profile.name)+'</h2><p class="caption">'+esc(state.profile.bio||'Your personal daily tracker')+'</p></div></div><form id="profileForm" class="form" style="margin-top:18px"><div class="form-row"><div><label for="profileName">Display name</label><input id="profileName" maxlength="60" required value="'+esc(state.profile.name)+'"></div><div><label for="profileTheme">Appearance</label><select id="profileTheme">'+['system','light','dark'].map(t=>'<option value="'+t+'" '+(state.profile.theme===t?'selected':'')+'>'+t[0].toUpperCase()+t.slice(1)+'</option>').join('')+'</select></div></div><div><label for="profileBio">Personal motto (optional)</label><input id="profileBio" maxlength="120" value="'+esc(state.profile.bio)+'" placeholder="What keeps you going?"></div><div><label for="profilePhoto">Profile photo (optional)</label><input id="profilePhoto" type="file" accept="image/png,image/jpeg,image/webp"><p class="helper">JPEG, PNG or WebP. Photos are resized and saved automatically on this device.</p></div><div class="form-actions">'+'<button type="button" class="secondary" data-action="remove-avatar" '+(state.profile.avatar?'':'hidden')+'>Remove photo</button>'+'<button class="primary" type="submit">Save profile</button></div></form></section><div class="profile-grid">'+(deviceLock?.profile()||'')+'<section class="panel"><h2>Data & backup</h2><p class="caption">Your data stays on this browser by default. Export regularly to protect it.</p><div class="button-stack"><button class="secondary" data-action="export">Export backup</button><button class="secondary" data-action="import">Import backup</button><button class="secondary" data-action="csv">Export CSV</button></div></section><section class="panel"><h2>Automatic cloud backup</h2><p data-sync-status role="status" class="caption">'+esc(statusText())+'</p><p class="caption">'+(cloud?.url?'Configured: '+esc(cloud.session?.user?.email||'not signed in'):'Connect your own Supabase project to back up and restore data across devices.')+'</p><div class="button-stack"><button class="secondary" data-action="cloud">Cloud settings</button></div></section><section class="panel"><h2>Install raise Likhith</h2><p class="caption">Add to your phone’s home screen for a full-screen, offline-capable experience.</p><div class="button-stack"><button class="primary" data-action="install">Install app</button></div></section><section class="panel"><h2>Reminders</h2><p class="caption">Monthly reviews are scheduled for 8 PM local time on the last day of each month. December 31 also includes a yearly review. Missed alerts appear when you return. Browser reminders work while raise Likhith is running. Closed-app delivery is not guaranteed.</p><div class="button-stack"><button class="secondary" data-action="notify-permission">Enable notifications</button><button class="secondary" data-action="reminders">View reminders</button></div></section></div></div>'}
function render(){updateTheme();$('#nav').innerHTML=navHtml();$('#mobileNav').innerHTML=navHtml();$('#sideName').textContent=state.profile.name;$('#sideAvatar').innerHTML=avatar();$('#main').innerHTML=({today:renderToday,activities:renderActivities,history:renderHistory,insights:renderInsights,profile:renderProfile}[activePage])()}
function openDialog(title,body,kind=''){lastFocus=document.activeElement;dialogKind=kind;$('#dialog').innerHTML='<div class="dialog-header"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="close-btn" data-action="close" aria-label="Close">×</button></div>'+body;$('#modal').hidden=false;document.body.style.overflow='hidden';$('#dialog').querySelector('input,textarea,select,button')?.focus()}
function closeDialog(){if($('#modal').hidden)return;$('#modal').hidden=true;document.body.style.overflow='';dialogKind='';if(lastFocus?.isConnected)lastFocus.focus();if(activePage==='profile'&&lastFocus?.dataset?.action==='cloud')render();lastFocus=null}
let draft=null,editId=null;
function getEditor(name,body){openDialog(name,body,'editor')}
function editActivity(id){const a=id?getA(id):null;editId=id||null;draft=structuredClone(a?cfg(a):R.baseConfig);renderEditor()}
function readDraft(){const f=$('#activityForm');if(!f)return;draft.sections=$('#activitySections').value.split('\n');draft.name=$('#activityName').value;draft.category=$('#activityCategory').value;draft.notes=$('#activityNotes').value;draft.reminder=$('#activityReminder').checked;if($('#activityReminderTime'))draft.reminderTime=$('#activityReminderTime').value;if($('#targetValue'))draft.target=Number($('#targetValue').value);if($('#targetUnit'))draft.unit=$('#targetUnit').value;if($('#targetTime'))draft.targetTime=$('#targetTime').value;if($('#targetDirection'))draft.direction=$('#targetDirection').value}
function renderEditor(){const c=draft,isTime=c.type==='time',isCheck=c.type==='check',unitOpts=c.type==='duration'?['min','hours']:c.type==='distance'?['km','m']:['','steps','ml','L','pages','times','reps','glasses','items'];const unitField='<div><label for="targetUnit">Unit</label><input id="targetUnit" list="unitOptions" maxlength="24" value="'+esc(c.unit)+'" placeholder="e.g. pages"><datalist id="unitOptions">'+unitOpts.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>';const html='<form class="form" id="activityForm"><div><label for="activityName">Activity name</label><input id="activityName" required maxlength="80" value="'+esc(c.name)+'" placeholder="e.g. Wake up early"></div><div><label for="activitySections">Subsections (optional)</label><textarea id="activitySections" rows="3" placeholder="Books&#10;Java">'+esc((c.sections||[]).join('\n'))+'</textarea><p class="helper">Enter one name per line. Check them off each day in Record progress.</p></div><div><div class="field-label">Choose an icon</div><div class="icon-choices">'+R.icons.map((ico,i)=>'<button type="button" class="choice '+(c.icon===ico?'selected':'')+'" data-action="draft-icon" data-icon="'+esc(ico)+'" aria-label="Icon '+esc(ico)+'" aria-pressed="'+(c.icon===ico)+'">'+ico+'</button>').join('')+'</div></div><div><label for="activityCategory">Category</label><select id="activityCategory">'+R.categories.map(n=>'<option '+(n===c.category?'selected':'')+'>'+n+'</option>').join('')+'</select></div><div><div class="field-label">How do you track it?</div><div class="type-choices">'+Object.entries(typeNames).map(([k,n])=>'<button type="button" class="choice '+(k===c.type?'selected':'')+'" data-action="draft-type" data-type="'+k+'" aria-pressed="'+(k===c.type)+'">'+n+'</button>').join('')+'</div></div>'+(isCheck?'<div class="notice">Mark as done or not done each day.</div>':isTime?'<div class="form-row"><div><label for="targetTime">Target time</label><input type="time" id="targetTime" required value="'+esc(c.targetTime)+'"></div><div><label for="targetDirection">Complete when</label><select id="targetDirection"><option value="before" '+(c.direction==='before'?'selected':'')+'>At or before</option><option value="after" '+(c.direction==='after'?'selected':'')+'>At or after</option></select></div></div>':'<div class="form-row"><div><label for="targetValue">Goal</label><input type="number" id="targetValue" required min="0" max="1000000000" step="any" value="'+esc(c.target)+'"></div>'+unitField+'</div><div><label for="targetDirection">Complete when</label><select id="targetDirection"><option value="atleast" '+(c.direction==='atleast'?'selected':'')+'>At least this amount</option><option value="atmost" '+(c.direction==='atmost'?'selected':'')+'>At most this amount</option></select></div>')+'<div><div class="field-label">Repeat schedule</div><div class="type-choices">'+[['daily','Every day'],['weekdays','Weekdays'],['weekends','Weekends']].map(([key,label])=>'<button type="button" class="choice" data-action="draft-schedule" data-schedule="'+key+'">'+label+'</button>').join('')+'</div><div class="day-choices" style="margin-top:9px">'+dayNames.map((n,i)=>'<button type="button" class="choice '+(c.days.includes(i)?'selected':'')+'" data-action="draft-day" data-day="'+i+'" aria-pressed="'+c.days.includes(i)+'">'+n+'</button>').join('')+'</div></div><div class="check"><input type="checkbox" id="activityReminder" '+(c.reminder?'checked':'')+'><label for="activityReminder">Enable reminder</label></div>'+(c.reminder?'<div><label for="activityReminderTime">Reminder time</label><input type="time" id="activityReminderTime" required value="'+esc(c.reminderTime)+'"><p class="helper">Notifications require permission. Browser reminders work best while the app is open.</p></div>':'')+'<div><label for="activityNotes">Notes (optional)</label><textarea id="activityNotes" maxlength="500" rows="2" placeholder="Anything you want to remember">'+esc(c.notes)+'</textarea></div><div id="formError" class="form-error" role="alert"></div><div class="form-actions"><button type="button" class="secondary" data-action="close">Cancel</button><button class="primary" type="submit">'+(editId?'Save changes':'Create activity')+'</button></div></form>';if(dialogKind==='editor'){$('#dialog').innerHTML='<div class="dialog-header"><h2 id="dialogTitle">'+(editId?'Edit activity':'New activity')+'</h2><button class="close-btn" data-action="close" aria-label="Close">×</button></div>'+html}else getEditor(editId?'Edit activity':'New activity',html)}
function showLog(id,date){const a=getA(id);if(!a)return;const r=R.getRecord(state,id,date),c=displayConfig(a,date,r?.config||R.configAt(a,date));if(!c)return;let fields=c.type==='check'?'<div class="check"><input id="logCheck" type="checkbox" '+(r?.value?'checked':'')+'><label for="logCheck">Activity completed</label></div>':c.type==='time'?'<div><label for="logValue">Actual time</label><input id="logValue" required type="time" value="'+esc(r?.value||'')+'"></div>':'<div><label for="logValue">Total for this day '+(c.unit?'('+esc(c.unit)+')':'')+'</label><input type="number" id="logValue" min="0" max="1000000000" step="any" required value="'+esc(r?.value??0)+'"></div><div class="type-choices">'+(c.unit==='ml'?[250,500,1000]:c.type==='duration'?[5,15,30]:c.unit==='steps'?[500,1000,2000]:[1,5,10]).map(n=>'<button type="button" class="choice" data-action="increment" data-value="'+n+'">+'+n+(c.unit?' '+esc(c.unit):'')+'</button>').join('')+'</div>';
openDialog('Record progress','<div class="profile-top" style="margin-bottom:16px">'+itemIcon(c)+'<div><h3>'+esc(c.name)+'</h3><p class="caption">'+esc(fmtDate(date))+' · '+esc(R.targetLabel(c))+'</p></div></div><form class="form" id="logForm" data-id="'+esc(id)+'" data-date="'+date+'">'+fields+sectionFields(a,date,r)+'<div><label for="logNotes">Daily note (optional)</label><textarea id="logNotes" rows="2" maxlength="500">'+esc(r?.notes||'')+'</textarea></div><div class="form-actions">'+(r?'<button type="button" class="secondary" data-action="clear-log" data-id="'+esc(id)+'" data-date="'+date+'">Clear entry</button>':'')+'<button class="primary" type="submit">Save progress</button></div></form>','log')}
function activityMenu(id){const a=getA(id),c=a&&cfg(a);if(!c||a.deleted)return;openDialog(c.name,'<div class="form"><p class="caption">'+esc(typeNames[c.type])+' · '+esc(R.targetLabel(c))+'</p>'+(c.archived?'<button class="primary" data-action="restore" data-id="'+id+'">Restore activity</button><button class="danger" data-action="delete-activity" data-id="'+esc(id)+'">Delete activity</button>':'<button class="secondary" data-action="edit" data-id="'+id+'">Edit activity</button><button class="secondary" data-action="pause" data-id="'+id+'">'+(c.active?'Pause activity':'Resume activity')+'</button><button class="secondary" data-action="activity-history" data-id="'+id+'">View activity history</button><button class="danger" data-action="archive" data-id="'+id+'">Archive activity</button>')+'<p class="helper">Edits apply from today. Goal changes apply to today when the type and unit stay the same. Earlier days keep their goals. Archiving preserves history.</p></div>')}
function activityHistory(id){const a=getA(id),c=a&&cfg(a);if(!c)return;let recs=Object.values(state.records).filter(x=>R.getRecord(state,id,x.date)===x).sort((a,b)=>b.date.localeCompare(a.date));openDialog(c.name+' history','<div class="activity-list">'+(recs.length?recs.map(r=>'<div class="report-row"><div style="flex:1"><strong>'+esc(fmtDate(r.date,{day:'numeric',month:'short',year:'numeric'}))+'</strong><p class="caption">'+esc(R.valueLabel(r.config,r))+'</p>'+sectionSummary(a,r.date,r)+'</div><span class="goal-tag '+(R.completion(r.config,r).done?'badge-done':'')+'">'+R.completion(r.config,r).status+'</span></div>').join(''):'<div class="empty">No recorded entries yet.</div>')+'</div>')}
function showReminders(){const list=R.visibleActivities(state).filter(a=>{const c=cfg(a);return c?.active&&!c.archived&&c.reminder});openDialog('Your reminders','<div class="form">'+(list.length?list.map(a=>{const c=cfg(a);return '<div class="report-row">'+itemIcon(c)+'<div><strong>'+esc(c.name)+'</strong><p class="caption">'+esc(R.prettyTime(c.reminderTime))+' · '+esc(c.days.length===7?'Daily':c.days.map(d=>dayNames[d]).join(', '))+'</p></div></div>'}).join(''):'<div class="empty">No activity reminders yet. Enable reminders while creating or editing an activity.</div>')+'<div class="notice">Monthly and yearly review reminders are automatic at 8 PM on the final day of each period. Browser notifications are best-effort while the app is running. They are not reliable alarms when the app is closed or the phone is sleeping.</div><button class="primary" data-action="notify-permission">Enable notifications</button></div>')}
async function notifyPermission(){if(!('Notification' in window)){toast('Notifications are unavailable on this device.');return}try{const p=await Notification.requestPermission();if(p==='granted')checkReviews(new Date());toast(p==='granted'?'Notifications enabled.':'Notifications not enabled. Check browser permissions.')}catch{toast('Unable to request notification permission.')}}
const pendingReviews=new Set()
function checkReviews(now){
 const alerts=RR.reviewAlerts(R.dateKey(now),now.getHours(),state.created)
 const fresh=[]
 for(const {kind,key,ending} of alerts){
  const tag='raise-review-'+kind+'-'+key
  const label=reportTitle(kind,key)
  if(!state.reminded[tag]){
   state.reminded[tag]=true
   fresh.push(label)
  }
  if(!('Notification' in window)||Notification.permission!=='granted'||pendingReviews.has(tag))continue
  try{if(localStorage.getItem(tag))continue}catch{}
  const title='raise Likhith - '+(kind==='year'?'Yearly':'Monthly')+' review'
  const route='#insights/'+kind+'/'+key
  const options={tag,icon:'./assets/icon-192.png',data:{route},
   body:ending?'Review your progress for '+label+' before the day ends.':'Your '+label+' report is ready in Insights.'}
  pendingReviews.add(tag)
  Promise.resolve().then(async()=>{
   if(navigator.serviceWorker && location.protocol!=='file:'){
    const reg=await navigator.serviceWorker.ready
    await reg.showNotification(title,options)
   }else{
    const alert=new Notification(title,options)
    alert.onclick=()=>{window.focus();location.hash=route}
   }
   localStorage.setItem(tag,'sent')
  }).catch(()=>{}).finally(()=>pendingReviews.delete(tag))
 }
 if(fresh.length){persist();toast('Review '+fresh.join(' and ')+' in Insights.')}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reminderCheck()})
function reminderCheck(){const now=new Date(),d=R.dateKey(now);if(d!==lastDay&&$('#modal').hidden){if(selected===lastDay){selected=d;month=d.slice(0,7)}lastDay=d;render()}checkReviews(now);const minutes=now.getHours()*60+now.getMinutes();for(const a of R.visibleActivities(state)){const c=R.configAt(a,d);if(!R.due(c,d)||!c.reminder||R.completion(c,R.getRecord(state,a.id,d)).done)continue;const t=R.timeMinutes(c.reminderTime),key=a.id+'|'+d+'|'+c.reminderTime;if(minutes<t||minutes>t+10||state.reminded[key])continue;state.reminded[key]=true;persist();toast('Reminder: '+c.name);if('Notification' in window&&Notification.permission==='granted'){navigator.serviceWorker?.ready.then(reg=>reg.showNotification('raise Likhith · '+c.name,{body:'Time for your activity',icon:'./assets/icon-192.png',tag:key})).catch(()=>{});}}}
function download(name,content,mime){const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function exportBackup(){download('raise-likhith-backup-'+today()+'.json',JSON.stringify(state,null,2),'application/json');toast('Backup exported.')}
function exportCsv(){const quote=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';const rows=[['Date','Activity','Type','Target','Value','Completed','Notes'],...Object.values(state.records).sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.date,r.config.name,r.config.type,R.targetLabel(r.config),r.value,R.completion(r.config,r).done?'Yes':'No',r.notes])];download('raise-likhith-records-'+today()+'.csv',rows.map(r=>r.map(quote).join(',')).join('\r\n'),'text/csv');toast('CSV exported.')}
const cloudKey='raise-likhith-cloud-v1'
function readCloud(){
 try{
  const saved=JSON.parse(localStorage.getItem(cloudKey)||'null')
  if(saved?.url&&saved.key)return saved
 }catch{}
 return {...defaultCloud}
}
function storeCloud(c){localStorage.setItem(cloudKey,JSON.stringify(c))}
const S=globalThis.RaiseSync
let timer,busy=false,queued=false,syncMessage='',versions=[],conflict=null
let disk=localStorage.getItem(R.STORAGE),invalid=false
if(disk!==null){
 try{R.validateState(JSON.parse(disk))}catch{invalid=true}
}
const owner=c=>c.url+'|'+c.session.user.id
const enabled=c=>!!(c?.session?.user&&c.link===owner(c)&&c.auto)
const formatStamp=t=>t?new Date(t).toLocaleString():'Not yet backed up'
function statusText(){
 const c=readCloud()
 if(!c.session?.user)return 'Sign in to sync this device.'
 if(!enabled(c))return 'Automatic sync off on this device.'
 const local=Object.values(state.countdowns||{}).filter(item=>!item.deleted).length
 const lines=[syncMessage||'Automatic sync enabled']
 if(c.checked)lines.push('Last successful check: '+formatStamp(c.checked))
 lines.push('Last cloud backup: '+formatStamp(c.saved))
 if(c.countdownSupport===false)lines.push('Countdown sync unavailable. Run the updated supabase.sql in your project.')
 else if(Number.isInteger(c.cloudCount))lines.push('Countdowns: '+local+' on this device, '+c.cloudCount+' in cloud at last check.')
 return lines.join('\n')
}
// The modal is outside main. Refresh the underlying dashboard even when
// a modal is open, while keeping a partially typed journal entry intact.
function refreshSyncedView(){
 if(activePage!=='today'){
  if(!document.activeElement?.matches?.('input,textarea,select'))render()
  return
 }
 const field=$('#journalText')
 const draft=field&&field.value!==field.defaultValue?field.value:null
 const focused=field&&document.activeElement===field
 const caret=focused?[field.selectionStart,field.selectionEnd]:null
 render()
 const next=$('#journalText')
 if(next&&draft!==null)next.value=draft
 if(next&&focused){next.focus({preventScroll:true});next.setSelectionRange(...caret)}
}
function latestTabState(){
 const latest=localStorage.getItem(R.STORAGE)
 if(!latest||latest===disk||invalid||JSON.stringify(state)!==disk)return
 state=R.linkStarters(R.validateState(JSON.parse(latest)))
 disk=latest
 refreshSyncedView()
}
function status(msg){
 syncMessage=msg
 for(const el of $$('[data-sync-status]'))el.textContent=statusText()
}
function schedule(delay=350){
 if(!enabled(readCloud())||conflict)return
 clearTimeout(timer)
 if(navigator.onLine===false){status('Offline · changes saved on this device');return}
 status('Checking for changes…')
 timer=setTimeout(syncNow,delay)
}
function saveLocal(value){
 if(invalid)throw Error('Unreadable local data. Storage left untouched.')
 if(localStorage.getItem(R.STORAGE)!==disk)throw Error('Another tab changed your data. Reload before editing.')
 R.refreshDailyGoals(value,today())
 R.save(value)
 disk=JSON.stringify(value)
}
function persist(){
 try{saveLocal(state);schedule();return true}
 catch(e){status('Local save failed · sync paused');toast(e.name==='QuotaExceededError'?'Storage full. Export your data now.':e.message);return false}
}
function cloudDialog(){
 const c=readCloud()||{},signed=c.session?.user
 let html='<div class="form"><p class="notice" data-sync-status role="status">'+esc(statusText())+'</p>'
 if(!signed){
  html+='<details><summary>Connection settings</summary>'+
   '<form class="form" id="cloudConfig"><div><label for="cloudUrl">Supabase project URL</label><input id="cloudUrl" type="url" required value="'+esc(c.url)+'"></div>'+
   '<div><label for="cloudApiKey">Publishable key</label><input id="cloudApiKey" required value="'+esc(c.key)+'"></div><button class="secondary">Save connection</button></form></details>'
  if(c.url)html+='<form class="form" id="cloudAuth"><div><label for="cloudEmail">Email</label><input id="cloudEmail" type="email" autocomplete="email" required></div>'+
   '<div><label for="cloudPassword">Password</label><input id="cloudPassword" type="password" autocomplete="current-password" minlength="8" required></div>'+
   '<div class="form-actions"><button class="secondary" name="mode" value="signup">Create account</button><button class="primary" name="mode" value="signin">Sign in</button></div><button class="secondary" type="button" data-action="forgot-cloud">Forgot password?</button></form>'
 }else{
  html+='<p>Signed in as '+esc(signed.email)+'</p>'
  if(enabled(c)){
   html+='<button class="primary" data-action="sync-now">Sync now</button>'
   if(conflict)html+='<div class="notice">Both copies changed. Review the JSON files before choosing which copy to keep for these entries: '+esc(conflict.keys.slice(0,8).join(', '))+'</div>'+
    '<button class="secondary" data-action="sync-pair">Download both copies</button><button class="secondary" data-action="sync-device">Keep device edits</button><button class="secondary" data-action="sync-cloud">Keep cloud edits</button>'
   html+='<button class="secondary" data-action="sync-pause">Pause automatic sync</button>'
  }else html+='<p class="helper">Export JSON first. Enabling sync links this browser to this account and merges existing entries.</p><button class="primary" data-action="sync-start">Enable automatic sync</button>'
  html+='<button class="secondary" data-action="sync-list">Recovery versions</button><div id="versionList"></div><button class="secondary" data-action="cloud-logout">Sign out</button>'
 }
 openDialog('Cloud settings',html+'<div id="cloudError" class="form-error" role="alert"></div></div>','cloud')
}
function cloudError(e){
 const el=$('#cloudError')
 if(el)el.textContent=e.message
 else toast(e.message)
}
async function rpc(c,args){
 const auth=await session(c)
 if(!auth?.user?.id||!auth.access_token)throw Error('Please sign in again.');if(c.link&&owner(c)!==c.link)throw Error('Sign in with the original account.')
 return cloudReq(c,'/rest/v1/rpc/raise_sync',{method:'POST',body:JSON.stringify(args)},auth.access_token)
}
function stillLinked(c){
 const live=readCloud()
 return enabled(live)&&live.link===c.link&&live.generation===c.generation
}
async function syncOnce(choice,manual){
 const c=readCloud()
 if(!enabled(c))return
 if(!S)throw Error('Refresh to load the new version.')
 if(navigator.onLine===false){status('Offline · waiting to sync');return}
 latestTabState()
 if(invalid||disk!==localStorage.getItem(R.STORAGE)||JSON.stringify(state)!==disk)throw Error('Local data changed or could not be saved. Export JSON before reloading.')
 const start=disk
 const id=c.link+'|'+c.generation
 const prior=await S.checkpoint(id)
 // Manual sync re-reads the server snapshot to repair stale device checkpoints.
 // Preserve the baseline for conflict detection. Uploads remain incremental.
 const full=manual||!prior||c.countdownSupport===undefined
 const reply=await rpc(c,{since_rev:full?0:prior.rev})
 if(!stillLinked(c))return
 if(start!==disk){queued=true;return}
 if(prior&&reply.rev<prior.rev)throw Error('Cloud history changed. Sync stopped.')
 const remote=full?{...reply.items}:{...prior.items,...reply.items}
 if(!Number.isSafeInteger(reply.rev)||reply.rev<0||reply.rev&&!reply.items)throw Error('Unexpected cloud response.')
 if(!reply.rev&&reply.legacy)Object.assign(remote,S.split(R.validateState(reply.legacy)))
 const plan=S.reconcile(state,prior?.items,remote,choice)
 if(plan.conflicts.length){
  if(!choice||!conflict||conflict.start!==start||conflict.rev!==reply.rev){
   conflict={start,rev:reply.rev,keys:plan.conflicts,cloud:S.join(remote)}
   status('Conflicting edits · open Cloud settings to review')
   if(dialogKind==='cloud')cloudDialog()
   return
  }
 }
 conflict=null
 const desired=S.split(plan.result)
 const delta=reply.rev?plan.changes:{...desired}
 // Older projects reject unknown keys. Keep other changes flowing until
 // the owner runs the updated SQL, without acknowledging unsent countdowns.
 const pendingCountdowns=!reply.countdowns&&Object.keys(delta).some(k=>k.startsWith('d:'))
 const confirmed={...desired}
 if(pendingCountdowns){
  for(const k of Object.keys(delta))if(k.startsWith('d:')){
   delete delta[k]
   if(remote[k])confirmed[k]=remote[k]
   else delete confirmed[k]
  }
 }
 const writing=Object.keys(delta).length>0
 if(!reply.rev&&!reply.legacy&&!Object.keys(state.countdowns||{}).length&&(S.pristine(state)||(!state.activities.length&&!Object.keys(state.journals).length))){
  status('Waiting for your first change · cloud is empty')
  return
 }
 if(start!==localStorage.getItem(R.STORAGE))throw Error('Reload to see changes from another tab.')
 const ack=writing?await rpc(c,{since_rev:reply.rev,changes:delta}):reply
 if(!stillLinked(c))return
 if(!ack.saved||ack.rev!==reply.rev+(writing?1:0))throw Error('Cloud write could not be verified.')
 if(start!==disk){
  // A later local edit must be compared to the version actually submitted.
  if(writing){
   const current=S.reconcile(state,S.split(JSON.parse(start)),desired)
   if(!current.conflicts.length){saveLocal(current.result);state=current.result;refreshSyncedView();await S.checkpoint(id,{rev:ack.rev,items:confirmed})}
  }
  queued=true;return
 }
 for(const k of Object.keys(state.reminded))if(k.startsWith('clear|'))delete state.reminded[k]
 if(!S.equal(state,plan.result)||JSON.stringify(state)!==disk){
  saveLocal(plan.result)
  state=plan.result
  refreshSyncedView()
 }
 if(full||prior.rev!==ack.rev)await S.checkpoint(id,{rev:ack.rev,items:confirmed})
 if(!stillLinked(c))return
 const live=readCloud()
 live.saved=ack.saved
 live.checked=new Date().toISOString()
 live.countdownSupport=reply.countdowns===true
 live.cloudCount=Object.entries(confirmed).filter(([id,v])=>id.startsWith('d:')&&v&&!v.deleted).length
 storeCloud(live)
 status(pendingCountdowns?'Countdowns saved locally only.':reply.countdowns?'Synced':'Activity sync complete.')
 if(dialogKind==='cloud'&&choice)cloudDialog()
}
async function syncNow(choice,manual=false){
 if(busy){queued=true;return}
 if(!enabled(readCloud())||(!choice&&conflict))return
 clearTimeout(timer)
 busy=true
 status('Syncing…')
 try{
  if(navigator.locks)await navigator.locks.request('raise-cloud-sync',()=>syncOnce(choice,manual))
  else await syncOnce(choice,manual)
 }catch(e){status('Sync pending · '+e.message)}
 finally{busy=false;if(queued){queued=false;schedule()}}
}
function downloadState(s,label){
 download('raise-'+label+'-'+today()+'.json',JSON.stringify(s,null,2),'application/json')
}
async function cloudAction(action,version){
 if(busy){toast('Please wait for sync to finish.');return}
 const c=readCloud()
 try{
  if(action==='sync-start'){
   if(c.link&&c.link!==owner(c))throw Error('Use the original account or a separate browser profile.')
   if(!confirm('Link this tracker to '+c.session.user.email+'? Existing entries will be merged. Export a JSON backup first.'))return
   c.link=owner(c);c.generation=c.generation||R.uid();c.auto=true
   storeCloud(c);cloudDialog();await syncNow();return
  }
  if(action==='sync-now'){conflict=null;await syncNow(undefined,true);return}
  if(action==='sync-pair'&&conflict){
   downloadState(state,'device');downloadState(conflict.cloud,'cloud');return
  }
  if(['sync-device','sync-cloud'].includes(action)&&conflict){
   if(confirm('Resolve all listed conflicts using the '+action.slice(5)+' copy? Save both copies first.'))await syncNow(action.slice(5))
   return
  }
  if(action==='sync-list'){
   const reply=await rpc(c,{since_rev:0})
   versions=reply.versions||[]
   const el=$('#versionList')
   if(el)el.innerHTML='<p class="helper">Download a recovery JSON. Pause sync before importing it from Profile.</p>'+
    versions.map(v=>'<button class="secondary" data-action="sync-version" data-rev="'+Number(v.rev)+'">#'+Number(v.rev)+' · '+esc(formatStamp(v.saved))+'</button>').join('')+
    '<button class="secondary" data-action="sync-version" data-rev="-1">Original manual backup (if available)</button>'
   return
  }
  if(action==='sync-version'){
   const rev=Number(version)
   const copy=await rpc(c,{restore_rev:rev})
   if(!copy.items&&!copy.legacy)throw Error('No saved version here.')
   downloadState(copy.legacy?R.validateState(copy.legacy):S.join(copy.items),'backup-'+rev);return
  }
  if(action==='sync-pause'||action==='cloud-logout'){
   c.auto=false;conflict=null;clearTimeout(timer)
   if(action==='cloud-logout'){
    const token=c.session?.access_token
    delete c.session
    if(token)cloudReq(c,'/auth/v1/logout?scope=local',{method:'POST'},token).catch(()=>{})
   }
   storeCloud(c);status('Automatic sync off');cloudDialog()
  }
 }catch(e){cloudError(e)}
}
window.addEventListener('online',()=>schedule(0))
window.addEventListener('offline',()=>{if(enabled(readCloud()))status('Offline · waiting to sync')})
window.addEventListener('focus',()=>schedule(0))
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(0)})
setInterval(()=>{if(!document.hidden&&!busy&&!conflict&&enabled(readCloud()))syncNow()},30000)

async function cloudReq(c,path,opts={},token=null){const res=await fetch(c.url+path,{signal:globalThis.AbortSignal?.timeout?.(30000),...opts,headers:{'apikey':c.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})}});const txt=await res.text();let j;try{j=txt?JSON.parse(txt):null}catch{j=txt}if(!res.ok)throw Error(j?.message||j?.msg||j?.error_description||'Cloud request failed ('+res.status+')');return j}
async function session(c){if(!c.session?.refresh_token)throw Error('Sign in first.');if(!c.session.expires_at||Date.now()/1000>c.session.expires_at-60){const s=await cloudReq(c,'/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:c.session.refresh_token})});if(readCloud()?.session?.refresh_token!==c.session.refresh_token)throw Error('Session changed. Retry.');c.session=s;storeCloud({...readCloud(),session:s})}return c.session}

function install(){if(deferredInstall){deferredInstall.prompt();deferredInstall.userChoice.finally(()=>{deferredInstall=null});return}openDialog('Install raise Likhith','<div class="form"><p><strong>Android:</strong> Open the deployed site in Chrome, tap the three-dot menu, then choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p><p><strong>iPhone:</strong> Open Safari, tap Share, then Add to Home Screen.</p><p class="caption">The site must be hosted over HTTPS. Once installed, the app can open offline after the initial load.</p><button class="primary" data-action="close">Got it</button></div>')}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;if(b.tagName==='BUTTON'&&b.type==='submit'&&!b.closest('form'))e.preventDefault();const a=b.dataset.action,id=b.dataset.id,d=b.dataset.date;switch(a){
case 'navigate':if(b.dataset.page==='insights')reportMode='overview';navigate(b.dataset.page);break;case 'open-report':openReport(b.dataset.kind,b.dataset.key);break;case 'report-overview':reportMode='overview';render();window.scrollTo(0,0);break;case 'report-html':await downloadReportHtml();break;case 'report-csv':downloadReportCsv();break;case 'report-print':printReport();break;case 'countdown-add':editCountdown();break
case 'countdown-edit':editCountdown(id);break
case 'countdown-delete':if(confirm('Delete this countdown?'))saveCountdown(id,{deleted:true});break
case 'add':editActivity();break;case 'edit':editActivity(id);break;case 'close':closeDialog();break;case 'select-date':selected=d;month=d.slice(0,7);render();break;
case 'week':{let next=R.shift(selected,7*Number(b.dataset.dir));selected=next>today()?today():next;month=selected.slice(0,7);render();break}
case 'month':{let x=R.parseDate(month+'-01');x.setMonth(x.getMonth()+Number(b.dataset.dir));month=R.dateKey(x).slice(0,7);selected=month===today().slice(0,7)?today():month+'-01';render();break}
case 'review-copies':reviewCopies(b.dataset.ids);break
case 'link-copies':{
 const main=getA(id),copies=b.dataset.ids.split(',').filter(key=>key!==id).map(getA)
 if(!main||main.mergedInto||copies.some(x=>!x||x.mergedInto))return
 if(!confirm('Link these activities and use the selected settings on all synced devices?'))return
 const previous=structuredClone(state.activities)
 R.linkCopies(state,main,copies)
 if(!persist()){state.activities=previous;return}
 closeDialog();render();toast('Activities linked. Original records preserved.');break
}
case 'filter':filter=b.dataset.filter;render();break;case 'log':showLog(id,d);break;
case 'toggle':{let x=getA(id),r=R.getRecord(state,id,d);R.log(state,x,d,!r?.value);persist();render();toast(r?.value?'Marked incomplete.':'Nice work! Activity completed.');break}
case 'activity-menu':activityMenu(id);break;case 'activity-history':activityHistory(id);break;
case 'delete-activity':{
 const activity=getA(id)
 if(!activity||activity.deleted||!cfg(activity)?.archived)return
 if(!confirm('Delete '+cfg(activity).name+' from Archived? You cannot restore it afterward. Past entries will remain in History and Insights.'))return
 activity.deleted=true
 if(!persist()){delete activity.deleted;return}
 closeDialog()
 render()
 toast('Activity deleted. History preserved.')
 break
}
case 'pause':case 'archive':case 'restore':{let x=getA(id);if(!x||x.deleted)return;const c=cfg(x);if(a==='archive'&&!confirm('Archive '+c.name+'? Its previous records will be kept.'))return;R.version(x,{...c,active:a==='restore'?true:a==='archive'?false:!c.active,archived:a==='archive'?true:a==='restore'?false:c.archived});persist();closeDialog();render();toast(a==='archive'?'Activity archived.':a==='restore'?'Activity restored.':'Activity updated.');break}
case 'move':{const list=R.visibleActivities(state).filter(x=>cfg(x)&&!cfg(x).archived),i=list.findIndex(x=>x.id===id),j=i+Number(b.dataset.dir);if(j>=0&&j<list.length){let x=state.activities.indexOf(list[i]),y=state.activities.indexOf(list[j]);[state.activities[x],state.activities[y]]=[state.activities[y],state.activities[x]];persist();render()}break}
case 'draft-icon':readDraft();draft.icon=b.dataset.icon;draft.color=R.icons.indexOf(draft.icon)%R.colors.length;renderEditor();break;
case 'draft-type':readDraft();if(draft.type===b.dataset.type)break;draft.type=b.dataset.type;draft.direction=draft.type==='time'?'before':'atleast';draft.target=1;draft.unit=draft.type==='duration'?'min':draft.type==='distance'?'km':'';renderEditor();break;
case 'draft-day':readDraft();{let n=Number(b.dataset.day);draft.days=draft.days.includes(n)?draft.days.filter(x=>x!==n):[...draft.days,n].sort((a,b)=>a-b)}renderEditor();break;
case 'draft-schedule':readDraft();draft.days=b.dataset.schedule==='daily'?[0,1,2,3,4,5,6]:b.dataset.schedule==='weekdays'?[0,1,2,3,4]:[5,6];renderEditor();break;
case 'increment':{let f=$('#logValue');f.value=Math.min(1e9,Number(f.value||0)+Number(b.dataset.value));break}
case 'clear-log':{
 const keys=R.sources(state,id).map(x=>R.recordKey(x.id,d)).filter(k=>state.records[k])
 if(confirm(keys.length>1?'Clear all linked copies of this daily entry?':'Clear this daily entry?')){
  for(const k of keys){state.reminded['clear|'+k]=true;delete state.records[k]}
  persist();closeDialog();render();toast('Entry cleared.')
 }
 break
}
case 'mood':{let j=journal(selected);state.journals[selected]={mood:Number(b.dataset.mood),note:$('#journalText')?.value??j.note};persist();render();toast('Mood saved.');break}
case 'journal':state.journals[selected]={...journal(selected),note:$('#journalText').value};persist();toast('Reflection saved.');break;
case 'remove-avatar':photoRequest++;savePhoto('');break;
case 'export':exportBackup();break;case 'csv':exportCsv();break;case 'import':$('#importFile').click();break;
case 'reminders':showReminders();break;case 'notify-permission':await notifyPermission();break;case 'install':install();break;
case 'forgot-cloud':{
 const email=$('#cloudEmail')
 if(!email.reportValidity())return
 b.disabled=true
 try{
  await deviceLock.requestReset(readCloud(),email.value.trim())
  if($('#cloudError'))$('#cloudError').textContent='Check your email for a password reset link.'
 }catch(e){cloudError(e)}finally{b.disabled=false}
 break
}
case 'cloud':cloudDialog();break;
case 'sync-list':case 'sync-version':case 'sync-pause':case 'sync-start':case 'sync-device':case 'sync-cloud':case 'sync-pair':case 'sync-now':case 'cloud-logout':await cloudAction(a,b.dataset.rev);break
}});
let photoRequest=0
function savePhoto(value){
 const previous=state.profile.avatar
 state.profile.avatar=value
 if(!persist()){state.profile.avatar=previous;return}
 for(const node of $$('.avatar'))node.innerHTML=avatar()
 const remove=$('[data-action="remove-avatar"]')
 if(remove)remove.hidden=!value
 toast(value?'Profile photo saved.':'Photo removed.')
}
async function uploadPhoto(input){
 const file=input.files[0]
 if(!file)return
 const request=++photoRequest
 input.value=''
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)){
  toast('Choose a JPEG, PNG or WebP photo.')
  return
 }
 let url
 try{
  url=URL.createObjectURL(file)
  const image=new Image()
  image.src=url
  await image.decode()
  if(request!==photoRequest)return
  const w=image.naturalWidth,h=image.naturalHeight,side=Math.min(w,h)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=Math.min(384,side)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,(w-side)/2,(h-side)/2,side,side,0,0,canvas.width,canvas.height)
  savePhoto(canvas.toDataURL('image/webp',0.88))
 }catch{
  if(request===photoRequest)toast('Could not read this photo. Try another JPEG, PNG or WebP.')
 }finally{if(url)URL.revokeObjectURL(url)}
}
document.addEventListener('change',e=>{if(e.target.id==='countdownMode')return updateCountdown();if(e.target.id==='profilePhoto')return uploadPhoto(e.target);if(e.target.id==='activityReminder'){readDraft();renderEditor()}else if(e.target.id==='reportPeriod'){choosePeriod(e.target.value);$('#reportPeriod')?.focus()}else if(e.target.id==='calendarReportKey'){reportKey=e.target.value;render()}else if(e.target.id==='includeReportNotes'){reportNotes=e.target.checked;render()}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;switch(f.id){
case 'countdownForm':{
 const name=$('#countdownName').value.trim(),target=updateCountdown()
 if(!name){$('#countdownPreview').textContent='Enter a countdown name.';$('#countdownName').focus();return}
 if(!target)return
 saveCountdown(f.dataset.id||R.uid(),{name,target})
 break
}
case 'insightDates':{
 const dates={start:f.elements.start.value,end:f.elements.end.value}
 try{RR.insightRange(state,'custom',today(),dates)}
 catch(err){$('#rangeError').textContent=err.message;break}
 choosePeriod('custom',dates)
 break
}
case 'activityForm':readDraft();draft.sections=draft.sections.map(n=>n.trim()).filter(Boolean);
if(!R.validSections(draft.sections)){
 $('#formError').textContent='Use unique subsection names of up to 80 characters each.'
 $('#activitySections').focus()
 return
}
draft.name=draft.name.trim();draft.unit=draft.unit.trim();if(!R.validateConfig(draft)){ $('#formError').textContent='Enter a name, a valid goal and at least one repeat day.';return}if(editId)R.version(getA(editId),draft);else state.activities.push(R.newActivity(draft));persist();closeDialog();selected=today();render();toast(editId?'Activity updated.':'New activity created.');break;
case 'logForm':{let a=getA(f.dataset.id),d=f.dataset.date,r=R.getRecord(state,a.id,d),c=r?.config||R.configAt(a,d),val=c.type==='check'?$('#logCheck').checked:c.type==='time'?$('#logValue').value:Number($('#logValue').value);R.log(state,a,d,val,$('#logNotes').value,new FormData(f).getAll('section'));persist();closeDialog();render();toast(R.completion(c,R.getRecord(state,a.id,d)).done?'Great job! Goal completed.':'Progress saved.');break}
case 'profileForm':{let name=$('#profileName').value.trim();if(!name){toast('Enter your name.');return}const previous=state.profile;state.profile={...previous,name,theme:$('#profileTheme').value,bio:$('#profileBio').value.trim()};if(!persist()){state.profile=previous;return}render();toast('Profile saved.');break}
case 'cloudConfig':{try{let url=new URL($('#cloudUrl').value.trim());if(url.protocol!=='https:'||url.pathname!=='/'||url.search||url.hash||url.username||url.password||!url.hostname.endsWith('.supabase.co'))throw Error('Enter the HTTPS URL of your Supabase project.');const key=$('#cloudApiKey').value.trim();if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)&&!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key))throw Error('Use a public publishable or anon key, never a secret key.');if(key.includes('.')){try{const payload=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role!=='anon')throw Error('Invalid role')}catch(err){throw Error('Use only the public anon or publishable key.')}}let old=readCloud();if(old?.link&&old.url!==url.origin)throw Error('This browser is linked to another project. Use a separate browser profile.');storeCloud({...old,url:url.origin,key});cloudDialog();toast('Cloud connection saved.')}catch(err){$('#cloudError').textContent=err.message}break}
case 'cloudAuth':{try{const c=readCloud(),email=$('#cloudEmail').value.trim(),password=$('#cloudPassword').value,signup=e.submitter?.value==='signup';const r=await cloudReq(c,signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});if(!r.access_token){$('#cloudError').textContent='Check your email to confirm the account, then sign in.';return}c.session=r;if(c.link&&c.link!==owner(c))throw Error('This browser belongs to another tracker account. Use a separate browser profile.');storeCloud(c);cloudDialog();toast('Signed in.');schedule()}catch(err){$('#cloudError').textContent=err.message}break}
}});
$('#importFile').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>20*1024*1024)throw Error('Backup file is too large.');const incoming=R.linkStarters(R.validateState(JSON.parse(await file.text())));if(confirm('Replace your current data with this backup? Export your current data first if needed.')){if(busy)throw Error('Wait for sync to finish before importing.');const c=readCloud();if(c?.link){c.auto=false;c.generation=R.uid();storeCloud(c);conflict=null;status('Sync paused after import. Enable to merge.')}saveLocal(incoming);state=incoming;render();toast('Backup imported.')}}catch(err){toast(err.message||'Invalid backup file.')}finally{e.target.value=''}});
document.addEventListener('keydown',e=>{if($('#modal').hidden)return;if(e.key==='Escape')closeDialog();if(e.key==='Tab'){const focus=$$('#dialog button:not(:disabled),#dialog input:not(:disabled),#dialog select,#dialog textarea').filter(x=>x.offsetParent!==null);if(!focus.length)return;let first=focus[0],last=focus[focus.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
window.addEventListener('hashchange',hashPage);window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e});matchMedia('(prefers-color-scheme: dark)').addEventListener('change',updateTheme);window.addEventListener('storage',e=>{
 try{
  if(e.key===R.STORAGE&&e.newValue)latestTabState()
  if(e.key===cloudKey&&!busy&&!conflict)status('')
 }catch{status('Another tab changed your tracker. Export a backup before reloading.')}
})
window.addEventListener('focus',()=>{reminderCheck();if(selected>today()){selected=today();render()}});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
if(/^#(?:access_token|error_description|error)=/.test(location.hash))history.replaceState(null,'',location.pathname+'#profile')
if(!disk&&readCloud()?.link){const c=readCloud();c.generation=R.uid();storeCloud(c)}
if(invalid)status('Storage unreadable. Sync disabled to protect saved data.')
else persist()
hashPage();reminderCheck();setInterval(reminderCheck,30000);
}

})();
