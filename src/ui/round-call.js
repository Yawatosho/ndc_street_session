import {ASSETS} from '../config/assets.js';
import {vinylDisc} from './music-select.js?v=music-3&logo=4';

// Carry the existing turntable between views in viewport coordinates. The stage
// is scaled on desktop and becomes an unscaled portrait layout on phones.
export function carryRecord(from, record) {
  if (!from || !record || !record.animate || document.documentElement.dataset.motion === 'reduced' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const to = record.getBoundingClientRect();
  if (!to.width || !from.width) return;
  const scale = record.offsetWidth / to.width;
  const x = (from.left + from.width / 2 - to.left - to.width / 2) * scale;
  const y = (from.top + from.height / 2 - to.top - to.height / 2) * scale;
  record.animate([
    {transform: `translate(${x}px,${y}px) scale(${from.width / to.width}) rotate(-24deg)`},
    {transform: 'none'},
  ], {duration: 430, easing: 'cubic-bezier(.19,.76,.24,1)'});
}

export function mountRoundCall(root, {track, recordRect, soundButton, onCue, onComplete, mode='ARCADE', round='01'}) {
  root.innerHTML = `<main class="round-poster" data-call="ready">
    <div class="round-venue" aria-hidden="true"></div>
    <div class="round-platter" aria-hidden="true">${vinylDisc(track)}</div>
    <div class="round-portrait" aria-hidden="true"><img src="${ASSETS.arcade.librarian.happy}" alt=""></div>
    <div class="round-copy">
      <p class="round-mode">${mode}</p>
      <h1 tabindex="-1" class="round-title">ROUND <b>${round}</b></h1>
      <div class="round-cue" role="status"><strong>READY?</strong></div>
    </div>
    <div class="round-footer">
      <div class="round-track"><i aria-hidden="true"></i><span></span></div>
      <div class="round-controls">${soundButton}<button type="button" data-action="skip-call">スキップ <b aria-hidden="true">›</b></button></div>
    </div>
  </main>`;
  const poster = root.querySelector('.round-poster');
  const beat = 60000 / track.bpm;
  poster.style.setProperty('--label-color', track.color);
  poster.style.setProperty('--beat', beat + 'ms');
  poster.querySelector('.round-track span').textContent = track.title;
  poster.querySelector('.round-title').focus({preventScroll: true});
  carryRecord(recordRect, poster.querySelector('.vinyl-disc'));

  poster.querySelector('[data-action=skip-call]').addEventListener('click',onComplete,{once:true});
  let timer;
  function play(call) {
    clearTimeout(timer);
    if (document.hidden) return;
    poster.dataset.call = call;
    poster.querySelector('.round-cue strong').textContent = call === 'ready' ? 'READY?' : "LET’S GO!";
    onCue(call === 'ready' ? 'round_ready' : 'session_start');
    timer = setTimeout(call === 'ready' ? () => play('go') : onComplete, beat * 2);
  }
  const resume = () => play(poster.dataset.call);
  document.addEventListener('visibilitychange', resume);
  play('ready');
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', resume);
  };
}
