// Called by the authenticated review handler only after the booking is approved.
import {address,subject,validSubject,validAddress} from './booking-mail.js';
const calendarAPI='https://www.googleapis.com/calendar/v3/calendars/primary';
export function meetEnabled(req,env){
  return env.PREVIEW==='false' && env.MEET_MODE==='google' &&
    new URL(req.url).origin==='https://tutoring.rojaemighty.com' &&
    Boolean(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET&&env.GOOGLE_REFRESH_TOKEN);
}
export function meetingRequest(row){
  const time=m=>({
    dateTime:row.day+'T'+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+':00',
    timeZone:'America/New_York'
  });
  return {
    summary:'Rojae Mighty · '+(validSubject(row.subject)?subject(row):'Tutoring'),
    start:time(row.start),end:time(row.start+row.minutes),
    attendees:[{email:row.email}],visibility:'private',guestsCanInviteOthers:false,
    conferenceData:{createRequest:{requestId:crypto.randomUUID(),conferenceSolutionKey:{type:'hangoutsMeet'}}}
  };
}
export async function createApprovedMeet(req,env,row){
  if(row.place!=='Online'||row.status!=='approved'||!meetEnabled(req,env)||!validAddress(row.email))return null;
  const signal=AbortSignal.timeout(10000);
  const request=async(url,options)=>{
    const res=await fetch(url,{...options,signal,redirect:'error'});
    if(!res.ok)throw Error('Calendar request failed');
    return res.json();
  };
  const token=await request('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({
    client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,
    refresh_token:env.GOOGLE_REFRESH_TOKEN,grant_type:'refresh_token'
  })});
  if(!token.access_token)throw Error('Missing token');
  const headers={Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'};
  const primary=await request(calendarAPI,{headers});
  if(primary.id?.toLowerCase()!==address ||
     !primary.conferenceProperties?.allowedConferenceSolutionTypes?.includes('hangoutsMeet')){
    throw Error('Wrong organizer or Meet unavailable');
  }
  let event=await request(calendarAPI+'/events?conferenceDataVersion=1&sendUpdates=all',{
    method:'POST',headers,body:JSON.stringify(meetingRequest(row))
  });
  // Conference links can arrive after the event. Poll the same event, never re-insert it.
  for(const delay of [300,700,1500]){
    if(!event.id||event.conferenceData?.createRequest?.status?.statusCode!=='pending')break;
    await new Promise(resolve=>setTimeout(resolve,delay));
    event=await request(calendarAPI+'/events/'+encodeURIComponent(event.id),{headers});
  }
  const link=event.hangoutLink||event.conferenceData?.entryPoints?.find(p=>p.entryPointType==='video')?.uri;
  if(!event.id||!/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(link))throw Error('Meet link unavailable');
  return {eventId:event.id,link};
}
