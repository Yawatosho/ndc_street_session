const stage=document.querySelector('#app');
const html=document.documentElement;
export const portraitTouch=matchMedia('(orientation: portrait) and (any-pointer: coarse)');

function fitStage(){
  const scale=Math.min(document.body.clientWidth/1920,document.body.clientHeight/1080);
  html.style.setProperty('--stage-scale',scale);
}
fitStage();
new ResizeObserver(fitStage).observe(document.body);

export function fullscreenButton(){
  const active=Boolean(document.fullscreenElement);
  const corners=active?'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6':'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6';
  return `<button class="fullscreen-button" data-action="fullscreen" aria-pressed="${active}" aria-label="全画面表示"${document.fullscreenEnabled?'':' disabled'}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="${corners}"/></svg>
    ${active?'全画面解除':'全画面'}
  </button>`;
}

export async function toggleFullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await html.requestFullscreen();
  }catch{
    stage.querySelector('.fullscreen-note')?.remove();
    const note=document.createElement('p');
    note.className='fullscreen-note';
    note.setAttribute('role','status');
    note.textContent='全画面表示を切り替えられませんでした。';
    stage.append(note);
    setTimeout(()=>note.remove(),3000);
  }
}
document.addEventListener('fullscreenchange',()=>{
  fitStage();
  const button=stage.querySelector('.fullscreen-button');
  if(!button)return;
  const focused=document.activeElement===button;
  button.outerHTML=fullscreenButton();
  if(focused)stage.querySelector('.fullscreen-button')?.focus({preventScroll:true});
});
