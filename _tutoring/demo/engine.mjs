// This module is only imported by the loopback preview. No service SDKs or remote requests.
import {randomUUID} from 'node:crypto';
import worker from '../public/_worker.js';
import {meetingRequest} from '../public/google-meet.js';
const api='http://127.0.0.1/api/appointments';
const date=d=>d.toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
const two=n=>String(n).padStart(2,'0');
const hm=m=>two(Math.floor(m/60))+':'+two(m%60);
const minutes=s=>+s.slice(0,2)*60 + +s.slice(3);
const pretty=m=>((Math.floor(m/60)%12)||12)+':'+two(m%60)+(m<720?' AM':' PM');
import {fee,cost,when,where,subject,prep,requestEmails,decisionEmail,sender,address} from '../public/booking-mail.js';
const buffer=r=>r.place.startsWith('NYC')?90:r.place.startsWith('Long Island')?30:0;
function atNY(r){
  const stamp=Date.parse(r.day+'T'+hm(r.start)+':00Z');
  const local=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',timeZoneName:'longOffset'}).formatToParts(stamp+5*3600000).find(x=>x.type==='timeZoneName').value;
  return stamp-Number(local.slice(3,6))*3600000;
}
export function createDesk(db,env){
  if(env.PREVIEW!=='true'||db.prepare('PRAGMA database_list').all().some(r=>r.file))throw Error('In-memory preview only');
  let meta=new Map(),mail=[],version=0;
  const row=id=>db.prepare('SELECT * FROM requests WHERE id=?').get(id);
  const enrich=r=>({...r,...meta.get(r.id),cost:fee(r),when:when(r),title:subject(r),location:where(r),pad:buffer(r),prep:prep(r)});
  const rows=()=>db.prepare('SELECT * FROM requests ORDER BY day,start,id').all().map(enrich);
  const days=async omit=>{
    const view=omit?{...env,BOOKINGS:{prepare(sql){
      return env.BOOKINGS.prepare(sql.replace("status='approved'", "status='approved' AND id<>"+Number(omit)));
    }}}:env;
    return (await (await worker.fetch(new Request(api),view)).json()).days;
  };
  async function options(r){
    const all=await days(r.id),result={};
    const pad=buffer(r);
    for(const [key,slots] of Object.entries(all)){
      if(pad===90&&new Date(key+'T12:00Z').getUTCDay()!==6)continue;
      const times=Object.keys(slots).filter(t=>slots[t]>=r.minutes+pad*2).map(t=>minutes(t)+pad);
      if(times.length)result[key]=times;
    }
    return result;
  }
  const addMail=(r,type,to,title,body,extra={})=>{
    mail.unshift({id:randomUUID(),booking:r.id,from:sender,replyTo:address,type,to,title,body,created:Date.now(),...extra});
  };
  function received(group){
    const messages=requestEmails(group);
    const bookings=group.map(r=>r.id);
    for(const r of group)meta.set(r.id,{rev:0,status:'pending',reminders:[]});
    for(const msg of messages)addMail(group[0],msg.type,msg.to,msg.title,msg.body,{replyTo:msg.replyTo,bookings});
    return messages[1];
  }
  function reserve(r,m,changed=false){
    const online=r.place==='Online';
    m.status='approved';
    const calendar=online?meetingRequest(r):null;
    m.meeting=online?{
      provider:'Google Meet',organizer:address,preview:true,
      url:'https://meet.google.invalid/'+calendar.conferenceData.createRequest.requestId.slice(0,13)
    }:null;
    m.event={organizer:address,uid:'demo-'+r.id+'@mighty.invalid',sequence:m.rev,start:atNY(r),end:atNY(r)+r.minutes*60000,title:calendar?.summary??subject(r),location:where(r),attendee:calendar?.attendees[0].email??r.email,join:m.meeting?.url};
    const price=cost(r)+(buffer(r)?' before travel':'');
    const summary=subject(r)+'\n'+when(r)+'\n'+where(r)+' · '+price;
    const join=online?'\n\nJoin Google Meet\n'+m.meeting.url:'';
    const end='\n\nRojae Mighty\n'+address;
    const msg=decisionEmail(r,changed?'moved':'approved',m.meeting?.url);
    addMail(r,msg.type,msg.to,msg.title,msg.body,{event:{...m.event}});
    m.reminders=[24,1].map(hours=>({hours,due:m.event.start-hours*3600000,sent:false,
      body:'Hi '+r.contact.split(' ')[0]+',\n\nYour '+subject(r)+' starts in '+hours+(hours===1?' hour.':' hours.')+'\n\n'+summary+join+end})).filter(x=>x.due>Date.now());
  }
  function dispatch(now){
    for(const [id,m] of meta)if(m.status==='approved')for(const rem of m.reminders){
      if(!rem.sent&&rem.due<=now){
        const r=row(id);rem.sent=true;
        addMail(r,'Reminder',r.email,'Reminder · '+subject(r),rem.body,{simulatedAt:rem.due});
      }
    }
  }
  function state(){dispatch(Date.now());return {today:date(new Date()),rows:rows(),mail,version}}
  async function reset(){
    db.exec('DELETE FROM requests');
    meta.clear();mail=[];version++;
    const free=await days();
    const dates=Object.keys(free).filter(d=>!['2026-12-25','2027-01-01'].includes(d)&&free[d]['16:00']>=90);
    if(dates.length<6)throw Error('Refresh the preview availability dates.');
    const samples=[
      ['Sarah Chen','Algebra II','Online',90,1,960,'I can factor when the first coefficient is 1. Can we practice quadratics like 2x² + 7x + 3 using my teacher’s box method?'],
      ['Jordan Ellis','SAT Math','Phone',15,0,1080,'Can we talk about a study plan for the spring SAT? I’m losing time on the last few questions.'],
      ['Maya Patel','Physics','Near Stony Brook',60,3,960,'I need help drawing free-body diagrams and resolving forces on inclines. I’ll bring our formula sheet.'],
      ['Alex Rivera','Geometry Regents','Online',60,4,990,'Review proofs and practice a Regents question. Please send a parent recap.'],
      ['Theo Kim','Middle school math','Online',60,0,960,'Review ratios and proportions using my classwork.'],
      ['Cam Brooks','AP Calculus AB','Near Stony Brook',90,2,960,'Practice the chain rule and tangent lines.'],
      ['Nina Lopez','SAT Math','Online',60,5,1020,'Review questions I missed on my last practice test.']
    ];
    for(const [contact,sub,place,len,i,start,goal] of samples){
      const result=db.prepare('INSERT INTO requests(day,start,minutes,kind,subject,goal,place,contact,email) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(dates[i],start,len,len===15?'consult':'lesson',sub,goal,place,contact,contact.split(' ')[0].toLowerCase()+'@example.com');
      const id=Number(result.lastInsertRowid),r=row(id);received([r]);
      if(id>=5){
        db.prepare("UPDATE requests SET status='approved' WHERE id=?").run(id);
        reserve(r,meta.get(id));
      }
    }
    return state();
  }
  async function student(data){
    // Use the real validation code with an isolated SQLite database. The server never sends email.
    const req=new Request(api,{method:'POST',headers:{origin:'http://127.0.0.1','content-type':'application/json'},body:JSON.stringify(data)});
    const response=await worker.fetch(req,{...env,PREVIEW:'false',REVIEW_KEY:randomUUID()});
    if(!response.ok)throw Error(response.status===422?'This sample request already exists.':'Check your request details and available times.');
    const added=db.prepare('SELECT * FROM requests ORDER BY id').all().filter(r=>!meta.has(r.id));
    const receipt=received(added);version++;
    return {id:added[0].id,receipt};
  }
  async function act({id,action,rev,day,start,hours}){
    const r=row(id),m=meta.get(id);
    if(!r||!m||rev!==m.rev)throw Error('This booking has changed. Refresh to check its status.');
    if(action==='options')return options(r);
    if(action==='remind'){
      const rem=m.reminders.find(x=>x.hours===hours);
      if(!rem||rem.sent||m.status!=='approved')throw Error('This reminder is no longer scheduled.');
      rem.sent=true;
      addMail(r,'Reminder',r.email,'Reminder · '+subject(r),rem.body,{simulatedAt:rem.due});
      version++;return state();
    }
    const pending=m.status==='pending';
    if(!(pending?['approve','decline','move']:m.status==='approved'?['cancel','move']:[]).includes(action))throw Error('This action is no longer available.');
    if(action==='approve'||action==='move'){
      const target=action==='approve'?r:{...r,day,start};
      const choices=await options(r);
      if(!choices[target.day]?.includes(target.start)||rev!==m.rev)throw Error('That time is no longer available. Pick another time.');
      if(action==='move'&&day===r.day&&start===r.start)throw Error('Choose a different time.');
      db.prepare("UPDATE requests SET day=?,start=?,status='approved' WHERE id=?").run(target.day,target.start,id);
      m.rev++;
      reserve(target,m,action==='move');
    }else{
      const cancelled=action==='cancel';
      db.prepare("UPDATE requests SET status='declined' WHERE id=?").run(id);
      m.rev++;m.status=cancelled?'cancelled':'declined';
      const event=cancelled?{...m.event,cancelled:true,sequence:m.rev,join:null}:null;
      m.meeting=null;m.event=null;m.reminders=[];
      const msg=decisionEmail(r,cancelled?'cancelled':'declined');
      addMail(r,msg.type,msg.to,msg.title,msg.body,{event});
    }
    version++;return state();
  }
  return {reset,student,state,act};
}
