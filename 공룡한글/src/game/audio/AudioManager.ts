import type { MapDef } from '../../data/maps';

export type Sfx = 'hit' | 'clang' | 'rustle' | 'wood' | 'smash' | 'crash' | 'collapse' | 'animal' | 'jump' | 'land' | 'step' | 'roar' | 'howl' | 'whoosh' | 'breath' | 'thunder' | 'level' | 'evolve' | 'hurt' | 'shoot' | 'alarm' | 'click' | 'faint' | 'combo';

/** 모든 소리를 WebAudio 로 합성한다 (음원 파일 없음 = 라이선스 문제 없음) */
export class AudioManager {
  private ctx: AudioContext | null = null; private sfx!: GainNode; private bgm!: GainNode; private noise!: AudioBuffer;
  private last = new Map<string, number>(); private timer = 0; private map: MapDef | null = null; private step = 0; private next = 0;
  private vol = { sfx: .7, bgm: .4 };

  /** 첫 사용자 동작에서 호출해야 소리가 난다 */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const c = this.ctx = new AudioContext(), comp = c.createDynamicsCompressor(); comp.connect(c.destination);
      this.sfx = c.createGain(); this.bgm = c.createGain(); this.sfx.connect(comp); this.bgm.connect(comp);
      const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.volumes(this.vol.sfx, this.vol.bgm); if (this.map) this.music(this.map);
    } catch { this.ctx = null; }
  }
  volumes(s: number, b: number) { this.vol = { sfx: s, bgm: b }; if (this.ctx) { this.sfx.gain.value = s; this.bgm.gain.value = b * .4; } }
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, out = this.sfx) {
    const c = this.ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  private nz(f0: number, f1: number, dur: number, vol: number, type: BiquadFilterType = 'lowpass', at = 0, out = this.sfx) {
    const c = this.ctx!, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur);
  }
  play(id: Sfx, k = .5) {
    const c = this.ctx; if (!c || this.vol.sfx <= 0 || c.state !== 'running') return;
    const now = c.currentTime; if (now - (this.last.get(id) ?? -1) < .05) return; this.last.set(id, now);
    const v = .9 + Math.random() * .2;
    switch (id) {
      case 'hit': this.tone('sine', 170 * v, 60, .13, .5); this.nz(1400, 300, .1, .3); break;
      case 'clang': this.tone('square', 320 * v, 180, .12, .12); this.tone('triangle', 880 * v, 600, .2, .18); break;
      case 'rustle': this.nz(3500 * v, 1800, .1, .14, 'bandpass'); break;
      case 'wood': this.nz(1800, 200, .3, .4); this.tone('triangle', 240 * v, 70, .25, .35); this.nz(900, 90, .3, .4, 'lowpass', .7); break;
      case 'smash': this.nz(2600, 200, .28, .5); this.tone('sine', 140 * v, 40, .25, .5); break;
      case 'crash': this.nz(5200, 600, .35, .4, 'bandpass'); this.tone('sawtooth', 190 * v, 50, .25, .25); this.tone('square', 900 * v, 300, .1, .12); break;
      case 'collapse': this.nz(1300, 60, .9 + k, .7); this.tone('sine', 90 * v, 28, .8 + k * .6, .7); this.nz(3200, 300, .5, .25, 'bandpass', .12); break;
      case 'animal': this.tone('sine', (900 - k * 600) * v, (1500 - k * 1000) * v, .14, .25); this.tone('triangle', 1200 * v, 2200, .12, .12, .1); break;
      case 'jump': this.tone('sine', 220 * v, 520, .18, .25); break;
      case 'land': this.tone('sine', 120 - k * 50, 35, .22 + k * .2, .3 + k * .4); this.nz(700, 100, .18, .2); break;
      case 'step': this.tone('sine', 85 - k * 30, 32, .14 + k * .1, .1 + k * .28); break;
      case 'roar': this.tone('sawtooth', 210 - k * 110, 60 - k * 20, 1, .35); this.tone('square', (140 - k * 70) * v, 45, .9, .2); this.nz(900, 200, 1, .4, 'bandpass'); break;
      case 'howl': this.tone('sine', 330, 720, .5, .3); this.tone('sine', 720, 480, .8, .3, .45); break;
      case 'whoosh': for (let i = 0; i < 4; i++) this.nz(500, 2200, .3, .3, 'bandpass', i * .35); break;
      case 'breath': this.nz(500, 1600, 1.7, .5, 'bandpass'); this.tone('sawtooth', 90, 130, 1.6, .16); break;
      case 'thunder': this.nz(7000, 100, .9, .7); this.tone('square', 1800, 80, .12, .25); this.tone('sine', 70, 30, 1, .5); break;
      case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, .28, .24, i * .07)); break;
      case 'evolve': this.tone('sawtooth', 70, 900, 2, .16); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone('triangle', f, f, .9, .2, 2.1 + i * .07)); this.nz(200, 4000, 2, .22, 'bandpass'); this.nz(3000, 80, 1.2, .6, 'lowpass', 2.05); break;
      case 'hurt': this.tone('sawtooth', 280, 90, .2, .3); break;
      case 'shoot': this.tone('square', 700 * v, 180, .14, .1); break;
      case 'alarm': for (let i = 0; i < 4; i++) this.tone('square', i % 2 ? 440 : 620, i % 2 ? 440 : 620, .2, .16, i * .22); break;
      case 'combo': { const n = Math.min(14, k), f = 523 * 2 ** (([0, 2, 4, 7, 9][n % 5] + 12 * Math.floor(n / 5)) / 12); this.tone('triangle', f, f, .16, .16); break; }
      case 'click': this.tone('triangle', 600, 900, .07, .2); break;
      case 'faint': [392, 330, 262, 196].forEach((f, i) => this.tone('triangle', f, f * .95, .35, .25, i * .18)); break;
    }
  }
  /** 맵별 자동 작곡 배경음 */
  music(map: MapDef) {
    this.map = map; this.step = 0; clearInterval(this.timer); if (!this.ctx) return;
    this.next = this.ctx.currentTime + .1;
    this.timer = window.setInterval(() => {
      const c = this.ctx!, m = this.map!; if (c.state !== 'running' || document.hidden) return;
      if (this.next < c.currentTime) this.next = c.currentTime + .05;
      const beat = 60 / m.music.tempo / 2, S = m.music.scale, N = (d: number) => m.music.root * 2 ** ((S[((d % S.length) + S.length) % S.length] + 12 * Math.floor(d / S.length)) / 12);
      while (this.next < c.currentTime + .25) {
        const i = this.step++, at = this.next - c.currentTime, bar = Math.floor(i / 8), chord = [0, 3, 1, 4][bar % 4];
        if (i % 4 === 0) this.tone('sine', N(chord) / 4, N(chord) / 4, beat * 3.5, .5, at, this.bgm);
        if (i % 8 === 0 || i % 8 === 5) this.tone('sine', 120, 40, .16, .5, at, this.bgm);
        if (i % 2 === 1) this.nz(7000, 5000, .04, .1, 'highpass', at, this.bgm);
        const r = Math.abs(Math.sin(i * 12.9898 + (bar % 8) * 4.1) * 43758.5) % 1; if (r < (i % 2 ? .4 : .75)) this.tone(m.music.wave, N(chord + Math.floor(r * 7) % 5), N(chord + Math.floor(r * 7) % 5), beat * 1.4, m.music.wave === 'triangle' ? .24 : .07, at, this.bgm);
        this.next += beat;
      }
    }, 80);
  }
}
