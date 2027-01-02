// 소리는 모두 코드로 만듭니다 (음원 파일 없음)
let ac, out, muted = false;
try { muted = localStorage.getItem('last-bunker-mute') === '1'; } catch {}
export const isMuted = () => muted;
export function unlock() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume();
}
export function toggleMute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.5; try { localStorage.setItem('last-bunker-mute', muted ? '1' : '0'); } catch {} return muted; }
function tone(f0, f1, len, type = 'sine', vol = 0.2, at = 0) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
}
function noise(len, freq, vol, end = freq) {
  if (!ac) return; const n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, ac.currentTime); f.frequency.exponentialRampToValueAtTime(end, ac.currentTime + len); g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start();
}
export const sfx = {
  tap: () => tone(520, 640, 0.07, 'triangle', 0.15), take: () => { tone(620, 930, 0.1, 'triangle', 0.2); tone(930, 1240, 0.1, 'triangle', 0.14, 0.07); },
  rustle: () => noise(0.16, 2600, 0.18), no: () => tone(210, 150, 0.18, 'square', 0.07), drop: () => { tone(420, 840, 0.14, 'triangle', 0.2); tone(630, 1260, 0.22, 'triangle', 0.18, 0.12); },
  hit: () => { noise(0.2, 900, 0.5); tone(160, 70, 0.2, 'square', 0.12); }, shove: () => noise(0.14, 1200, 0.35), steal: () => { tone(700, 300, 0.25, 'sawtooth', 0.1); },
  whistle: () => tone(1500, 380, 1.5, 'sine', 0.06), boom: () => { noise(1, 700, 0.7, 60); tone(90, 35, 0.7, 'sine', 0.4); }, nuke: () => { noise(5.5, 1600, 1, 40); tone(60, 22, 5, 'sine', 0.7); },
  siren: () => { tone(330, 700, 1.5, 'sawtooth', 0.05); tone(700, 330, 1.5, 'sawtooth', 0.05, 1.5); }, tick: () => tone(1000, 980, 0.06, 'square', 0.07),
  door: () => { noise(0.9, 500, 0.5, 90); tone(85, 50, 0.9, 'square', 0.12); }, day: () => { tone(392, 392, 0.18, 'triangle', 0.14); tone(523, 523, 0.3, 'triangle', 0.14, 0.13); },
  bad: () => { tone(330, 300, 0.2, 'triangle', 0.18); tone(247, 220, 0.35, 'triangle', 0.18, 0.18); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.35, 'triangle', 0.18, i * 0.14)),
};
