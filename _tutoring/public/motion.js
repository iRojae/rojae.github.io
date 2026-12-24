'use strict';
{
  const nav=document.querySelector('nav'), menu=nav.querySelector('button');
  function toggle(open){
    nav.classList.toggle('is-open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open?'Close menu':'Open menu');
  }
  menu.onclick=()=>toggle(!nav.classList.contains('is-open'));
  document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){toggle(false);menu.focus()}});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(!reduced.matches&&'IntersectionObserver' in window){
    const io=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        io.unobserve(entry.target);
        if(entry.boundingClientRect.top>innerHeight*.6)entry.target.classList.add('arrived');
      }
    },{threshold:.04});
    document.querySelectorAll('main section>.section-title,.lesson,.closing h2').forEach(item=>io.observe(item));
  }
  for(const item of document.querySelectorAll('details')){
    item.addEventListener('toggle',()=>{
      if(!item.open||reduced.matches)return;
      item.querySelector('p')?.animate([{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],{duration:270,easing:'ease-out'});
    });
  }
}
