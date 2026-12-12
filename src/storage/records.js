import {RULESET} from '../config/rules.js?v=0e12fb050401a4f0';
const keyFor=version=>'ndc-street-session:records:'+version;
export const RECORD_KEY=keyFor(RULESET.version);
export const PREVIOUS_RULESET_VERSIONS=['0.4.1-ndc9','0.4.0-ndc9','0.3.0-ndc9'];
const empty=()=>({bestScore:0,bestCorrect:0,bestCombo:0,history:[]});
const nonnegative=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:0;
const valid=(r,version)=>r&&r.rulesetVersion===version&&['score','correctCount','maxCombo','reachedLevel','playTimeMs'].every(k=>Number.isFinite(r[k])&&r[k]>=0)&&typeof r.finishedAt==='string';
export function readRecords(storage,version=RULESET.version){
  try{const r=JSON.parse(storage.getItem(keyFor(version)));if(!r||!Array.isArray(r.history))return empty();return {bestScore:nonnegative(r.bestScore),bestCorrect:nonnegative(r.bestCorrect),bestCombo:nonnegative(r.bestCombo),history:r.history.filter(entry=>valid(entry,version)).slice(0,RULESET.historyLimit)};}catch{return empty();}
}
export function saveResult(result,storage){
  const records=readRecords(storage),newRecord=result.score>records.bestScore;
  records.bestScore=Math.max(records.bestScore,result.score);records.bestCorrect=Math.max(records.bestCorrect,result.correctCount);records.bestCombo=Math.max(records.bestCombo,result.maxCombo);
  records.history=[result,...records.history].slice(0,RULESET.historyLimit);
  let saved=true;try{storage.setItem(RECORD_KEY,JSON.stringify(records));}catch{saved=false;}
  return {records,newRecord,saved};
}
