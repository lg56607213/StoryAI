/* 소리 — 외부 파일 없이 WebAudio 로 만든 배경음악과 효과음.
   window.Sound.sfx('good'), Sound.music('forest'), Sound.setMuted(true) */
(function () {
  'use strict';
  let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  let muted = false, musicOn = true, track = null, timer = 0, nextAt = 0, step = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.55 : 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  // 첫 터치에서 소리를 깨운다 (브라우저 자동재생 정책)
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function note(freq, dur, opt = {}) {
    if (!ctx) return;
    const t = (opt.at || ctx.currentTime) + (opt.when || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(opt.slide, t + dur);
    const v = opt.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opt.attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(opt.bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, opt = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + (opt.when || 0);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = opt.filter || 'bandpass';
    f.frequency.setValueAtTime(opt.from || 1200, t);
    f.frequency.exponentialRampToValueAtTime(opt.to || 400, t + dur);
    f.Q.value = opt.q || 1.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opt.vol || 0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxBus);
    s.start(t); s.stop(t + dur + 0.05);
  }

  const N = (m) => 440 * Math.pow(2, (m - 69) / 12); // MIDI → Hz
  const SFX = {
    tap: () => note(880, 0.08, { type: 'triangle', vol: 0.12 }),
    step: () => note(620, 0.1, { type: 'triangle', vol: 0.12, slide: 760 }),
    foot: () => noise(0.06, { from: 900, to: 500, vol: 0.05 }),
    good: () => { note(N(76), 0.16, { type: 'triangle' }); note(N(83), 0.24, { type: 'triangle', when: 0.1 }); },
    stroke: () => { note(N(79), 0.12, { type: 'triangle', vol: 0.15 }); note(N(86), 0.18, { type: 'sine', vol: 0.1, when: 0.06 }); },
    letter: () => [72, 76, 79, 84].forEach((m, i) => note(N(m), 0.2, { type: 'triangle', vol: 0.16, when: i * 0.06 })),
    win: () => [72, 76, 79, 84, 88].forEach((m, i) => note(N(m), 0.3, { type: 'triangle', vol: 0.18, when: i * 0.1 })),
    fanfare: () => {
      [[72, 0], [72, 0.15], [72, 0.3], [76, 0.45], [79, 0.75], [76, 0.95], [79, 1.1], [84, 1.3]]
        .forEach(([m, w]) => { note(N(m), 0.3, { type: 'square', vol: 0.07, when: w }); note(N(m - 12), 0.3, { type: 'triangle', vol: 0.12, when: w }); });
    },
    coin: () => { note(N(88), 0.07, { type: 'square', vol: 0.06 }); note(N(93), 0.2, { type: 'square', vol: 0.06, when: 0.07 }); },
    sparkle: () => { for (let i = 0; i < 6; i++) note(N(84 + i * 2 + (i % 2) * 3), 0.12, { vol: 0.07, when: i * 0.04 }); },
    poof: () => { noise(0.35, { from: 2400, to: 200, vol: 0.3, filter: 'lowpass' }); note(N(60), 0.25, { type: 'sine', vol: 0.15, slide: N(48) }); },
    whoosh: () => noise(0.45, { from: 300, to: 2600, vol: 0.18, q: 0.8 }),
    magic: () => {
      noise(1.2, { from: 400, to: 5000, vol: 0.12, q: 2 });
      for (let i = 0; i < 12; i++) note(N(72 + ((i * 5) % 24)), 0.18, { vol: 0.07, when: i * 0.08 });
    },
    pop: () => note(N(70), 0.12, { type: 'sine', vol: 0.2, slide: N(82) }),
    buy: () => [79, 84, 88, 91].forEach((m, i) => note(N(m), 0.15, { type: 'square', vol: 0.05, when: i * 0.07 })),
    nope: () => note(N(55), 0.2, { type: 'triangle', vol: 0.12, slide: N(50) }),
    jump: () => note(N(67), 0.16, { type: 'square', vol: 0.05, slide: N(79) }),
    bump: () => { note(N(52), 0.15, { type: 'triangle', vol: 0.15, slide: N(45) }); noise(0.08, { from: 600, to: 200, vol: 0.12 }); },
    slash: () => noise(0.14, { from: 1800, to: 5000, vol: 0.16, q: 3 }),
    hit: () => { noise(0.08, { from: 900, to: 300, vol: 0.25, filter: 'lowpass' }); note(N(72), 0.08, { type: 'square', vol: 0.06, slide: N(64) }); },
    crit: () => { noise(0.12, { from: 2000, to: 300, vol: 0.3, filter: 'lowpass' }); [84, 91].forEach((m, i) => note(N(m), 0.12, { type: 'square', vol: 0.07, when: i * 0.06 })); },
    levelup: () => {
      [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => note(N(m), 0.25, { type: 'square', vol: 0.06, when: i * 0.07 }));
      [72, 76, 79, 84].forEach((m) => note(N(m), 0.9, { type: 'triangle', vol: 0.1, when: 0.55 }));
      noise(1.2, { from: 500, to: 6000, vol: 0.08, q: 1.5, when: 0.3 });
    },
    portal: () => { noise(0.6, { from: 200, to: 3000, vol: 0.15, q: 4 }); note(N(60), 0.6, { vol: 0.1, slide: N(84) }); },
    quest: () => [79, 84, 88].forEach((m, i) => note(N(m), 0.18, { type: 'square', vol: 0.06, when: i * 0.09 })),
    blip: () => note(N(84 + Math.floor(Math.random() * 5)), 0.03, { type: 'square', vol: 0.025 }),
  };

  // ── 배경음악: 오르골 느낌의 짧은 반복 ─────────────────────
  // 한 박자 = 8분음표. mel/bass 는 MIDI 번호, 0 은 쉼표.
  const TRACKS = {
    town: { bpm: 104, wave: 'triangle',
      mel: [72, 0, 76, 79, 81, 79, 76, 0, 74, 0, 77, 81, 79, 0, 0, 0, 72, 0, 76, 79, 84, 81, 79, 76, 74, 76, 74, 71, 72, 0, 0, 0],
      bass: [48, 55, 52, 55, 53, 57, 55, 59, 48, 55, 52, 55, 53, 55, 43, 47] },
    forest: { bpm: 92, wave: 'sine',
      mel: [69, 0, 72, 0, 76, 74, 72, 0, 74, 0, 77, 76, 74, 0, 72, 0, 69, 0, 72, 76, 79, 77, 76, 0, 74, 72, 71, 72, 69, 0, 0, 0],
      bass: [45, 52, 48, 52, 50, 53, 48, 52, 45, 52, 48, 52, 50, 52, 40, 44] },
    forge: { bpm: 112, wave: 'triangle',
      mel: [67, 0, 67, 70, 72, 0, 70, 67, 65, 0, 67, 0, 62, 0, 0, 0, 67, 0, 67, 70, 72, 75, 74, 72, 70, 0, 67, 65, 67, 0, 0, 0],
      bass: [43, 0, 43, 50, 41, 0, 41, 48, 39, 0, 39, 46, 38, 0, 43, 0] },
    write: { bpm: 80, wave: 'sine',
      mel: [76, 0, 0, 79, 0, 0, 81, 0, 79, 0, 0, 76, 0, 0, 74, 0, 72, 0, 0, 74, 0, 0, 76, 0, 79, 0, 0, 74, 0, 0, 0, 0],
      bass: [48, 0, 55, 0, 53, 0, 57, 0, 52, 0, 55, 0, 50, 0, 55, 0] },
    title: { bpm: 120, wave: 'triangle',
      mel: [72, 76, 79, 84, 83, 79, 76, 79, 81, 77, 74, 77, 79, 76, 72, 0, 72, 76, 79, 84, 86, 84, 83, 81, 79, 77, 76, 74, 72, 0, 0, 0],
      bass: [48, 55, 53, 57, 50, 57, 55, 59, 48, 55, 53, 57, 55, 59, 48, 0] },
  };

  function schedule() {
    timer = 0;
    if (!ctx || !track) return;
    const T = TRACKS[track];
    const beat = 60 / T.bpm / 2;
    while (nextAt < ctx.currentTime + 0.3) {
      const m = T.mel[step % T.mel.length];
      if (m) note(N(m), beat * 1.8, { type: T.wave, vol: 0.09, at: nextAt, bus: musicBus, attack: 0.008 });
      if (step % 2 === 0) {
        const b = T.bass[(step / 2) % T.bass.length];
        if (b) note(N(b), beat * 2.2, { type: 'sine', vol: 0.11, at: nextAt, bus: musicBus, attack: 0.02 });
      }
      nextAt += beat; step++;
    }
    timer = setTimeout(schedule, 120);
  }

  function music(name) {
    if (track === name) return;
    track = name || null;
    clearTimeout(timer); timer = 0;
    if (!track || !ensure()) return;
    nextAt = ctx.currentTime + 0.15; step = 0;
    schedule();
  }

  window.Sound = {
    unlock,
    sfx(name) { if (muted || !ensure()) return; try { SFX[name] && SFX[name](); } catch (e) { /* 소리 없이 진행 */ } },
    /** 악기 소리 하나(상점 거리의 실로폰·북·자전거 종) */
    tone(freq, dur, opt) { if (muted || !ensure()) return; try { note(freq, dur, opt); } catch (e) { /* 소리 없이 진행 */ } },
    music,
    setMuted(v) { muted = !!v; if (master) master.gain.value = muted ? 0 : 1; },
    setMusic(v) { musicOn = !!v; if (musicBus) musicBus.gain.setTargetAtTime(musicOn ? 0.55 : 0, ctx.currentTime, 0.1); },
    get musicOn() { return musicOn; },
  };
})();
