import {RULESET, levelName} from '../config/rules.js?v=421cd3c351822915';
import {LENGTH, StorySession} from '../game/story.js?v=421cd3c351822915';

export function mountSessionHud(root, session, refreshPortrait) {
  const get = selector => root.querySelector(selector);
  if (session instanceof StorySession) {
    const counter = get('#story-count');
    const markers = root.querySelectorAll('.story-markers i');
    return {update() {
      counter.textContent = 'QUESTION ' + String(session.questionNumber).padStart(2,'0') + ' / ' + LENGTH;
      markers.forEach((marker, i) => {
        const answer = session.answers[i];
        marker.textContent = answer === undefined ? '' : answer ? '○' : '×';
        marker.className = answer === undefined ? (i === session.questionNumber-1 ? 'current' : '') : answer ? 'right' : 'miss';
      });
    }};
  }

  const score = get('#score'), combo = get('#combo'), progress = get('.progress');
  const time = get('#time'), track = get('.time-track'), bar = track.querySelector('i');
  const panel = get('.time-panel'), navigator = get('#navigator');
  let previous, lowShown = false;

  function updateTime(force = false) {
    const seconds = session.remainingMs / 1000;
    const value = seconds.toFixed(1);
    const low = seconds <= 10;
    if (!force && previous === value && low === lowShown) return;
    previous = value;
    time.textContent = value;
    bar.style.width = session.remainingMs / RULESET.maxTimeMs * 100 + '%';
    track.setAttribute('aria-valuenow', value);
    panel.classList.toggle('danger', low);
    if (low && !lowShown) navigator.textContent = '残り10秒以下！ あわてず、次の一問へ。';
    lowShown = low;
    refreshPortrait();
  }

  function update() {
    const value = Math.floor(session.score).toLocaleString('en-US');
    score.textContent = value;
    score.dataset.leading = '0'.repeat(Math.max(0, 5-value.length));
    score.style.setProperty('--digits', Math.max(5, value.length));
    combo.textContent = String(session.combo).padStart(2,'0');
    combo.style.setProperty('--digits', String(session.combo).length+1);
    get('#correct-count').textContent = session.correctCount + ' CORRECT';
    get('#level').textContent = 'LEVEL ' + String(session.level).padStart(2,'0');
    get('#level-name').textContent = levelName(session.level);
    const count = session.correctCount % RULESET.correctPerLevel;
    progress.querySelectorAll('i').forEach((mark,i) => mark.classList.toggle('filled', i<count));
    progress.setAttribute('aria-label', '次のレベルまで '+count+'/'+RULESET.correctPerLevel+' 正解');
    updateTime(true);
  }
  return {update, updateTime};
}
