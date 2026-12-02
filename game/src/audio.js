// Tiny WebAudio synth: no sound files, everything is an oscillator blip.
// Created lazily on the first gesture, so the page never needs permission.
let audioCtx = null;

function ctx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function blip(freq, dur, type = 'sine', vol = 0.08, when = 0) {
  try {
    const ac = ctx();
    const t = ac.currentTime + when;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    // Sound is garnish; a blocked AudioContext never breaks the game.
  }
}

export const sounds = {
  dig() { blip(140, 0.12, 'triangle', 0.1); },
  sow() { blip(520, 0.08, 'sine', 0.06); blip(780, 0.08, 'sine', 0.05, 0.06); },
  water() { blip(900, 0.1, 'sine', 0.05); blip(700, 0.12, 'sine', 0.05, 0.08); blip(500, 0.14, 'sine', 0.05, 0.16); },
  harvest() { blip(660, 0.1, 'sine', 0.07); blip(880, 0.12, 'sine', 0.07, 0.08); },
  coin() { blip(1320, 0.09, 'sine', 0.06); blip(1760, 0.14, 'sine', 0.05, 0.07); },
  error() { blip(180, 0.15, 'square', 0.04); },
  win() { [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.18, 'sine', 0.07, i * 0.12)); },
};
