// Shared by the student preview, tutor dashboard and Pages Worker. No network access.
export const address='tutoring@rojaemighty.com';
export const sender='Rojae Mighty <'+address+'>';
export const rates=[
  [35,'Elementary math','Middle school math'],
  [45,'Algebra I','Geometry','Algebra II','Trigonometry','Precalculus','Physics','Algebra I Regents','Geometry Regents','Algebra II Regents','Physics Regents'],
  [50,'AP Calculus AB','AP Calculus BC','Calculus','AP Physics','SAT Math','ACT Math']
];
export const validAddress=value=>typeof value==='string'&&value.length<=200&&
  /^[a-z0-9_+%'-]+(?:\.[a-z0-9_+%'-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value);
export const validSubject=value=>value==='General questions'||rates.some(row=>row.slice(1).includes(value));
export const fee=r=>r.kind==='consult'?0:Math.round(r.minutes*100*(rates.find(row=>row.includes(r.subject))?.[0]??45)/60);
export const cost=r=>fee(r)?'$'+(fee(r)/100).toFixed(2):'Free';
const clock=m=>(Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+(m<720?' AM':' PM');
export const when=r=>new Date(r.day+'T12:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})+' · '+clock(r.start)+' – '+clock(r.start+r.minutes)+' ET';
export const subject=r=>(r.kind==='consult'?'Consultation · ':'')+r.subject;
export const where=r=>[r.place,r.town].filter(Boolean).join(' · ');
export function prep(r){
  const list=r.kind==='consult'?['A course or exam you want to discuss and your scheduling questions.']:
    /^(SAT|ACT)/.test(r.subject)?['A completed practice test and your calculator.','Mark questions you missed or guessed on.']:
    /physics/i.test(r.subject)?['Your physics problems, class notes and formula sheet.','A diagram or example from class.']:
    ['Your homework, class notes and formula sheet.','One question you tried, including your unfinished work.'];
  if(r.place==='Online')list.push('Use a device with a microphone for Google Meet.');
  return list;
}
const travel=r=>/^(NYC|Long Island)/.test(r.place);
const titleFor=r=>validSubject(r.subject)?subject(r):'Tutoring';
const signature='\n\nRojae Mighty\n'+address;
const meeting=r=>r.kind==='consult'?'consultation':'tutoring session';
const price=r=>cost(r)+(travel(r)?' before travel':'');
const greeting=r=>/^[\p{L}’'-]{1,35}$/u.test(r.contact.trim().split(/\s+/)[0])?'Hi '+r.contact.trim().split(/\s+/)[0]+',':'Hello,';
function message(type,to,title,body,replyTo=address){
  return {type,from:sender,to,replyTo,title,body};
}
export function requestEmails(rows){
  const r=rows[0],many=rows.length>1;
  const dates=rows.map(when).join('\n');
  const details=titleFor(r)+' · '+r.minutes+' min\n'+dates+'\n'+r.place+' · '+price(r)+(many?' per visit':'');
  const next=r.kind==='consult'?'I’ll check my schedule and reply by email.':
    'I’ll check my availability and email you the total'+(travel(r)?', including travel':'')+'. We’ll agree on payment details before I confirm.';
  const tutor=message('New request',address,'New '+meeting(r)+' request · '+(validSubject(r.subject)?r.subject:'Tutoring'),
    r.contact.trim()+' requested '+(many?rows.length+' weekly sessions.':'a '+meeting(r)+'.')+'\n\n'+details+
    (r.town?'\nArea · '+r.town:'')+'\n\nReview '+(many?'each date':'this request')+' in your dashboard. Reply to this email to contact the family.',r.email);
  const receipt=message('Acknowledgment',r.email,'Request received · '+titleFor(r),
    greeting(r)+'\n\nThanks for reaching out. '+(many?'I’ll confirm each date separately. None of these times are reserved yet.':'I received your request. This time isn’t reserved yet.')+
    '\n\n'+details+'\n\n'+next+'\n\nYou can reply here if anything changes.'+signature);
  return [tutor,receipt];
}
export function decisionEmail(r,status,join=''){
  const approved=status==='approved'||status==='moved',moved=status==='moved',cancelled=status==='cancelled';
  let body=greeting(r)+'\n\n';
  if(approved){
    body+=(moved?'Your new time is confirmed.':'Your '+meeting(r)+' is confirmed.')+'\n\n'+titleFor(r)+'\n'+when(r)+'\n'+where(r)+' · '+price(r);
    if(r.place==='Online')body+=join?'\n\nJoin Google Meet\n'+join:'\n\nI’ll send your Google Meet link separately.';
    if(r.place==='Phone')body+='\n\nI’ll call the number you provided.';
    body+='\n\n'+(r.kind==='consult'?'Have ready':'What to bring')+'\n• '+prep(r).join('\n• ')+'\n\nIf you need to reschedule, reply to this email.';
  }else{
    body+=(cancelled?'Our '+meeting(r)+' has been cancelled. Please disregard the previous invitation.':'I’m unavailable at the time you requested.')+
      '\n\n'+titleFor(r)+'\n'+when(r)+'\n\nPlease reply with another time that works for you.';
  }
  return message(moved?'Updated invitation':approved?'Confirmation':cancelled?'Cancellation':'Declined',r.email,
    (moved?'Rescheduled':approved?'Confirmed':cancelled?'Cancelled':'Request update')+' · '+titleFor(r),body+signature);
}
