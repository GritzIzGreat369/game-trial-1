"use strict";

// Procedural audio via WebAudio — no asset files required.
const Audio = (() => {
  let ctx = null;
  let master = null;
  let muted = false;

  // background music scheduler state
  let musicOn = false;
  let musicTimer = null;
  let step = 0;
  let bpm = 140;
  let scale = [0, 3, 5, 7, 10]; // minor pentatonic offsets
  let rootHz = 220;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }

  function resume() {
    ensure();
    if (ctx.state === "suspended") ctx.resume();
  }

  function setMuted(m) {
    muted = m;
    if (master) master.gain.value = m ? 0 : 0.9;
  }
  function isMuted() { return muted; }

  function blip(freq, dur, type = "square", vol = 0.25, slideTo = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.4) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 1200;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  // ---- SFX ----
  const sfx = {
    jump() { blip(520, 0.12, "square", 0.18, 720); },
    pad()  { blip(440, 0.22, "sawtooth", 0.22, 1200); },
    orb()  { blip(660, 0.16, "triangle", 0.2, 990); },
    portal(){ blip(300, 0.3, "sine", 0.22, 900); blip(450, 0.3, "sine", 0.15, 1300); },
    death() { noise(0.35, 0.5); blip(160, 0.3, "sawtooth", 0.25, 60); },
    win()   {
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => setTimeout(() => blip(f, 0.25, "square", 0.25), i * 130));
    },
  };

  // ---- Background music: simple arpeggio + kick on a loop ----
  function configureMusic(opts) {
    bpm = opts.bpm || 140;
    rootHz = opts.root || 220;
    scale = opts.scale || [0, 3, 5, 7, 10];
  }

  function noteHz(semi) { return rootHz * Math.pow(2, semi / 12); }

  function startMusic() {
    if (!ctx) return;
    musicOn = true;
    step = 0;
    const interval = (60 / bpm) / 2 * 1000; // eighth notes
    clearInterval(musicTimer);
    musicTimer = setInterval(() => {
      if (!musicOn || muted) return;
      // bass / kick every quarter
      if (step % 2 === 0) {
        blip(noteHz(scale[0] - 12), 0.18, "triangle", 0.18);
        noise(0.06, 0.18);
      }
      // arpeggio melody
      const idx = scale[(step * 2) % scale.length];
      const oct = (step % 8 < 4) ? 0 : 12;
      blip(noteHz(idx + oct), 0.14, "square", 0.07);
      if (step % 4 === 2) blip(noteHz(scale[2] + 12), 0.1, "sawtooth", 0.05);
      step = (step + 1) % 64;
    }, interval);
  }

  function stopMusic() {
    musicOn = false;
    clearInterval(musicTimer);
    musicTimer = null;
  }

  return {
    resume, setMuted, isMuted, sfx,
    configureMusic, startMusic, stopMusic,
  };
})();
