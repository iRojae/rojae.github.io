// Cloudflare Pages. Only free times are returned to visitors. No appointment is auto-approved.
import {requestEmails,decisionEmail,validAddress,validSubject} from './booking-mail.js';

import {createApprovedMeet,meetEnabled} from './google-meet.js';

const productionOrigin='https://tutoring.rojaemighty.com';
const productionSite=req=>new URL(req.url).origin===productionOrigin;
const turnstileReady=env=>Boolean(env.TURNSTILE_SITE_KEY&&env.TURNSTILE_SECRET_KEY);
async function verifyBookingChallenge(request,env,token){
  if(typeof token!=='string'||!token||token.length>2048)return false;
  const result=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
    body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token})
  });
  if(!result.ok)return false;
  const challenge=await result.json();
  return challenge.success===true && challenge.hostname===new URL(request.url).hostname &&
    challenge.action==='tutoring_booking';
}

// Fail closed even when credentials are accidentally available on a preview deployment.
const liveMail=(req,env)=>env.PREVIEW==='false' && env.EMAIL_MODE==='resend' &&
  new URL(req.url).origin==='https://tutoring.rojaemighty.com' && !!env.RESEND_API_KEY;
async function notify(req,env,rows,event,msg){
  if(!liveMail(req,env))return;
  let outcome='failed';
  try{
    const response=await fetch('https://api.resend.com/emails',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
      headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',
        'Idempotency-Key':'tutoring/'+rows[0].id+'/'+event},
      body:JSON.stringify({from:msg.from,to:[msg.to],reply_to:msg.replyTo,subject:msg.title,text:msg.body})
    });
    if(response.ok && (await response.json()).id)outcome='accepted';
  }catch{/* Save the failure for private follow-up. Never log contact details. */}
  try{
    await env.BOOKINGS.prepare('INSERT OR REPLACE INTO mail_status(booking_id,event,outcome) SELECT value,?,? FROM json_each(?)')
      .bind(event,outcome,JSON.stringify(rows.map(r=>r.id))).run();
  }catch{console.error('Unable to record tutoring mail status for booking',rows[0].id,event)}
}
// Mail failures never undo a booking or ask the visitor to submit twice.
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const two=n=>String(n).padStart(2,'0');
const format=n=>two(Math.floor(n/60))+':'+two(n%60);
const minute=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const todayNY=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());

function buffer(place=''){
  if(!place||['Online','Phone','Near Stony Brook'].includes(place))return 0;
  return place.startsWith('NYC')?90:30;
}
async function freeTimes(env){
  const today=todayNY();
  const busy=await env.BOOKINGS.prepare(
    "SELECT day, start, finish, NULL AS place FROM blocks WHERE day>? UNION ALL SELECT day,start, start+minutes AS finish, place FROM requests WHERE status='approved' AND day>?"
  ).bind(today,today).all();
  for(const b of busy.results){
    b.start-=buffer(b.place);
    b.finish+=buffer(b.place);
  }
  const days={};
  // Publish availability windows only. Keep personal events and student details out of source.
  const afternoons=[[750,1140]], split=[[600,660],[930,1140]];
  const windows=[[],afternoons,split,afternoons,split,[[720,1140]],[[600,1140]]];
  const lateStarts=new Set(['2027-01-27','2027-02-10','2027-02-24','2027-03-10','2027-03-24','2027-04-07','2027-04-21','2027-05-05']);
  for(let i=1;i<=60;i++){
    const date=new Date(today+'T12:00:00Z');
    date.setUTCDate(date.getUTCDate()+i);
    const key=date.toISOString().slice(0,10);
    const weekday=date.getUTCDay();
    if(key>(env.SCHEDULE_THROUGH||'2027-05-31') || weekday===0)continue;
    const windowsToday=lateStarts.has(key)?[[810,1140]]:windows[weekday];
    const conflicts=busy.results.filter(row=>row.day===key);
    const slots={};
    // End of each uninterrupted period, in local minutes, for each quarter-hour start.
    for(const [start,finish] of windowsToday)for(let t=start;t<finish;t+=15){
      if(conflicts.some(b=>t>=b.start&&t<b.finish))continue;
      const end=Math.min(finish,...conflicts.filter(b=>b.start>t).map(b=>b.start));
      if(end-t>=15)slots[format(t)]=end-t;
    }
    days[key]=slots;
  }
  return days;
}
function fits(days,day,start,minutes,place){
  const pad=buffer(place);
  if(pad===90&&new Date(day+'T12:00Z').getUTCDay()!==6)return false;
  return days[day]?.[format(minute(start)-pad)]>=minutes+pad*2 && format(minute(start))===start;
}
const textOK=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
async function appointments(req,env){
  if(!env.BOOKINGS || (env.PREVIEW!=='true' && !(env.REVIEW_KEY?.length>=32)))return json({error:'Unavailable'},503);
  const protectedDeployment=productionSite(req)||env.CF_PAGES==='1';
  const writable=env.PREVIEW==='false' && (!protectedDeployment || (productionSite(req)&&turnstileReady(env)));
  if(req.method==='GET')return json({
    days:await freeTimes(env),preview:!writable,
    turnstileSiteKey:writable&&protectedDeployment?env.TURNSTILE_SITE_KEY:null
  });
  if(req.method!=='POST'||!writable)return json({},405);
  if(req.headers.get('Origin')!==new URL(req.url).origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return json({},403);
  if(Number(req.headers.get('Content-Length'))>8192)return json({},413);
  const raw=await req.text();
  if(raw.length>8192)return json({},413);
  let data;
  try{data=JSON.parse(raw)}catch{return json({},400)}
  if(!data||typeof data!=='object')return json({},400);
  const {day,start,kind,minutes,subject,goal,contact,email,place,town}=data;
  if(!['lesson','consult'].includes(kind)||!Number.isInteger(minutes)||minutes<15||minutes>420||
    (kind==='consult'&&minutes!==15)||!textOK(contact,80)||!validAddress(email)||
    !textOK(subject,60)||!textOK(goal,900)||!textOK(day,10)||!textOK(start,5)||
    !/^\d{4}-\d\d-\d\d$/.test(day)||!/^\d\d:\d\d$/.test(start)||
    (kind==='lesson'&&(!textOK(place,40)||(buffer(place)>0&&!textOK(town,80)))))return json({},400);
  if(/[\r\n\x00-\x1f\x7f]/.test(contact+subject+(town??'')) ||
    (liveMail(req,env)&&!validSubject(subject)))return json({},400);
  const weeks=data.weeks??1;
  if(![1,2,4].includes(weeks)||(kind==='consult'&&weeks!==1))return json({},400);
  if(kind==='consult'&&place!=null&&!['Online','Phone'].includes(place))return json({},400);
  if(kind==='lesson'&&!['Online','Near Stony Brook','Long Island library','Long Island home','NYC library','NYC home'].includes(place))return json({},400);
  const days=await freeTimes(env);
  if(!days[day])return json({},409);
  const dates=[];
  for(let i=0;i<weeks;i++){
    const date=new Date(day+'T12:00Z');
    date.setUTCDate(date.getUTCDate()+7*i);
    const key=date.toISOString().slice(0,10);
    if(!fits(days,key,start,minutes,kind==='lesson'?place:null))return json({},409);
    dates.push(key);
  }
  if(protectedDeployment&&!await verifyBookingChallenge(req,env,data.turnstileToken)){
    return json({error:'verification'},403);
  }
  // One atomic insert. Each weekly visit gets its own approval.
  const result=await env.BOOKINGS.prepare(`INSERT INTO requests
    (day,start,minutes,kind,subject,goal,place,town,contact,email)
    SELECT value,?,?,?,?,?,?,?,?,? FROM json_each(?) WHERE NOT EXISTS
    (SELECT 1 FROM requests WHERE email=? AND day IN (SELECT value FROM json_each(?)) AND start=? AND status='pending') RETURNING *`)
    .bind(minute(start),minutes,kind,subject,goal,place||'Phone',
      kind==='lesson'&&buffer(place)>0?town:null,contact,email,JSON.stringify(dates),email,JSON.stringify(dates),minute(start)).all();
  const rows=result.results.sort((a,b)=>a.day.localeCompare(b.day));
  if(rows.length!==weeks)return json({received:false},422);
  if(liveMail(req,env)){
    const [alert,receipt]=requestEmails(rows);
    await Promise.all([notify(req,env,rows,'notification',alert),notify(req,env,rows,'receipt',receipt)]);
  }
  return json({received:true},201);
}
export default {async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==='/api/review'){
    try{return await review(request,env)}catch{return json({},503)}
  }
  if(path!=='/api/appointments')return env.ASSETS.fetch(request);
  try{return await appointments(request,env)}catch{return json({error:'Unavailable'},503)}
}};

async function review(req,env){
  if(!env.BOOKINGS||!env.REVIEW_KEY||env.REVIEW_KEY.length<32||env.PREVIEW!=='false'||
     (env.CF_PAGES==='1'&&!productionSite(req)))return json({},403);
  const key=req.headers.get('Authorization');
  const expected='Bearer '+env.REVIEW_KEY;
  const encoder=new TextEncoder();
  if(!key||!/^Bearer [\x21-\x7e]+$/.test(key)||encoder.encode(key).length!==encoder.encode(expected).length)return json({},403);
  const allowed=typeof crypto.subtle.timingSafeEqual==='function'?
    crypto.subtle.timingSafeEqual(encoder.encode(key),encoder.encode(expected)):key===expected;
  if(!allowed)return json({},403);
  if(req.method==='GET'){
    const mail=liveMail(req,env)?
      ", (SELECT json_group_object(event,outcome) FROM mail_status WHERE booking_id=requests.id) AS mail":'';
    const meet=meetEnabled(req,env)?
      ", (SELECT join_url FROM meet_events WHERE booking_id=requests.id) AS meetLink":'';
    const rows=await env.BOOKINGS.prepare("SELECT requests.*"+mail+meet+" FROM requests WHERE day>=? ORDER BY status='pending' DESC,day,start LIMIT 250").bind(todayNY()).all();
    return json(rows.results.map(r=>({...r,start:format(r.start)})));
  }
  if(req.method!=='POST'||req.headers.get('Origin')!==new URL(req.url).origin)return json({},403);
  const {id,status}=await req.json();
  if(!Number.isSafeInteger(id)||!['approved','declined'].includes(status))return json({},400);
  if(status==='approved'){
    const row=(await env.BOOKINGS.prepare("SELECT day,start,minutes,place FROM requests WHERE id=? AND status='pending'").bind(id).all()).results[0];
    if(!row||!fits(await freeTimes(env),row.day,format(row.start),row.minutes,row.place))return json({},409);
  }
  const result=await env.BOOKINGS.prepare("UPDATE requests SET status=? WHERE id=? AND status='pending' RETURNING *").bind(status,id).all();
  const row=result.results[0];
  if(!row)return json({},409);
  let meeting=null;
  if(status==='approved'&&row.place==='Online'&&meetEnabled(req,env)){
    try{
      meeting=await createApprovedMeet(req,env,row);
      if(meeting)await env.BOOKINGS.prepare('INSERT INTO meet_events(booking_id,event_id,join_url) VALUES(?,?,?)')
        .bind(row.id,meeting.eventId,meeting.link).run();
    }catch{
      // A timeout can occur after Google accepts the invitation. Do not duplicate it.
      console.error('Check calendar manually for booking',row.id);
    }
  }
  if(liveMail(req,env))await notify(req,env,[row],status,decisionEmail(row,status,meeting?.link));
  return json({});
}
