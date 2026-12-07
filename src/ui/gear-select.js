import {GEAR,gearItem} from '../config/gear.js?v=3a349e1b61d0389b';
import {ASSETS} from '../config/assets.js?v=3a349e1b61d0389b';

const slotNames={knowledge:'KNOWLEDGE GEAR',boost:'BOOST GEAR'};
const slotHints={knowledge:'出題分野を選ぶ',boost:'プレイ効果を選ぶ'};

function rack(slot){
  const tiles=GEAR[slot].map(item=>`<button type="button" class="gear-tile" data-slot="${slot}" data-item="${item.id}" aria-label="${item.name}、${item.label}。 ${item.detail}">
    <img src="${item.image}" alt="" draggable="false">
    <span class="tile-label">${item.tag?`<small>${item.tag}</small>`:''}${item.label}</span>
    <i class="tile-check" aria-hidden="true">✓</i>
  </button>`).join('');
  return `<section class="gear-rack rack-${slot}" aria-labelledby="rack-${slot}">
    <header><h2 id="rack-${slot}">${slotNames[slot]}</h2><p>${slotHints[slot]}</p>
      <button type="button" class="gear-none" data-slot="${slot}" data-item="" aria-label="${slotNames[slot]} 装備なし">装備なし</button>
    </header><div class="gear-tiles">${tiles}</div></section>`;
}

function preview(slot,item){
  const tag=item?(item.tag?item.tag+' ／ '+item.label:item.label):slotNames[slot];
  return `<div class="gear-display" data-preview-slot="${slot}">
    <div class="gear-vinyl" aria-hidden="true"></div>
    <img class="gear-hero ${item?'':'unequipped'}" src="${item?.image??ASSETS.arcade.detective.focus}" alt="">
    <div class="gear-caption"><span>${tag}</span><h2>${item?.name??'装備なし'}</h2>
    <p>${item?.detail??(slot==='knowledge'?'通常の出題バランスでプレイ。':'追加効果を付けずにプレイ。')}</p></div>
  </div>`;
}

export function mountGearSelect(root,{loadout,utilities,selectSound,onNext}){
  const draft={...loadout};
  root.innerHTML=`<div class="gear-room">
    <header class="gear-header"><div class="gear-heading"><small>ARCADE</small><h1>GEAR SELECT</h1></div>
      <div class="gear-logo header-wordmark"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"></div>
    </header>
    <main class="gear-floor">
      <aside class="gear-feature" aria-label="アイテム詳細"></aside>
      <div class="gear-stock">${rack('knowledge')}${rack('boost')}</div>
    </main>
    <footer class="gear-dock"><button class="gear-back" data-action="title">← タイトル</button>
      <div class="gear-equipped" aria-label="選択中の装備" aria-live="polite"></div>
      <button class="gear-launch" data-action="select-music">曲を選ぶ <b aria-hidden="true">→</b></button>
      <div class="gear-utilities">${utilities}</div>
    </footer></div>`;
  const room=root.querySelector('.gear-room'),feature=room.querySelector('.gear-feature');
  let previewKey;
  function show(slot,id){
    const key=slot+'-'+id;
    if(key===previewKey)return;
    previewKey=key;
    feature.innerHTML=preview(slot,gearItem(slot,id));
  }
  function update(){
    room.querySelectorAll('[data-item]').forEach(button=>{
      button.setAttribute('aria-pressed',String((button.dataset.item||null)===draft[button.dataset.slot]));
    });
    room.querySelector('.gear-equipped').innerHTML=Object.entries(draft).map(([slot,id])=>{
      const item=gearItem(slot,id);
      return `<span><small>${slotNames[slot]}</small><b>${item?.name??'装備なし'}</b></span>`;
    }).join('');
  }
  const inspect=e=>{
    const button=e.target.closest('[data-item]');
    if(button)show(button.dataset.slot,button.dataset.item);
  };
  room.addEventListener('pointerover',inspect);
  room.addEventListener('focusin',inspect);
  room.addEventListener('keydown',e=>{
    const tile=e.target.closest('.gear-tile');
    if(!tile)return;
    const tiles=[...tile.parentElement.children],index=tiles.indexOf(tile);
    const columns=getComputedStyle(tile.parentElement).gridTemplateColumns.split(' ').length;
    const offset={ArrowRight:1,ArrowLeft:-1,ArrowUp:-columns,ArrowDown:columns}[e.key];
    if(offset===undefined)return;
    e.preventDefault();tiles[(index+offset+tiles.length)%tiles.length].focus();
  });
  room.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-item')){
      const {slot,item}=button.dataset;
      show(slot,item);
      if(draft[slot]===(item||null))return;
      draft[slot]=item||null;update();selectSound();
    }else if(button.dataset.action==='select-music'){
      onNext({...draft});
    }
  });
  const first=gearItem('knowledge',draft.knowledge)??gearItem('boost',draft.boost)??GEAR.knowledge[0];
  show(first.slot,first.id);update();
  room.querySelector('.gear-launch').focus({preventScroll:true});
}
