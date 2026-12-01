// Mossfall — sounds, synthesized live with WebAudio. No audio files, no
// network: every effect is a few oscillators and a burst of noise.
let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

function audio() {
  if (muted) return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq || 1200;
  const g = c.createGain();
  g.gain.setValueAtTime(vol || 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  chop() { noise(0.08, 0.2, 900); tone(140, 0.09, 'triangle', 0.14, 70); },
  rock() { noise(0.07, 0.16, 2400); tone(220, 0.06, 'square', 0.05, 140); },
  pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
  eat() { tone(420, 0.1, 'sine', 0.12, 300); tone(540, 0.12, 'sine', 0.08, 380); },
  craft() { tone(392, 0.1, 'triangle', 0.12); setTimeout(() => tone(523, 0.12, 'triangle', 0.12), 90); },
  fire() { noise(0.35, 0.1, 700); tone(180, 0.3, 'sawtooth', 0.04, 90); },
  hurt() { tone(220, 0.22, 'sawtooth', 0.16, 90); noise(0.15, 0.14, 600); },
  wolfDie() { tone(300, 0.4, 'sawtooth', 0.12, 60); },
  growl() { tone(85, 0.5, 'sawtooth', 0.07, 55); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.12), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.1), i * 160)); },
  dawn() { tone(523, 0.2, 'sine', 0.08, 660); tone(784, 0.3, 'sine', 0.06, 880); },
};
