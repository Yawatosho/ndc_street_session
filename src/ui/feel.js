// Motion stays on the presentation layer. No animation gates input or advances play.
export const motion=()=>document.documentElement.dataset.motion!=='reduced' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;

export function pop(el,amount=1.06,duration=160){
  if(!el||!motion())return;
  el.animate([{scale:'.96'},{scale:String(amount),offset:.46},{scale:'1'}],
    {duration,easing:'ease-out'});
}

// Cancel compatibility clicks after a slide off a button, even on touch browsers
// which implicitly capture the pointer. Keep native keyboard activation.
export function bindPress(root){
  let press,cancelled;
  function clear(){
    press?.button.classList.remove('pressing');
    press=null;
  }
  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    clear();cancelled=null;
    const button=e.target.closest('button:enabled');
    if(!button||button.matches('[data-left],[data-right],.gear-tile,.gear-none,.cover-character'))return;
    press={button,id:e.pointerId};
    button.classList.add('pressing');
  },true);
  function inside(e){
    return press.button.contains(document.elementFromPoint(e.clientX,e.clientY));
  }
  document.addEventListener('pointermove',e=>{
    if(e.pointerId===press?.id)press.button.classList.toggle('pressing',inside(e));
  },true);
  document.addEventListener('pointerup',e=>{
    if(e.pointerId!==press?.id)return;
    if(!inside(e))cancelled=press.button;
    else pop(press.button,1.018,110);
    clear();
  },true);
  document.addEventListener('pointercancel',clear,true);
  window.addEventListener('blur',clear);
  root.addEventListener('click',e=>{
    if(e.detail&&cancelled?.contains(e.target)){
      e.preventDefault();e.stopImmediatePropagation();cancelled=null;
    }
  },true);
}

export function flyDigit(from,to){
  if(!motion())return;
  const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
  const scale=b.width/to.offsetWidth;
  const x=(a.left+a.width/2-b.left-b.width/2)/scale;
  const y=(a.top+a.height/2-b.top-b.height/2)/scale;
  to.animate([{translate:x+'px '+y+'px',scale:'.75'}, {translate:'0 0',scale:'1.06',offset:.8},{scale:'1'}],
    {duration:165,easing:'cubic-bezier(.2,.75,.3,1)'});
}

export function countResult(root,score){
  if(!motion())return;
  const figure=root.querySelector('.score-figure strong');
  const start=performance.now();
  let frame;
  // Keep the final, selectable value in the DOM and expose it to screen readers.
  function done(){
    cancelAnimationFrame(frame);
    delete figure.dataset.count;
    root.classList.remove('counting');
    root.removeEventListener('pointerdown',done,true);
    root.removeEventListener('keydown',done,true);
  }
  function tick(now){
    if(!figure.isConnected){done();return;}
    const t=Math.max(0,Math.min(1,(now-start-190)/570));
    figure.dataset.count=Math.round(score*(1-(1-t)**3)).toLocaleString('en-US');
    if(t>=1)done();
    else frame=requestAnimationFrame(tick);
  }
  root.classList.add('counting');
  root.addEventListener('pointerdown',done,true);
  root.addEventListener('keydown',done,true);
  tick(start);
}

// Draw a short bridge between the two selected cards in board coordinates.
export function joinPair(root){
  const [a,b]=root.querySelectorAll('[data-pair].selected');
  if(!a||!b||!motion())return;
  const board=a.parentElement,rect=board.getBoundingClientRect();
  const center=el=>{
    const r=el.getBoundingClientRect();
    return [100*(r.left+r.width/2-rect.left)/rect.width,100*(r.top+r.height/2-rect.top)/rect.height];
  };
  const [x,y]=center(a),[u,v]=center(b);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','pair-bridge');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<path pathLength="1" d="M'+x+' '+y+' L'+u+' '+v+'"/>';
  board.append(svg);
}
