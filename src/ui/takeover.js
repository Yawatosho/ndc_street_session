import {RULESET} from '../config/rules.js?v=0e12fb050401a4f0';

const rules=RULESET.takeover;
const art=new URL('../../assets/characters/takeover.webp',import.meta.url).href;

export function warmTakeoverArt(){
  const image=new Image();
  image.src=art;
  image.decode().catch(()=>{});
}

export function takeoverMeter(){
  return `<div class="take-meter"><span>TAKEOVER <b></b></span>
    <div class="take-sequence" role="meter" aria-label="TAKEOVERゲージ" aria-valuemin="0"><i></i></div>
    <output></output></div>`;
}

export function updateTakeoverMeter(root,session){
  const active=root.classList.contains('on-takeover');
  const max=active?rules.questions:rules.charge;
  const value=active?session.takeoverLeft:session.state==='cutin'?max:session.takeoverCharge;
  const meter=root.querySelector('.take-meter');
  const left=max-value;
  meter.dataset.charge=active?'live':left===0?'full':left<=2?'ready':left<=5?'near':left<=10?'half':'';
  const call=left===1?'NEXT HIT!':left===2?'2 MORE!':'TAKEOVER';
  meter.querySelector('span').firstChild.textContent=(active?'TAKEOVER':call)+' ';
  meter.querySelector('b').textContent=active?'×'+rules.multiplier:'';
  const sequence=meter.querySelector('.take-sequence');
  sequence.setAttribute('aria-label',active?'TAKEOVER 残り問題数':'TAKEOVERゲージ');
  sequence.setAttribute('aria-valuemax',max);
  sequence.setAttribute('aria-valuenow',value);
  sequence.style.setProperty('--steps',max);
  sequence.firstElementChild.style.transform=`scaleX(${value/max})`;
  meter.querySelector('output').textContent=`${value}/${max}`;
}

export function mountTakeoverCall(root){
  const panel=document.createElement('section');
  panel.className='take-call';
  panel.setAttribute('role','status');
  // Collapse each existing layer about the same point in stage coordinates.
  const stage=root.getBoundingClientRect();
  for(const layer of root.children){
    const bounds=layer.getBoundingClientRect();
    const center=(stage.top+stage.height/2-bounds.top)*root.offsetHeight/stage.height;
    layer.style.setProperty('--crt-origin',center+'px');
  }
  root.classList.add('crt-off');
  panel.innerHTML=`<div class="take-impact"><i class="take-ring"></i><i class="take-echo"></i>
    <img src="${art}" alt=""><div class="take-type"><strong>TAKEOVER</strong>
    <span>SCORE ×${rules.multiplier} <i>/</i> ${rules.questions} QUESTIONS</span></div></div>`;
  panel.style.setProperty('--cutin-ms',rules.cutinMs+'ms');
  root.append(panel);
  return panel;
}

export function concertStage(){
  const stars=Array.from({length:14},(_,i)=>{
    const x=(i%2?78:1)+(i*7%20), y=(i*31)%97;
    return `<i style="--x:${x}%;--y:${y}%;--delay:-${i*.23}s;--size:${13+(i%4)*7}px"></i>`;
  }).join('');
  const pads=Array.from({length:12},(_,i)=>
    `<i style="--height:${26+(i*29)%70}%;--offset:-${(i%5)*93}ms"></i>`).join('');
  return `<div class="concert-fx" aria-hidden="true"><div class="concert-beams"></div>
    <div class="concert-edge"></div><div class="concert-eq">${pads}</div><div class="concert-eq right">${pads}</div><div class="concert-stars">${stars}</div>
    <div class="concert-marquee">TAKEOVER<b>SCORE ×${rules.multiplier}</b></div></div>`;
}

export function showTakeoverGain(root,clock,gain,combo,pointer){
  const stage=root.querySelector('.session-stage');
  const question=root.querySelector('#question');
  const tag=document.createElement('div');
  tag.className='take-gain';
  tag.setAttribute('aria-hidden','true');
  tag.style.setProperty('--power',Math.min(1,combo/30));
  const points=`+${gain.toLocaleString('en-US')}`;
  tag.style.setProperty('--gain-chars',points.length);
  tag.innerHTML=`<b>${points}</b><span>×${combo} COMBO</span><i class="gain-ring"></i><i class="gain-trail"></i>`;
  stage.append(tag);

  const field=stage.getBoundingClientRect();
  const scale=field.width/stage.clientWidth;
  const margin=20;
  const width=tag.offsetWidth,height=tag.offsetHeight;
  let x,y;
  if(pointer){
    x=(pointer.clientX-field.left)/scale;
    y=(pointer.clientY-field.top)/scale-height*.55;
  }else{
    const answers=question.querySelector('.answer-controls');
    const answer=(answers.querySelector('[data-mark="right"]')??answers).getBoundingClientRect();
    x=(question.getBoundingClientRect().right-field.left)/scale;
    y=(answer.top+answer.height/2-field.top)/scale;
  }
  const maxLeft=stage.clientWidth-width-margin;
  const left=pointer&&x+margin>maxLeft?x-margin-width:x+margin;
  tag.style.left=`${Math.max(margin,Math.min(left,maxLeft))}px`;
  tag.style.top=`${Math.max(height/2+margin,Math.min(y,stage.clientHeight-height/2-margin))}px`;
  const cancel=clock.after(()=>tag.remove(),720);
  return ()=>{cancel();tag.remove();};
}
