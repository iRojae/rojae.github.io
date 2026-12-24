'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=c=> (c/100).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:c%100?2:0});
const clock=m=>(Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+(m<720?' AM':' PM');
const stamp=t=>new Date(t).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET';
const offset=(d,n)=>new Date(Date.parse(d+'T12:00Z')+86400000*n).toISOString().slice(0,10);
const dateName=(d,opt={weekday:'short',month:'short',day:'numeric'})=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{...opt,timeZone:'UTC'});
const plus=s=>s[0].toUpperCase()+s.slice(1);
const tag=s=>'<span class="tag '+s+'">'+plus(s)+'</span>';
const avatar=r=>'<span class="initials i'+(r.id%5)+'">'+esc(r.contact.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase())+'</span>';
const icons={
 online:'<rect x="2" y="5" width="13" height="14" rx="3"/><path d="M15 10l7-4v12l-7-4"/>',
 mail:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M3 6l9 7 9-7"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15l3 3 5-5"/>',
 bell:'<path d="M5 11a7 7 0 0114 0q0 5 2 6H3q2-1 2-6M10 20q2 3 4 0"/>'
};
const icon=k=>'<span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg></span>';
const btn=(action,text,cls='',value='')=>'<button class="btn '+cls+'" data-do="'+action+'" data-val="'+esc(value)+'">'+text+'</button>';
const entry=(k,action,title,note,value='',end='View →')=>'<button class="entry" data-do="'+action+'" data-val="'+esc(value)+'">'+icon(k)+'<span><b>'+esc(title)+'</b><small class="sub">'+esc(note)+'</small></span><span class="plain">'+end+'</span></button>';
const pairs=rows=>'<dl>'+rows.map(([a,b])=>'<dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd>').join('')+'</dl>';
let data,tab=location.hash==='#outbox'?'outbox':'requests',filter='pending',selected=Number(new URLSearchParams(location.search).get('id'))||1,week=0,working=false;
const current=()=>data.rows.find(r=>r.id===selected);
const category=r=>r.status==='pending'?'pending':r.status==='approved'?'approved':'closed';
const sum=rows=>money(rows.reduce((a,b)=>a+b.cost,0));
async function api(args){
 const opts={headers:{'X-Demo':'desk','Content-Type':'application/json'},cache:'no-store'};
 if(args){opts.method='POST';opts.body=JSON.stringify(args)}
 const res=await fetch('/demo',opts),body=await res.json();
 if(!res.ok)throw Error(body.error||'Unable to update the preview.');
 return body;
}
function draw(){
 const w=data.rows.filter(r=>r.status==='approved'&&r.day>=data.today&&r.day<offset(data.today,7));
 const pending=data.rows.filter(r=>r.status==='pending').length;
 $('metrics').innerHTML=[[pending,'Pending'],[w.length,'Next 7 days'],[sum(w),'Est. fees · 7 days']].map(([n,label])=>'<div><b>'+n+'</b><small>'+label+'</small></div>').join('');
 for(const b of document.querySelectorAll('nav button'))b.toggleAttribute('aria-current',b.dataset.do===tab);
 if(tab==='requests')requests();
 if(tab==='schedule')schedule();
 if(tab==='outbox')outbox();
}
function requests(){
 const rows=data.rows.filter(r=>category(r)===filter).sort((a,b)=>filter==='pending'?a.id-b.id:0);
 if(!rows.some(r=>r.id===selected))selected=rows[0]?.id;
 const list='<div class="filter">'+['pending','approved','closed'].map(k=>'<button aria-pressed="'+(filter===k)+'" data-do="filter" data-val="'+k+'">'+plus(k)+' '+data.rows.filter(r=>category(r)===k).length+'</button>').join('')+'</div><div class="items">'+(rows.map(r=>'<button class="item" data-do="select" aria-pressed="'+(selected===r.id)+'" data-val="'+r.id+'">'+avatar(r)+'<span><strong>'+esc(r.contact)+'</strong><small>'+esc(r.title)+' · '+esc(r.place)+'</small><small>'+dateName(r.day)+' · '+clock(r.start)+'</small></span><span>›</span></button>').join('')||'<div class="empty">No '+filter+' requests.</div>')+'</div>';
 const r=current();
 $('content').innerHTML='<div class="layout"><div class="queue panel">'+list+'</div><div class="detail panel">'+(r?details(r):'<div class="empty">Select another category or try a request from <a class="plain" href="/">Student view ↗</a>.</div>')+'</div></div>';
 const active=document.querySelector('.item[aria-pressed=true]');
 if(active)active.parentElement.scrollLeft=active.offsetLeft-active.parentElement.offsetLeft;
}
function details(r){
 const online=r.place==='Online', approved=r.status==='approved';
 const title='<div class="title"><div class="who">'+avatar(r)+'<div><h2>'+esc(r.contact)+'</h2><span class="sub">'+esc(r.email)+'</span></div></div>'+tag(r.status)+'</div>';
 const facts='<div class="facts">'+[['Appointment',dateName(r.day),clock(r.start)+' ET'],['Session',r.kind==='consult'?'Consultation':r.subject,r.place+' · '+r.minutes+' min'],['Estimate',r.cost?money(r.cost):'Free',r.pad?'Plus travel':'No travel fee']].map(([label,text,small])=>'<div><span class="label">'+label+'</span><b>'+esc(text)+'</b><span class="sub">'+esc(small)+'</span></div>').join('')+'</div>';
 const goal='<div class="label">'+(r.kind==='consult'?esc(r.subject)+' · ':'')+'Learning goal</div><p class="quote">'+esc(r.goal)+'</p>'+(r.pad?'<p class="light">'+esc(r.town)+' · '+r.pad+' min travel each way. Confirm the travel fee separately.</p>':'');
 const notes=data.mail.filter(m=>m.booking===r.id||m.bookings?.includes(r.id));
 const inbox=notes.find(m=>m.type==='New request');
 const receipt=notes.find(m=>m.type==='Acknowledgment');
 const note=notes.find(m=>!['New request','Acknowledgment','Reminder'].includes(m.type));
 let body='';
 if(r.status==='pending'){
   body=goal+'<div class="actions">'+btn('approve','Approve booking','primary')+btn('move','Reschedule')+btn('decline','Decline','danger')+'</div><div class="callout"><b>When you approve</b>'+(online?'The confirmation email and calendar invitation will include a simulated Google Meet link.':'A confirmation email and calendar invitation will be simulated for '+esc(r.location)+'.')+' Reminders are scheduled for 24 hours and 1 hour before the start, when possible.</div><div class="rule">'+entry('mail','message','Your request notification',inbox.to,inbox.id)+(receipt?entry('mail','message','Request acknowledgment',receipt.to,receipt.id):'')+'</div>';
 }else if(approved){
   body='<h3>Booking details</h3>'+(online?entry('online','meeting','Google Meet','Preview meeting link'):'')+entry('mail','message',note.type+' email',r.email,note.id)+entry('calendar','invite','Calendar invitation',r.when)+r.reminders.map(x=>entry('bell','reminder',x.hours+'-hour reminder',(x.sent?'Simulated · ':'Scheduled · ')+stamp(x.due),x.hours,x.sent?'View →':'Test →')).join('')+'<div class="actions">'+btn('move','Reschedule')+btn('cancel','Cancel booking','danger')+'</div><div class="rule">'+goal+'</div>';
 }else body=goal+entry('mail','message',note.type+' email',r.email,note.id)+'<p class="light">No active meeting or reminders.</p>';
 return title+facts+body;
}
function schedule(){
 const start=offset(data.today,week*7),end=offset(start,6);
 const rows=data.rows.filter(r=>r.status==='approved'&&r.day>=start&&r.day<=end);
 const short=d=>dateName(d,{month:'short',day:'numeric'});
 let html='<div class="panel detail"><div class="row"><h2>'+short(start)+' – '+short(end)+'</h2><div class="row"><button class="btn" data-do="prev" aria-label="Previous week" '+(!week?'disabled':'')+'>‹</button>'+btn('today','Today')+'<button class="btn" data-do="next" aria-label="Next week" '+(week>=8?'disabled':'')+'>›</button></div></div>';
 html+='<div class="week">'+Array.from({length:7},(_,i)=>{
   const d=offset(start,i),count=rows.filter(r=>r.day===d).length;
   return '<div class="'+(count?'filled':'')+'"><small>'+dateName(d,{weekday:'short'})+'</small><b>'+Number(d.slice(-2))+'</b><small>'+(count?count+' booked':'—')+'</small></div>';
 }).join('')+'</div><div class="row"><h3>'+rows.length+' approved</h3><b>'+sum(rows)+' estimated</b></div><p class="light">Tutoring fees only. Excludes travel, pending requests and payments.</p>';
 $('content').innerHTML=html+(rows.map(r=>entry(r.place==='Online'?'online':'calendar','select',r.contact+' · '+r.title,r.when+' · '+r.location,r.id,money(r.cost)+' →')).join('')||'<div class="empty">No sessions scheduled.</div>')+'</div>';
}
function outbox(){
 $('content').innerHTML='<div class="panel detail"><h2>Email previews</h2><p class="light">From tutoring@rojaemighty.com · Nothing is sent. Open a message to check where replies go.</p>'+data.mail.map(m=>entry(m.type==='Reminder'?'bell':'mail','message',m.title,'To '+m.to+' · '+stamp(m.simulatedAt||m.created),m.id)).join('')+'</div>';
}
const modal=$('modal');
function openBox(title,html,actions=''){
 modal.innerHTML='<div class="title"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="close" aria-label="Close" data-do="close">×</button></div>'+html+'<div class="actions">'+(actions||btn('close','Done','primary'))+'</div>';
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function invite(event){
 return pairs([['Session',event.title],['Starts',stamp(event.start)],['Ends',stamp(event.end)],['Location',event.location],['Organizer',event.organizer],['Guest',event.attendee],['Status',event.cancelled?'Cancelled':'Confirmed'],...(event.join?[['Google Meet',event.join]]:[])]);
}
function updateView(id,info){
 history.replaceState(null,'','/dashboard?id='+id);
 selected=id;tab='requests';filter=category(current());draw();
 $('notice').textContent=info;
}
async function handle(action,v){
 const r=current(),payload={id:r?.id,rev:r?.rev};
 if(action==='close'){modal.close();return}
 if(['requests','schedule','outbox'].includes(action)){tab=action;history.replaceState(null,'',location.pathname+location.search+(tab==='outbox'?'#outbox':''));$('notice').textContent='';draw();return}
 if(action==='filter'){filter=v;$('notice').textContent='';draw();return}
 if(action==='select'){updateView(Number(v),'');return}
 if(action==='next'||action==='prev'||action==='today'){week=action==='next'?week+1:action==='prev'?week-1:0;schedule();return}
 if(action==='message'){
   const m=data.mail.find(x=>x.id===v);
   openBox(m.title,'<span class="badge">Email preview</span>'+pairs([['From',m.from],['To',m.to],['Reply to',m.replyTo],['Time',stamp(m.simulatedAt||m.created)]])+'<p class="message">'+esc(m.body)+'</p>'+(m.event?'<details><summary>Calendar attachment · '+(m.event.cancelled?'Cancelled':'Invitation')+'</summary>'+invite(m.event)+'</details>':''));
   return;
 }
 if(action==='invite'){openBox('Calendar invitation',invite(r.event)+'<p class="light">Preview only. No real calendar event was added.</p>');return}
 if(action==='meeting'){
   openBox('Google Meet', '<span class="badge">Preview only</span>'+pairs([['Organizer',r.meeting.organizer],['Guest',r.email],['Session',r.title],['Time',r.when],['Sample link',r.meeting.url]])+'<p class="light">This link is a sample. No meeting was created or invitation sent.</p>');return;
 }
 if(action==='reminder'){
   const rem=r.reminders.find(x=>x.hours===Number(v));
   openBox(v+'-hour reminder','<p>'+stamp(rem.due)+'</p><p class="message">'+esc(rem.body)+'</p><p class="light">'+(rem.sent?'Already in the preview outbox.':'Simulate the reminder now without contacting the student.')+'</p>',rem.sent?'':btn('test','Simulate reminder','primary',v));return;
 }
 if(action==='reset'){
   openBox('Reset the demo?','<p>Restore the original sample requests and clear local changes and simulated emails.</p>',btn('close','Keep changes')+btn('restore','Reset preview','primary'));return;
 }
 if(action==='restore'){
   data=await api({action:'reset'});modal.close();week=0;updateView(1,'Sample bookings restored.');return;
 }
 if(action==='move'){
   const options=await api({...payload,action:'options'});
   if(options[r.day])options[r.day]=options[r.day].filter(n=>n!==r.start);
   const dates=Object.keys(options).filter(d=>options[d].length);
   if(!dates.length){openBox('No alternative times','<p>No other slots fit this request.</p>');return}
   openBox('Reschedule '+r.contact,'<p>Current time · '+esc(r.when)+'</p><label>New date<select id="newDay">'+dates.map(d=>'<option value="'+d+'">'+dateName(d,{weekday:'long',month:'long',day:'numeric'})+'</option>').join('')+'</select></label><label>New start time (Eastern)<select id="newTime"></select></label><p class="light">'+(r.status==='pending'?'This will approve the request at the new time.':'The previous invitation and reminders will be replaced.')+' Confirm the change with the student first. This preview sends nothing.</p>',btn('close','Go back')+btn('confirm',r.status==='pending'?'Approve new time':'Update booking','primary','move'));
   $('newDay').value=dates.includes(r.day)?r.day:dates[0];
   $('newDay').onchange=()=>{$('newTime').innerHTML=options[$('newDay').value].map(t=>'<option value="'+t+'">'+clock(t)+'</option>').join('')};$('newDay').onchange();return;
 }
 if(['approve','decline','cancel'].includes(action)){
   const label={approve:'Approve booking',decline:'Decline request',cancel:'Cancel booking'}[action];
   const desc=action==='approve'?(r.place==='Online'?'Preview a Google Meet link in the confirmation email and calendar invitation.':'Preview a confirmation email and calendar invite.'):(action==='decline'?'Preview a polite decline email. No time will be reserved.':'Release the time, remove the meeting and reminders, and preview the cancellation email.');
   openBox(label+'?',pairs([['Contact',r.contact],['Session',r.title],['When',r.when],['Where',r.location],['Fee',r.cost?money(r.cost)+(r.pad?' + travel':''):'Free']])+'<div class="callout"><b>Preview only</b>'+desc+' Nothing will be sent.</div>',btn('close','Go back')+btn('confirm',action==='approve'?'Simulate approval':label,action==='approve'?'primary':'danger',action));return;
 }
 if(action==='confirm'||action==='test'){
   const type=action==='test'?'remind':v;
   data=await api({...payload,action:type,...(type==='move'?{day:$('newDay').value,start:Number($('newTime').value)}:{}),hours:Number(v)||0});
   modal.close();
   const verb={approve:'Approved',move:'Rescheduled',decline:'Declined',cancel:'Cancelled',remind:'Reminder simulated'}[type];
   updateView(r.id,verb+' · '+r.contact+' · '+(type==='remind'?'Preview added to Outbox.':'Preview updated. No email was sent.'));
   const email=data.mail.find(x=>x.booking===r.id);
   if(type==='approve'||type==='move'){
     const now=current();
     openBox(verb+' in preview','<p>'+esc(now.contact)+' · '+esc(now.when)+'</p>'+
       (now.meeting?entry('online','meeting','Google Meet',now.meeting.organizer):'')+
       entry('mail','message',email.type+' email',now.email,email.id)+entry('calendar','invite','Calendar invitation',now.location)+
       '<p class="light">'+(now.reminders.length===1?'1 reminder':now.reminders.length+' reminders')+' scheduled in the simulation. No external changes.</p>',btn('close','View booking','primary'));
   }else await handle('message',email.id);
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]');
 if(!b||working)return;
 working=true;
 try{await handle(b.dataset.do,b.dataset.val)}catch(err){modal.close();$('notice').textContent=err.message}
 finally{working=false}
});
async function refresh(){
 if(working||modal.open)return;
 const fresh=await api();
 if(!data||fresh.version!==data.version||fresh.mail.length!==data.mail.length){
   const first=!data;data=fresh;
   if(first&&current())filter=category(current());
   draw();
 }
}
refresh().catch(e=>$('content').textContent=e.message);
window.addEventListener('focus',()=>refresh().catch(()=>{}));
setInterval(()=>{if(!document.hidden)refresh().catch(()=>{})},30000);
