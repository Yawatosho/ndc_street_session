export const RULESET = Object.freeze({
  version: '0.4.2-ndc9', initialTimeMs: 30000, maxTimeMs: 45000, wrongPenaltyMs: 2000,
  baseScoreCoefficient: 100, baseScoreExponent: 2, comboCoefficient: 10, correctPerLevel: 5,
  comboMilestones: {5:'GOOD GROOVE',10:'ON FIRE',20:'FEVER',30:'OVERDRIVE',50:'LEGENDARY'},
  takeover: Object.freeze({charge:20, audioLeadCorrect:5, questions:10, multiplier:2, feedbackMs:350, missMs:500, summaryMs:1050, chargeMs:220, freezeMs:900, cutinMs:2050, types:['true_false','single_choice','higher_lower']}),
  feedbackMs: 600, maxConsecutiveSameType: 2, recentEntryWindow: 5, generationAttemptLimit: 20, historyLimit: 20,
  questionTypes: {
    true_false: {weight:20,timeAddMs:2000,name:'TRUE OR FALSE',ja:'○×'},
    single_choice: {weight:25,timeAddMs:5000,name:'SINGLE CHOICE',ja:'四択'},
    multiple_choice: {weight:5,timeAddMs:8000,name:'MULTIPLE CHOICE',ja:'多答'},
    sorting: {weight:5,timeAddMs:8000,name:'SORTING',ja:'並べ替え'},
    matching: {weight:5,timeAddMs:10000,name:'MATCHING',ja:'線つなぎ'},
    find_error: {weight:10,timeAddMs:6000,name:'FIND THE ERROR',ja:'間違い探し'},
    find_pair: {weight:8,timeAddMs:8000,name:'FIND THE PAIR',ja:'仲間探し'},
    higher_lower: {weight:15,timeAddMs:3000,name:'HIGHER OR LOWER',ja:'大小比較'},
    number_build: {weight:7,timeAddMs:7000,name:'NUMBER BUILD',ja:'数字組み立て'},
  },
  multiChoice:{options:8,minCorrect:1,maxCorrect:4}, sortingItems:4,matchingPairs:4,
  levelTimeFactor:[1,1,1,1,1,.9,.8,.7,.6,.5],
});
export const DIFFICULTY_PROFILES = {
  D1: {depth:1, knowledgeDepth:1, nearby:0, numberDecoys:1},
  D2: {depth:2, knowledgeDepth:1, nearby:0, numberDecoys:2},
  D3: {depth:2, knowledgeDepth:2, nearby:4, numberDecoys:2},
  D4: {depth:3, knowledgeDepth:1, nearby:0, numberDecoys:2},
  D5: {depth:3, knowledgeDepth:2, nearby:4, numberDecoys:2},
  D6: {depth:3, knowledgeDepth:3, nearby:3, numberDecoys:3},
};
export const LEVEL_DIFFICULTY_WEIGHTS = [
  // D1 D2 D3 D4 D5 D6
  [  80,20, 0, 0, 0, 0],
  [  40,50,10, 0, 0, 0],
  [  20,40,40, 0, 0, 0],
  [  10,25,50,15, 0, 0],
  [   5,20,45,20,10, 0],
  [   5,15,40,20,15, 5],
  [   5,10,35,20,20,10],
  [   5,10,30,15,25,15],
  [   5,10,25,15,25,20],
  [   5,10,20,15,25,25],
];
export const difficultyWeights = level => LEVEL_DIFFICULTY_WEIGHTS[Math.min(10,Math.max(1,level))-1];
const levelNames=['WARM UP','GROOVE','HEAT UP','HIGH PRESSURE','MASTER'];
export const levelName = level => levelNames[level-1]??'OVERDRIVE';
export const timeFactor = level => RULESET.levelTimeFactor[Math.min(10,Math.max(1,level))-1];
export const baseScoreForLevel = level => RULESET.baseScoreCoefficient * level**RULESET.baseScoreExponent;

export function scoreForCorrect(level,combo,boost={},multiplier=1){
  const baseScore=baseScoreForLevel(level);
  const comboBonus=RULESET.comboCoefficient * (combo-1)**2;
  const gearBonus=Math.round(baseScore*(boost.baseBonusRate??0))+Math.round(comboBonus*((boost.comboMultiplier??1)-1));
  return {
    gain:(baseScore+comboBonus+gearBonus)*multiplier,
    gearScore:gearBonus*multiplier,
  };
}


export function feedbackDuration(outcome){
  if(outcome.bonus)return outcome.correct?RULESET.takeover.feedbackMs:RULESET.takeover.missMs;
  if(!outcome.correct)return 1000;
  if(outcome.levelUp)return 950;
  return outcome.milestone?850:RULESET.feedbackMs;
}
