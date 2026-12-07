import {RULESET} from '../config/rules.js?v=3a349e1b61d0389b';

function groupBy(items,keyOf){
  const groups=new Map();
  for(const item of items){
    const key=keyOf(item);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  return groups;
}

export function numberPattern(code,index){
  return code.slice(0,index)+'□'+code.slice(index+1);
}

function shapes(type,profile){
  if(type==='multiple_choice'||type==='find_pair'){
    if(profile.depth<=profile.knowledgeDepth)return [];
    if(type==='find_pair')return [[2,1,1,1,1]];
    const {options,minCorrect,maxCorrect}=RULESET.multiChoice;
    return Array.from({length:maxCorrect-minCorrect+1},(_,i)=>{
      const size=minCorrect+i;
      return Array.from({length:Math.ceil(options/size)},(_,j)=>Math.min(size,options-j*size));
    });
  }
  const count={
    true_false:2,single_choice:4,sorting:RULESET.sortingItems,matching:RULESET.matchingPairs,
    find_error:5,higher_lower:2,number_build:1+profile.numberDecoys,
  }[type];
  return [Array(count).fill(1)];
}

// Each outer group shares the known prefix. Inner groups differ at the digit
// that decides the answer. Number cards instead hold the other two digits fixed.
const cache=new WeakMap();
export function questionCandidates(catalog,type,id,profile){
  if(!cache.has(catalog))cache.set(catalog,new Map());
  const cached=cache.get(catalog),key=`${type}/${id}`;
  if(cached.has(key))return cached.get(key);
  const result=[];
  const patterns=shapes(type,profile);
  if(patterns.length){
    const digit=profile.knowledgeDepth-1;
    const scope=type==='number_build'?entry=>numberPattern(entry.code,digit):entry=>entry.code.slice(0,digit);
    const groups=groupBy(catalog.pools[profile.depth]??[],scope);
    for(const entries of groups.values()){
      const buckets=[...groupBy(entries,entry=>entry.code[digit]).values()];
      for(const bucket of buckets){
        const others=buckets.filter(group=>group!==bucket);
        const sizes=others.map(group=>group.length).sort((a,b)=>b-a);
        const valid=patterns.filter(([first,...rest])=>bucket.length>=first&&rest.every((count,i)=>sizes[i]>=count));
        if(valid.length)for(const entry of bucket)result.push({entry,bucket,others,patterns:valid});
      }
    }
  }
  cached.set(key,result);
  return result;
}
