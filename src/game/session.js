import {RULESET,scoreForCorrect,timeFactor} from '../config/rules.js?v=0e12fb050401a4f0';
import {cleanLoadout,gearItem} from '../config/gear.js?v=0e12fb050401a4f0';
import {judge} from '../questions/generator.js?v=0e12fb050401a4f0';
export class Session {
  constructor(emit=()=>{},loadout=null) {
    this.loadout=cleanLoadout(loadout);
    this.boost=gearItem('boost',this.loadout.boost)?.effect??{};
    this.guardLeft=this.boost.guardUses??0;
    Object.assign(this,{state:'idle',remainingMs:RULESET.initialTimeMs,score:0,correctCount:0,combo:0,maxCombo:0,level:1,questionNumber:0,startedAt:null,endedAt:null,question:null,grantedAddMs:0});
    this.takeoverCharge=0;
    this.takeoverLeft=0;
    this.takeoverCorrect=0;this.takeoverGain=0;
    this.takeoverCombo=0;
    this.emit=emit;this.low=false;
  }
  prepare(question){
    if(!['idle','feedback','preparing'].includes(this.state)||this.remainingMs<=0)return false;
    this.state='preparing';this.question=question;this.questionNumber++;return true;
  }
  endCutin(){
    if(this.state!=='cutin')return false;
    this.state='preparing';return true;
  }
  ready(now){
    if(this.state!=='preparing')return false;
    const before=this.remainingMs;
    this.remainingMs=Math.min(RULESET.maxTimeMs,before+Math.round(RULESET.questionTypes[this.question.type].timeAddMs*timeFactor(this.question.level)));
    this.grantedAddMs=this.remainingMs-before;this.anchor=now;this.state='answering';
    if(this.startedAt===null){this.startedAt=now;this.emit('session_start',{});}
    this.emit('question_start',{question:this.question,grantedAddMs:this.grantedAddMs});return true;
  }
  tick(now){
    if(this.state!=='answering')return this.remainingMs;
    // A frame timestamp can precede an input or orientation event in the same frame.
    if(now<this.anchor)return this.remainingMs;
    this.remainingMs=Math.max(0,this.remainingMs-(now-this.anchor));
    this.anchor=now;
    if(this.remainingMs<=10000&&!this.low){this.low=true;this.emit('time_low',{});}else if(this.remainingMs>10000)this.low=false;
    if(this.remainingMs===0)this.finish(now);
    return this.remainingMs;
  }
  submit(answer,now){
    if(this.state!=='answering')return null;
    this.tick(now);if(this.state==='finished')return null;
    this.state='feedback';const correct=judge(this.question,answer),oldLevel=this.level;
    const bonus=this.takeoverLeft>0;
    let gain=0,penalty=0,gearScore=0,bonusTimeMs=0,guarded=false;
    if(correct){
      this.correctCount++;this.combo++;this.maxCombo=Math.max(this.combo,this.maxCombo);
      const multiplier=bonus?RULESET.takeover.multiplier:1;
      ({gain,gearScore}=scoreForCorrect(this.question.level,this.combo,this.boost,multiplier));
      this.score+=gain;
      bonusTimeMs=Math.min(RULESET.maxTimeMs-this.remainingMs,this.boost.correctTimeMs??0);
      this.remainingMs+=bonusTimeMs;
      this.level=1+Math.floor(this.correctCount/RULESET.correctPerLevel);
    }else{
      guarded=this.combo>0&&this.guardLeft>0;
      if(guarded)this.guardLeft--;else this.combo=0;
      const before=this.remainingMs;
      this.remainingMs=Math.max(0,before-this.grantedAddMs-RULESET.wrongPenaltyMs);penalty=before-this.remainingMs;
    }
    if(bonus){
      this.takeoverGain+=gain;
      this.takeoverLeft--;
      if(correct)this.takeoverCorrect++;
      this.takeoverCombo=correct?this.takeoverCombo+1:0;
    }
    else if(correct)this.takeoverCharge++;
    const takeoverStart=!bonus && this.takeoverCharge===RULESET.takeover.charge;
    if(takeoverStart){
      this.takeoverLeft=RULESET.takeover.questions;
      this.takeoverCharge=0;
      this.takeoverCorrect=0;this.takeoverGain=0;
      this.takeoverCombo=0;
      this.state='cutin';
    }
    const takeoverEnd=bonus&&this.takeoverLeft===0;
    const takeoverPerfect=takeoverEnd&&this.takeoverCorrect===RULESET.takeover.questions;
    const outcome={bonus,takeoverStart,takeoverEnd,takeoverPerfect,takeoverCombo:this.takeoverCombo,correct,gain,penalty,gearScore,bonusTimeMs,guarded,levelUp:this.level>oldLevel,milestone:correct?RULESET.comboMilestones[this.combo]||null:null};
    this.emit(correct?'correct':'incorrect',outcome);
    if(outcome.milestone)this.emit('combo_milestone',{combo:this.combo,name:outcome.milestone});
    if(outcome.levelUp)this.emit('level_up',{level:this.level});
    if(this.remainingMs<=0)this.finish(now);
    return outcome;
  }
  finish(now){if(this.state==='finished')return;this.remainingMs=Math.max(0,this.remainingMs);this.state='finished';this.endedAt=now;this.emit('session_end',this.result());}
  result(){return {rulesetVersion:RULESET.version,loadout:{...this.loadout},score:this.score,correctCount:this.correctCount,maxCombo:this.maxCombo,reachedLevel:this.level,playTimeMs:Math.max(0,(this.endedAt??this.startedAt??0)-(this.startedAt??0)),finishedAt:new Date().toISOString()};}
}
