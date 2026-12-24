'use strict';
{
  const $=id=>document.getElementById(id);
  const nav=document.querySelector('nav'), menu=nav.querySelector('button');
  function toggle(open){
    nav.classList.toggle('is-open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open?'Close menu':'Open menu');
  }
  menu.onclick=()=>toggle(!nav.classList.contains('is-open'));
  document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){toggle(false);menu.focus()}});
  const lessons={
    physics:['When does the ball land?','A ball leaves the ground at an upward speed of 64 feet per second. Its height in feet depends on the time since launch.','h of t equals initial velocity times t minus 16 t squared','Change the launch speed, then slide through time. Why does the height equal zero twice?','High school physics'],
    algebra:['Which way does it open?','The vertex of this parabola sits at (1, −2). Watch what happens to the curve when you change the coefficient in front of the square.','y equals a times the square of x minus one, minus two','Try 1, then −1. Which feature stays in the same place? What happens at zero?','Algebra II'],
    calculus:['What does a derivative tell us?','A tangent line shows how steep a curve is at one point. For this function the slope is twice the x-coordinate.','f of x equals x squared, and its derivative equals two x','Move the point from left to right. Where does the slope change sign?','AP Calculus AB'],
    sat:['Can you undo a discount?','A jacket costs $56 after a 20% discount. If p is the original price in dollars, which price makes this equation true?','0.80 times p equals 56','Try it at your own pace or start a one-minute challenge. This is an original SAT-style question.','SAT Math']
  };
  const stage=$('exercise');
  let timer;
  const slider=(id,name,low,high,step,value)=>'<div class="row"><label for="'+id+'">'+name+'</label><output id="'+id+'Out"></output></div><input id="'+id+'" type="range" min="'+low+'" max="'+high+'" step="'+step+'" value="'+value+'">';
  const dot=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="7" fill="#ffae78"/>';
  const num=n=>String(+n.toFixed(3)).replace('-','−');
  function plot(svg,desc){
    $('chart').setAttribute('aria-label',desc);
    $('chart').innerHTML='<defs><pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#ffffff38"/></pattern></defs><rect width="400" height="230" fill="url(#grid)"/>'+svg;
    $('hint').textContent=desc;
  }
  function physics(){
    const v=+$('speed').value, t=+$('time').value;
    const h=v*t-16*t*t, end=v/16, peak=v*v/64;
    $('lessonText').textContent='A ball leaves the ground at an upward speed of '+v+' feet per second. Its height in feet depends on the time since launch.';
    $('speedOut').textContent=v+' ft/s';
    $('timeOut').textContent=num(t)+' s';
    const X=34+end*68, Y=202-peak*2.6;
    plot('<path d="M34 15V202H390" stroke="white" fill="none"/><path d="M34 202 Q'+(34+X)/2+' '+(2*Y-202)+' '+X+' 202" stroke="#72eeec" fill="none" stroke-width="3" stroke-dasharray="6 4"/><g fill="white" font-size="15"><text x="18" y="222">0</text><text x="'+(X-10)+'" y="222">'+end+' s</text><text x="'+(34+X)/2+'" y="'+(Y-13)+'" text-anchor="middle">'+peak+' ft</text></g>'+dot(34+t*68,202-2.6*h),
    t===0?'At launch the ball is at ground level. Find the other zero.':t===end?'It lands after '+end+' seconds. The first zero marks launch and the second marks landing.':t===end/2?'At the top, the ball is '+peak+' feet high. How long until it lands?':'The ball is '+(t<end/2?'rising':'falling')+' at a height of '+num(h)+' feet.');
  }
  function curves(calc){
    const z=+$('variable').value;
    $('variableOut').textContent=num(z);
    const x0=calc?200:175,y0=calc?175:100;
    let graph='<path d="M0 '+y0+'H400M'+x0+' 0V230" stroke="#acc4ce"/>';
    let line='';
    for(let i=0;i<=400;i++){
      const x=(i-x0)/25, y=calc?x*x:z*(x-1)**2-2;
      line+=(i?'L':'M')+i+' '+(y0-y*25);
    }
    graph+='<path d="'+line+'" stroke="#72eeec" stroke-width="3" fill="none"/>';
    if(calc){
      graph+='<path d="M0 '+(y0+25*(16*z+z*z))+' l400 '+(-800*z)+'" stroke="#ffae78" stroke-width="2"/>'+dot(200+25*z,175-25*z*z);
      plot(graph,'At ('+num(z)+', '+num(z*z)+'), the tangent slope is '+num(2*z)+'. '+(z===0?'The tangent is horizontal.':z<0?'The curve is decreasing.':'The curve is increasing.'));
    }else plot(graph+dot(200,150),z===0?'At a = 0 the graph is a horizontal line at y = −2.':('It opens '+(z<0?'downward':'upward')+' with the same vertex (1, −2). '+(Math.abs(z)>1?'It’s narrower than the a = 1 curve.':Math.abs(z)<1?'It’s wider than the a = 1 curve.':'')));
  }
  function sat(){
    stage.innerHTML='<div class="row"><h3>Original price</h3><button id="timer">Start 1:00</button></div><div class="answers"></div><p id="hint" aria-live="polite">Choose an answer to check your reasoning.</p><details><summary>Show the steps</summary><ol><li>The sale price is 100% − 20% = 80% of the original.</li><li>Divide both sides by 0.80 to get $70.</li><li>Check by taking $14 off $70.</li></ol></details>';
    for(const price of [44.80,67.20,70,76]){
      const b=document.createElement('button');b.textContent='$'+price.toFixed(2);
      b.onclick=()=>{
        clearInterval(timer);
        for(const item of stage.querySelectorAll('.answers button'))item.setAttribute('aria-pressed',String(item===b));
        $('hint').textContent=price===70?'Correct! 80% of $70 is $56.':price===67.2?'Adding 20% to the sale price uses the wrong base. Try dividing by 0.80.':'80% of that price is $'+(price*.8).toFixed(2)+'. Try again.';
        $('timer').textContent='Try again';
      };
      stage.querySelector('.answers').append(b);
    }
    $('timer').onclick=()=>{
      clearInterval(timer);const deadline=Date.now()+60000;
      for(const item of stage.querySelectorAll('.answers button'))item.setAttribute('aria-pressed','false');
      $('hint').textContent='What fraction of the original price did the customer pay?';
      $('timer').textContent='1:00';
      timer=setInterval(()=>{const t=Math.max(0,Math.ceil((deadline-Date.now())/1000));
        $('timer').textContent=t===60?'1:00':'0:'+String(t).padStart(2,'0');
        if(!t){clearInterval(timer);$('timer').textContent='Restart';$('hint').textContent='Time’s up. Keep going or check the steps.'}
      },250);
    };
  }
  function selectLesson(key){
    clearInterval(timer);
    for(const button of document.querySelectorAll('[data-demo]'))button.setAttribute('aria-pressed',String(button.dataset.demo===key));
    const [heading,info,alt,prompt,course]=lessons[key];
    $('lessonTitle').textContent=heading;$('lessonText').textContent=info;$('prompt').textContent=prompt;
    $('lessonLink').dataset.course=course;
    $('formula').src='images/formula-'+(Object.keys(lessons).indexOf(key)+1)+'.svg';
    $('formula').alt=alt;
    if(key==='sat'){sat();return}
    const controls=key==='physics'?slider('speed','Launch speed',16,64,8,64)+slider('time','Time in flight',0,4,.125,2):key==='algebra'?slider('variable','Coefficient a',-3,3,.25,1):slider('variable','Position x',-2.5,2.5,.25,1);
    stage.innerHTML='<svg id="chart" viewBox="0 0 400 230" role="img"></svg>'+controls+'<p id="hint" aria-live="polite"></p>';
    if(key==='physics'){
      $('speed').oninput=()=>{const part=$('time').value/$('time').max;$('time').max=$('speed').value/16;$('time').value=part*$('time').max;physics()};
      $('time').oninput=physics;physics();
    }else{ $('variable').oninput=()=>curves(key==='calculus');curves(key==='calculus') }
  }
  for(const button of document.querySelectorAll('[data-demo]'))button.onclick=()=>selectLesson(button.dataset.demo);
  selectLesson('physics');
}
