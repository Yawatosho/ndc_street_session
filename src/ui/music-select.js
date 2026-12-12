import {ASSETS} from '../config/assets.js?v=0e12fb050401a4f0';


export function vinylDisc(track){
  return `<span class="vinyl-disc" aria-hidden="true"><span class="vinyl-label"><img src="${track.artwork}" alt="" draggable="false"></span></span>`;
}

export function mountMusicSelect(root,{tracks,utilities,onSelect,onBack,onLaunch}){
  const discs=tracks.map(track=>`<div class="music-disc" style="--label-color:${track.color}">${vinylDisc(track)}</div>`).join('');
  root.innerHTML=`<div class="music-room">
    <header class="gear-header music-header">
      <div class="gear-heading"><small>ARCADE</small><h1 id="music-heading" tabindex="-1">MUSIC SELECT</h1></div>
      <div class="gear-logo header-wordmark"><img src="${ASSETS.titleLogo}" alt="NDC STREET SESSION"></div>
    </header>
    <main class="music-floor" aria-labelledby="music-heading">
      <div class="music-carousel" role="group" aria-label="曲を切り替える">
        <div class="music-discs" aria-hidden="true">${discs}</div>
        <button class="music-arrow music-prev" type="button" data-music-step="-1" aria-label="前の曲"><span aria-hidden="true">‹</span></button>
        <button class="music-arrow music-next" type="button" data-music-step="1" aria-label="次の曲"><span aria-hidden="true">›</span></button>
      </div>
      <div class="music-caption">
        <span class="music-position" aria-hidden="true"></span>
        <div class="music-details" aria-live="polite" aria-atomic="true">
          <h2 class="music-title"></h2>
          <p><span class="music-genre"></span><span class="music-bpm"></span></p>
        </div>
        <button class="music-preview" type="button" data-music-preview>▶ 試聴</button>
      </div>
    </main>
    <footer class="gear-dock music-dock">
      <button class="gear-back" type="button" data-action="back-to-gear">← ギアに戻る</button>
      <button class="gear-launch" type="button" data-action="launch">セッション開始 <b aria-hidden="true">→</b></button>
      <div class="gear-utilities">${utilities}</div>
    </footer>
  </div>`;

  const room=root.querySelector('.music-room');
  const carousel=room.querySelector('.music-carousel');
  const records=[...carousel.querySelectorAll('.music-disc')];
  const position=room.querySelector('.music-position');
  const title=room.querySelector('.music-title');
  const genre=room.querySelector('.music-genre');
  const bpm=room.querySelector('.music-bpm');
  const preview=room.querySelector('[data-music-preview]');
  const count=tracks.length;
  let index=-1;
  const step=direction=>onSelect(tracks[(index+direction+count)%count].id);
  for(const arrow of carousel.querySelectorAll('[data-music-step]')){
    arrow.addEventListener('click',()=>step(Number(arrow.dataset.musicStep)));
  }
  preview.addEventListener('click',()=>onSelect());
  room.querySelector('[data-action=back-to-gear]').addEventListener('click',onBack);
  room.querySelector('[data-action=launch]').addEventListener('click',onLaunch);
  room.addEventListener('keydown',event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();
    step(event.key==='ArrowLeft'?-1:1);
  });

  let swipe;
  carousel.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.pointerType==='mouse'||event.target.closest('button'))return;
    swipe={id:event.pointerId,x:event.clientX,y:event.clientY};
    carousel.setPointerCapture(event.pointerId);
  });
  function release(){
    swipe=undefined;
    carousel.classList.remove('scrubbing');
    carousel.style.removeProperty('--drag');
  }
  carousel.addEventListener('pointermove',event=>{
    if(swipe?.id!==event.pointerId)return;
    const dx=event.clientX-swipe.x;
    const w=carousel.getBoundingClientRect().width;
    carousel.classList.add('scrubbing');
    carousel.style.setProperty('--drag',Math.max(-.35,Math.min(.35,dx/w))*carousel.clientWidth+'px');
  });
  carousel.addEventListener('pointerup',event=>{
    if(swipe?.id!==event.pointerId)return;
    const dx=event.clientX-swipe.x;
    const dy=event.clientY-swipe.y;
    release();
    if(Math.abs(dx)>=28&&Math.abs(dx)>Math.abs(dy))step(dx<0?1:-1);
  });
  carousel.addEventListener('lostpointercapture',event=>{
    if(swipe?.id===event.pointerId)release();
  });
  return (id,muted,spinning)=>{
    const initial=index===-1;
    const nextIndex=tracks.findIndex(track=>track.id===id);
    if(nextIndex!==index){
      index=nextIndex;
      const track=tracks[index];
      const half=Math.floor(count/2);
      records.forEach((record,i)=>{
        record.dataset.position=(i-index+count+half)%count-half;
      });
      room.style.setProperty('--track-color',track.color);
      position.textContent=`${String(index+1).padStart(2,'0')} / ${String(count).padStart(2,'0')}`;
      title.textContent=track.title;
      room.dataset.track=track.id;
      genre.textContent=track.genre;
      bpm.textContent=`${track.bpm} BPM`;
    }
    records.forEach((record,i)=>record.classList.toggle('is-spinning',i===index&&spinning));
    preview.textContent=muted?'ミュート中':spinning?'■ 試聴を停止':'▶ 試聴';
    preview.disabled=muted;
    if(initial)room.querySelector('#music-heading').focus({preventScroll:true});
  };
}
