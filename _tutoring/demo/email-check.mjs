// Exercise the actual Worker against in-memory SQLite. All outbound requests are intercepted.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {env,db} from '../preview.mjs';
import {createDesk} from './engine.mjs';
import worker from '../public/_worker.js';
import {address,sender} from '../public/booking-mail.js';
const Real=Date;
globalThis.Date=class extends Real{
  constructor(...args){super(...(args.length?args:['2026-12-24T01:00Z']))}
  static now(){return Real.parse('2026-12-24T01:00Z')}
};
const requests=[];
globalThis.fetch=async(url,opts)=>{
  if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify'){
    assert.equal(opts.body.get('secret'),'mock-secret');
    return Response.json({success:opts.body.get('response')==='mock-token',
      hostname:'tutoring.rojaemighty.com',action:'tutoring_booking'});
  }
  requests.push({url,key:opts.headers['Idempotency-Key'],...JSON.parse(opts.body)});
  if(requests.length===4)throw Error('simulated outage');
  return Response.json({id:'test-only'});
};
const origin='https://tutoring.rojaemighty.com';
const config={...env,REVIEW_KEY:crypto.randomUUID(),PREVIEW:'false',EMAIL_MODE:'resend',RESEND_API_KEY:'mock',TURNSTILE_SITE_KEY:'mock-site',TURNSTILE_SECRET_KEY:'mock-secret'};
const call=(data,path='appointments',settings=config,site=origin)=>worker.fetch(new Request(site+'/api/'+path,{
  method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,
  headers:{Origin:site,'content-type':'application/json',Authorization:'Bearer '+config.REVIEW_KEY}
}),settings);
const sample={turnstileToken:'mock-token',day:'2027-01-08',start:'15:00',minutes:60,weeks:2,kind:'lesson',subject:'Physics',place:'Online',goal:'private note',email:'test@example.com',contact:'Sample Parent'};
const toml=readFileSync('wrangler.toml','utf8');
assert.equal(toml.match(/^EMAIL_MODE = "preview"$/gm)?.length,2);
assert.equal(toml.match(/^PREVIEW = "true"$/gm)?.length,2);
assert.equal((await call(sample,'appointments',{...config,PREVIEW:'true'})).status,405);
assert.equal((await call({...sample,email:'one@fake.com,b@example.com'})).status,400);
assert.equal((await call({...sample,subject:'Math\nBcc: victim@example.com'})).status,400);
for(const [i,settings] of [{EMAIL_MODE:'preview'},{RESEND_API_KEY:''},{}].entries()){
  assert.equal((await call({...sample,email:i+'@example.com'},'appointments',{...config,...settings},i===2?'https://preview.pages.dev':origin)).status,201);
}
assert.equal(requests.length,0);
assert.equal((await call({...sample,turnstileToken:undefined})).status,403);
assert.equal((await call({...sample,turnstileToken:'invalid'})).status,403);
assert.equal(requests.length,0);
db.exec('DELETE FROM requests');
assert.equal((await call(sample)).status,201);
assert.equal((await call(sample)).status,422);
assert.equal(requests.length,2);
assert.deepEqual(requests[0].to,[address]);
assert.equal(requests[0].reply_to,sample.email);
assert.deepEqual(requests[1].to,[sample.email]);
assert.equal(requests[1].reply_to,address);
assert.match(requests[1].text,/Jan 15/);
assert.match(requests[1].text,/None of these times are reserved/);
const decide=(id,status)=>call({id,status},'review');
assert.equal((await decide(1,'approved')).status,200);
assert.equal((await decide(1,'approved')).status,409);
assert.equal((await decide(2,'declined')).status,200);
assert.equal(requests.length,4);
assert.match(requests[2].text,/confirmed/);
assert.match(requests[2].text,/Google Meet link separately/);
assert.match(requests[3].text,/unavailable/);
assert.equal(new Set(requests.map(m=>m.key)).size,4);
for(const m of requests){
  assert.equal(m.url,'https://api.resend.com/emails');
  assert.equal(m.from,sender);
  assert.doesNotMatch(m.text,/private note|meet.google.invalid/);
}
const review=await (await call(null,'review')).json();
assert.equal(JSON.parse(review.find(r=>r.id===1).mail).approved,'accepted');
assert.equal(JSON.parse(review.find(r=>r.id===2).mail).declined,'failed');
assert.equal(review.find(r=>r.id===2).status,'declined');
const desk=createDesk(db,env);
await desk.reset();
const added=await desk.student(sample);
const notes=desk.state().mail.filter(m=>m.bookings?.includes(added.id));
assert.equal(notes.length,2);
assert.equal(notes[0].body,requests[1].text);
assert.equal(notes[1].body,requests[0].text);
assert.equal(notes[0].bookings.length,2);
assert.equal(requests.length,4);
console.log('Email tests passed. Preview made zero calls. Provider simulation covered routing, weekly requests, duplicate protection, decisions and delivery errors.');
