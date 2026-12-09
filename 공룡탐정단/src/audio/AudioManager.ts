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
const S = {
  dice: () => { for (let i = 0; i < 7; i++) { hiss(2600 - i * 150, 1500, 0.05, 0.5 - i * 0.05, 3, i * 0.09 + Math.random() * 0.03); tone('triangle', 700 + Math.random() * 500, 400, 0.04, 0.12, i * 0.09); } },
  land: () => { tone('sine', 260, 120, 0.12, 0.5); hiss(1500, 600, 0.06, 0.3, 2); },
  step: () => { tone('sine', 170 + Math.random() * 40, 80, 0.09, 0.45); hiss(700, 300, 0.05, 0.12, 1); },
  clue: () => melody('triangle', [784, 988, 1175, 1568], 0.08, 0.25, 0.32),
  loupe: () => { tone('sine', 500, 1100, 0.35, 0.2); hiss(4000, 7000, 0.35, 0.15, 2); },
  yes: () => melody('square', [659, 988], 0.12, 0.2, 0.14),
  no: () => melody('square', [494, 392], 0.14, 0.22, 0.12),
  flip: () => { tone('triangle', 900, 1400, 0.08, 0.22); hiss(3000, 5000, 0.06, 0.2, 2); },
  correct: () => { melody('square', [523, 659, 784, 1047], 0.1, 0.22, 0.15); melody('triangle', [262, 330, 392, 523], 0.1, 0.3, 0.25); },
  wrong: () => [523, 466, 415].forEach((f, i) => tone('triangle', f, f * 0.95, 0.22, 0.3, i * 0.16)),
  start: () => melody('triangle', [392, 523, 659, 784, 1047], 0.09, 0.22, 0.3),
  event: () => melody('triangle', [784, 988, 784, 1175], 0.11, 0.2, 0.3),
  warn: () => melody('square', [700, 560], 0.18, 0.14, 0.12),
  thief: () => { [880, 988, 1109].forEach((f, i) => tone('triangle', f, f, 0.07, 0.15, i * 0.07)); hiss(1200, 3000, 0.2, 0.15, 2, 0.05); },
  surprise: () => { tone('sine', 300, 1200, 0.25, 0.35); tone('triangle', 900, 1500, 0.15, 0.2, 0.15); },
  win: () => { melody('square', [523, 523, 523, 698, 880, 784, 880, 1047], 0.14, 0.25, 0.13); melody('triangle', [262, 262, 262, 349, 440, 392, 440, 523], 0.14, 0.25, 0.25); },
  lose: () => [523, 440, 392, 330].forEach((f, i) => tone('triangle', f, f * 0.98, 0.3, 0.28, i * 0.2)),
  coin: () => melody('square', [988, 1319], 0.07, 0.15, 0.12),
  ui: () => tone('triangle', 620, 780, 0.07, 0.22),
  pop: () => tone('sine', 300, 900, 0.12, 0.4),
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
  menu: { bpm: 108, root: 62, scale: major, wave: 'triangle', lead: N('5 . 3 . 5 6 5 . 3 . 1 . 2 . . . 5 . 3 . 5 6 8 . 7 . 5 . 6 . . .'), bass: N('1 . 5 . 4 . 5 . 1 . 5 . 4 . 5 .'), drum: N('1 . 2 . 1 . 2 .') },
  game: { bpm: 100, root: 60, scale: major, wave: 'triangle', lead: N('1 . 3 . 5 . 3 . 4 . 6 . 5 . . . 3 . 5 . 6 . 5 . 4 . 2 . 1 . . .'), bass: N('1 . . 5 4 . . 5 1 . . 5 5 . . .'), drum: N('1 . 2 . 1 2 2 .') },
  tense: { bpm: 126, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], wave: 'triangle', lead: N('1 . 3 . 5 . 3 . 4 . 3 . 2 . . . 1 . 3 . 5 . 6 . 5 . 4 . 3 . . .'), bass: N('1 1 . 1 1 . 4 . 5 5 . 5 5 . 4 .'), drum: N('1 . 2 2 1 . 2 .') },
  solved: { bpm: 132, root: 60, scale: major, wave: 'square', lead: N('1 3 5 8 . 5 8 . 6 . 5 . 3 . 5 . 4 6 8 . 6 . 5 . 3 . 2 . 1 . . .'), bass: N('1 . 5 . 4 . 5 . 1 . 5 . 5 . 1 .'), drum: N('1 2 1 2 1 2 2 2') },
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
