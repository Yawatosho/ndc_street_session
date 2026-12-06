import {RULESET,DIFFICULTY_PROFILES,difficultyWeights} from '../config/rules.js?v=difficulty-1&takeover=1';
import {numberPattern,questionCandidates} from './candidates.js?v=difficulty-1';
export function seededRandom(seed=1) {
  return () => {seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
}
export const shuffle = (items,rng=Math.random) => {
  const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
};
const ids = a => a.map(e=>e.id);
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const codeGap = (a,b) => Math.abs(Number(a.code)-Number(b.code));
const profiles=Object.entries(DIFFICULTY_PROFILES);

export class QuestionGenerator {
  constructor(catalog,rng=Math.random,knowledgeEffect=null){
    this.catalog=catalog;this.knowledgeEffect=knowledgeEffect;this.rng=rng;
    this.history=[];this.types=[];this.serial=0;
  }
  choose(items){return items[Math.floor(this.rng()*items.length)];}
  weighted(items){
    let roll=this.rng()*items.reduce((sum,item)=>sum+item.weight,0);
    return items.find(item=>(roll-=item.weight)<0)??items.at(-1);
  }
  chooseFocus(plans,recent,matchGear){
    const gear=this.knowledgeEffect;
    if(gear){
      const preferred=plans.filter(({entry})=>(entry.classId===gear.classId)===matchGear);
      if(preferred.length)plans=preferred;
    }
    const fresh=plans.filter(({entry})=>!recent.has(entry.id));
    return this.choose(fresh.length?fresh:plans);
  }
  availableProfiles(type,level){
    const weights=difficultyWeights(level);
    return profiles.flatMap(([id,profile],index)=>{
      if(!weights[index])return [];
      const plans=questionCandidates(this.catalog,type,id,profile);
      return plans.length?[{id,profile,plans,weight:weights[index]}]:[];
    });
  }
  generate(level,forcedType,bonus=false) {
    const all=bonus?RULESET.takeover.types:Object.keys(RULESET.questionTypes);
    if(forcedType&&!all.includes(forcedType))throw new Error('未知の問題形式');
    const limit=RULESET.maxConsecutiveSameType;
    const allowed=all.filter(type=>!(this.types.length>=limit&&this.types.slice(-limit).every(t=>t===type)));
    const weightedTypes=types=>types.flatMap(type=>{
      const available=this.availableProfiles(type,bonus?1:level);
      return available.length?[{type,available,weight:RULESET.questionTypes[type].weight}]:[];
    });
    const forced=forcedType&&weightedTypes([forcedType])[0];
    const chosen=forced||this.weighted(weightedTypes(allowed));
    if(!chosen)throw new Error('有効な問題を生成できません。NDCデータを確認してください。');
    const selected=this.weighted(chosen.available);
    const matchGear=Boolean(this.knowledgeEffect&&this.rng()<this.knowledgeEffect.probability);
    const recent=new Set(this.history.slice(-RULESET.recentEntryWindow).flatMap(q=>q.focusIds));
    for(let attempt=0;attempt<RULESET.generationAttemptLimit;attempt++){
      const q=this.make(chosen.type,level,selected,attempt<6?recent:new Set(),matchGear);
      const fixedTarget=['sorting','matching','multiple_choice','find_pair','higher_lower'].includes(q.type)?'':q.target.id;
      const variant=q.wrongCode?.id??q.prefix??q.prefixLength??q.direction??'';
      const sources=q.type==='true_false'?[q.pairCode.id,q.pairLabel.id]:
        q.type==='number_build'?[q.target.id]:[...q.sourceEntryIds].sort();
      q.fingerprint=JSON.stringify([q.type,variant,fixedTarget,sources]);
      if(attempt<12&&this.history.some(x=>x.fingerprint===q.fingerprint))continue;
      q.id='q'+(++this.serial);this.history.push(q);this.history=this.history.slice(-30);this.types.push(q.type);return q;
    }
    throw new Error('有効な問題を生成できません。NDCデータを確認してください。');
  }
  sample(items,count,recent){
    const fresh=items.filter(entry=>!recent.has(entry.id));
    const pool=fresh.length>=count?fresh:items;
    return count===1?[this.choose(pool)]:shuffle(pool,this.rng).slice(0,count);
  }
  chooseEntries(plan,recent,nearby){
    const {entry:target,bucket,others}=plan;
    const [correctCount,...counts]=this.choose(plan.patterns);
    const correct=correctCount===1?[target]:[target,...this.sample(bucket.filter(entry=>entry!==target),correctCount-1,recent)];
    const decoys=[],groups=[...others];
    for(const count of counts){
      const eligible=groups.filter(group=>group.length>=count);
      let group,entries;
      if(nearby){
        const ranked=shuffle(eligible,this.rng).map(group=>({group,entries:this.sample(group,1,recent)}))
          .sort((a,b)=>codeGap(target,a.entries[0])-codeGap(target,b.entries[0]));
        ({group,entries}=this.choose(ranked.slice(0,nearby)));
      }else{
        group=this.choose(eligible);entries=this.sample(group,count,recent);
      }
      decoys.push(...entries);groups.splice(groups.indexOf(group),1);
    }
    return {correct,decoys};
  }
  make(type,level,selected,recent,matchGear) {
    const {id,profile,plans}=selected;
    const plan=this.chooseFocus(plans,recent,matchGear),target=plan.entry;
    const {depth,knowledgeDepth}=profile;
    const nearby=type==='sorting'||type==='higher_lower'?profile.nearby:0;
    const {correct,decoys}=this.chooseEntries(plan,recent,nearby);
    const entries=[...correct,...decoys];
    const q={type,level,profile:id,depth,knowledgeDepth,target,sourceEntryIds:ids(entries),focusIds:[target.id]};
    if(type==='true_false'||type==='single_choice'){
      q.direction=this.rng()<.5?'code_to_label':'label_to_code';
      if(type==='true_false'){
        q.solution=this.rng()<.5;
        const other=q.solution?target:decoys[0];
        q.pairCode=q.direction==='code_to_label'?target:other;
        q.pairLabel=q.direction==='code_to_label'?other:target;
        q.sourceEntryIds=[...new Set([q.pairCode.id,q.pairLabel.id])];
        q.prompt='この組み合わせは正しい？';
      }else{
        q.options=shuffle(entries,this.rng);q.solution=target.id;
        q.prompt=q.direction==='code_to_label'?'この分類番号が表す主題は？':'この主題の分類番号は？';
      }
    }else if(type==='find_error'){
      q.wrongCode=decoys[0];
      q.options=shuffle([target,...decoys.slice(1)],this.rng);q.solution=target.id;
      q.prompt='番号と主題が合っていない組はどれ？';
    }else if(type==='higher_lower'){
      const larger=this.rng()<.5,other=decoys[0];
      q.direction=larger?'higher':'lower';
      q.options=shuffle(entries,this.rng);q.solution=((target.code>other.code)===larger?target:other).id;
      q.prompt=`分類番号が${larger?'大きい':'小さい'}主題はどっち？`;
    }else if(type==='find_pair'||type==='multiple_choice'){
      q.options=shuffle(entries,this.rng);q.solution=ids(correct).sort();
      q.focusIds=ids(correct);
      if(type==='find_pair'){
        q.prefixLength=knowledgeDepth;
        q.prompt=`分類番号の先頭${knowledgeDepth}桁が同じ主題を2つ選べ`;
      }else{
        q.prefix=target.code.slice(0,knowledgeDepth);
        q.prompt=`分類番号が${q.prefix}から始まる主題をすべて選べ`;
      }
    }else if(type==='number_build'){
      const digit=knowledgeDepth-1;
      q.pattern=numberPattern(target.code,digit);
      const cards=[...target.code,...decoys.map(entry=>entry.code[digit])].map((digit,i)=>({id:`digit-${i}`,digit}));
      q.cards=shuffle(cards,this.rng);q.solution=ids(cards.slice(0,3));
      q.prompt=`分類番号を3桁で作ろう（${q.pattern}）`;
    }else if(type==='sorting'){
      q.focusIds=ids(entries);
      q.solution=ids([...entries].sort((a,b)=>a.code.localeCompare(b.code)));
      q.items=shuffle(entries,this.rng);if(same(ids(q.items),q.solution))q.items.push(q.items.shift());
      q.prompt='分類番号の小さい順に並べよう';
    }else{
      q.focusIds=ids(entries);
      q.left=shuffle(entries,this.rng);q.right=shuffle(entries,this.rng);
      if(same(ids(q.left),ids(q.right)))q.right.push(q.right.shift());
      q.solution=Object.fromEntries(entries.map(e=>[e.id,e.id]));q.prompt='分類番号と主題をつなごう';
    }
    return q;
  }
}
export function judge(q,answer){
  if(q.type==='true_false')return typeof answer==='boolean'&&q.solution===answer;
  if(['single_choice','find_error','higher_lower'].includes(q.type))return q.solution===answer;
  if(q.type==='multiple_choice'||q.type==='find_pair')return Array.isArray(answer)&&same([...answer].sort(),q.solution);
  if(q.type==='number_build'){
    if(!Array.isArray(answer)||answer.length!==3||new Set(answer).size!==3)return false;
    return answer.map(id=>q.cards.find(card=>card.id===id)?.digit).join('')===q.target.code;
  }
  if(q.type==='sorting')return Array.isArray(answer)&&same(answer,q.solution);
  return q.type==='matching'&&!!answer&&Object.keys(answer).length===Object.keys(q.solution).length&&Object.entries(q.solution).every(([l,r])=>answer[l]===r);
}
