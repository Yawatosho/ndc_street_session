// Stable item IDs are saved independently of names, artwork and tuning.
const art=id=>new URL('../../assets/gear/'+id+'.webp',import.meta.url).href;
const gearArt=id=>({image:art(id),thumbnail:art('thumbs/'+id)});
const fields=[
  [0,'tablet','総記','ビートパッド'],[1,'notebook','哲学','思索のリングノート'],
  [2,'compass','歴史','アンティークコンパス'],[3,'newspaper','社会科学','ストリート・プレス'],
  [4,'lens','自然科学','フィールドルーペ'],[5,'tool','技術','ポケットマルチツール'],
  [6,'tote','産業','マーケットトート'],[7,'phones','芸術','スタジオヘッドホン'],
  [8,'dictionary','言語','ポケット辞書'],[9,'paperback','文学','路地裏の文庫本'],
];
const knowledge=fields.map(([digit,id,field,name])=>({
  id,slot:'knowledge',name,tag:digit+'類',label:field,...gearArt(id),
  effect:{classId:'ndc9:'+digit,probability:.30},
  detail:field+'を軸にした問題が約30％に。',
}));
const boost=[
  {id:'watch',name:'ビートウォッチ',label:'TIME BOOST',effect:{correctTimeMs:750},detail:'正解で残り時間をさらに0.75秒回復。上限45秒。'},
  {id:'sneaker',name:'ステップスニーカー',label:'COMBO BOOST',effect:{comboMultiplier:1.25},detail:'連続正解のコンボ加点が25％アップ。'},
  {id:'cap',name:'キープキャップ',label:'COMBO GUARD',effect:{guardUses:1},detail:'誤答時にコンボを1回だけキープ。時間ペナルティは通常どおり。'},
  {id:'sling',name:'ディグ・ショルダー',label:'SCORE BOOST',effect:{baseBonusRate:.45},detail:'正解時の基礎スコアが45％アップする。'},
].map(item=>({...item,slot:'boost',...gearArt(item.id)}));
export const GEAR={knowledge,boost};
export const gearItem=(slot,id)=>GEAR[slot]?.find(item=>item.id===id)??null;
export function cleanLoadout(value){
  return {knowledge:gearItem('knowledge',value?.knowledge)?.id??null,boost:gearItem('boost',value?.boost)?.id??null};
}
const storageKey='ndc:gear:v1';
export function readLoadout(storage){
  try{return cleanLoadout(JSON.parse(storage.getItem(storageKey)));}catch{return cleanLoadout(null);}
}
export function saveLoadout(storage,loadout){
  try{storage.setItem(storageKey,JSON.stringify(cleanLoadout(loadout)));return true;}catch{return false;}
}
