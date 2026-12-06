// One noise buffer and two band-limited reed waveforms per AudioContext.
export function createKit(context) {
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  let seed = 73;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  const reed = harmonics => context.createPeriodicWave(
    new Float32Array(harmonics.length), Float32Array.from(harmonics)
  );
  return {
    noise,
    bell: reed([0, 1, .64, .48, .22, .25, .09, .12, .05, .06]),
    lip: reed([0, 1, .21, .43, .12, .16, .05, .08]),
  };
}

// Every source, including future hits, shares a cancellable gain envelope.
export function createPhrase(context, destination, kit, onEnd) {
  const bus = context.createGain();
  bus.connect(destination);
  const sources = new Set();
  const at = context.currentTime + .004;
  function schedule(source, nodes, start, duration, volume, attack, body = .28) {
    const amp = context.createGain();
    amp.gain.setValueAtTime(.00001, start);
    amp.gain.linearRampToValueAtTime(volume, start + attack);
    amp.gain.exponentialRampToValueAtTime(Math.max(.00002, volume * body), start + duration * .70);
    amp.gain.exponentialRampToValueAtTime(.00001, start + duration);
    const chain = [source, ...nodes, amp];
    chain.reduce((prev, next) => prev.connect(next));
    amp.connect(bus);
    sources.add(source);
    source.onended = () => {
      chain.forEach(node => node.disconnect());
      sources.delete(source);
      if (!sources.size) { bus.disconnect(); onEnd(); }
    };
    source.start(start);
    source.stop(start + duration + .002);
  }
  function filter(type, from, to, start, duration, q) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.Q.value = q;
    node.frequency.setValueAtTime(from, start);
    node.frequency.exponentialRampToValueAtTime(to, start + duration);
    return node;
  }
  function tone(type, offset, duration, from, to, volume, options = {}) {
    const start = at + offset;
    const osc = context.createOscillator();
    if (typeof type === 'string') osc.type = type;
    else osc.setPeriodicWave(type);
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + (options.glide ?? duration));
    if (options.tail) osc.frequency.exponentialRampToValueAtTime(options.tail, start + duration);
    if (options.flutter) {
      // A few cents of lip movement only on sustained notes.
      for (let t = .063; t < duration; t += .033) {
        osc.detune.linearRampToValueAtTime(6 * Math.sin(t * 36), start + t);
      }
    }
    const nodes = options.color ? [filter('lowpass', ...options.color, start, duration, .8)] : [];
    schedule(osc, nodes, start, duration, volume, options.attack ?? .003, options.body);
  }
  function dust(offset, duration, from, to, volume, q = .8) {
    const start = at + offset;
    const source = context.createBufferSource();
    source.buffer = kit.noise;
    schedule(source, [filter('bandpass', from, to, start, duration, q)], start, duration, volume, .002);
  }
  return {
    tone, dust,
    sample(buffer, volume, delay = 0) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      const trim = context.createGain();
      trim.gain.value = volume;
      source.connect(trim).connect(bus);
      sources.add(source);
      source.onended = () => {
        source.disconnect(); trim.disconnect(); bus.disconnect(); sources.delete(source); onEnd();
      };
      source.start(at + delay);
    },
    kick(offset, volume) {
      tone('sine', offset, .115, 146, 55, volume, { glide: .073 });
      dust(offset, .015, 1550, 760, volume * .36);
    },
    rim(offset, volume) {
      tone('triangle', offset, .038, 550, 403, volume);
      tone('sine', offset, .026, 916, 765, volume * .52);
      dust(offset, .033, 2430, 1280, volume * .9);
    },
    clap(offset, volume) {
      for (const gap of [0, .011, .023]) dust(offset + gap, .019, 1680, 1200, volume);
      dust(offset + .029, .083, 2160, 1100, volume * .85);
    },
    brass(offset, duration, hz, volume, bend = 1) {
      // Lip scoop, a slightly flat second reed, and air at the bell.
      const held = duration >= .16;
      const shape = {attack: .010, glide: .032, tail: hz * bend, color: [2380, held ? 1280 : 870],
        body: held ? .67 : .34, flutter: held};
      tone(kit.bell, offset, duration, hz * .90, hz, volume, shape);
      tone(kit.lip, offset + .004, duration, hz * .97, hz * 1.004, volume * .54,
        {...shape, tail: hz * bend * 1.004, color: [1750, 730]});
      dust(offset, .043, 1950, 900, volume * .42);
    },
    scratch(offset, duration, up, volume) {
      const [from, to] = up ? [410, 1250] : [1320, 310];
      tone('sawtooth', offset, duration, from * .45, to * .45, volume * .39,
        {color: [from * 1.9, to * 1.4], attack: .006});
      dust(offset, duration, from, to, volume, 1.7);
    },
    stop() {
      const now = context.currentTime;
      bus.gain.setTargetAtTime(.00001, now, .004);
      sources.forEach(source => source.stop(now + .022));
    },
  };
}
