/** WebAudio 컨텍스트와 볼륨, 배경음악. 효과음은 audio/SoundManager.js 가 합성한다. */
export const audio = { ctx: null, sfx: null, bgm: null, noise: null, vol: { sfx: 0.8, bgm: 0.5 } };

export function unlockAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended' && !document.hidden) audio.ctx.resume().catch(() => {}); return; }
  try {
    const ctx = new AudioContext(), comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    audio.ctx = ctx; audio.sfx = ctx.createGain(); audio.bgm = ctx.createGain(); audio.sfx.connect(comp); audio.bgm.connect(comp);
    const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    audio.noise = n; applyVolume(); setInterval(musicTick, 50);
  } catch { audio.ctx = null; }
}
export function applyVolume() { if (!audio.ctx) return; audio.sfx.gain.value = audio.vol.sfx; audio.bgm.gain.value = audio.vol.bgm * 0.25; }
export function suspendAudio(v) { if (audio.ctx) (v ? audio.ctx.suspend() : audio.ctx.resume()).catch(() => {}); }

export function tone(type, f0, f1, dur, vol, at = 0, out) {
  const ctx = audio.ctx; if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out ?? audio.sfx); o.start(t); o.stop(t + dur + 0.02);
}
export function hiss(f0, f1, dur, vol, q = 1, at = 0, out) {
  const ctx = audio.ctx; if (!ctx) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = audio.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(out ?? audio.sfx); s.start(t, Math.random() * 0.2, dur);
}

/* ── 배경음악: 구간마다 다른 분위기의 간단한 루프 ── */
const SONGS = {
  title: { bpm: 96, bass: [45, 45, 52, 50], mel: [69, 0, 72, 74, 76, 0, 74, 72, 69, 0, 67, 69, 72, 0, 0, 0], drum: 'x.o.x.o.x.o.x.oo' },
  jungle: { bpm: 112, bass: [45, 43, 41, 43], mel: [76, 0, 74, 0, 72, 74, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0], drum: 'x.o.xxo.x.o.xxo.' },
  cave: { bpm: 84, bass: [40, 40, 39, 38], mel: [64, 0, 0, 67, 0, 0, 63, 0, 64, 0, 0, 0, 60, 0, 0, 0], drum: 'x...o...x...o...' },
  boss: { bpm: 138, bass: [38, 38, 41, 36], mel: [62, 62, 0, 65, 0, 62, 69, 0, 68, 0, 65, 0, 62, 0, 61, 0], drum: 'xxo.xxo.xxo.xoxo' },
  family: { bpm: 90, bass: [48, 53, 55, 48], mel: [72, 76, 79, 0, 77, 76, 74, 0, 72, 74, 76, 0, 72, 0, 0, 0], drum: 'x...o...x...o...' },
};
let song = null, nextAt = 0, step = 0;
export function playMusic(name) { if (song === SONGS[name]) return; song = SONGS[name] ?? null; step = 0; nextAt = 0; }
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function musicTick() {
  const ctx = audio.ctx; if (!ctx || !song || ctx.state !== 'running') return;
  const dt = 60 / song.bpm / 4;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.2) {
    const at = nextAt - ctx.currentTime, i = step % 16, bar = Math.floor(step / 16) % 4;
    if (i % 4 === 0) tone('triangle', hz(song.bass[bar]), hz(song.bass[bar]), dt * 3.5, 0.55, at, audio.bgm);
    const m = song.mel[i]; if (m && Math.floor(step / 64) % 2 === 0) tone('square', hz(m), hz(m), dt * 1.8, 0.12, at, audio.bgm);
    else if (m) tone('sine', hz(m + 12), hz(m + 12), dt * 1.6, 0.16, at, audio.bgm);
    const d = song.drum[i];
    if (d === 'x') tone('sine', 120, 40, 0.15, 0.6, at, audio.bgm); else if (d === 'o') hiss(5000, 3000, 0.05, 0.25, 1, at, audio.bgm);
    nextAt += dt; step++;
  }
}
