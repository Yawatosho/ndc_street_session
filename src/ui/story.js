import {ASSETS,voiceAsset} from '../config/assets.js?v=0e12fb050401a4f0';
import {scenes} from '../config/story-lines.js?v=0e12fb050401a4f0';
import {stages,LENGTH,TARGET,rank,unlocked,loadProgress,saveKey} from '../game/story.js?v=0e12fb050401a4f0';

const asset=path=>new URL('../../assets/'+path,import.meta.url).href;
const actors={detective:'探偵さん',librarian:'司書さん'};
const regular={
  detective:{normal:'detective_regular_normal',surprise:'detective_regular_surprise'},
  librarian:{normal:'librarian_regular_normal',smile:'librarian_regular_smile'},
};
const streetDetective={normal:'normal',thinking:'thinking',happy:'correct',cool:'cool'};
const art=ASSETS.arcade;
const poses={
  detective:{...art.detective,happy:art.reactions.detective_correct,cool:art.takeover.detective.cool},
  librarian:{...art.librarian,cool:art.takeover.librarian.cool},
};
const outfitArt=[
  [asset('story/detective_street_cool.webp'),'story-actor detective speaking','ストリート衣装の探偵さん'],
  [poses.librarian.happy,'story-actor librarian speaking','ストリート衣装の司書さん'],
  [ASSETS.titleLogo,'outfit-logo','NDC STREET SESSION'],
];
const creditItems=[
  ['NDC DATA','日本図書館協会／','NDC新訂9版 Linked Data ／ CC BY／'],
  ['ART','ChatGPT'],
  ['SOUND','Suno'],
  ['VOICE','IrodoriTTS'],
  ['SCENARIO','ChatGPT'],
  ['PROGRAMMING','Codex'],
  ['TYPE','Barlow Condensed／','The Barlow Project Authors ／ SIL Open Font License 1.1'],
  ['PRODUCE','やわらか図書館学'],
  ['THANK YOU FOR PLAYING'],
];
const creditsDuration=55;
const btn=(action,text,major=false)=>`<button class="story-btn${major?' major':''}" data-story="${action}">${text}</button>`;
const label=i=>i===4?'FINAL STAGE':'STAGE '+String(i+1).padStart(2,'0');
const endingArt=asset('story/ending.webp');
const resultVoices={
  S:'librarian_pair_best',
  A:'librarian_result_high',
  B:'librarian_result_high',
  C:'librarian_result_mid',
  D:'librarian_stage_fail',
};

export function createStory({clock,root,storage,audio,setScreen,startGame,title,utilities}){
  const progress=loadProgress(storage);
  let index=0,line=0,scene=0,phase='',cleanup=()=>{},outfitReady,outfitMusicReady;
  let quickReplay=false;
  function refreshProgress(){
    const stored=loadProgress(storage);
    progress.seen ||= stored.seen;
    stored.best.forEach((score,i)=>{
      if(score!==null)progress.best[i]=Math.max(progress.best[i]??0,score);
    });
  }
  function save(){
    refreshProgress();
    try{storage.setItem(saveKey,JSON.stringify(progress));return true;}catch{return false;}
  }
  function dispose(){cleanup();cleanup=()=>{};phase='';}
  function page(name,phaseName,keepMusic=false){
    setScreen(name,keepMusic);phase=phaseName;root.dataset.day=index;
  }
  function bar(text){return `<header class="story-bar"><b>STORY MODE</b><span>${text}</span><nav>${utilities()}${btn('home','TITLE')}</nav></header>`;}
  function select(){
    page('story','select');audio.storyMusic('setting',.62);
    root.innerHTML=`${bar('STAGE SELECT')}<main class="story-lineup"><h1>STAGE SELECT</h1><div class="story-list">${stages.map((s,i)=>{
      const best=progress.best[i],locked=i>unlocked(progress);
      const result=locked?'LOCKED':best===null?'PLAY →':`<span class="stage-rank">${rank(best)}</span> ${best} / ${LENGTH}`;
      return `<button data-story="stage-${i}" ${locked?'disabled':''}><b>${label(i)}</b><strong>${s.name}</strong><span>${s.time}</span><em>${result}</em></button>`;
    }).join('')}</div>${btn('continue','CONTINUE →',true)} ${btn('opening','OPENING')}${progress.best[4]>=TARGET?btn('ending','ENDING'):''}
      ${progress.best.some(n=>n>=TARGET)?`<label class="quick-replay"><input type="checkbox" ${quickReplay?'checked':''}>クリア済みの会話をスキップ</label>`:''}</main>`;
  }
  function playStage(i){
    if(quickReplay&&progress.best[i]>=TARGET){
      index=i;phase='transition';startGame(index);
    }else demo(i+1);
  }
  function portrait(who,pose){
    if(scene===0)return asset('story/'+(regular[who][pose]||regular[who].normal)+'.webp');
    if(who==='detective')return asset('story/detective_street_'+(streetDetective[pose]||streetDetective.normal)+'.webp');
    return poses[who][pose]||poses[who].normal;
  }
  function demo(n,keepMusic=false){
    scene=n;line=0;if(n>0&&n<6)index=n-1;
    page('story-demo','demo',keepMusic);
    const ending=n===6,opening=n===0;
    audio.storyMusic(ending?'ending':opening||index===4?'setting':stages[index].track,ending?.8:.46,!ending);
    if(n===stages.length)audio.warmTakeover();
    else if(!opening&&!ending)audio.warmCues('round_ready','session_start');
    root.innerHTML=`<div class="story-scenery ${ending?'ending-art':''}" style="background-image:url('${ending?endingArt:art.background}')"></div>
      ${bar(ending?'ENDING':opening?'OPENING':label(index)+'　/　'+stages[index].time)}
      <main class="story-scene"${scene===0?' data-outfit="regular"':''}><h1>${ending?'ONE MORE SESSION':opening?'イベント開催！':stages[index].name}</h1>
      ${ending?'':Object.keys(actors).map(w=>`<img class="story-actor ${w}" data-who="${w}" src="${portrait(w,'normal')}" alt="${actors[w]}">`).join('')}
      <button class="story-line" data-story="advance" aria-description="次へ"><b></b><span aria-live="polite"></span><i aria-hidden="true">▸</i></button>
      <div class="story-transport">${btn('skip','SKIP »')}</div></main>`;
    paintLine();root.querySelector('.story-line').focus({preventScroll:true});
    if(opening){
      outfitMusicReady=audio.warmStoryMusic(stages[0].track);
      outfitReady=Promise.all(outfitArt.map(async ([src,className,alt])=>{
        const img=new Image();
        img.className=className;img.alt=alt;img.src=src;
        await img.decode();
        return img;
      })).catch(()=>null);
      for(const src of [asset('story/detective_street_normal.webp'),poses.librarian.normal]){
        const img=new Image();
        img.src=src;
      }
    }
  }
  function paintLine(){
    const l=scenes[scene][line],box=root.querySelector('.story-line');
    box.dataset.speaker=l.who;box.querySelector('b').textContent=actors[l.who];box.querySelector('span').textContent=l.text;
    for(const img of root.querySelectorAll('[data-who]')){
      const active=img.dataset.who===l.who;img.classList.toggle('speaking',active);
      if(active)img.src=portrait(l.who,l.pose);
    }
    audio.storyLine(l.voice);
  }
  function costume(){
    phase='transition';
    let cancelled=false;
    const timeout=clock.after(()=>demo(1),2500);
    cleanup=()=>{cancelled=true;timeout();};
    outfitReady.then(images=>{
      if(cancelled)return;
      if(!images){demo(1);return;}
      timeout();
      const fallback=clock.after(begin,1200);
      cleanup=()=>{cancelled=true;fallback();};
      outfitMusicReady.then(begin);
      function begin(){
        if(cancelled)return;
        page('story-demo','transition');
        const bgm=audio.bgm;
        function reveal(){
          cleanup();
          phase='costume';
          audio.event('gear_lock');
          root.innerHTML='<div class="story-scenery"></div><div class="outfit-reveal"></div>';
          root.querySelector('.outfit-reveal').append(...images);
          cleanup=clock.after(()=>demo(1,true),950);
        }
        function onPlaying(){
          if(bgm.currentSrc===audio.storySource&&!bgm.paused)reveal();
        }
        const wait=clock.after(()=>demo(1,true),4000);
        bgm.addEventListener('playing',onPlaying);
        cleanup=()=>{wait();bgm.removeEventListener('playing',onPlaying);};
        audio.storyMusic(stages[0].track,.7,true,{fadeIn:false});
        if(audio.settings.muted||!audio.settings.bgmVolume)reveal();
      }
    });
  }
  function complete({index,correctCount:score},{debug=false}={}){
    let saved=false;
    if(!debug){
      progress.best[index]=Math.max(progress.best[index]??0,score);
      saved=save();
    }
    return {index,score,debug,saved};
  }
  function result(completed){
    const {score,debug,saved}=completed;
    index=completed.index;
    const clear=score>=TARGET,grade=rank(score);
    page('story-result','result');audio.storyMusic('result');audio.event(score===10?'new_record':'session_end');
    audio.storyLine(voiceAsset(resultVoices[grade]));
    root.dataset.rank=grade;
    const detective=art.takeover.detective;
    const portrait=clear?(grade==='S'?detective.happy:detective.cool):poses.librarian.explain;
    root.innerHTML=`${bar(label(index)+'　/　'+stages[index].name)}<main class="story-report">
      <div class="story-sleeve${clear?' is-clear':''}"><div class="story-rank"><small>RANK</small><b>${grade}</b></div>
      <img src="${portrait}" alt="${clear?'探偵さん':'司書さん'}"></div>
      <section><span class="story-kicker">${stages[index].name}</span><h1>STAGE ${clear?'CLEAR':'FAILED'}</h1>
      <strong class="story-total">${score} <small>/ ${LENGTH} 正解</small></strong>
      <p>${score===10?'探偵さん「全問正解！　司書さん、見てた？」':clear?'探偵さん「やった！　一緒にクリアだね！」':'司書さん「惜しかったですね。次も一緒に考えましょう」'}</p>
      <div class="story-actions">${clear&&!debug?btn(index===4?'ending':'next',index===4?'ENDING →':'NEXT STAGE →',true):''}${debug?'':btn('retry','RETRY',!clear)}${btn('home','TITLE')}</div>
      ${debug?'<p>デバッグ結果は保存されません。</p>':saved?'':'<p>このブラウザでは進行を保存できません。</p>'}</section></main>`;
    root.querySelector('.story-actions button').focus({preventScroll:true});
  }
  function fadeInto(next,cls,ms){
    phase='transition';
    root.classList.add(cls);
    cleanup=clock.after(next,document.documentElement.dataset.motion==='reduced'?0:ms);
  }
  function enterEnding(){audio.fadeStoryMusic();fadeInto(()=>demo(6),'story-fade-out',540);}
  function credits(){
    phase='credits';audio.storyLine();
    root.querySelector('.story-scene').remove();
    root.insertAdjacentHTML('beforeend',`<div class="story-roll"><div>${creditItems.map(([name,...lines])=>`<section><h2>${name}</h2>${lines.length?`<p>${lines.join('<br>')}</p>`:''}</section>`).join('')}</div></div><div class="story-transport">${btn('finish','SKIP »')}</div>`);
    const roll=root.querySelector('.story-roll>div');
    const transport=root.querySelector('[data-story=finish]');
    const since=clock.time();
    let frame;
    function animate(){
      const elapsed=Math.max(0,clock.time()-since)/1000;
      const fraction=Math.min(1,elapsed/creditsDuration);
      if(fraction===1){
        phase='credits-complete';
        for(const section of roll.children)section.hidden=section!==roll.lastElementChild;
        roll.style.transform='';
        roll.parentElement.classList.add('is-complete');
        transport.dataset.story='advance';
        transport.textContent='▸';
        transport.setAttribute('aria-label','次へ');
        return;
      }
      if(document.documentElement.dataset.motion==='reduced'){
        const section=elapsed<1?-1:Math.min(creditItems.length-1,Math.floor(fraction*creditItems.length));
        for(const [i,el] of [...roll.children].entries())el.hidden=i!==section;
        roll.style.transform='translateY(30px)';
      }else{
        const start=roll.parentElement.clientHeight;
        const end=(start+roll.lastElementChild.offsetHeight)/2-roll.offsetHeight;
        roll.style.transform=`translateY(${start+(end-start)*fraction}px)`;
      }
      frame=requestAnimationFrame(animate);
    }
    transport.focus({preventScroll:true});
    animate();cleanup=()=>cancelAnimationFrame(frame);
  }
  function goodbye(){
    page('story-goodbye','goodbye',true);audio.storyLine();audio.fadeStoryMusic();
    root.innerHTML=`<main class="story-goodbye"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"><h1>See you next session!</h1></main>`;
    cleanup=clock.after(title,1700);
  }
  function act(action){
    if(action==='home'){title();return;}
    if(action==='open'){refreshProgress();if(progress.seen)select();else{progress.seen=true;save();demo(0);}return;}
    if(phase==='select'){
      quickReplay=Boolean(root.querySelector('.quick-replay input')?.checked);
      if(action==='opening'){index=0;demo(0);}
      else if(action==='continue')playStage(unlocked(progress));
      else if(action==='ending'&&progress.best[4]>=TARGET)enterEnding();
      else if(action.startsWith('stage-')){const i=Number(action.slice(6));if(stages[i]&&i<=unlocked(progress))playStage(i);}
    }else if(phase==='demo'&&(action==='advance'||action==='skip')){
      if(action==='advance'&&++line<scenes[scene].length){paintLine();return;}
      if(scene===0)costume();else if(scene===6){if(action==='skip')goodbye();else fadeInto(credits,'story-line-out',320);}
      else{phase='transition';startGame(index);}
    }else if(phase==='result'){
      if(action==='retry')playStage(index);
      if(action==='next'&&index<4&&progress.best[index]>=TARGET)playStage(index+1);
      if(action==='ending'&&progress.best[4]>=TARGET)enterEnding();
    }else if((phase==='credits'&&action==='finish')||(phase==='credits-complete'&&action==='advance'))goodbye();
  }
  return {act,complete,result,dispose,hasCleared:()=>progress.best[stages.length-1]>=TARGET};
}
