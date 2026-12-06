import {RULESET,scoreForCorrect} from '../config/rules.js?v=difficulty-1&level-score=1';

export const DEBUG_PRESETS = [
  {id:'takeover',label:'TAKEOVER直前',description:`${RULESET.takeover.charge-1}問正解済み。次の正解で突入。`,correctCount:RULESET.takeover.charge-1,remainingMs:30000},
  {id:'timeout',label:'ゲーム終了直前',description:'残り3秒から、終了コールとリザルトを確認。',correctCount:0,remainingMs:3000},
  {id:'hurry',label:'残り9秒',description:'探偵さんの焦り表情と時間警告を確認。',correctCount:0,remainingMs:9000},
];

export function debugPreset(id){
  const preset=DEBUG_PRESETS.find(p=>p.id===id);
  if(!preset)throw new Error('不明なデバッグプリセット');
  return preset;
}

export function applyDebugPreset(session,id,now){
  const preset=debugPreset(id),count=preset.correctCount;
  let score=0;
  for(let combo=1;combo<=count;combo++){
    const questionLevel=1+Math.floor((combo-1)/RULESET.correctPerLevel);
    score+=scoreForCorrect(questionLevel,combo,session.boost).gain;
  }
  Object.assign(session,{score,correctCount:count,combo:count,maxCombo:count,
    level:1+Math.floor(count/RULESET.correctPerLevel),questionNumber:count+1,
    takeoverCharge:count,takeoverLeft:0,takeoverCorrect:0,remainingMs:preset.remainingMs,anchor:now,low:false});
}

export function isDebugShortcut(event){
  return event.code==='KeyD'&&event.shiftKey&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.repeat&&!event.isComposing
    && !event.target?.closest?.('input:not([type="range"]),textarea,select,[contenteditable]:not([contenteditable="false"])');
}

const storyPresets=[
  {rank:'S',correctCount:9},
  {rank:'A',correctCount:8},
  {rank:'B',correctCount:7},
  {rank:'C',correctCount:6},
  {rank:'D',correctCount:5},
];

export function mountDebugPanel({canAnswer,freezeMs,onFreezeChange,onPreset,storyStages,storyStage,onStoryPreset,onCorrect,onWrong,onNormal,onClose}){
  const dialog=document.createElement('dialog');
  dialog.className='info-dialog debug-panel';
  dialog.setAttribute('aria-labelledby','debug-title');
  dialog.innerHTML=`<button type="button" class="dialog-close" aria-label="デバッグメニューを閉じる">×</button>
    <div class="eyebrow">DEVELOPER MODE <kbd>Shift + D</kbd></div><h2 id="debug-title">DEBUG</h2>
    <p class="debug-note">デバッグ実行のスコアは自己ベスト・履歴に保存しません。</p>
    <div class="debug-timing">
      <label for="debug-freeze-ms">TAKEOVER 暗転時間</label>
      <output for="debug-freeze-ms">${freezeMs} ms</output>
      <input type="range" id="debug-freeze-ms" min="200" max="1200" step="10" value="${freezeMs}">
    </div>
    <div class="debug-presets">${DEBUG_PRESETS.map(p=>`<button type="button" data-debug-preset="${p.id}"><strong>${p.label}</strong><small>${p.description}</small></button>`).join('')}</div>
    <section class="debug-story">
      <h3>ストーリー最終問題</h3>
      <label>ステージ <select>${storyStages.map((stage,i)=>`<option value="${i}" ${i===storyStage?'selected':''}>${i+1}. ${stage.name}</option>`).join('')}</select></label>
      <p>第10問に正解すると、選んだランクになります。</p>
      <div>${storyPresets.map(({rank,correctCount})=>`<button type="button" data-debug-story-score="${correctCount}"><strong>${rank}ランク</strong><small>${correctCount}問正解済み</small></button>`).join('')}</div>
    </section>
    <div class="debug-answer"><button type="button" data-debug-action="correct" ${canAnswer?'':'disabled'}>現在の問題を正解</button><button type="button" data-debug-action="wrong" ${canAnswer?'':'disabled'}>現在の問題を不正解</button></div>
    <p class="debug-help">メニュー表示中は回答受付中の時計が止まります。Shift＋D または Esc で閉じます。</p>
    <button type="button" class="dialog-done" data-debug-action="normal">デバッグを終了してタイトルへ</button>`;
  let closed=false;
  const duration=dialog.querySelector('#debug-freeze-ms');
  const value=dialog.querySelector('.debug-timing output');
  const stageSelect=dialog.querySelector('.debug-story select');
  duration.addEventListener('input',()=>{
    value.value=`${duration.valueAsNumber} ms`;
    onFreezeChange(duration.valueAsNumber);
  });
  function close(){
    if(closed)return;
    closed=true;dialog.close();dialog.remove();onClose();
  }
  dialog.querySelector('.dialog-close').addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('close',close);
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled||button.classList.contains('dialog-close'))return;
    close();
    if(button.dataset.debugPreset)onPreset(button.dataset.debugPreset);
    else if(button.dataset.debugStoryScore)onStoryPreset(Number(stageSelect.value),Number(button.dataset.debugStoryScore));
    else if(button.dataset.debugAction==='correct')onCorrect();
    else if(button.dataset.debugAction==='wrong')onWrong();
    else if(button.dataset.debugAction==='normal')onNormal();
  });
  document.body.append(dialog);dialog.showModal();
  return {close};
}
