import {RULESET, levelName} from '../config/rules.js?v=0e12fb050401a4f0';
import {LENGTH, TARGET, StorySession} from '../game/story.js?v=0e12fb050401a4f0';
import {motion} from './feel.js?v=0e12fb050401a4f0';

function animate(node,frames,duration,delay=0){
  if(motion())node.animate(frames,{duration,delay,easing:'ease-out'});
}

function storyHud(root,session){
  const counter=root.querySelector('#story-count');
  const markers=root.querySelectorAll('.story-markers i');
  const seal=root.querySelector('.story-seal');
  return {update(outcome){
    counter.textContent='QUESTION '+String(session.questionNumber).padStart(2,'0')+' / '+LENGTH;
    markers.forEach((marker,i)=>{
      const answer=session.answers[i];
      marker.textContent=answer===undefined?'':answer?'○':'';
      marker.className=answer===undefined?(i===session.questionNumber-1?'current':''):answer?'right':'miss';
      marker.setAttribute('aria-label',answer===undefined?'未回答':answer?'正解':'不正解');
      if(outcome&&answer&&i===session.answers.length-1){
        animate(marker,[{scale:'1.5',rotate:'-12deg',opacity:.25},{scale:'.9'},{scale:'1'}],200);
      }
    });
    const chance=session.questionNumber===LENGTH&&session.correctCount===LENGTH-1&&!outcome;
    const text=chance?'PERFECT CHANCE!':session.correctCount===LENGTH?'PERFECT!':session.correctCount>=TARGET?'CLEAR!':'';
    if(text!==seal.textContent){
      seal.textContent=text;
      animate(seal,[{scale:'1.32',opacity:0},{scale:'.94'},{scale:'1'}],230);
    }
  }};
}

export function mountSessionHud(root, session, refreshPortrait, best=0) {
  if(session instanceof StorySession)return storyHud(root,session);
  const get=selector=>root.querySelector(selector);
  const deck=get('.session-deck'),score=get('#score'),combo=get('#combo'),progress=get('.progress');
  const scoreLabel=get('.score-panel>span'),level=get('#level'),name=get('#level-name');
  const time=get('#time'),track=get('.time-track'),bar=track.querySelector('i');
  const panel=get('.time-panel'),navigator=get('#navigator');
  const fmt=new Intl.NumberFormat('en-US');
  let previous, lowShown=false,frame,question=0,beat=0;

  function updateTime(force=false){
    const seconds=session.remainingMs/1000;
    const value=seconds.toFixed(1),low=seconds<=10;
    if(!force&&previous===value&&low===lowShown)return;
    previous=value;
    time.textContent=value;
    bar.style.width=session.remainingMs/RULESET.maxTimeMs*100+'%';
    track.setAttribute('aria-valuenow',value);
    panel.classList.toggle('danger',low);
    panel.style.setProperty('--heat',Math.max(0,Math.min(100,(20-seconds)*10))+'%');
    panel.classList.toggle('urgent',seconds<=5);
    const tick=Math.ceil(seconds);
    if(tick!==beat&&tick>0&&tick<=5&&session.state==='answering'){
      animate(panel,[{boxShadow:'inset 0 0 0 '+(tick===1?'.36em':'.19em')+' #fff9dd'},{boxShadow:'inset 0 0 0 0 transparent'}],tick===1?580:330);
    }
    beat=tick;
    if(low&&!lowShown)navigator.textContent='残り10秒以下！ あわてず、次の一問へ。';
    lowShown=low;
    refreshPortrait();
  }

  function timeChange(delta){
    if(!delta||!motion())return;
    track.querySelectorAll('.grant-strip,.loss-strip').forEach(el=>el.remove());
    const end=session.remainingMs;
    if(delta>0&&end>0){
      animate(bar,[{scale:Math.max(0,1-delta/end)+' 1'},{scale:'1'}],135);
    }
    const strip=document.createElement('i');
    strip.className=delta>0?'grant-strip':'loss-strip';
    strip.style.left=Math.min(end,end-delta)/RULESET.maxTimeMs*100+'%';
    strip.style.width=Math.abs(delta)/RULESET.maxTimeMs*100+'%';
    track.append(strip);
    const anim=strip.animate([{scale:delta>0?'0 1':'1',opacity:1},{scale:'1',opacity:1,offset:.32},{opacity:0}],{duration:delta>0?420:650});
    anim.onfinish=()=>strip.remove();
  }

  function updateScore(outcome){
    cancelAnimationFrame(frame);
    const total=session.score;
    score.style.setProperty('--digits',Math.max(5,fmt.format(total).length));
    score.parentElement.classList.toggle('high-score',total>=10000);
    function paint(n){
      const value=fmt.format(n);
      score.textContent=value;
      score.dataset.leading='0'.repeat(Math.max(0,5-value.length));
    }
    if(!outcome?.gain||!motion()){paint(total);return;}
    const start=performance.now(),duration=outcome.takeoverStart?180:220;
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/duration));
      paint(total-Math.round(outcome.gain*(1-t)**3));
      if(t<1&&score.isConnected)frame=requestAnimationFrame(step);
    }
    step(start);
  }

  function update(outcome,debug=false){
    const fresh=question!==session.questionNumber;
    question=session.questionNumber;
    // The first run establishes the baseline. Only celebrate crossing an existing best.
    const record=outcome?.correct&&!debug&&best>0&&session.score>best&&session.score-outcome.gain<=best;
    if(fresh||outcome){
      deck.dataset.hit=outcome?.takeoverStart?'charge':record?'best':outcome?.milestone?'combo':outcome?.levelUp?'level':outcome?.correct?'score':'';
      scoreLabel.textContent=record?'NEW BEST!':'SCORE';
      scoreLabel.classList.toggle('best-hit',record);
    }
    updateScore(outcome);
    root.dataset.streak=[50,30,20,10,5].find(n=>session.combo>=n)??0;
    if(outcome&&!session.combo&&Number(combo.textContent)>0&&motion()){
      const lost=combo.cloneNode(true);
      lost.removeAttribute('id');
      lost.className='lost-combo';
      lost.setAttribute('aria-hidden','true');
      combo.after(lost);
      const fall=lost.animate([{translate:'0 0'},{translate:'0 70%',rotate:'12deg',opacity:0}],{duration:205,easing:'ease-in'});
      fall.onfinish=()=>lost.remove();
      animate(combo,[{opacity:0},{opacity:1}],180);
    }
    combo.textContent=String(session.combo).padStart(2,'0');
    combo.style.setProperty('--digits',String(session.combo).length+1);
    get('#correct-count').textContent=session.correctCount+' CORRECT';
    const previousLevel=level.firstChild.textContent;
    level.textContent='LEVEL '+String(session.level).padStart(2,'0');
    name.textContent=levelName(session.level);
    const count=session.correctCount%RULESET.correctPerLevel;
    progress.querySelectorAll('i').forEach((mark,i)=>{
      mark.classList.toggle('filled',i<count);
      if(outcome?.levelUp){
        const bright=deck.dataset.hit==='level';
        animate(mark,[{background:'#bfd921'},{background:bright?'#fff':'#e2ff4b',offset:.2+i*.11},{background:'#cec8b8'}],bright?370:230);
      }else if(outcome?.correct&&i===count-1){
        animate(mark,[{scale:'1 1.55',background:'#edff64'},{scale:'1'}],210);
      }
    });
    if(outcome?.levelUp&&motion()){
      const current=document.createElement('span');
      current.textContent=level.textContent;
      level.replaceChildren(current);
      const old=document.createElement('span');
      old.className='old-level';
      old.textContent=previousLevel;
      old.setAttribute('aria-hidden','true');
      level.append(old);
      const delay=deck.dataset.hit==='level'?160:60;
      const timing={duration:155,delay,fill:'backwards',easing:'ease-out'};
      current.animate([{translate:'0 150%'},{translate:'0 0'}],timing);
      const flip=old.animate([{translate:'0 0'},{translate:'0 -105%'}],timing);
      flip.onfinish=()=>old.remove();
      animate(name,[{translate:'-10% 0',opacity:.3},{translate:'0 0',opacity:1}],190,delay);
    }
    progress.setAttribute('aria-label','次のレベルまで '+count+'/'+RULESET.correctPerLevel+' 正解');
    updateTime(true);
    if(fresh)timeChange(session.grantedAddMs);
    else if(outcome)timeChange(outcome.bonusTimeMs-outcome.penalty);
  }
  return {update,updateTime,dispose:()=>cancelAnimationFrame(frame)};
}
