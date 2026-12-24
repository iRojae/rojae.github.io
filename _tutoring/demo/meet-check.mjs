import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {env} from '../preview.mjs';
import worker from '../public/_worker.js';
import {address} from '../public/booking-mail.js';
import {createApprovedMeet} from '../public/google-meet.js';
const Real=Date;
globalThis.Date=class extends Real{constructor(...args){super(...(args.length?args:['2026-12-24T01:00Z']))}};
assert.equal(readFileSync('wrangler.toml','utf8').match(/^MEET_MODE = "preview"$/gm)?.length,2);
const origin='https://tutoring.rojaemighty.com',request=new Request(origin+'/api/review');
const fake={...env,PREVIEW:'false',REVIEW_KEY:crypto.randomUUID(),MEET_MODE:'google',
  GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',GOOGLE_REFRESH_TOKEN:'test',
  EMAIL_MODE:'resend',RESEND_API_KEY:'test',TURNSTILE_SITE_KEY:'mock-site',TURNSTILE_SECRET_KEY:'mock-secret'};
const row={kind:'lesson',subject:'Physics',email:'family@example.com',day:'2027-01-08',start:900,minutes:90,
  place:'Online',status:'approved',contact:'Sample',goal:'Private notes'};
const calls=[],messages=[];
let organizer='other@example.com';
const link='https://meet.google.com/abc-defg-hij';
globalThis.fetch=async(url,opts)=>{
  if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify'){
    return Response.json({success:opts.body.get('response')==='mock-token',
      hostname:'tutoring.rojaemighty.com',action:'tutoring_booking'});
  }
  calls.push({url,opts});
  if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'mock'});
  if(url.endsWith('/primary'))return Response.json({id:organizer,conferenceProperties:{allowedConferenceSolutionTypes:['hangoutsMeet']}});
  if(url.includes('/events?'))return Response.json({id:'testevent',conferenceData:{createRequest:{status:{statusCode:'pending'}}}});
  if(url.endsWith('/events/testevent'))return Response.json({id:'testevent',hangoutLink:link});
  if(url==='https://api.resend.com/emails'){messages.push(JSON.parse(opts.body));return Response.json({id:'test'})}
  throw Error('Unexpected network request');
};
for(const settings of [{PREVIEW:'true'},{MEET_MODE:'preview'},{GOOGLE_REFRESH_TOKEN:''}]){
  assert.equal(await createApprovedMeet(request,{...fake,...settings},row),null);
}
for(const props of [{status:'pending'},{status:'declined'},{place:'Phone'},{place:'Near Stony Brook'}])
  assert.equal(await createApprovedMeet(request,fake,{...row,...props}),null);
assert.equal(await createApprovedMeet(new Request('https://demo.pages.dev/api/review'),fake,row),null);
assert.equal(calls.length,0);
await assert.rejects(createApprovedMeet(request,fake,row),/Wrong organizer/);
assert.equal(calls.length,2);
organizer=address;
const api=(path,data)=>worker.fetch(new Request(origin+'/api/'+path,{
  method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,
  headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer '+fake.REVIEW_KEY}
}),fake);
assert.equal((await api('appointments',{...row,start:'15:00',turnstileToken:'mock-token'})).status,201);
assert.equal(messages.length,2);
assert.ok(!messages.some(m=>m.text.includes(link)));
assert.equal((await api('review',{id:1,status:'approved'})).status,200);
assert.equal((await api('review',{id:1,status:'approved'})).status,409);
const inserts=calls.filter(c=>c.url.includes('/events?'));
assert.equal(inserts.length,1);
const body=JSON.parse(inserts[0].opts.body);
assert.equal(body.start.timeZone,'America/New_York');
assert.equal(body.end.dateTime,'2027-01-08T16:30:00');
assert.equal(body.attendees[0].email,row.email);
assert.equal(body.conferenceData.createRequest.conferenceSolutionKey.type,'hangoutsMeet');
assert.ok(!inserts[0].opts.body.includes(row.goal));
assert.equal(messages.length,3);
assert.ok(messages[2].text.includes(link));
assert.equal((await (await api('review')).json())[0].meetLink,link);
assert.ok(!(await (await api('appointments')).text()).includes(link));
console.log('Offline Google Meet tests passed. Preview isolation, organizer check, approval, calendar invitation, link privacy and confirmation verified.');
