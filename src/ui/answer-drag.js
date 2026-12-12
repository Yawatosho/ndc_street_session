// Coordinates from pointer events are in viewport pixels; the game board is scaled.
function sortPreview(list, row, start, moveItem, onStep) {
  const rows = [...list.children];
  const slots = rows.map(item => item.getBoundingClientRect());
  const from = rows.indexOf(row);
  const slot = slots[from];
  const scale = list.getBoundingClientRect().width / list.offsetWidth;
  const gap = parseFloat(getComputedStyle(list).rowGap);
  const offsets = slots.map((rect,i) => i > from ? rect.bottom-slot.bottom : rect.top-slot.top);
  let to = from;
  return {
    move(e) {
      row.classList.add('lifted');
      const dy = Math.max(slots[0].top-slot.top, Math.min(slots.at(-1).bottom-slot.bottom, e.clientY-start.clientY));
      const previous=to;
      to = offsets.reduce((best,y,i) => Math.abs(y-dy)<Math.abs(offsets[best]-dy)?i:best, from);
      if(to!==previous)onStep();
      rows.forEach((item,i) => {
        const shift = i > from && i <= to ? -1 : i < from && i >= to ? 1 : 0;
        item.style.transform = 'translateY(' + (i === from ? dy/scale : shift*(slot.height/scale+gap)) + 'px)';
        item.querySelector('.sort-rank').textContent = 1 + (i === from ? to : i + shift);
      });
    },
    clear() {
      row.classList.remove('lifted');
      rows.forEach((item,i) => {item.style.transform=''; item.querySelector('.sort-rank').textContent=i+1;});
    },
    commit() { moveItem(from,to); }
  };
}

function linkPreview(board, source, pair) {
  const fromLeft = source.hasAttribute('data-left');
  const svg = board.querySelector('svg');
  const path = document.createElementNS(svg.namespaceURI,'path');
  path.classList.add('live-link');
  let target;
  function socket(button,onLeft) {
    const rect = button.getBoundingClientRect();
    return new DOMPoint(onLeft ? rect.right : rect.left, rect.top+rect.height/2);
  }
  return {
    move(e) {
      target?.classList.remove('link-target');
      target=document.elementFromPoint(e.clientX,e.clientY)?.closest(fromLeft?'[data-right]':'[data-left]');
      if(!board.contains(target??null)){
        target=null;
        let distance=e.pointerType==='touch'?16:7;
        for(const button of board.querySelectorAll(fromLeft?'[data-right]':'[data-left]')){
          const r=button.getBoundingClientRect();
          const d=Math.hypot(Math.max(r.left-e.clientX,e.clientX-r.right,0),Math.max(r.top-e.clientY,e.clientY-r.bottom,0));
          if(d<distance){distance=d;target=button;}
        }
      }
      target?.classList.add('link-target');
      source.classList.add('link-origin');
      const matrix=svg.getScreenCTM().inverse();
      const a=socket(source,fromLeft).matrixTransform(matrix);
      const b=(target?socket(target,!fromLeft):new DOMPoint(e.clientX,e.clientY)).matrixTransform(matrix);
      const bend=fromLeft?30:-30;
      path.setAttribute('d',`M${a.x} ${a.y} C${a.x+bend} ${a.y},${b.x-bend} ${b.y},${b.x} ${b.y}`);
      if(!path.isConnected)svg.append(path);
    },
    clear() { source.classList.remove('link-origin'); target?.classList.remove('link-target'); path.remove(); },
    commit() { if(target)pair((fromLeft?source:target).dataset.left,(fromLeft?target:source).dataset.right); }
  };
}

export function bindAnswerDrag(board, enabled, moveItem, pair, onStep=()=>{}) {
  let drag, suppressClick=false;
  function end(commit=false) {
    if(!drag)return;
    const {preview,active,source,id}=drag;
    drag=null;
    if(source.hasPointerCapture(id))source.releasePointerCapture(id);
    if(active) {
      suppressClick=true;
      preview.clear();
      if(commit&&enabled())preview.commit();
    }
  }
  board.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||drag||!enabled())return;
    suppressClick=false;
    if(e.target.closest('[data-move]'))return;
    const source=e.target.closest('[data-sort-id],[data-left],[data-right]');
    if(!source)return;
    const preview=source.hasAttribute('data-sort-id')?sortPreview(board,source,e,moveItem,onStep):linkPreview(board,source,pair);
    drag={source,preview,id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
    source.setPointerCapture(e.pointerId);
  });
  function follow(e) {
    if(!drag||drag.id!==e.pointerId)return;
    if(!enabled()){end();return;}
    if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<(e.pointerType==='touch'?8:4))return;
    drag.active=true;
    drag.preview.move(e);
  }
  board.addEventListener('pointermove',follow);
  board.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){follow(e);end(true);}});
  for(const type of ['lostpointercapture','pointercancel'])board.addEventListener(type,e=>{if(drag?.id===e.pointerId)end();});
  board.addEventListener('click',e=>{
    if(suppressClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}
  },true);
  return ()=>end();
}
