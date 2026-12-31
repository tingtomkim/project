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
  roar,
  dash: () => hiss(300, 1800, 0.22, 0.4, 1.5),
  bump: () => { tone('sine', 190, 60, 0.2, 0.6); hiss(900, 300, 0.1, 0.4); },
  kill: () => { tone('sine', 170, 36, 0.34, 0.9); tone('square', 600, 1200, 0.18, 0.14, 0.05); hiss(1800, 200, 0.3, 0.6); },
  streak: () => melody('square', [659, 784, 988, 1319], 0.07, 0.16, 0.15),
  final: () => { melody('sawtooth', [147, 139, 131, 147], 0.28, 0.4, 0.3); roar(); },
  event: () => melody('triangle', [784, 988, 784, 1175], 0.11, 0.2, 0.3),
  jump: () => { tone('sine', 220, 900, 0.35, 0.4); },
  slip: () => tone('sine', 900, 250, 0.5, 0.25),
  boom: () => { tone('sine', 110, 26, 0.6, 1); hiss(700, 60, 0.6, 0.9, 0.5); },
  bolt: () => { hiss(5000, 200, 0.4, 0.9, 0.5); tone('sawtooth', 900, 50, 0.3, 0.3); },
  tick: () => tone('triangle', 520, 520, 0.14, 0.35),
  go: () => tone('triangle', 1040, 1040, 0.45, 0.4),
  pop: () => tone('sine', 300, 900, 0.12, 0.4),
  rare: () => melody('triangle', [523, 659, 784, 1047, 1319], 0.08, 0.22, 0.3),
  level: () => melody('square', [523, 659, 784, 1047, 784, 1047], 0.1, 0.18, 0.15),
  win: () => { melody('square', [523, 523, 523, 698, 880, 784, 880, 1047], 0.14, 0.25, 0.13); melody('triangle', [262, 262, 262, 349, 440, 392, 440, 523], 0.14, 0.25, 0.25); },
  down: () => [500, 420, 340, 240].forEach((f, i) => tone('triangle', f, f * 0.9, 0.2, 0.3, i * 0.14)),
  merge: () => { hiss(400, 5000, 0.5, 0.3, 2); melody('triangle', [523, 784, 1047, 1568], 0.09, 0.3, 0.3); },
  unlock: () => { melody('square', [523, 659, 784, 1047, 1319, 1568, 2093], 0.09, 0.35, 0.14); melody('triangle', [262, 330, 392, 523], 0.16, 0.5, 0.3); hiss(800, 6000, 0.9, 0.3, 1); },
  ui: () => tone('triangle', 620, 780, 0.07, 0.22),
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
  basic: { bpm: 126, root: 62, scale: major, wave: 'triangle', lead: N('5 . 8 10 12 . 10 8 6 . 8 . 5 . . . 3 . 5 6 8 . 6 5 3 . 1 . 3 . 5 .'), bass: N('1 . 5 . 1 . 5 . 4 . 1 . 5 . 5 .'), drum: N('1 . 2 . 1 1 2 .') },
  kids: { bpm: 104, root: 65, scale: major, wave: 'triangle', lead: N('1 1 5 5 6 6 5 . 4 4 3 3 2 2 1 . 5 5 4 4 3 3 2 . 5 5 4 4 3 3 2 .'), bass: N('1 . 5 . 4 . 1 . 4 . 1 . 5 . 1 .'), drum: N('1 . 2 .') },
  special: { bpm: 140, root: 60, scale: major, wave: 'square', lead: N('1 3 5 . 8 . 5 3 4 6 8 . 6 . . . 2 4 6 . 9 . 6 4 5 . 7 . 8 . . .'), bass: N('1 . 5 . 1 . 5 . 4 . 8 . 5 . 2 .'), drum: N('1 2 . 2 1 . 2 2') },
  final: { bpm: 156, root: 50, scale: [0, 2, 3, 5, 7, 8, 11], wave: 'square', lead: N('1 1 . 1 3 . 1 . 4 . 3 . 1 . . . 1 1 . 1 5 . 4 . 3 4 3 1 . 1 3 5'), bass: N('1 1 1 1 1 1 1 1 4 4 4 4 3 3 5 5'), drum: N('1 2 1 2 1 1 2 2') },
};
/** 테마 음악: 같은 가락을 음계·빠르기·높이를 바꿔 맵마다 다르게 들리게 한다 */
const SCALE = { major, minor: [0, 2, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9, 12, 14], desert: [0, 1, 4, 5, 7, 8, 11] };
export function songOf(name: string, m: { bpm: number; root: number; scale: keyof typeof SCALE; song: string }, tempo = 1, key = 0, step = 0) { if (!TRACKS[name]) { const b = TRACKS[m.song]; const turn = (a: number[]) => [...a.slice(step * 8 % a.length), ...a.slice(0, step * 8 % a.length)]; TRACKS[name] = { ...b, bpm: m.bpm * tempo, root: m.root + key, scale: SCALE[m.scale], wave: step % 2 ? (b.wave === 'square' ? 'triangle' : 'square') : b.wave, lead: turn(b.lead) }; } return name; }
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
/** 냠! 레벨업: 연속으로 먹을수록 음이 높아진다 */
export function eatSound(combo: number, loud = 1) {
  if (!ctx || save.set.sfx <= 0) return; const f = 440 * 2 ** (Math.min(combo, 12) / 12);
  hiss(900, 400, 0.07, 0.4 * loud); tone('triangle', f, f * 1.5, 0.12, 0.3 * loud, 0.03); tone('triangle', f * 2, f * 2, 0.16, 0.22 * loud, 0.12);
}
