import {bindPress,pop,flyDigit,joinPair,countResult} from './feel.js?v=0e12fb050401a4f0';
import {mountSessionHud} from './session-hud.js?v=0e12fb050401a4f0';
import {createStory} from './story.js?v=0e12fb050401a4f0';
import {StorySession,StoryGenerator,stages,LENGTH,TARGET,loadProgress} from '../game/story.js?v=0e12fb050401a4f0';
import {warmTakeoverArt,takeoverMeter,updateTakeoverMeter,mountTakeoverCall,concertStage,showTakeoverGain} from './takeover.js?v=0e12fb050401a4f0';
import {bindAnswerDrag} from './answer-drag.js?v=0e12fb050401a4f0';
import {fullscreenButton,toggleFullscreen} from './viewport.js?v=0e12fb050401a4f0';
import {RULESET,feedbackDuration} from '../config/rules.js?v=0e12fb050401a4f0';
import {ASSETS} from '../config/assets.js?v=0e12fb050401a4f0';
import {createCatalog} from '../data/model.js?v=0e12fb050401a4f0';
import {QuestionGenerator,seededRandom} from '../questions/generator.js?v=0e12fb050401a4f0';
import {Session} from '../game/session.js?v=0e12fb050401a4f0';
import {readRecords,saveResult,PREVIOUS_RULESET_VERSIONS} from '../storage/records.js?v=0e12fb050401a4f0';
import {TRACKS,trackById,arcadeTracks,endingTrack,takeoverTrack} from '../config/music.js?v=0e12fb050401a4f0';
import {gearItem,readLoadout,saveLoadout} from '../config/gear.js?v=0e12fb050401a4f0';
import {mountGearSelect} from './gear-select.js?v=0e12fb050401a4f0';
import {mountMusicSelect,vinylDisc} from './music-select.js?v=0e12fb050401a4f0';
import {AudioDirector} from '../effects/audio.js?v=0e12fb050401a4f0';
import {carryRecord,mountRoundCall} from './round-call.js?v=0e12fb050401a4f0';
import {debug} from './dev-tools.js?v=0e12fb050401a4f0';
import {createSceneClock} from './scene-clock.js?v=0e12fb050401a4f0';

const root=document.querySelector('#app');
const storage={getItem:k=>{try{return localStorage.getItem(k);}catch{return null;}},setItem:(k,v)=>localStorage.setItem(k,v)};
bindPress(root);
function pulse(pattern){
  if(settings.haptics&&navigator.vibrate&&!document.hidden)navigator.vibrate(pattern);
}
let loadout=readLoadout(storage);
let loadoutSaved=true;
let settings={haptics:false,muted:false,bgmVolume:.28,seVolume:.55,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};
try{const saved=JSON.parse(storage.getItem('ndc:settings'));if(saved&&typeof saved==='object')settings={...settings,...saved};}catch{}
settings.bgmVolume=Math.max(0,Math.min(1,Number(settings.bgmVolume)||0));settings.seVolume=Math.max(0,Math.min(1,Number(settings.seVolume)||0));
const clearedSave=()=>loadProgress(storage).best[stages.length-1]>=TARGET;
settings.track=arcadeTracks(clearedSave()).find(t=>t.id===settings.track)?.id??TRACKS[0].id;
const audio=new AudioDirector(settings);
const selectionVoices=new Set();
let updateMusicSelect, disposeCall, disposeTakeoverGain;
let debugRun=false,debugPanel=null;
let debugStoryStage=stages.length-1;
let debugFreezeMs=RULESET.takeover.freezeMs;
let catalog,metadata,records=readRecords(storage),session,generator,screen='title',cancelTransition,run=0,selection=[],order=[],connections={},activeLeft=null,activeRight=null,lastResult,resizeObserver,cancelDrag,hud;
const fmt=n=>Math.floor(n).toLocaleString('en-US');
const pad=n=>String(n).padStart(2,'0');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const soundButton=()=>`<button class="sound-button" data-action="sound" aria-label="${settings.muted?'サウンドをオン':'サウンドをオフ'}" aria-pressed="${!settings.muted}"><span aria-hidden="true">${settings.muted?'×':'♫'}</span><b>SOUND ${settings.muted?'OFF':'ON'}</b></button>`;
const header=()=>`<header class="topbar"><div class="brand-line"><span class="brand-mark">N/</span><span>NDC STREET SESSION</span><em>THE CLASSIFICATION QUIZ GAME</em></div><div class="screen-utilities">${soundButton()}${fullscreenButton()}</div></header>`;
const backdrop=()=>`<div class="world" aria-hidden="true" style="background-image:url('${ASSETS.background}')"></div><div class="slash slash-lime" aria-hidden="true"></div><div class="slash slash-orange" aria-hidden="true"></div>`;
const unlockedMusic=()=>story.hasCleared()||clearedSave();
function musicPicker(){
  const tracks=unlockedMusic()?[...TRACKS,takeoverTrack,endingTrack]:TRACKS;
  const records=tracks.map(track=>`
    <button type="button" class="vinyl-choice" aria-label="${escape(track.title)}${track===takeoverTrack?'（試聴専用）':''}" data-record-id="${track.id}" aria-pressed="${track.id===settings.track}" style="--label-color:${track.color}">
      ${vinylDisc(track)}
      <span class="vinyl-title">${escape(track.shortTitle??track.title)}</span>
    </button>`).join('');
  return `<div class="record-picker" style="--record-count:${tracks.length}" role="group" aria-label="BGMの選曲">
    <div class="record-crate">${records}</div>
    <div class="record-strip"><strong>BGM</strong><span data-record-title aria-live="polite"></span>
      <button type="button" data-record-transport></button></div></div>`;
}
function refreshPreview(){
  updateMusicSelect?.(settings.track,settings.muted,Boolean(audio.previewing));
  const picker=root.querySelector('.record-picker');
  if(!picker)return;
  const track=picker.dataset.flash?takeoverTrack:trackById(settings.track);
  const spinning=Boolean(audio.previewing);
  for(const record of picker.querySelectorAll('[data-record-id]')){
    const selected=record.dataset.recordId===track.id;
    record.setAttribute('aria-pressed',String(selected));
    record.classList.toggle('is-spinning',selected&&spinning);
  }
  picker.querySelector('.record-strip strong').textContent=track===takeoverTrack?'試聴専用':'BGM';
  picker.style.setProperty('--active-label',track.color);
  picker.querySelector('[data-record-title]').textContent=track.title;
  const button=picker.querySelector('[data-record-transport]');
  button.textContent=settings.muted?'ミュート':spinning?'■ 停止':'▶ 再生';
  button.disabled=settings.muted;
}
async function previewTrack(id){
  audio.event(id && id!==settings.track ? 'record_flip' : 'transport');
  const picker=root.querySelector('.record-picker');
  const flash=picker?.dataset.flash;
  if(id==='takeover'&&picker){
    audio.stopPreview();
    picker.dataset.flash='true';
  }else if(id&&(flash||id!==settings.track)){
    if(picker)delete picker.dataset.flash;
    audio.stopPreview();
    settings.track=trackById(id).id;
    persistSettings();
  }else if(!id&&audio.previewing){
    audio.stopPreview();
    refreshPreview();
    return;
  }
  const playing=audio.playPreview(picker?.dataset.flash?takeoverTrack.url:undefined);
  refreshPreview();
  await playing;
  refreshPreview();
}
function bindMusic(container){
  const picker=container.querySelector('.record-picker');
  refreshPreview();
  picker.addEventListener('click',event=>{
    const record=event.target.closest('[data-record-id]');
    const transport=event.target.closest('[data-record-transport]');
    if(record||transport)previewTrack(record?.dataset.recordId);
  });
}
let frameId;
const clock=createSceneClock();
const story=createStory({clock,root,storage,audio,setScreen,startGame:callStoryRound,title,utilities:()=>soundButton()+fullscreenButton()});
const inStoryGame=()=>screen==='game'&&session instanceof StorySession;
const setupScreens=['title','gear','music','intro','game'];
function clearTakeoverGain(){
  disposeTakeoverGain?.();
  disposeTakeoverGain=undefined;
}
function setScreen(name,keepStoryMusic=false){
  cancelAnimationFrame(frameId);
  frameId=undefined;
  hud?.dispose?.();
  hud=undefined;
  clearTakeoverGain();
  cancelDrag?.();cancelDrag=undefined;
  story.dispose();
  delete root.dataset.streak;
  delete root.dataset.verdict;
  delete root.dataset.comboHit;
  delete root.dataset.day;delete root.dataset.rank;
  if(audio.takeoverPhase||(audio.storySource&&!keepStoryMusic))audio.stop();
  const from=setupScreens.indexOf(screen),to=setupScreens.indexOf(name);
  root.dataset.entry=from>=0&&to>=0&&from!==to?(to>from?'forward':'back'):'';
  disposeCall?.();disposeCall=undefined;
  cancelTransition?.();
  cancelTransition=undefined;
  resizeObserver?.disconnect();
  resizeObserver=undefined;
  updateMusicSelect=undefined;
  audio.clear();
  audio.stopPreview();
  audio.setSelectionOpen(name==='gear'||name==='music');
  audio.setResultOpen(name==='result');
  screen=name;
  root.className=`screen screen-${name}`;
  root.scrollLeft=0;
  root.scrollTop=0;
  window.scrollTo(0,0);
  document.documentElement.dataset.motion=settings.reducedMotion?'reduced':'full';
}

function title(){
  setScreen('title');audio.stop();records=readRecords(storage);
  root.innerHTML=`<main class="cover-stage">
    <div class="cover-artwork" aria-hidden="true">
      <img class="cover-art" src="${ASSETS.keyvisual}" alt="" fetchpriority="high">
      <img class="cover-art cover-art-normal" src="${ASSETS.keyvisualNormal}" alt="">
    </div>
    <div class="cover-menu">
      <h1 class="cover-wordmark"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"></h1>
      <button class="cover-mode cover-story" data-story="open"><strong>STORY MODE</strong><span aria-hidden="true">→</span></button>
      <button class="cover-mode cover-start" data-action="start" aria-label="ARCADEを開始"><strong>ARCADE</strong><span aria-hidden="true">→</span></button>
    </div>
    <button type="button" class="cover-character cover-librarian" aria-label="司書さんの衣装を切り替える" aria-pressed="false"></button>
    <button type="button" class="cover-character cover-detective" aria-label="探偵さんの衣装を切り替える" aria-pressed="false"></button>
  </main>
  <footer class="cover-rail">
    <nav class="cover-links" aria-label="メニュー">
      <button data-action="records">${arcadeIcon('record')}記録</button>
      <button data-action="rules">${arcadeIcon('librarian')}遊び方</button>
      <button data-action="options"><svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 7h6m5 0h5M3 15h10m5 0h1"/><circle cx="11" cy="7" r="2.5"/><circle cx="15" cy="15" r="2.5"/></svg>設定</button>
    </nav>
    <p class="cover-maker">作成：やわらか図書館学 <a href="https://yawatosho.github.io/">YAWATOSHO GAMES</a></p>
    <div class="cover-utilities">
      ${records.bestScore>0?`<span class="cover-best">HI-SCORE <b>${fmt(records.bestScore)}</b></span>`:''}
      <button class="cover-credit" data-action="credits" aria-label="NDC新訂9版のデータとクレジット">NDC 新訂9版</button>
      ${soundButton()}${fullscreenButton()}
    </div>
  </footer>`;
  const stage=root.querySelector('.cover-stage');
  const characters=stage.querySelectorAll('.cover-character');
  const normalReady=stage.querySelector('.cover-art-normal').decode().then(()=>true,()=>false);
  for(const character of characters)character.addEventListener('click',async ()=>{
    if(!await normalReady||!stage.isConnected)return;
    audio.event('record_flip');
    const normal=stage.classList.toggle('show-normal-outfit');
    for(const button of characters)button.setAttribute('aria-pressed',String(normal));
  });
}
const arcadeIcons={
  detective:'<circle cx="9" cy="9" r="6"/><path d="m14 14 6 6"/>',
  librarian:'<path d="M2 5q5-2 9 1 4-3 9-1v13q-5-2-9 1-4-3-9-1Z M11 6v13"/>',
  record:'<circle cx="11" cy="11" r="9"/><circle cx="11" cy="11" r="2"/><path d="M5 11a6 6 0 0 1 6-6"/>',
};
const arcadeIcon=name=>`<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${arcadeIcons[name]}</svg>`;

const questionPoses=['thinking','normal','focus'];
let detectivePose=ASSETS.arcade.detective.normal;
const portraits=new Map();
function preparePortrait(url){
  if(!portraits.has(url)){
    const image=new Image();
    image.src=url;
    portraits.set(url,image.decode().then(()=>image,()=>{
      portraits.delete(url);
      return null;
    }));
  }
  return portraits.get(url);
}
async function showPortrait(role,url){
  const current=root.querySelector('.performer .'+role);
  const layer=current.parentElement;
  layer.dataset.pose=url;
  if(current.src===url)return;
  const image=await preparePortrait(url);
  if(!image||!layer.isConnected||layer.dataset.pose!==url)return;
  image.alt=current.alt;
  image.className=role;
  layer.replaceChildren(image);
}
function refreshDetectivePortrait(){
  if(screen!=='game'||!session)return;
  const url=session.state==='answering'&&session.remainingMs<10000&&!root.classList.contains('on-takeover')?ASSETS.arcade.reactions.detective_hurry:detectivePose;
  const image=root.querySelector('.performer .detective');
  if(image&&image.parentElement.dataset.pose!==url)showPortrait('detective',url);
}
function showDetectivePortrait(url){
  detectivePose=url;
  refreshDetectivePortrait();
}
async function selectionVoice(name){
  if(selectionVoices.has(name))return;
  selectionVoices.add(name);
  const scene=audio.scene;
  await audio.warmCues(name);
  if(audio.scene===scene)audio.event(name);
}
function selectGear(draft=loadout,cue='menu_open'){
  if(screen!=='gear'&&screen!=='music')selectionVoices.clear();
  setScreen('gear');
  audio.event(cue);
  mountGearSelect(root,{
    loadout:draft,utilities:soundButton()+fullscreenButton(),
    selectSound:(slot,item,button)=>{
      audio.event(!item?'input_off':slot==='boost'?'boost_select':'gear_select');
      pulse(item?12:6);pop(button,1.055);
    },
    onNext:selectMusic,
  });
  selectionVoice('gear_select_intro');
}

function retrySession(){
  setScreen('intro');
  session=null;
  audio.start();
  disposeCall=mountRoundCall(root,{clock,track:trackById(settings.track),soundButton:soundButton(),
    quick:true,onCue:name=>audio.event(name),onComplete:()=>start()});
}
function selectMusic(draft){
  const gearRecord=root.querySelector('.gear-vinyl')?.getBoundingClientRect();
  setScreen('music');
  audio.event('gear_lock');
  updateMusicSelect=mountMusicSelect(root,{
    tracks:arcadeTracks(unlockedMusic()),
    utilities:soundButton()+fullscreenButton(),
    onSelect:previewTrack,
    onBack:()=>selectGear(draft,'menu_back'),
    onLaunch:()=>{
      loadout=draft;loadoutSaved=saveLoadout(storage,loadout);
      const recordRect=root.querySelector('.music-disc[data-position="0"] .vinyl-disc').getBoundingClientRect();
      audio.start();
      setScreen('intro');
      session=null;
      const art=ASSETS.arcade;
      for(const url of [...Object.values(art.detective),art.librarian.normal,art.librarian.happy,...Object.values(art.reactions)])preparePortrait(url);
      disposeCall=mountRoundCall(root,{clock,
        track:trackById(settings.track),recordRect,soundButton:soundButton(),
        onCue:name=>audio.event(name),onComplete:()=>start(),
      });
    },
  });
  refreshPreview();
  carryRecord(gearRecord,root.querySelector('.music-disc[data-position="0"] .vinyl-disc'));
  selectionVoice('music_select_intro');
  audio.warmCues('round_ready','session_start');
}

function equippedRail(){
  return Object.entries(loadout).map(([slot,id])=>{
    const item=gearItem(slot,id);
    return item?`<img data-worn="${slot}" src="${item.image}" alt="${item.name}" title="${item.name}：${item.detail}">`:'';
  }).join('');
}
function arcadeStage(storyIndex){
  const art=ASSETS.arcade;
  return `<div class="venue" aria-hidden="true" style="background-image:url('${art.background}')"></div>
    ${storyIndex!==undefined?storyDeck(storyIndex):`<header class="session-deck">
      <div class="session-logo"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"></div>
      <div class="level-strip"><b id="level">LEVEL 01</b><div class="level-status"><span id="level-name">WARM UP</span>
        <div class="progress" aria-label="次のレベルまでの進捗">${'<i></i>'.repeat(5)}</div></div></div>
      <div class="hud">
        <div class="score-panel"><span>SCORE</span><b id="score">0</b></div>
        <div class="combo-panel"><span>COMBO</span><b id="combo">00</b></div>
        <div class="time-panel"><span>TIME <small id="time-add"></small></span><b id="time">30.0</b>
          <div class="time-track" role="progressbar" aria-label="残り時間" aria-valuemin="0" aria-valuemax="45" aria-valuenow="30"><i></i></div></div>
      </div>
    </header>`}
    <main class="session-stage" aria-label="${storyIndex===undefined?'ARCADE':'STORY MODE'}">
      ${concertStage()}
      <div class="performer player"><img class="detective" src="${art.detective.normal}" alt="探偵さん"></div>
      <div class="performer guide"><img class="librarian" src="${art.librarian.normal}" alt="司書さん"></div>
      <div class="performer-tag player-tag">${arcadeIcon('detective')}探偵さん <small>PLAYER</small></div>
      <aside class="guide-cue"><div class="performer-tag">${arcadeIcon('librarian')}司書さん <small>NAVI</small></div><p id="navigator"></p></aside>
      <section id="question" class="question-area" aria-label="クイズ"></section>
    </main>
    <footer class="session-rail">${storyIndex!==undefined?`<b>STORY MODE</b><span>クリア条件　${TARGET} / ${LENGTH} 正解</span><button class="story-btn" data-story="home">TITLE</button>`:`<b>${arcadeIcon('record')} ARCADE</b><span class="session-best">HI-SCORE <strong>${fmt(records.bestScore)}</strong></span>
      <span id="correct-count">0 CORRECT</span>${takeoverMeter()}<span class="rail-gear">${equippedRail()}</span><span class="edition-note">NDC 新訂9版</span>`}${soundButton()}${fullscreenButton()}</footer>`;
}
function storyDeck(index){
  return `<header class="session-deck story-deck"><div class="session-logo"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"></div>
    <div class="story-stage-label"><small>STAGE 0${index+1}　/　${stages[index].time}</small><b>${stages[index].name}</b></div>
    <div class="story-counter"><span id="story-count"></span><strong class="story-seal" role="status"></strong><div class="story-markers">${'<i></i>'.repeat(LENGTH)}</div></div></header>`;
}
async function callStoryRound(index){
  const stage=stages[index];
  if(index===stages.length-1){
    const dialogue=root.querySelector('.story-scene,.story-lineup,.story-report');
    const blackoutReady=audio.warmTakeover();
    warmTakeoverArt();
    if(blackoutReady&&!settings.muted&&settings.seVolume){
      await Promise.race([blackoutReady,new Promise(resolve=>setTimeout(resolve,1500))]);
    }
    if(dialogue?.isConnected)startTakeover(index);
    return;
  }
  setScreen('intro',true);
  session=null;
  audio.storyMusic(stage.track);
  audio.warmCues('correct','incorrect');
  disposeCall=mountRoundCall(root,{clock,
    track:trackById(stage.track),mode:'STORY MODE　/　'+stage.name,round:pad(index+1),soundButton:soundButton(),
    onCue:name=>audio.event(name),onComplete:()=>startStory(index),
  });
}
function startStory(index,debugCorrectCount){
  setScreen('game',true);debugRun=debugCorrectCount!==undefined;run++;audio.unlock();
  session=new StorySession(index);generator=new StoryGenerator(catalog,stages[index]);
  root.dataset.day=index;root.classList.add('story-play');root.innerHTML=arcadeStage(index);
  hud=mountSessionHud(root,session,refreshDetectivePortrait);
  if(debugRun){
    session.answers=Array.from({length:LENGTH-1},(_,i)=>i<debugCorrectCount);
    session.correctCount=debugCorrectCount;
    generator.serial=session.answers.length;
    audio.storyMusic(stages[index].track);
    if(session.final){
      session.endCutin();
      audio.beginTakeover();
      root.classList.add('on-takeover');
    }
    nextQuestion();
  }else if(!session.final)nextQuestion();
}
async function start(forcedType,level=1){
  debugRun=false;
  const called=screen==='intro'&&root.querySelector('.round-poster')?.dataset.call==='go';
  cancelTransition?.();run++;audio.unlock();generator=new QuestionGenerator(catalog,Math.random,gearItem('knowledge',loadout.knowledge)?.effect);
  session=new Session((name,payload)=>{
    if(name==='session_start'){audio.start();if(!called)audio.event(name,{voice:false});}
    if(name==='question_start' && session.questionNumber>1)audio.event(name,{voice:session.takeoverLeft===0});
    if(name==='time_low' && session.remainingMs>0)audio.event(name);
    if(name==='session_end')audio.stop();
    window.dispatchEvent(new CustomEvent('ndc:'+name,{detail:payload}));
  },loadout);
  session.level=level;session.correctCount=(level-1)*5;
  setScreen('game');
  audio.warmCues('correct','incorrect','question_start','time_low','timeout_call');
  warmTakeoverArt();
  for(const poses of Object.values(ASSETS.arcade.takeover))for(const url of Object.values(poses))preparePortrait(url);
  root.innerHTML=arcadeStage();
  hud=mountSessionHud(root,session,refreshDetectivePortrait,records.bestScore);
  nextQuestion(forcedType);
}
function nextQuestion(forcedType){
  try{
    const q=inStoryGame()?generator.next():generator.generate(session.level,forcedType,session.takeoverLeft>0);if(!session.prepare(q))return;
    selection=q.type==='number_build'?[null,null,null]:[];order=q.items?.map(e=>e.id)||[];connections={};activeLeft=null;activeRight=null;
    resizeObserver?.disconnect();
    delete root.dataset.verdict;
    root.removeAttribute('data-combo-hit');
    root.querySelectorAll('.hud-change').forEach(tag=>tag.remove());
    if(!inStoryGame())updateTakeoverMeter(root,session);
    else if(session.questionNumber>=LENGTH-1)audio.warmCues('correct','incorrect','timeout_call');
    renderQuestion();
    document.querySelector('.question-sheet').classList.add('fresh-question');
    // The visible DOM is committed before the monotonic answering clock begins.
    session.ready(performance.now());
    const add=document.querySelector('#time-add');if(add){add.textContent=`+${(session.grantedAddMs/1000).toFixed(1).replace('.0','')} SEC`;add.className='time-grant';}
    const nav=document.querySelector('#navigator');nav.textContent={
      true_false:'○か×か。直感と知識で答えてみましょう。',single_choice:'正しい組み合わせを、一つ選んでください。',
      multiple_choice:'分類番号の先頭に注目。該当する主題をすべて。',sorting:'番号はまだ内緒。小さい順に並べましょう。',matching:'番号と主題をドラッグでつなごう。順にタップしてもOK。',
      find_error:'番号と主題が合っていない組は、一つだけ。',find_pair:`分類番号の先頭${q.prefixLength}桁を比べましょう。`,
      higher_lower:'答える前に、大きい方か小さい方かを確認。',number_build:'□に入る数字を考え、左から3桁を置きましょう。置いた数字はタップで取り消せます。',
    }[q.type];
    if(session.takeoverLeft>0){
      showDetectivePortrait(ASSETS.arcade.takeover.detective.cool);
      showPortrait('librarian',ASSETS.arcade.takeover.librarian.cool);
    }else{
      const pose=questionPoses[Math.floor(Math.random()*questionPoses.length)];
      showDetectivePortrait(ASSETS.arcade.detective[pose]);
      showPortrait('librarian',ASSETS.arcade.librarian.normal);
    }
    hud.update();
    scheduleFrame();
  }catch(e){audio.stop();session.finish?.(performance.now());showError(e);}
}
function option(e,i,text,kind='choice',code=''){
  return `<button class="choice${text.length>11?' long-label':''}" data-${kind}="${escape(e.id)}" ${kind==='choice'?'':'aria-pressed="false"'}><span class="choice-index">${String.fromCharCode(65+i)}</span>${code?`<b class="choice-code">${escape(code)}</b>`:''}<span>${escape(text)}</span><span class="choice-check" aria-hidden="true"></span></button>`;
}
function renderQuestion(){
  cancelDrag?.();cancelDrag=undefined;
  const q=session.question,t=RULESET.questionTypes[q.type];
  let featured='',body='',hint='',count='';
  if(q.type==='true_false'){
    const code=`<b>${q.pairCode.code}</b>`;
    const label=`<strong>${escape(q.pairLabel.label).replaceAll('．','．<wbr>')}</strong>`;
    const pair=q.direction==='code_to_label'?[code,label]:[label,code];
    featured=`<div class="question-feature pair">${pair.join('<span>→</span>')}</div>`;
    body=`<div class="true-false"><button data-bool="true"><b>○</b><span>TRUE <small>正しい</small></span></button><button data-bool="false"><b>×</b><span>FALSE <small>ちがう</small></span></button></div>`;hint='○ または × をタップして回答';
  }else if(q.type==='single_choice'){
    featured=`<div class="question-feature ${q.direction==='code_to_label'?'number':'subject'}">${escape(q.direction==='code_to_label'?q.target.code:q.target.label)}</div>`;
    body=`<div class="choices${q.direction==='label_to_code'?' code-choices':''}">${q.options.map((e,i)=>option(e,i,q.direction==='code_to_label'?e.label:e.code)).join('')}</div>`;hint='正解は一つ。タップですぐに回答';
  }else if(q.type==='find_error'){
    body=`<div class="choices error-choices">${q.options.map((e,i)=>option(e,i,e.label,'choice',e.id===q.solution?q.wrongCode.code:e.code)).join('')}</div>`;hint='間違っている組をタップして回答';
  }else if(q.type==='higher_lower'){
    body=`<div class="choices compare-choices">${q.options.map((e,i)=>option(e,i,e.label)).join('')}</div>`;hint='該当する主題をタップして回答';
  }else if(q.type==='multiple_choice'||q.type==='find_pair'){
    const pair=q.type==='find_pair';
    body=`<div class="choices multiple">${q.options.map((e,i)=>option(e,i,e.label,pair?'pair':'multi')).join('')}</div>`;
    hint=pair?'2つ目を選ぶと回答確定':'当てはまるものをすべて選択';
    if(!pair)count='0 SELECTED';
  }else if(q.type==='number_build'){
    featured=`<div class="question-feature subject">${escape(q.target.label)}</div>`;
    body=`<div class="number-slots" role="group" aria-label="回答欄">${[0,1,2].map(i=>`<button class="choice" data-number-slot="${i}" aria-label="${i+1}桁目、未選択" disabled>–</button>`).join('')}</div>
      <div class="digit-cards" role="group" aria-label="数字カード">${q.cards.map(card=>`<button class="choice" data-digit="${card.id}" aria-pressed="false">${card.digit}</button>`).join('')}</div>`;
    hint='数字カードを順に選ぶ。回答欄を押すとその数字を取り消せます';count='0 / 3 DIGITS';
  }else if(q.type==='sorting'){
    body=`<ol class="sorting-list">${order.map((id,i)=>{const e=catalog.byId.get(id);return `<li data-sort-id="${escape(id)}"><span class="sort-rank">${i+1}</span><span class="drag-grip" aria-hidden="true">⠿</span><b>${escape(e.label)}</b><span class="sort-controls"><button data-move="${i},-1" aria-label="${escape(e.label)}を上へ" ${i===0?'disabled':''}>↑</button><button data-move="${i},1" aria-label="${escape(e.label)}を下へ" ${i===3?'disabled':''}>↓</button></span></li>`;}).join('')}</ol>`;hint='番号の小さい順へ。ドラッグまたは ↑ ↓';count='ドラッグまたは ↑ ↓';
  }else{
    body=`<div class="matching-board"><svg class="connection-lines" aria-hidden="true"></svg><div class="match-column left">${q.left.map((e,i)=>`<button data-left="${escape(e.id)}"><b>${e.code}</b><span class="connection-marker">${i+1}</span></button>`).join('')}</div><div class="match-column right">${q.right.map(e=>`<button data-right="${escape(e.id)}"><span class="connection-marker"></span><b>${escape(e.label)}</b></button>`).join('')}</div></div>`;hint='ドラッグで線をつなぐ／左右をタップしても接続';count='0 / 4 CONNECTED';
  }
  const panel=document.querySelector('#question');
  panel.dataset.form=q.type;
  panel.innerHTML=`<div class="question-sheet">
    <div class="question-front">
    <div class="question-top"><b>Q.${pad(session.questionNumber)}</b><span>${t.name}</span><small>${t.ja}${debugRun?' / DEBUG':''}</small></div>
      <div class="question-prompt"><h1>${q.prompt}</h1>${featured}</div>
      <div id="feedback" class="feedback" aria-live="polite"></div>
    </div>
    <div class="question-card">
      <div class="answer-controls" aria-label="${hint}">${body}</div>
      <div class="answer-bottom">
        ${count?`<span class="selection-count">${count}</span>
          <button class="answer-button" data-action="answer" ${q.type!=='sorting'?'disabled':''}>回答する <b aria-hidden="true">→</b></button>`:`<span class="input-hint">${hint}</span>`}
      </div>
    </div></div>`;
  if(inStoryGame()&&session.questionNumber===LENGTH)panel.querySelector('.question-top small').textContent='LAST QUESTION';
  if(q.type==='matching'){resizeObserver=new ResizeObserver(drawLines);resizeObserver.observe(document.querySelector('.matching-board'));requestAnimationFrame(drawLines);}
  const board=panel.querySelector('.sorting-list,.matching-board');
  if(board)cancelDrag=bindAnswerDrag(board,()=>session.state==='answering',moveItem,(left,right)=>{
    activeLeft=left;activeRight=right;connect();
  },()=>{audio.event('snap');pulse(6)});
}
function updateInputs(){
  const q=session.question;
  if(q.type==='multiple_choice'||q.type==='find_pair'){
    document.querySelectorAll('[data-multi],[data-pair]').forEach(b=>{const selected=selection.includes(b.dataset.multi??b.dataset.pair);b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected);b.querySelector('.choice-check').textContent=selected?'✓':'';});
    if(q.type==='multiple_choice'){
      document.querySelector('.selection-count').textContent=selection.length+' SELECTED';document.querySelector('[data-action="answer"]').disabled=!selection.length;
    }
  }
  if(q.type==='number_build'){
    const filled=selection.filter(Boolean).length,complete=filled===3;
    for(const button of root.querySelectorAll('[data-digit]')){
      const selected=selection.includes(button.dataset.digit);
      button.classList.toggle('selected',selected);
      button.setAttribute('aria-pressed',selected);
      button.disabled=complete&&!selected;
    }
    for(const button of root.querySelectorAll('[data-number-slot]')){
      const index=Number(button.dataset.numberSlot),card=q.cards.find(item=>item.id===selection[index]);
      button.textContent=card?.digit??'–';
      button.disabled=!card;
      button.setAttribute('aria-label',`${index+1}桁目、${card?`${card.digit}を取り消す`:'未選択'}`);
    }
    root.querySelector('.selection-count').textContent=`${filled} / 3 DIGITS`;
    root.querySelector('[data-action="answer"]').disabled=!complete;
  }
  if(q.type==='matching'){
    document.querySelectorAll('[data-left],[data-right]').forEach(b=>{
      const left=b.hasAttribute('data-left'),id=left?b.dataset.left:b.dataset.right,match=left?connections[id]:Object.keys(connections).find(k=>connections[k]===id);
      b.classList.toggle('selected',(left?activeLeft:activeRight)===id);b.classList.toggle('connected',!!match);
      b.setAttribute('aria-pressed',String((left?activeLeft:activeRight)===id));
      b.querySelector('.connection-marker').textContent=left?q.left.findIndex(e=>e.id===id)+1:match?q.left.findIndex(e=>e.id===match)+1:'';
    });
    const n=Object.keys(connections).length;document.querySelector('.selection-count').textContent=`${n} / 4 CONNECTED`;document.querySelector('[data-action="answer"]').disabled=n!==4;drawLines();
  }
}
function toggleSelection(id){
  const selected=selection.includes(id);
  const digit=session.question.type==='number_build';
  const slot=digit?(selected?selection.indexOf(id):selection.indexOf(null)):-1;
  if(digit){
    if(slot<0)return;
    selection[slot]=selected?null:id;
  }else selection=selected?selection.filter(value=>value!==id):[...selection,id];
  updateInputs();
  if(digit){
    const card=root.querySelector(`[data-digit="${id}"]`),target=root.querySelector(`[data-number-slot="${slot}"]`);
    for(const animation of target.getAnimations())animation.cancel();
    if(!selected)flyDigit(card,target);
    else pop(card);
  }
  pop(root.querySelector('.selection-count'));
  if(!selected&&!session.takeoverLeft)showDetectivePortrait(ASSETS.arcade.detective.thinking);
  audio.event(selected?'input_off':'input_on');
}
function connect(){
  const paired=Boolean(activeLeft&&activeRight),left=activeLeft;
  if(paired){
    for(const [l,r] of Object.entries(connections))if(l===left||r===activeRight)delete connections[l];
    connections[left]=activeRight;activeLeft=activeRight=null;
  }
  updateInputs();
  if(paired){
    root.querySelector(`.connection-lines path[data-left-id="${left}"]`)?.classList.add('just-linked');
    const complete=Object.keys(connections).length===4;
    audio.event(complete?'linked_all':'link');
    pulse(complete?[10,30,12]:9);
    if(complete)pop(root.querySelector('.answer-button'));
  }else audio.event(activeLeft||activeRight?'input_on':'input_off');
}
function drawLines(){
  const board=document.querySelector('.matching-board');if(!board)return;
  const svg=board.querySelector('svg');
  const transform=svg.getScreenCTM();
  if(!transform||!board.getClientRects().length)return;
  const toBoard=transform.inverse();
  svg.innerHTML=Object.entries(connections).map(([l,r])=>{
    const left=[...board.querySelectorAll('[data-left]')].find(b=>b.dataset.left===l),right=[...board.querySelectorAll('[data-right]')].find(b=>b.dataset.right===r);if(!left||!right)return '';
    const a=left.getBoundingClientRect(),b=right.getBoundingClientRect();
    const {x:x1,y:y1}=new DOMPoint(a.right,a.top+a.height/2).matrixTransform(toBoard);
    const {x:x2,y:y2}=new DOMPoint(b.left,b.top+b.height/2).matrixTransform(toBoard);
    return `<path data-linked="${left.dataset.linked||''}" data-left-id="${escape(l)}" pathLength="1" d="M${x1} ${y1} C${x1+30} ${y1},${x2-30} ${y2},${x2} ${y2}"/><circle cx="${x1}" cy="${y1}" r="4"/><circle cx="${x2}" cy="${y2}" r="4"/>`;
  }).join('');
}
function moveItem(from,to){if(from===to||to<0||to>=order.length||session.state!=='answering')return;const [id]=order.splice(from,1);order.splice(to,0,id);audio.event('input_on');renderQuestion();document.querySelector(`[data-sort-id="${id}"]`).classList.add('moved-row');document.querySelector(`[data-sort-id="${id}"] button:not(:disabled)`)?.focus({preventScroll:true});}
function solutionText(q){
  if(q.type==='true_false')return `${q.solution?'○ 一致':'× 不一致'} ／ ${q.pairCode.code} は「${catalog.byId.get(q.pairCode.id).label}」`;
  if(q.type==='single_choice'||q.type==='number_build')return `${q.target.code} ${q.target.label}`;
  if(q.type==='find_error')return `${q.target.label}の分類番号は ${q.target.code}（出題の番号 ${q.wrongCode.code}）`;
  if(q.type==='higher_lower')return [...q.options].sort((a,b)=>a.code.localeCompare(b.code)).map(e=>`${e.code} ${e.label}`).join(' ＜ ');
  if(q.type==='multiple_choice'||q.type==='find_pair')return q.solution.map(id=>catalog.byId.get(id)).map(e=>`${e.code} ${e.label}`).join(' / ');
  if(q.type==='sorting')return q.solution.map(id=>catalog.byId.get(id)).map(e=>`${e.code} ${e.label}`).join(' → ');
  return q.left.map(e=>`${e.code} ${e.label}`).join(' / ');
}
function submit(answer,event){
  cancelDrag?.();cancelDrag=undefined;
  const previousCombo=session.combo;
  const outcome=session.submit(answer,performance.now());
  if(!outcome){
    if(!inStoryGame()&&session.state==='finished'&&screen==='game')finish();
    return;
  }
  const isStory=inStoryGame();
  const storyResult=isStory&&session.state==='finished'?story.complete(session,{debug:debugRun}):null;
  if(!isStory){
    updateTakeoverMeter(root,session);
    if(outcome.correct&&!outcome.bonus&&session.takeoverCharge===RULESET.takeover.charge-RULESET.takeover.audioLeadCorrect)audio.warmTakeover();
  }
  pulse(outcome.takeoverStart?38:outcome.milestone?[14,35,15]:outcome.correct?10:0);
  hud.update(outcome,debugRun);document.querySelectorAll('.answer-controls button,.answer-button').forEach(b=>b.disabled=true);
  const q=session.question,box=document.querySelector('#feedback');box.className='feedback visible '+(outcome.correct?'is-correct':'is-incorrect');
  root.dataset.verdict=outcome.correct?'correct':'incorrect';
  root.toggleAttribute('data-combo-hit',Boolean(outcome.milestone));
  if(!inStoryGame()){
    if(previousCombo>=10&&!session.combo){
      const broken=document.createElement('span');
      broken.className='hud-change streak-break';broken.textContent='×'+previousCombo+' BREAK';
      root.querySelector('.combo-panel').append(broken);
    }
    const change=document.createElement('span');
    change.className='hud-change';change.setAttribute('aria-hidden','true');
    change.textContent=outcome.correct?'+'+fmt(outcome.gain):'−'+(outcome.penalty/1000).toFixed(1)+' s';
    change.style.setProperty('--length',change.textContent.length);
    root.querySelector(outcome.correct?'.score-panel':'.time-panel').append(change);
  }
  for(const button of root.querySelectorAll('[data-bool],[data-choice],[data-multi],[data-pair]')){
    const value=button.dataset.choice??button.dataset.multi??button.dataset.pair??(button.dataset.bool==='true');
    const right=Array.isArray(q.solution)?q.solution.includes(value):q.solution===value;
    const picked=Array.isArray(answer)?answer.includes(value):answer===value;
    if(right||picked)button.dataset.mark=right?'right':'miss';
    if(picked)button.dataset.picked='';
    if(q.type==='find_error'&&right)button.querySelector('.choice-code').textContent=q.target.code;
    if(q.type==='higher_lower')button.querySelector('.choice-index').textContent=catalog.byId.get(value).code;
    if(q.type==='multiple_choice'&&right&&!picked)button.dataset.omitted='';
  }
  if(q.type==='number_build'){
    for(const button of root.querySelectorAll('[data-number-slot]')){
      button.dataset.mark=button.textContent===q.target.code[Number(button.dataset.numberSlot)]?'right':'miss';
    }
  }
  if(q.type==='sorting'){
    root.querySelectorAll('[data-sort-id]').forEach((row,index)=>{
      const right=row.dataset.sortId===q.solution[index];
      row.classList.remove('moved-row');
      row.dataset.ordered=right?'right':'miss';
      row.querySelector('.drag-grip').textContent=right?'✓':'×';
      row.querySelector('.sort-controls').dataset.code=catalog.byId.get(row.dataset.sortId).code;
    });
  }
  if(q.type==='matching'){
    for(const button of root.querySelectorAll('[data-left]')){
      const id=button.dataset.left,right=answer?.[id]===q.solution[id];
      button.dataset.linked=right?'right':'miss';
      button.querySelector('.connection-marker').textContent=right?'✓':'×';
    }
    for(const button of root.querySelectorAll('[data-right]')){
      const id=button.dataset.right;
      button.dataset.linked=answer?.[id]===id?'right':'miss';
      button.querySelector('.connection-marker').textContent=button.dataset.linked==='right'?'✓':'×';
    }
    connections={...q.solution};
    drawLines();
  }
  let gearFeedback='';
  if(outcome.gearScore)gearFeedback='GEAR +'+fmt(outcome.gearScore)+' PTS';
  if(outcome.bonusTimeMs)gearFeedback='TIME +'+(outcome.bonusTimeMs/1000).toFixed(2)+' SEC';
  if(outcome.guarded){
    gearFeedback='COMBO GUARD ×'+session.combo;
    const cap=document.querySelector('[data-worn="boost"]');
    if(cap){cap.classList.add('spent');cap.title='コンボガード使用済み';cap.alt=cap.title;}
  }
  const summary={
    sorting:()=>q.solution.map(id=>catalog.byId.get(id).code).join(' → '),
    matching:()=>outcome.correct?'4 / 4 CONNECTED':'正しい組み合わせを表示中',
    multiple_choice:()=>q.solution.map(id=>catalog.byId.get(id).code).join(' ／ '),
    find_pair:()=>q.solution.map(id=>catalog.byId.get(id).code).join(' ＋ '),
    higher_lower:()=>q.options.map(e=>e.code).sort().join(' ＜ '),
    find_error:()=>q.wrongCode.code+' → '+q.target.code+' '+q.target.label,
  };
  const text=summary[q.type]?.()??solutionText(q);
  const points=isStory?session.correctCount+' / '+LENGTH+' 正解':outcome.correct?'+'+fmt(outcome.gain)+' PTS':'−'+(outcome.penalty/1000).toFixed(1)+' SEC';
  box.innerHTML=`<div class="feedback-heading"><b>${outcome.correct?'✓ CORRECT':'× INCORRECT'}</b><strong>${points}</strong></div><p>${escape(text)}</p>`;
  box.setAttribute('aria-label',solutionText(q));
  const achieved=isStory&&outcome.correct&&session.correctCount===TARGET;
  const badges=[
    achieved?'<span class="milestone">CLEAR TARGET ✓</span>':'',
    outcome.milestone?`<span class="milestone">${outcome.milestone} / ${session.combo} COMBO</span>`:'',
    outcome.levelUp?`<span class="level-up">LEVEL UP! → ${pad(session.level)}</span>`:'',
    gearFeedback?`<span class="gear-effect">${gearFeedback}</span>`:'',
  ].join('');
  if(badges)root.querySelector('.answer-bottom').insertAdjacentHTML('beforeend',`<div class="award-strip">${badges}</div>`);
  if(outcome.takeoverStart){
    root.classList.add('charged');
    audio.event('gear_lock');
    cancelTransition=clock.after(()=>{root.classList.remove('charged');startTakeover();},RULESET.takeover.chargeMs);
    return;
  }
  document.querySelector('#navigator').textContent=outcome.correct?'いい調子。そのままグルーヴをつないで！':'正しい組み合わせを覚えて、次へいきましょう。';
  if(outcome.bonus&&outcome.correct){
    showDetectivePortrait(ASSETS.arcade.takeover.detective.happy);
    showPortrait('librarian',ASSETS.arcade.takeover.librarian.happy);
  }else{
    showDetectivePortrait(ASSETS.arcade.reactions[outcome.milestone||outcome.levelUp?'detective_combo':outcome.correct?'detective_correct':'detective_miss']);
    showPortrait('librarian',outcome.milestone||outcome.levelUp?ASSETS.arcade.librarian.happy:ASSETS.arcade.reactions[outcome.correct?'librarian_correct':'librarian_follow']);
  }
  const cue=outcome.correct?'correct':'incorrect';
  if(!isStory&&outcome.bonus&&outcome.correct){
    clearTakeoverGain();
    disposeTakeoverGain=showTakeoverGain(root,clock,outcome.gain,session.combo,event?.detail>0?event:null);
  }
  let finalVoiceSeconds;
  if(storyResult){
    finalVoiceSeconds=audio.event(cue,{combo:session.combo,finalStoryAnswer:true,takeover:outcome.bonus,effects:outcome.bonus});
  }else if(outcome.bonus){
    audio.event(cue,{combo:session.combo,voice:false,takeover:true});
    if(outcome.correct&&audio.manifest.voices['takeover_combo_'+outcome.takeoverCombo])audio.event('takeover_combo',{combo:outcome.takeoverCombo});
  }
  else audio.event(cue,{combo:session.combo,levelUp:outcome.levelUp,effects:false});
  // TAKEOVER already owns the accent lane. A tap here would stop its verdict clip.
  if(!outcome.bonus)audio.event('verdict_tap',{combo:session.combo,miss:!outcome.correct});
  const storyDelay=achieved?1200:outcome.correct?850:1150;
  const feedbackMs=isStory
    ?Math.max(storyDelay,(finalVoiceSeconds??0)*1000+100)
    :feedbackDuration(outcome);
  const token=run;
  cancelTransition=clock.after(()=>{
    if(token!==run||screen!=='game')return;
    if(session.state==='finished'){
      if(storyResult){
        finishCall('SESSION FINISH!',()=>story.result(storyResult),{keepMusic:true});
      }else finish();
      return;
    }
    if(outcome.takeoverEnd){
      root.classList.remove('on-takeover');
      audio.endTakeover(outcome.takeoverPerfect);
      const banner=document.createElement('div');
      banner.className='take-summary';
      banner.setAttribute('role','status');
      banner.innerHTML=`<b>${outcome.takeoverPerfect?'PERFECT TAKEOVER':'TAKEOVER COMPLETE'}</b><span>${session.takeoverCorrect} / ${RULESET.takeover.questions} CORRECT　+${fmt(session.takeoverGain)} PTS</span>`;
      root.append(banner);
      cancelTransition=clock.after(()=>{banner.remove();nextQuestion();},RULESET.takeover.summaryMs);
      return;
    }
    nextQuestion();
  },feedbackMs);
}
function startTakeover(storyIndex){
  const fromDialogue=storyIndex!==undefined;
  let question=root.querySelector('#question');
  if(fromDialogue){
    for(const child of root.children)child.inert=true;
  }else{
    hud.update();
    question.inert=true;
  }
  audio.warmTakeover();
  audio.freezeTakeover();
  const panel=mountTakeoverCall(root);
  if(fromDialogue)panel.querySelector('.take-type span').textContent='FINAL STAGE　/　CODE FLASH';
  cancelTransition=clock.after(()=>{
    if(fromDialogue){
      startStory(storyIndex);
      root.append(panel);
      question=root.querySelector('#question');
      question.inert=true;
    }
    audio.beginTakeover();
    root.classList.remove('crt-off');
    panel.classList.add('hit');
    root.classList.add('on-takeover');
    cancelTransition=clock.after(()=>{
      if(!session.endCutin())return;
      panel.remove();
      question.inert=false;
      nextQuestion();
    },RULESET.takeover.cutinMs);
  },fromDialogue?RULESET.takeover.freezeMs:debugRun?debugFreezeMs:RULESET.takeover.freezeMs-RULESET.takeover.chargeMs);
}
function finish(){
  if(screen!=='game')return;
  hud.update();
  cancelDrag?.();cancelDrag=undefined;
  cancelTransition?.();
  lastResult=session.result();
  const previous=readRecords(storage).history[0]?.score;
  const saved=debugRun?{records:readRecords(storage),newRecord:false,saved:false,debug:true}:saveResult(lastResult,storage);
  records=saved.records;
  finishCall('TIME’S UP!',()=>showResult({...saved,previous}));
}
function finishCall(label,onComplete,{keepMusic=false}={}){
  clearTakeoverGain();
  screen='timeout';
  for(const child of root.children)child.inert=true;
  const call=document.createElement('section');
  call.className='finish-call';
  call.setAttribute('role','status');
  call.innerHTML=`<div class="finish-band"><b lang="en">${label}</b></div>`;
  root.append(call);
  cancelTransition=clock.after(()=>{
    call.classList.add('on-air');
    const voiceSeconds=audio.event('timeout_call',{effects:false});
    if(keepMusic){
      const fadeMs=360;
      cancelTransition=clock.after(()=>{
        audio.fadeStoryMusic();
        cancelTransition=clock.after(onComplete,fadeMs);
      },Math.max(2100-fadeMs,(voiceSeconds??0)*1000));
    }else cancelTransition=clock.after(onComplete,2100);
  },0);
}
function showResult({newRecord,saved,previous,debug=false}){
  audio.stop();setScreen('result');audio.event(newRecord?'new_record':'session_end');if(newRecord){window.dispatchEvent(new CustomEvent('ndc:new_record',{detail:lastResult}));}
  const track=trackById(settings.track),score=fmt(lastResult.score);
  const stats=[
    ['CORRECT','正解数',fmt(lastResult.correctCount)],
    ['MAX COMBO','最高コンボ',fmt(lastResult.maxCombo)],
    ['REACHED LEVEL','到達レベル',pad(lastResult.reachedLevel)],
    ['PLAY TIME','プレイ時間',duration(lastResult.playTimeMs)],
  ];
  root.innerHTML=`<header class="result-mast">
    <div class="result-logo header-wordmark"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"></div>
    <span class="result-mode">${debug?'DEBUG':'ARCADE'} <i>/</i> RESULT</span>
    <div class="screen-utilities">${soundButton()}${fullscreenButton()}</div>
  </header>
  <main class="result-card result-spread" style="--label-color:${track.color}">
    <section class="record-table" aria-labelledby="session-over">
      <div class="result-release">
        <div class="result-vinyl" aria-hidden="true">${vinylDisc(track)}</div>
        <div class="result-sleeve">
          <img class="result-cover-art" src="${ASSETS.keyvisual}" alt="探偵さんと司書さん">
          <h1 id="session-over" tabindex="-1"><span>SESSION</span><em>OVER.</em></h1>
          <div class="sleeve-track" data-track="${track.id}">${arcadeIcon('record')}<strong>${escape(track.title)}</strong><span>${track.bpm} BPM</span></div>
        </div>
      </div>
    </section>
    <section class="result-sheet" aria-label="今回の成績">
      <div class="score-heading"><h2>TOTAL SCORE</h2>
        ${newRecord?'<span class="record-stamp"><i aria-hidden="true">✦</i> NEW RECORD</span>':''}</div>
      <div class="score-figure" style="--characters:${score.length}"><strong>${score}</strong><span>PTS</span></div>
      <div class="best-line"><span>自己ベスト</span><b>${fmt(records.bestScore)}</b><small>PTS</small>${previous===undefined||debug?'':`<span class="score-delta">前回比 ${lastResult.score>=previous?'+':'−'}${fmt(Math.abs(lastResult.score-previous))}</span>`}</div>
      <dl class="session-stats">${stats.map(([label,ja,value])=>`<div><dt lang="en" aria-label="${ja}">${label}</dt><dd style="--characters:${value.length}">${value}</dd></div>`).join('')}</dl>
      <p class="result-reaction">${newRecord?'自己ベスト更新！ 素敵なセッションでした。':''}</p>
      <button class="result-retry" data-action="retry"><strong>RETRY SESSION</strong><span aria-hidden="true">↗</span></button>
      <button class="change-setup" data-action="start">CHANGE SETUP</button>
      <div class="result-links"><button data-action="title"><i aria-hidden="true">←</i> TITLE</button>
        ${debug?'':`<a href="${escape(xResultUrl(lastResult))}" target="_blank" rel="noopener noreferrer">Xでシェア <i aria-hidden="true">↗</i></a>`}
        <button data-action="share" ${debug?'disabled':''}>SHARE RESULT <i aria-hidden="true">↗</i></button></div>
      <p class="save-note">${debug?'DEBUG RUN：この実行の記録は保存しません。':saved?'記録をこのブラウザに保存しました':'記録を保存できませんでした。このまま再挑戦できます。'}${loadoutSaved?'':' 装備の選択はこのブラウザに保存できませんでした。'}</p>
      <div id="share-status" role="status"></div>
    </section>
  </main>`;
  countResult(root,lastResult.score);
  root.querySelector('#session-over').focus({preventScroll:true});
}
const duration=ms=>`${Math.floor(ms/60000)}:${pad(Math.floor(ms/1000)%60)}`;
function showRecords(){
  setScreen('records');records=readRecords(storage);
  const previousBestNote=PREVIOUS_RULESET_VERSIONS.map(version=>{
    const {bestScore}=readRecords(storage,version);
    return bestScore?`<p class="save-note previous-best">旧ルール（${version}）自己ベスト ${fmt(bestScore)} PTS</p>`:'';
  }).join('');
  root.innerHTML=`<header class="result-mast"><div class="result-logo header-wordmark"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"></div><span class="result-mode">ARCADE / RECORDS</span><div class="screen-utilities">${soundButton()}${fullscreenButton()}</div></header><main class="records-card"><section class="record-cover"><h1>SESSION <em>RECORDS.</em></h1><div class="record-bests"><div><span>HI-SCORE</span><b>${fmt(records.bestScore)}</b></div><div><span>MOST CORRECT</span><b>${records.bestCorrect}</b></div><div><span>MAX COMBO</span><b>${records.bestCombo}</b></div></div></section><section class="record-log"><h2>RECENT SESSIONS</h2><div class="record-history">${records.history.length?records.history.map(r=>`<div class="record-row"><time>${new Date(r.finishedAt).toLocaleDateString('ja-JP')}</time><strong>${fmt(r.score)} <small>PTS</small></strong><span>${r.correctCount} CORRECT</span><span>${r.maxCombo} COMBO</span><span>LV ${pad(r.reachedLevel)} / ${duration(r.playTimeMs)}</span></div>`).join(''):'<p class="empty-records">まだ記録はありません。<br>最初のセッションを刻もう。</p>'}</div><div class="result-actions"><button data-action="title">TITLE</button><button data-action="start" class="orange">PLAY ARCADE ↗</button></div><p class="save-note">記録はこのブラウザに保存されます / RULESET ${RULESET.version}</p>${previousBestNote}</section></main>`;
}
function dialog(kind){
  audio.event('menu_open');
  const content={
    rules:`<h2 lang="en">HOW TO PLAY</h2>
      <p>本のテーマと、図書館で使われる分類番号を結びつけるクイズです。まずは好きなモードを選びましょう。</p>
      <ol class="rules-list">
        <li><b>STORY MODE</b><span>探偵さんと司書さんの会話を楽しみながら、全${stages.length}ステージに挑戦。クイズに制限時間はありません。各ステージで${LENGTH}問中${TARGET}問以上正解すると、次へ進めます。</span></li>
        <li><b>ARCADE</b><span>ギアと曲を選んで、時間切れまでにハイスコアを目指しましょう。ギアは装備せずに始めることもできます。正解を続けるとコンボが伸び、TAKEOVERに入ると得点を一気に稼げます。</span></li>
        <li><b>クイズの答え方</b><span>○×や四択は、答えを押すとすぐに確定します。複数選択や並べ替えなどは、画面の案内に沿って答えを作り、「回答する」を押してください。</span></li>
      </ol>
      <p class="dialog-note">問題は日本十進分類法（NDC）新訂9版に基づいています。</p>`,
    options:`<h2>OPTIONS</h2>${musicPicker()}<div class="sound-settings"><label class="setting-row">サウンド <input type="checkbox" id="option-sound" ${!settings.muted?'checked':''}></label><label class="setting-row">BGM音量 <input type="range" id="option-bgm" min="0" max="1" step="0.05" value="${settings.bgmVolume}"></label><label class="setting-row">効果音 <input type="range" id="option-se" min="0" max="1" step="0.05" value="${settings.seVolume}"></label><label class="setting-row">モーションを減らす <input type="checkbox" id="option-motion" ${settings.reducedMotion?'checked':''}></label>${navigator.vibrate?`<label class="setting-row">操作時の振動<input type="checkbox" id="option-haptics" ${settings.haptics?'checked':''}></label>`:''}</div>`,
    credits:`<div class="eyebrow">THE PEOPLE BEHIND THE SESSION</div><h2>DATA & CREDITS</h2><h3>NDC 新訂9版 / 日本図書館協会</h3><p>日本図書館協会がCC BYで公開したNDC-LDデータを利用しています。<a href="${metadata.source}" target="_blank" rel="noopener">NDCデータ配布元・利用条件</a></p><p>スコアや進行状況はブラウザ内に保存します。ページへのアクセスの計測にはGoogle Analyticsを使用しています。</p>`,
  };
  const d=document.createElement('dialog');d.className='info-dialog '+kind+'-dialog';d.innerHTML=`<button class="dialog-close" aria-label="閉じる">×</button>${content[kind]}<button class="dialog-done">BACK TO SESSION</button>`;root.append(d);d.showModal();
  if(kind==='options'){audio.setSettingsOpen(true);bindMusic(d);}
  d.querySelectorAll('.dialog-close,.dialog-done').forEach(b=>b.onclick=()=>d.close());d.addEventListener('close',()=>{if(kind==='options')audio.setSettingsOpen(false);audio.event('menu_back');d.remove();});
  d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
  d.addEventListener('change',e=>{if(e.target.matches('#option-se,#option-sound'))audio.event('correct',{combo:1,voice:false});});
  d.addEventListener('input',e=>{if(kind!=='options'||!e.target.matches('input'))return;settings={...settings,haptics:Boolean(d.querySelector('#option-haptics')?.checked),muted:!d.querySelector('#option-sound').checked,bgmVolume:+d.querySelector('#option-bgm').value,seVolume:+d.querySelector('#option-se').value,reducedMotion:d.querySelector('#option-motion').checked};persistSettings();if(e.target.id==='option-haptics')pulse(12);});
}
function persistSettings(){try{storage.setItem('ndc:settings',JSON.stringify(settings));}catch{}audio.update(settings);document.documentElement.dataset.motion=settings.reducedMotion?'reduced':'full';const b=document.querySelector('.sound-button');if(b)b.outerHTML=soundButton();refreshPreview();}
function resultShareText(result){
  return `NDC STREET SESSION\nSCORE: ${fmt(result.score)}\nCORRECT: ${result.correctCount} | MAX COMBO: ${result.maxCombo} | LEVEL: ${pad(result.reachedLevel)}\n#NDCStreetSession`;
}
function xResultUrl(result){
  const intent=new URL('https://x.com/intent/tweet');
  const gameUrl=new URL(document.querySelector('meta[property="og:url"]').content,location.href);
  intent.searchParams.set('text',resultShareText(result));
  intent.searchParams.set('url',gameUrl.href);
  return intent.href;
}
async function share(){
  const status=document.querySelector('#share-status');
  const text=resultShareText(lastResult);
  try{if(navigator.share){await navigator.share({text});status.textContent='共有しました';}else{await navigator.clipboard.writeText(text);status.textContent='結果をコピーしました';}}catch(e){if(e.name==='AbortError')return;status.innerHTML=`<label>共有テキスト<textarea readonly>${escape(text)}</textarea></label>`;status.querySelector('textarea').select();}
}
function showError(error){audio.stop();setScreen('error');root.innerHTML=`${header()}<main class="records-card"><h1>SESSION ERROR</h1><p>${escape(error.message)}</p><p>読み込みをやり直せます。</p><button data-action="${catalog?'title':'reload'}">${catalog?'TITLE':'再読み込み'}</button></main>`;console.error(error);}
// A touch press activates audio when released, while a mouse can start on press.
function unlockAudio(event){
  if(event.isTrusted)audio.unlock(true);
}
for(const gesture of ['pointerup','touchend','keydown','click']){
  root.addEventListener(gesture,unlockAudio,{capture:true,passive:true});
}
root.addEventListener('pointerdown',event=>{
  if(event.pointerType==='mouse')unlockAudio(event);
},{capture:true,passive:true});
root.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b){
    if(screen==='story-demo')story.act('advance');
    return;
  }
  if(b.disabled)return;
  if(b.dataset.story){
    if(b.dataset.story==='home'&&inStoryGame()&&!debugRun){
      if(session.state!=='answering')return;
      const d=document.createElement('dialog');
      d.className='info-dialog leave-dialog';
      d.innerHTML='<h2>LEAVE STAGE?</h2><p>このステージの途中経過は保存されません。</p><form method="dialog"><button value="stay" autofocus>続ける</button><button value="leave">タイトルへ</button></form>';
      d.addEventListener('close',()=>{d.remove();if(d.returnValue==='leave'&&inStoryGame())title();},{once:true});
      root.append(d);d.showModal();
    }else story.act(b.dataset.story);
    return;
  }
  const action=b.dataset.action;
  if(action){
    if(action==='reload'){location.reload();return;}
    if(action==='fullscreen'){audio.event('transport');toggleFullscreen();return;}
    if(action==='sound'){settings.muted=!settings.muted;persistSettings();audio.event('transport');return;}
    if(action==='retry'){retrySession();return;}
    if(action==='start'){selectGear();return;}if(action==='title'){title();audio.event('menu_back');return;}if(action==='records'){showRecords();audio.event('menu_open');return;}
    if(['rules','options','credits'].includes(action)){dialog(action);return;}if(action==='share'){audio.event('transport');share();return;}
    if(action==='answer'&&session?.state==='answering'){const t=session.question.type;submit(t==='sorting'?order:t==='matching'?connections:selection,e);return;}
  }
  if(screen!=='game'||session.state!=='answering')return;
  if('bool'in b.dataset){submit(b.dataset.bool==='true',e);return;}
  if(b.dataset.choice){submit(b.dataset.choice,e);return;}
  if(b.dataset.multi||b.dataset.pair||b.dataset.digit){
    toggleSelection(b.dataset.multi??b.dataset.pair??b.dataset.digit);
    if(b.dataset.pair&&selection.length===2){joinPair(root);submit(selection,e);}
    return;
  }
  if('numberSlot'in b.dataset){
    const id=selection[Number(b.dataset.numberSlot)];
    toggleSelection(id);root.querySelector(`[data-digit="${id}"]`).focus({preventScroll:true});return;
  }
  if(b.dataset.move){const [i,d]=b.dataset.move.split(',').map(Number);moveItem(i,i+d);return;}
  if(b.dataset.left){const id=b.dataset.left;activeLeft=activeLeft===id?null:id;connect();return;}
  if(b.dataset.right){const id=b.dataset.right;activeRight=activeRight===id?null:id;connect();}
});
async function startDebugPreset(id){
  try{
    const preset=debug.debugPreset(id);
    await start('true_false',1+Math.floor(preset.correctCount/RULESET.correctPerLevel));
    if(screen!=='game'||session?.state!=='answering')return;
    debugRun=true;
    debug.applyDebugPreset(session,id,performance.now());
    if(session.takeoverCharge>=RULESET.takeover.charge-RULESET.takeover.audioLeadCorrect)audio.warmTakeover();
    renderQuestion();hud.update();updateTakeoverMeter(root,session);
    document.querySelector('#time-add').textContent='DEBUG';
  }catch(error){showError(error);}
}
function toggleDebugPanel(){
  if(debugPanel){debugPanel.close();return;}
  if(!catalog)return;
  root.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
  if(screen==='game'){
    debugRun=true;
    if(!inStoryGame()&&session.state==='answering'){
      session.tick(performance.now());
      if(session.state==='finished')finish();
    }
    const label=root.querySelector('.question-top small');
    if(label&&!label.textContent.includes('DEBUG'))label.textContent+=' / DEBUG';
  }
  cancelDrag?.();cancelDrag=undefined;
  debugPanel=debug.mountDebugPanel({
    canAnswer:screen==='game'&&session?.state==='answering',onPreset:startDebugPreset,
    storyStages:stages,storyStage:debugStoryStage,
    onStoryPreset:(index,correctCount)=>{debugStoryStage=index;startStory(index,correctCount);},
    freezeMs:debugFreezeMs,onFreezeChange:ms=>{debugFreezeMs=ms;},
    onCorrect:()=>{if(screen==='game'&&session?.state==='answering')submit(session.question.solution);},
    onWrong:()=>{if(screen==='game'&&session?.state==='answering')submit(null);},
    onNormal:()=>{debugRun=false;debugFreezeMs=RULESET.takeover.freezeMs;title();},
    onClose:()=>{debugPanel=null;if(screen==='game'&&session?.state==='answering')session.anchor=performance.now();scheduleFrame();},
  });
}
if(debug)document.addEventListener('keydown',event=>{if((!inStoryGame()||debugRun)&&debug.isDebugShortcut(event)){event.preventDefault();toggleDebugPanel();}});
function syncPresentation(){
  const paused=document.hidden;
  clock.pause(paused);
  audio.setSuspended(paused);
  root.toggleAttribute('data-paused',paused);
  if(paused)cancelDrag?.();
  else scheduleFrame();
}
function tickArcade(){
  if(debugPanel||inStoryGame()||screen!=='game'||session?.state!=='answering')return;
  session.tick(performance.now());hud.updateTime();
  if(session.state==='finished')finish();
}
window.addEventListener('resize',()=>{cancelDrag?.();drawLines();});
window.addEventListener('blur',()=>cancelDrag?.());
document.addEventListener('visibilitychange',()=>{
  syncPresentation();
  tickArcade();
});
syncPresentation();
root.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.style.visibility='hidden';},true);
function scheduleFrame(){
  if(frameId!==undefined||document.hidden||debugPanel||
      screen!=='game'||inStoryGame()||session?.state!=='answering')return;
  frameId=requestAnimationFrame(()=>{
    frameId=undefined;
    if(!document.hidden)tickArcade();
    scheduleFrame();
  });
}
try{
  const response=await fetch(new URL('../data/ndc9.json?v=0e12fb050401a4f0',import.meta.url));if(!response.ok)throw new Error('NDCデータの読み込みに失敗しました');
  const data=await response.json();metadata=data.metadata;catalog=createCatalog(data.entries);title();
  // QA controls are only available on localhost with an explicit query; never on Pages.
  if(debug&&new URLSearchParams(location.search).has('qa'))window.__NDC_QA={get session(){return session;},get question(){return session?.question;},start:(type,level)=>start(type,level),expire:()=>{session.anchor=performance.now()-session.remainingMs;},setRemaining:ms=>{session.remainingMs=ms;session.anchor=performance.now();},seed:n=>{generator.rng=seededRandom(n);},refreshHud:()=>hud.update(),get connections(){return {...connections};}};
}catch(error){showError(error);}
