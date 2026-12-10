import {QuestionGenerator,judge,shuffle} from '../questions/generator.js?v=32aa50d586f5da9f';
import {DIFFICULTY_PROFILES} from '../config/rules.js?v=32aa50d586f5da9f';
import {questionCandidates} from '../questions/candidates.js?v=32aa50d586f5da9f';

export const LENGTH=10, TARGET=7;
const basic=['true_false','single_choice'];
const quick=[...basic,'higher_lower'];
const mixed=[...quick,'find_error','sorting','number_build'];
export const stages=[
  {name:'WARM UP',time:'MORNING',track:'play-it-smart',types:basic,weights:[100,0,0,0,0,0]},
  {name:'FIND YOUR GROOVE',time:'NOON',track:'good-to-go',types:quick,weights:[22,65,13,0,0,0]},
  {name:'ON A ROLL',time:'AFTERNOON',track:'on-a-roll',types:mixed,weights:[8,22,12,54,4,0],familiar:true},
  {name:'HEAT UP',time:'DUSK',track:'keep-it-movin',types:[...mixed,'multiple_choice','matching'],weights:[4,13,12,42,25,4]},
  {name:'TAKEOVER',time:'NIGHT',track:'takeover',types:[...mixed,'multiple_choice','matching','find_pair'],weights:[22,20,12,30,12,4]},
];
export const rank=n=>n===10?'S':n===9?'A':n===8?'B':n>=TARGET?'C':'D';
export const saveKey='ndc:story:1';
export function loadProgress(storage){
  let data;
  try{data=JSON.parse(storage.getItem(saveKey));}catch{}
  const best=stages.map((_,i)=>{const n=data?.best?.[i];return Number.isInteger(n)&&n>=0&&n<=LENGTH?n:null;});
  return {seen:data?.seen===true,best};
}
export function unlocked(progress){
  const first=progress.best.findIndex(n=>n===null||n<TARGET);
  return first<0?stages.length-1:first;
}
export class StoryGenerator extends QuestionGenerator {
  constructor(catalog,stage,rng=Math.random){
    super(catalog,rng);
    this.stage=stage;
    this.forms=shuffle(Array.from({length:LENGTH},(_,i)=>stage.types[i%stage.types.length]),rng);
  }
  availableProfiles(type){
    return Object.entries(DIFFICULTY_PROFILES).flatMap(([id,profile],i)=>{
      const weight=this.stage.weights[i];if(!weight)return [];
      let plans=questionCandidates(this.catalog,type,id,profile);
      if(this.stage.familiar){
        const preferred=plans.filter(p=>p.entry.familiar);
        if(preferred.length)plans=preferred;
      }
      return plans.length?[{id,profile,plans,weight}]:[];
    });
  }
  next(){return this.generate(1,this.forms[this.serial]);}
}
export class StorySession {
  constructor(index){
    this.index=index;this.answers=[];this.correctCount=0;this.combo=0;this.questionNumber=0;
    this.state=index===stages.length-1?'cutin':'preparing';
  }
  get final(){return this.index===stages.length-1;}
  get takeoverLeft(){return this.final?LENGTH-this.answers.length:0;}
  endCutin(){if(this.state!=='cutin')return false;this.state='preparing';return true;}
  prepare(q){
    if(!['preparing','feedback'].includes(this.state)||this.answers.length>=LENGTH)return false;
    this.question=q;this.questionNumber=this.answers.length+1;this.state='preparing';return true;
  }
  ready(){if(this.state==='preparing')this.state='answering';}
  submit(answer){
    if(this.state!=='answering')return null;
    const correct=judge(this.question,answer);
    this.answers.push(correct);this.correctCount+=Number(correct);this.combo=correct?this.combo+1:0;
    this.state=this.answers.length===LENGTH?'finished':'feedback';
    return {correct,bonus:this.final,takeoverCombo:this.combo};
  }
}
