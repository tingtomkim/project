import { save } from '../save/SaveManager';

/** 모든 소리를 WebAudio 로 합성한다 (음원 파일 없음) */
let ctx: AudioContext | null = null, sfxG: GainNode, bgmG: GainNode, noise: AudioBuffer;
export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => { }); return; }
  try {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    sfxG = ctx.createGain(); bgmG = ctx.createGain(); sfxG.connect(comp); bgmG.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolume(); setInterval(tick, 60);
  } catch { ctx = null; }
}
export function applyVolume() { if (!ctx) return; sfxG.gain.value = save.set.sfx * 0.9; bgmG.gain.value = save.set.bgm * 0.28; }
export function suspendAudio(v: boolean) { if (ctx) (v ? ctx.suspend() : ctx.resume()).catch(() => { }); }

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, out?: GainNode) {
  if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out ?? sfxG); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(f0: number, f1: number, dur: number, vol: number, q = 1, at = 0, out?: GainNode) {
  if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(out ?? sfxG); s.start(t, Math.random() * 0.2, dur);
}
const melody = (type: OscillatorType, fs: number[], gap: number, len: number, vol: number) => fs.forEach((f, i) => tone(type, f, f, len, vol, i * gap));
const roar = () => { tone('sawtooth', 150, 62, 0.8, 0.35); tone('sawtooth', 226, 80, 0.75, 0.2); hiss(500, 180, 0.8, 0.5, 0.7); };
const S = {
  step: () => hiss(160, 90, 0.09, 0.22),
  swing: () => hiss(700, 2200, 0.16, 0.35, 1.5),
  swingBig: () => hiss(300, 1600, 0.3, 0.5, 1.5),
  whirl: () => { hiss(500, 1800, 0.6, 0.4, 3); tone('sine', 240, 620, 0.5, 0.12); },
  hit: () => { tone('square', 260, 80, 0.11, 0.3); hiss(1800, 500, 0.09, 0.5); },
  hitBig: () => { tone('sine', 170, 36, 0.34, 0.9); tone('square', 140, 50, 0.18, 0.3); hiss(900, 120, 0.25, 0.7); },
  hitSpin: () => { tone('triangle', 420, 150, 0.12, 0.4); hiss(2400, 900, 0.1, 0.35); },
  crit: () => { tone('square', 880, 1320, 0.12, 0.2); tone('triangle', 1320, 1760, 0.25, 0.25, 0.06); tone('sine', 160, 40, 0.3, 0.7); hiss(3000, 800, 0.15, 0.4); },
  hurt: () => { tone('sawtooth', 320, 140, 0.2, 0.22); hiss(600, 200, 0.14, 0.4); },
  roar,
  cry: () => { const f = 260 + Math.random() * 240; tone('sawtooth', f, f * 0.6, 0.28, 0.1); },
  brk: () => { hiss(1200, 300, 0.2, 0.6, 0.8); tone('square', 180, 70, 0.1, 0.2); },
  pop: () => tone('sine', 300, 900, 0.12, 0.4),
  pickup: () => melody('triangle', [880, 1320], 0.06, 0.1, 0.25),
  rare: () => melody('triangle', [523, 659, 784, 1047, 1319], 0.08, 0.22, 0.3),
  level: () => melody('square', [523, 659, 784, 1047, 784, 1047], 0.1, 0.18, 0.15),
  boss: () => { melody('sawtooth', [110, 104, 98, 92], 0.35, 0.45, 0.3); roar(); },
  win: () => { melody('square', [523, 523, 523, 698, 880, 784, 880, 1047], 0.14, 0.25, 0.13); melody('triangle', [262, 262, 262, 349, 440, 392, 440, 523], 0.14, 0.25, 0.25); },
  down: () => [500, 420, 340, 240].forEach((f, i) => tone('triangle', f, f * 0.9, 0.2, 0.3, i * 0.14)),
  ko: () => { tone('sine', 900, 200, 0.4, 0.3); melody('sine', [1200, 1500, 1200], 0.1, 0.1, 0.12); },
  ui: () => tone('triangle', 620, 780, 0.07, 0.22),
  no: () => tone('square', 180, 140, 0.15, 0.15),
  up: () => { tone('triangle', 500, 1200, 0.3, 0.3); tone('square', 1200, 1600, 0.2, 0.1, 0.2); },
  bubble: () => tone('sine', 400, 1100, 0.14, 0.25),
  quake: () => { tone('sine', 90, 28, 0.5, 0.9); hiss(300, 80, 0.5, 0.7, 0.6); },
  warn: () => melody('square', [700, 700], 0.16, 0.1, 0.12),
};
export type Sfx = keyof typeof S;
const last: Partial<Record<Sfx, number>> = {};
export function sfx(n: Sfx) {
  if (!ctx || save.set.sfx <= 0) return;
  const t = ctx.currentTime; if (t - (last[n] ?? -1) < 0.045) return;
  last[n] = t; S[n]();
}

// ── 배경음악: 8분음표 시퀀서. 숫자는 음계의 도수, '.'은 쉼표 ──
const N = (s: string) => s.split(' ').map(x => x === '.' ? 0 : +x);
interface Track { bpm: number; root: number; scale: number[]; wave: OscillatorType; lead: number[]; bass: number[]; drum: number[] }
const major = [0, 2, 4, 5, 7, 9, 11];
const TRACKS: Record<string, Track> = {
  menu: { bpm: 112, root: 60, scale: major, wave: 'triangle', lead: N('1 . 5 . 8 . 5 3 6 . 5 . 3 . . . 1 . 5 . 8 . 10 8 6 . 8 . 5 . . .'), bass: N('1 . . 1 5 . . . 4 . . 4 5 . . .'), drum: N('1 . 2 . 1 . 2 2') },
  grass: { bpm: 126, root: 62, scale: major, wave: 'triangle', lead: N('5 . 8 10 12 . 10 8 6 . 8 . 5 . . . 3 . 5 6 8 . 6 5 3 . 1 . 3 . 5 .'), bass: N('1 . 5 . 1 . 5 . 4 . 1 . 5 . 5 .'), drum: N('1 . 2 . 1 1 2 .') },
  desert: { bpm: 108, root: 57, scale: [0, 1, 4, 5, 7, 8, 11], wave: 'sawtooth', lead: N('8 . 9 8 6 . 5 . 5 6 5 . 2 . 1 . 5 . 6 . 9 8 6 5 6 . 5 . . . . .'), bass: N('1 . . 1 . 1 2 . 1 . . 1 . 5 2 .'), drum: N('1 . 1 2 . 1 2 .') },
  volcano: { bpm: 138, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], wave: 'square', lead: N('1 . 1 4 . 3 1 . 6 . 5 4 3 . . . 1 . 1 4 . 5 6 . 8 . 6 5 4 3 1 .'), bass: N('1 1 . 1 1 . 1 1 6 6 . 6 5 5 4 3'), drum: N('1 . 2 1 1 . 2 1') },
  city: { bpm: 132, root: 60, scale: major, wave: 'square', lead: N('5 5 8 . 5 . 3 5 6 . 6 5 3 . 1 . 5 5 8 . 10 . 8 6 5 . 3 . 5 . . .'), bass: N('1 . 1 5 4 . 4 1 6 . 6 3 5 . 5 .'), drum: N('1 2 1 2 1 1 2 2') },
  ice: { bpm: 100, root: 64, scale: major, wave: 'triangle', lead: N('5 5 8 . 5 . 3 5 6 . 6 5 3 . 1 . 5 5 8 . 10 . 8 6 5 . 3 . 5 . . .'), bass: N('1 . 1 5 4 . 4 1 6 . 6 3 5 . 5 .'), drum: N('1 2 1 2 1 1 2 2') },
  boss: { bpm: 156, root: 50, scale: [0, 2, 3, 5, 7, 8, 11], wave: 'square', lead: N('1 1 . 1 3 . 1 . 4 . 3 . 1 . . . 1 1 . 1 5 . 4 . 3 4 3 1 . 1 3 5'), bass: N('1 1 1 1 1 1 1 1 4 4 4 4 3 3 5 5'), drum: N('1 2 1 2 1 1 2 2') },
};
let cur = '', step = 0, next = 0;
export function bgm(name: string) { if (cur !== name) { cur = name; step = 0; next = 0; } }
function tick() {
  if (!ctx || !cur || ctx.state !== 'running') return;
  const tr = TRACKS[cur], d = 30 / tr.bpm;
  const hz = (n: number, oct: number) => 440 * 2 ** ((tr.root + tr.scale[(n - 1) % 7] + 12 * Math.floor((n - 1) / 7) + oct * 12 - 69) / 12);
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.2) {
    const at = next - ctx.currentTime, l = tr.lead[step % tr.lead.length], b = tr.bass[step % tr.bass.length], k = tr.drum[step % tr.drum.length];
    if (save.set.bgm > 0) {
      if (l) tone(tr.wave, hz(l, 0), hz(l, 0), d * 1.6, tr.wave === 'triangle' ? 0.4 : 0.14, at, bgmG);
      if (b) tone('triangle', hz(b, -2), hz(b, -2), d * 1.5, 0.6, at, bgmG);
      if (k === 1) tone('sine', 130, 45, 0.14, 0.8, at, bgmG); else if (k === 2) hiss(4000, 3000, 0.06, 0.35, 1, at, bgmG);
    }
    next += d; step++;
  }
}
