import {ASSETS} from '../config/assets.js?v=0e12fb050401a4f0';
import {trackById} from '../config/music.js?v=0e12fb050401a4f0';
import {createKit, createPhrase} from './kit.js?v=0e12fb050401a4f0';
import {cues} from './cues.js?v=0e12fb050401a4f0';

const interfaceCues = new Set(['menu_open', 'menu_back', 'gear_select', 'gear_lock', 'record_flip', 'transport', 'input_on', 'input_off', 'link', 'boost_select', 'snap', 'linked_all']);
const voicePriority = {takeover_intro:5, takeover_combo:5, takeover_perfect:5, takeover_end:5, timeout_call: 5, correct: 3, incorrect: 3, time_low: 2, gear_select_intro: 3, music_select_intro: 3, round_ready: 3, session_start: 3, level_up: 3, combo_milestone: 4, session_end: 4, new_record: 5};
const assetUrl = path => new URL('../../assets/' + path, import.meta.url).href;
const settingsTheme = assetUrl('audio/setting.mp3');
const takeoverTheme = assetUrl('audio/takeover.mp3');
const blackoutClip = 'audio/fx/blackout.mp3';
const hornClip = 'audio/fx/airhorn.ogg';
const hornFallback = 'audio/fx/airhorn.wav';
const takeoverCorrectClips = ['01-smart-flick', '03-clack-cut', '05-chant-cut', '06-street-stab']
  .map(name => `audio/fx/takeover/${name}.wav`);
const resultTheme = assetUrl('audio/result.mp3');
const resolveClip = path => /^(?:[a-z]+:|\/)/i.test(path) ? path : assetUrl(path);

function gain(context, target, value = 1) {
  const node = context.createGain();
  node.gain.value = value;
  node.connect(target);
  return node;
}

export class AudioDirector {
  constructor(settings, manifest = ASSETS.audio) {
    this.previewRequest = 0;
    this.manifest = manifest;
    this.buffers = new Map();
    this.pendingLoads = new Map();
    this.preparedStoryTracks = new Map();
    this.lanes = new Map();
    this.scene = 0;
    this.lastInput = -Infinity;
    this.lastVoice = -Infinity;
    this.voiceEvent = null;
    this.voiceHistory = new Map();
    this.recentSpeakers = [];
    this.lastWarning = -Infinity;
    this.bgm = new Audio(trackById(settings.track).url);
    this.bgm.loop = true;
    this.bgm.preload = 'none';
    this.update(settings);
  }

  init() {
    const context = new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'interactive'});
    this.context = context;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 3;
    limiter.ratio.value = 8;
    limiter.attack.value = .003;
    limiter.release.value = .095;
    limiter.connect(context.destination);
    this.master = gain(context, limiter, this.settings.muted ? 0 : 1);
    this.se = gain(context, this.master, this.settings.seVolume);
    this.fxDuck = gain(context, this.se);
    this.music = gain(context, this.master, this.settings.bgmVolume);
    this.musicDuck = gain(context, this.music);
    this.kit = createKit(context);
    // Retain native media playback on browsers which cannot route this element.
    try {
      context.createMediaElementSource(this.bgm).connect(this.musicDuck);
      this.routedMusic = true;
      this.bgm.volume = 1;
    } catch {}
  }

  warmCues(...names) {
    if (!this.context || this.settings.muted || !this.settings.seVolume) return Promise.resolve();
    const paths = new Set(names.flatMap(name =>
      [this.manifest.voices?.[name], this.manifest.effects?.[name]].flat().filter(Boolean)));
    return Promise.all([...paths].map(path => this.preload(path)));
  }

  async preload(path) {
    if (!path || !this.context) return;
    if (this.pendingLoads.has(path)) return this.pendingLoads.get(path);
    if (this.buffers.has(path)) return;

    const request = (async () => {
      try {
        const response = await fetch(resolveClip(path));
        if (response.ok) this.buffers.set(path, await this.context.decodeAudioData(await response.arrayBuffer()));
      } catch {} // A missing or unsupported replacement keeps the synthesized cue.
    })();
    this.pendingLoads.set(path, request);
    try { await request; } finally { this.pendingLoads.delete(path); }
  }

  setPlaybackSession() {
    try {
      const session = globalThis.navigator?.audioSession;
      const type = this.settings.muted ? 'auto' : 'playback';
      if (session && session.type !== type) session.type = type;
    } catch {} // This browser may not expose audio session categories.
  }

  unlock(gesture = false) {
    if (gesture) this.setPlaybackSession();
    try {
      if (!this.context) this.init();
      // A resume requested before activation can stay pending until a later tap.
      if (this.context.state !== 'running') this.resuming = this.context.resume().catch(() => {});
    } catch {} // Music and gameplay still work without Web Audio.
    if (gesture && this.bgm.paused && this.canPlayMusic()) this.bgm.play().catch(() => {});
  }

  canPlayMusic() {
    return !this.suspended && this.takeoverPhase !== 'freeze' && (!this.settings.muted || !this.bgm.loop) &&
      (this.playing || this.previewing || this.inSettings || this.inSelection || this.inResult);
  }

  update(settings) {
    this.settings = settings;
    if (this.takeoverPhase === 'play' && !settings.muted) this.warmTakeover();
    const track = trackById(settings.track);
    this.hz = 440 * 2 ** ((track.cueNote - 69) / 12);
    this.grid = 60 / track.bpm / 4;
    let source = this.takeoverPhase === 'play' ? this.activeTakeoverUrl : (this.storySource || track.url);
    if (this.previewing) source = this.previewUrl;
    else {
      if (this.inResult && !this.playing) source = resultTheme;
      if (this.inSettings || (this.inSelection && !this.playing)) source = settingsTheme;
    }
    if (this.bgm.src !== source) this.bgm.src = source;
    this.bgm.volume = this.routedMusic ? 1 : settings.bgmVolume * (this.storyLevel ?? 1) * (this.voice ? .55 : 1);
    this.bgm.muted = settings.muted;
    if (this.context) {
      this.setPlaybackSession();
      const now = this.context.currentTime;
      this.master.gain.setTargetAtTime(settings.muted ? 0 : 1, now, .004);
      this.se.gain.setTargetAtTime(settings.seVolume, now, .008);
      this.music.gain.setTargetAtTime(settings.bgmVolume * (this.storyLevel ?? 1), now, this.storySource ? .1 : .012);
      if (!settings.seVolume || settings.muted) this.clear();
    }
    if ((settings.muted && this.bgm.loop) || this.takeoverPhase === 'freeze') { this.previewing = false; this.bgm.pause(); }
    else if (this.canPlayMusic()) this.bgm.play().catch(() => {});
  }

  setSuspended(value) {
    if (Boolean(this.suspended) === value) return;
    this.suspended = value;
    if (value) {
      this.clear();
      this.bgm.pause();
    } else this.update(this.settings);
  }

  setSettingsOpen(open) {
    this.inSettings = open;
    if (!open) this.stopPreview();
    this.update(this.settings);
    if (!open && !this.playing && !this.inSelection && !this.inResult) this.bgm.pause();
  }

  setSelectionOpen(open) {
    this.inSelection = open;
    this.update(this.settings);
    if (!open && !this.playing && !this.previewing && !this.inSettings && !this.inResult) this.bgm.pause();
  }

  setResultOpen(open) {
    this.inResult = open;
    this.update(this.settings);
    if (!open && !this.playing && !this.previewing && !this.inSettings && !this.inSelection) this.bgm.pause();
  }

  start() {
    if (this.playing) return;
    const continuing = this.previewing && !this.bgm.paused;
    this.previewRequest++;
    this.previewing = false;
    this.playing = true;
    if (!continuing) this.bgm.currentTime = 0;
    this.update(this.settings);
  }
  warmTakeover() {
    if (this.settings.muted) return;
    let blackoutReady;
    if (this.context && this.settings.seVolume) {
      blackoutReady = this.preload(blackoutClip);
      for (const path of takeoverCorrectClips) this.preload(path);
      this.preload(hornClip).then(() => {
        if (!this.buffers.get(hornClip)) this.preload(hornFallback);
      });
      this.warmCues('takeover_intro','takeover_end','takeover_perfect',
        ...[2,4,6,8].map(combo => 'takeover_combo_' + combo));
    }
    if (!this.takeoverUrl && !this.takeoverLoad) {
      this.takeoverLoad = fetch(takeoverTheme).then(async response => {
        if (response.ok) this.takeoverUrl = URL.createObjectURL(await response.blob());
      }).catch(() => {}).finally(() => { this.takeoverLoad = null; });
    }
    return blackoutReady;
  }

  playTakeoverSample(key, buffer, volume, delay = 0) {
    if (!buffer || !this.context || this.context.state !== 'running' ||
        this.settings.muted || !this.settings.seVolume || this.suspended || document.hidden) return;
    this.lanes.get(key)?.stop();
    const phrase = createPhrase(this.context, this.fxDuck, this.kit, () => {
      if (this.lanes.get(key) === phrase) this.lanes.delete(key);
    });
    this.lanes.set(key, phrase);
    phrase.sample(buffer, volume, delay);
  }

  playTakeoverHorn(delay = 0) {
    this.playTakeoverSample('horn', this.buffers.get(hornClip) || this.buffers.get(hornFallback), .65, delay);
  }

  freezeTakeover() {
    this.resumePosition = this.bgm.currentTime;
    this.takeoverPhase = 'freeze';
    this.bgm.pause();
    this.clear();
    this.playTakeoverSample('crt', this.buffers.get(blackoutClip), .48);
  }

  beginTakeover() {
    this.playing = true;
    this.activeTakeoverUrl = this.takeoverUrl || takeoverTheme;
    this.takeoverPhase = 'play';
    this.update(this.settings);
    this.playTakeoverHorn();
    this.event('takeover_intro');
  }

  endTakeover(perfect) {
    this.takeoverPhase = null;
    this.update(this.settings);
    this.bgm.currentTime = this.resumePosition || 0;
    if(perfect) this.playTakeoverHorn(.075);
    this.event(perfect?'takeover_perfect':'takeover_end');
  }

  warmStoryMusic(id) {
    if(this.settings.muted||!this.settings.bgmVolume)return Promise.resolve();
    if(this.preparedStoryTracks.has(id))return Promise.resolve();
    if(!this.storyMusicLoad){
      this.storyMusicLoad=fetch(assetUrl('audio/'+id+'.mp3')).then(async response=>{
        if(response.ok)this.preparedStoryTracks.set(id,URL.createObjectURL(await response.blob()));
      }).catch(()=>{}).finally(()=>{this.storyMusicLoad=null;});
    }
    return this.storyMusicLoad;
  }

  storyMusic(id, level=1, loop=true, {fadeIn=true}={}) {
    this.playing=true;
    if(this.storyTrack!==id||!this.storySource){
      this.storySource=this.preparedStoryTracks.get(id)||assetUrl('audio/'+id+'.mp3');
    }
    this.storyTrack=id;
    this.storyLevel=level;
    this.bgm.loop=loop;
    if(this.music && this.bgm.src!==this.storySource){
      this.music.gain.cancelScheduledValues(this.context.currentTime);
      this.music.gain.setValueAtTime(fadeIn?0:this.settings.bgmVolume*level,this.context.currentTime);
    }
    this.update(this.settings);
  }

  fadeStoryMusic(){
    if(this.music)this.music.gain.setTargetAtTime(0,this.context.currentTime,.12);
  }

  async storyLine(path){
    const token=this.storyLineToken=Symbol();
    this.lanes.get('story-line')?.stop();
    if(!path || !this.context)return;
    const scene=this.scene;
    await this.preload(path);
    if(token===this.storyLineToken && scene===this.scene)this.playTakeoverSample('story-line',this.buffers.get(path),.85);
  }

  stop() { this.storySource=null;this.storyLevel=1;this.bgm.loop=true;this.takeoverPhase = null; this.playing = false; this.previewing = false; this.bgm.pause(); }
  stopPreview() {
    this.previewRequest++;
    if (this.previewing) {
      this.previewing = false;
      if (this.inSettings || this.inSelection || this.inResult) this.update(this.settings);
      else this.bgm.pause();
    }
  }
  async playPreview(source = trackById(this.settings.track).url) {
    if (this.suspended || this.settings.muted || this.playing || this.previewing) return;
    const request = ++this.previewRequest;
    this.previewUrl = source;
    if (this.bgm.src !== source) this.bgm.src = source;
    this.bgm.currentTime = 0;
    this.previewing = true;
    try { await this.bgm.play(); } catch { if (request === this.previewRequest) this.stopPreview(); }
  }

  clear() {
    this.scene++;
    this.lanes.forEach(phrase => phrase.stop());
    this.lanes.clear();
    this.lastInput = this.lastWarning = this.lastVoice = -Infinity;
    if (this.voice) { this.voice.stop(); this.voice = null; this.duck(false); }
  }

  duck(speaking) {
    const now = this.context.currentTime;
    const time = speaking ? .018 : .085;
    if (!this.routedMusic) this.bgm.volume = this.settings.bgmVolume * (speaking ? .55 : 1);
    this.musicDuck.gain.setTargetAtTime(speaking ? .55 : 1, now, time);
    this.fxDuck.gain.setTargetAtTime(speaking ? .56 : 1, now, time);
  }

  speak(name, detail) {
    const verdict = name === 'correct' || name === 'incorrect';
    const priority = voicePriority[name] ?? 1;
    const now = this.context.currentTime;
    if (this.voice && priority < this.voiceRank && !verdict) return;
    const nextQuestion = name === 'question_start';
    if (nextQuestion && (this.voice || now - this.lastVoice < 2 || Math.random() >= .40)) return;
    if (priority === 1 && !nextQuestion) {
      if (this.voice && this.voiceEvent === name) return;
      if (this.voiceEvent !== 'question_start' && now - this.lastVoice < 1.15) return;
      if (Math.random() >= .85) return;
    }
    const voices = this.manifest.voices ?? {};
    const variant = name + '_' + detail.combo;
    const key = ['combo_milestone','takeover_combo'].includes(name) && voices[variant] ? variant : name;
    const candidates = [voices[key]].flat().filter(Boolean);
    for (const path of candidates) if (!this.buffers.has(path)) this.preload(path);
    const paths = candidates.filter(path => this.buffers.get(path));
    if (!paths.length) return;
    const speaker = path => path.split('/').pop().split('_')[0];
    const history = this.voiceHistory.get(key) ?? [];
    let options = paths.filter(path => !history.includes(path));
    if (!options.length) {
      const last = history.at(-1);
      history.length = 0;
      options = paths.filter(path => path !== last);
      if (!options.length) options = paths;
    }
    if (options.length > 1) options = options.filter(path => path !== this.lastVoicePath);
    const other = options.filter(path => !this.recentSpeakers.every(who => who === speaker(path)));
    if (this.recentSpeakers.length === 2 && other.length) options = other;
    const path = options[Math.floor(Math.random() * options.length)];
    this.lastVoicePath = path;
    history.push(path);
    this.voiceHistory.set(key, history);
    this.recentSpeakers = [...this.recentSpeakers.slice(-1), speaker(path)];
    this.voice?.stop();
    this.lastVoice = now;
    this.voiceRank = priority;
    this.voiceEvent = name;
    const voice = createPhrase(this.context, this.se, this.kit, () => {
      if (this.voice === voice) { this.voice = null; this.duck(false); }
    });
    this.voice = voice;
    this.duck(true);
    const buffer = this.buffers.get(path);
    voice.sample(buffer, .85);
    return buffer.duration;
  }

  event(name, detail = {}) {
    const suppressed = this.takeoverPhase === 'play' && !detail.finalStoryAnswer && ['correct','incorrect','question_start'].includes(name);
    const hasVoice = !suppressed && detail.voice !== false && (voicePriority[name] || this.manifest.voices?.[name]);
    if ((!cues[name] && !hasVoice) || this.settings.muted || !this.settings.seVolume || this.suspended || document.hidden || !this.context) return;
    if (this.context.state !== 'running') {
      const scene = this.scene, when = performance.now();
      this.resuming?.then(() => {
        if (scene === this.scene && performance.now() - when < 150 && this.context.state === 'running') this.event(name, detail);
      });
      return;
    }
    if (!cues[name] || detail.effects === false) {
      if (detail.effects === false) {
        const lanes = name === 'correct' || name === 'incorrect' ? ['input','deck','accent'] : this.lanes.keys();
        for (const lane of lanes) {
          this.lanes.get(lane)?.stop();
          this.lanes.delete(lane);
        }
      }
      if (hasVoice) return this.speak(name, detail);
      return;
    }
    const now = this.context.currentTime;
    const input = interfaceCues.has(name);
    if (input && now - this.lastInput < .04) return;
    if (name === 'time_low' && now - this.lastWarning < 4) return;
    if (input) this.lastInput = now;
    if (name === 'time_low') this.lastWarning = now;

    const lane = input ? 'input' : ['question_start', 'time_low'].includes(name) ? 'deck' : 'accent';
    if (lane === 'accent') {
      this.lanes.get('input')?.stop();
      this.lanes.get('deck')?.stop();
    }
    this.lanes.get(lane)?.stop();
    const phrase = createPhrase(this.context, this.fxDuck, this.kit, () => {
      if (this.lanes.get(lane) === phrase) this.lanes.delete(lane);
    });
    this.lanes.set(lane, phrase);
    // Variant overrides let a recorded combo 10 coexist with a synthesized combo 5.
    const effects = this.manifest.effects ?? {};
    const variant = name === 'combo_milestone' ? effects[name + '_' + detail.combo] : undefined;
    const takeoverPool = name === 'correct' && detail.takeover
      ? takeoverCorrectClips.map(path => this.buffers.get(path)).filter(Boolean) : [];
    const takeoverSample = takeoverPool.length && takeoverPool[Math.floor(Math.random() * takeoverPool.length)];
    for (const path of [variant, effects[name]]) if (path && !this.buffers.has(path)) this.preload(path);
    const sample = takeoverSample || this.buffers.get(variant) || this.buffers.get(effects[name]);
    if (sample) phrase.sample(sample, takeoverSample ? 1 : input ? .20 : .40);
    else cues[name](phrase, this.hz, this.grid, detail);
    if (hasVoice) return this.speak(name, detail);
  }
}
