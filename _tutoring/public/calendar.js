import {rates,requestEmails} from './booking-mail.js';
{
  const $=id=>document.getElementById(id);
  const form=$('details');
  $('topic').add(new Option('General questions'));
  for(const [rate,...subjects] of rates){
    for(const s of subjects){
      const choice=new Option(s+' · $'+rate+'/hr',s);
      choice.dataset.rate=rate;
      $('course').add(choice);$('topic').add(new Option(s));
    }
  }
  $('course').value='Algebra I';
  const phone=$('phone'),grade=$('grade'),goalInput=$('goal');
  const isCall=()=>!tutoring&&!online();
  const validatePhone=()=>{
    const value=phone.value.trim(),digits=value.replace(/[^0-9]/g,'');
    phone.setCustomValidity(isCall()&&value&&(!/^\+?[0-9 ().-]+$/.test(value)||digits.length<10||digits.length>15)
      ?'Enter a phone number with an area code.':'');
  };
  phone.addEventListener('input',validatePhone);
  const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
  const dateLabel=(s,opts)=>new Date(s+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...opts});
  const fullDate=d=>dateLabel(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const clock=t=>(Number(t.slice(0,2))%12||12)+t.slice(2)+(t.slice(0,2)<'12'?' AM':' PM');
  const format=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  // Only enable after deliberately removing preview metadata and configuring the worker.
  const previewPage=document.querySelector('meta[name=robots]')?.content.includes('noindex');
  let localDesk=false,tutoring=false,days={},months=[],index=0,day,start,loaded=false,busy=false,preview=true;
  const minutes=()=>tutoring?($('length').value==='custom'?$('duration').valueAsNumber:Number($('length').value)):15;
  const weeks=()=>tutoring?Number($('repeat').value):1;
  const formats={lesson:false,consult:false};
  const kindKey=()=>tutoring?'lesson':'consult';
  const online=()=>formats[kindKey()];
  const meeting=()=>online()?'Online':tutoring?$('place').value:'Phone';
  const travel=()=>online()||!tutoring||$('place').selectedIndex===0?0:$('place').value.startsWith('NYC')?90:30;
  const rate=()=>Number($('course').selectedOptions[0].dataset.rate);
  const valid=()=>Number.isInteger(minutes())&&minutes()>=15&&minutes()<=420;
  const estimate=()=>{
    if(!tutoring)return 'Free 15-minute consultation · '+meeting();
    if(!valid())return 'Choose a length from 15 to 420 minutes.';
    const fee=rate()*minutes()/60;
    return money(fee)+' per session'+(weeks()>1?' · '+money(fee*weeks())+' for '+weeks()+' weeks':'')+(travel()?' + travel by quote':'');
  };
  function series(key){
    return Array.from({length:weeks()},(_,i)=>{
      const d=new Date(key+'T12:00Z');
      d.setUTCDate(d.getUTCDate()+7*i);
      return d.toISOString().slice(0,10);
    });
  }
  function available(key){
    const pad=travel(),dates=series(key);
    if(!valid()||(pad===90&&new Date(key+'T12:00Z').getUTCDay()!==6))return [];
    return Object.keys(days[key]||{}).filter(t=>dates.every(k=>days[k]?.[t]>=minutes()+pad*2))
      .map(t=>format(Number(t.slice(0,2))*60+Number(t.slice(3))+pad)).sort();
  }
  const sheet=$('book');
  function openCalendar(){
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
    $('backAnchor').focus({preventScroll:true});
  }
  $('collapse').onclick=()=>sheet.close();
  sheet.addEventListener('click',event=>{
    if(event.target!==sheet)return;
    const rect=sheet.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)sheet.close();
  });
  if(location.hash==='#book')openCalendar();
  sheet.addEventListener('close',()=>{
    if(location.hash==='#book')history.replaceState(null,'',location.pathname+location.search);
  });
  function show(name,focus){
    for(const id of ['dates','times','details','result'])$(id).hidden=id!==name;
    if(focus){
      $(focus).focus({preventScroll:true});
      sheet.scrollTop=0;
    }
  }
  function button(target,text,fn){
    const el=document.createElement('button');
    el.type='button';el.textContent=text;el.onclick=fn;
    $(target).append(el);return el;
  }
  function render(){
    $('localFormat').textContent=tutoring?'In person':'Phone';
    $('localFormat').setAttribute('aria-pressed',String(!online()));
    $('onlineFormat').setAttribute('aria-pressed',String(online()));
    $('onlineNote').hidden=!online();
    $('locationLabel').hidden=online();
    $('place').disabled=online();
    $('plan').hidden=!tutoring;
    $('durationBox').hidden=$('length').value!=='custom';
    $('estimate').textContent=estimate();
    if(travel()===90)$('estimate').textContent+=' · Saturdays only';
    if(travel())$('estimate').textContent+=' · '+travel()+' min travel allowance each way';
    $('prev').disabled=index===0;
    $('next').disabled=index>=months.length-1;
    $('days').replaceChildren();
    if(!loaded)return;
    if(!months.length){$('status').textContent='No dates are open. Please email me.';return}
    const prefix=months[index];
    $('month').textContent=dateLabel(prefix+'-01',{month:'long',year:'numeric'});
    const [y,m]=prefix.split('-').map(Number);
    let count=0;
    for(let d=1;d<=new Date(Date.UTC(y,m,0)).getUTCDate();d++){
      const key=prefix+'-'+String(d).padStart(2,'0');
      const b=button('days',d,()=>pickDay(key));
      if(d===1)b.style.gridColumnStart=new Date(key+'T12:00Z').getUTCDay()+1;
      b.disabled=!available(key).length;
      b.setAttribute('aria-label',fullDate(key));
      if(!b.disabled)count++;
    }
    $('status').textContent=!valid()?'Enter a whole number of minutes.':!count?'No matches. Try another month, shorter length or fewer weeks.':
      (weeks()>1?'Choose the first of '+weeks()+' weekly sessions.':'Choose a highlighted day.')+' Times are Eastern. I’ll confirm by email.';
  }
  function changeKind(v){
    if(busy)return;
    tutoring=v==='lesson';
    for(const b of document.querySelectorAll('#kind button'))b.setAttribute('aria-pressed',String(b.dataset.kind===v));
    render();show('dates');sheet.scrollTop=0;
  }
  $('localFormat').onclick=()=>{formats[kindKey()]=false;render()};
  $('onlineFormat').onclick=()=>{formats[kindKey()]=true;render()};
  for(const b of document.querySelectorAll('#kind button'))b.onclick=()=>changeKind(b.dataset.kind);
  for(const link of document.querySelectorAll('a[href="#book"]')){
    link.addEventListener('click',event=>{
      event.preventDefault();
      if(busy)return;
      openCalendar();
      changeKind(link.dataset.kind);
    });
  }
  const notes={consult:'',lesson:''};
  let lastFormKind='consult';
  for(const id of ['course','length','duration','repeat','place'])$(id).oninput=render;
  $('prev').onclick=()=>{index--;render()};
  $('next').onclick=()=>{index++;render()};
  $('backDate').onclick=()=>{show('dates','backAnchor');};
  $('backTime').onclick=()=>pickDay(day);
  $('restart').onclick=()=>{
    form.reset();notes.consult=notes.lesson='';phone.setCustomValidity('');
    show('dates','backAnchor');render();
  };
  function pickDay(key){
    day=key;
    $('dayTitle').textContent=fullDate(day);
    $('slots').replaceChildren();
    for(const t of available(day))button('slots',clock(t),()=>pickTime(t));
    $('timeNote').textContent='New York time · '+(tutoring?meeting()+' · '+minutes()+' minutes · ':'')+estimate()+(weeks()>1?' · Same time each week.':'');
    show('times','dayTitle');
  }
  const selectedDates=()=>series(day).map(k=>dateLabel(k,{weekday:'short',month:'short',day:'numeric'})).join(' / ')+' · '+clock(start)+' ET';
  function pickTime(t){
    start=t;
    $('summary').textContent=selectedDates();
    $('cost').textContent=(tutoring?$('course').value+' · '+minutes()+' min · '+meeting()+' · ':'')+estimate();
    notes[lastFormKind]=goalInput.value;
    lastFormKind=kindKey();
    goalInput.value=notes[lastFormKind];
    $('consultSubject').hidden=tutoring;
    $('topic').disabled=grade.disabled=tutoring;
    $('phoneLabel').hidden=phone.disabled=!isCall();
    phone.required=isCall();
    validatePhone();
    $('contactLabel').textContent=tutoring?'Contact name':'Parent or guardian’s name (or your name if 18+)';
    $('townLabel').hidden=!travel();
    form.elements.town.disabled=!travel();
    form.elements.town.required=!!travel();
    $('focus').hidden=$('recapLabel').hidden=!tutoring;
    goalInput.required=tutoring;
    $('goalLabel').textContent=tutoring?'What would you like to focus on during this session?':'How can I help? (optional)';
    goalInput.placeholder=tutoring?'For example, factoring quadratics for Friday’s quiz.':'Share a question or a topic you’d like to discuss.';
    $('policy').textContent=(preview?'Preview only. Use sample details. ':'')+'For students under 18, a parent or guardian should make the request.';
    form.querySelector('.send').textContent=preview?'Preview request':'Send request';
    $('error').textContent='';
    show('details','summary');
    loadBookingChallenge();
  }
  let turnstileSiteKey=null,challengeWidget=null;
  function loadBookingChallenge(){
    if(!turnstileSiteKey||challengeWidget!==null)return;
    if(!window.turnstile){
      const challengeScript=document.createElement('script');
      challengeScript.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      challengeScript.onload=loadBookingChallenge;
      challengeScript.onerror=()=>{
        challengeScript.remove();
        $('error').textContent='The security check could not load. Please reload or contact me by email.';
      };
      document.head.append(challengeScript);
      return;
    }
    challengeWidget=window.turnstile.render($('bookingChallenge'),{
      sitekey:turnstileSiteKey,action:'tutoring_booking',theme:'auto',
      callback:()=>{$('error').textContent='';}
    });
  }
  function checklist(subject){
    if(!tutoring)return ['The course or exam you’re considering','Your goals, timeline and questions about scheduling'];
    if(/^SAT|^ACT/.test(subject))return ['A completed '+subject+' practice test','Questions you missed, guessed on or found slow','Your calculator and upcoming test date'];
    if(/Regents/.test(subject))return ['A past '+subject+' paper and your attempted answers','Your class reference sheet and permitted tools','Questions you’d like to revisit'];
    if(/physics/i.test(subject))return ['Your physics homework and class notes','A diagram or example from your teacher','Your formula sheet and calculator'];
    return ['Your '+subject+' homework and classwork','A worked example from class and any formula sheet','A question you tried, including your unfinished work'];
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    const goal=$('goal').value.trim(), contact=form.elements.contact.value.trim();
    if((tutoring&&!goal)||!contact||(travel()&&!form.elements.town.value.trim())){$('error').textContent='Please complete the requested details.';return}
    const subject=tutoring?$('course').value:$('topic').value;
    const focus=tutoring?[...document.querySelectorAll('#focus input:checked')].map(el=>el.value).join(', '):'';
    const place=meeting()+(travel()?' · '+form.elements.town.value.trim():'');
    const recap=tutoring&&$('recap').checked;
    const gradeNote=tutoring?'':grade.value;
    const callback=isCall()?'Call '+phone.value.trim():'';
    const notesForTutor=[gradeNote,callback,focus,goal,recap?'Session recap requested':''].filter(Boolean);
    const info=[selectedDates(),place,subject+' · '+minutes()+' min',tutoring?estimate():'Free consultation',...notesForTutor].join('\n');
    if(!preview||localDesk){
      const turnstileToken=turnstileSiteKey&&challengeWidget!==null?
        window.turnstile?.getResponse(challengeWidget):undefined;
      if(turnstileSiteKey&&!turnstileToken){
        $('error').textContent='Complete the security check before sending your request.';
        return;
      }
      busy=true;
      const controls=[...document.querySelectorAll('#book button,#details input,#details select,#details textarea')].filter(el=>!el.disabled);
      controls.forEach(el=>el.disabled=true);
      try{
        const data={kind:tutoring?'lesson':'consult',minutes:minutes(),weeks:weeks(),day,start,subject,contact,
          email:form.elements.email.value.trim(),place:meeting(),town:travel()?form.elements.town.value.trim():null,
          goal:[...notesForTutor,estimate()].join('\n'),turnstileToken};
        const response=localDesk?await fetch('/demo',{method:'POST',headers:{'X-Demo':'desk','Content-Type':'application/json'},body:JSON.stringify({action:'request',data})}):await fetch('/api/appointments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
        if(localDesk){
          const result=await response.json();
          if(!response.ok){$('error').textContent=result.error||'Please refresh and try again.';return}
          $('seeDesk').href='/dashboard?id='+result.id;
          $('seeDesk').hidden=false;
        }
        if(!response.ok){
          $('error').textContent=response.status===409?'A time is no longer free. Please reload and choose again.':response.status===422?'A matching request is already pending.':response.status===403&&turnstileSiteKey?'The security check needs to run again. Please retry.':'Please email me to check this request.';
          return;
        }
      }catch{$('error').textContent=localDesk?'Please reload the local preview.':'I couldn’t verify your request. Please contact me by email.';return}
      finally{
        if(challengeWidget!==null)window.turnstile?.reset(challengeWidget);
        controls.forEach(el=>el.disabled=false);busy=false;
      }
    }
    $('receipt').textContent=info;
    $('pack').replaceChildren();
    const items=checklist(subject);
    if(online())items.unshift(tutoring?'A PDF or photo of your questions to share on screen':'A device with a microphone for the call');
    for(const item of items){
      const li=document.createElement('li');li.textContent=item;$('pack').append(li);
    }
    $('resultTitle').textContent='Your request preview';
    $('resultNote').textContent=localDesk?'Added to the local demo dashboard. No real booking or email was created.':'Nothing was sent or reserved. Each date requires my approval.';
    if(!preview){
      $('resultTitle').textContent='Request received';
      $('resultNote').textContent='Each date is pending until I confirm by email.';
    }
    $('sampleEmail').hidden=!preview;
    $('sampleEmail').open=false;
    const receipt=requestEmails(series(day).map(date=>({
      day:date,start:Number(start.slice(0,2))*60+Number(start.slice(3)),subject,minutes:minutes(),
      contact,place:meeting(),email:form.elements.email.value.trim(),kind:tutoring?'lesson':'consult'
    })))[1];
    $('emailCopy').textContent='From '+receipt.from+'\nTo '+receipt.to+'\n\n'+receipt.title+'\n\n'+receipt.body;
    show('result','resultTitle');
  };
  render();
  fetch('/api/appointments',{cache:'no-store'}).then(r=>r.json()).then(data=>{
    if(!data.days)throw Error();
    localDesk=data.localDesk===true&&location.hostname==='127.0.0.1';
    if(localDesk){
      document.querySelector('.preview-note').textContent='Local preview · Use sample details. Requests appear only in the demo dashboard.';
      $('demoLink').hidden=false;
    }
    preview=previewPage||data.preview!==false;
    turnstileSiteKey=preview?null:data.turnstileSiteKey;
    document.querySelector('.preview-note').hidden=!preview;
    days=data.days;months=[...new Set(Object.keys(days).sort().map(k=>k.slice(0,7)))];loaded=true;render();
  }).catch(()=>{$('status').textContent='Calendar unavailable. Open the local preview server to see sample times.'});
}
