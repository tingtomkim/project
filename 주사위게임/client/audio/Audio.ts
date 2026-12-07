/** 모든 소리를 WebAudio 로 합성한다 (음원 파일 없음) */
export type Sfx = 'click' | 'dice' | 'land' | 'step' | 'splash' | 'bonk' | 'croc' | 'horse' | 'slide' | 'bonus' | 'event' | 'warn' | 'cry' | 'roar' | 'fart' | 'win' | 'over' | 'fall' | 'zap' | 'turn' | 'shield';
export type Track = 'menu' | 'toilet' | 'shark';
const TRACKS: Record<Track, { tempo: number; root: number; scale: number[]; wave: OscillatorType }> = {
  menu: { tempo: 104, root: 392, scale: [0, 2, 4, 7, 9], wave: 'triangle' },
  toilet: { tempo: 122, root: 440, scale: [0, 2, 4, 7, 9], wave: 'triangle' },
  shark: { tempo: 96, root: 294, scale: [0, 1, 3, 5, 7, 8, 10], wave: 'triangle' },
};
class AudioManager {
  private ctx: AudioContext | null = null; private sfx!: GainNode; private bgm!: GainNode; private noise!: AudioBuffer;
  private last = new Map<string, number>(); private timer = 0; private track: Track = 'menu'; private i = 0; private next = 0;
  private on = { music: true, sfx: true };
  /** 0~1 긴장감: 음악이 빨라진다 */
  tension = 0;
  /** 첫 사용자 동작에서 호출해야 소리가 난다 */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const c = this.ctx = new AudioContext(), comp = c.createDynamicsCompressor(); comp.connect(c.destination);
      this.sfx = c.createGain(); this.bgm = c.createGain(); this.sfx.connect(comp); this.bgm.connect(comp);
      const d = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)).getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.set(this.on.music, this.on.sfx); this.run();
    } catch { this.ctx = null; }
  }
  set(music: boolean, sfx: boolean) { this.on = { music, sfx }; if (this.ctx) { this.sfx.gain.value = sfx ? .7 : 0; this.bgm.gain.value = music ? .15 : 0; } }
  music(t: Track) { this.tension = 0; if (this.track !== t) { this.track = t; this.i = 0; } }
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, out = this.sfx) {
    const c = this.ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  private nz(f0: number, f1: number, dur: number, vol: number, type: BiquadFilterType = 'lowpass', at = 0, out = this.sfx) {
    const c = this.ctx!, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur);
  }
  play(id: Sfx) {
    const c = this.ctx; if (!c || !this.on.sfx || c.state !== 'running') return;
    const now = c.currentTime; if (now - (this.last.get(id) ?? -1) < .05) return; this.last.set(id, now);
    const v = .92 + Math.random() * .16, seq = (fs: number[], gap: number, d: number, vol = .22, w: OscillatorType = 'triangle') => fs.forEach((f, i) => this.tone(w, f, f, d, vol, i * gap));
    switch (id) {
      case 'click': this.tone('triangle', 600, 900, .07, .2); break;
      case 'dice': for (let i = 0; i < 7; i++) { const at = i * i * .022; this.nz(3000 * v, 900, .05, .35, 'bandpass', at); this.tone('square', 300 + Math.random() * 300, 180, .04, .08, at); } break;
      case 'land': this.tone('sine', 150, 50, .18, .5); this.tone('triangle', 900, 1300, .12, .15, .05); break;
      case 'step': this.tone('sine', 420 * v, 640 * v, .1, .22); break;
      case 'splash': this.nz(1800 * v, 500, .25, .3, 'bandpass'); break;
      case 'bonk': this.tone('sine', 240, 60, .22, .5); this.nz(1200, 200, .15, .4); break;
      case 'croc': this.tone('sawtooth', 130, 60, .5, .3); this.nz(2500, 300, .12, .6, 'bandpass', .35); this.nz(2500, 300, .12, .6, 'bandpass', .55); break;
      case 'horse': for (let i = 0; i < 9; i++) this.tone('square', 180, 90, .05, .16, i * .11 + (i % 3 === 2 ? .03 : 0)); this.tone('sawtooth', 700, 1200, .25, .1); this.tone('sawtooth', 1200, 500, .4, .1, .22); break;
      case 'slide': this.tone('sine', 900, 220, .7, .25); break;
      case 'bonus': seq([659, 784, 988, 1319], .06, .25); break;
      case 'event': seq([440, 554, 659, 554, 880], .08, .2, .16, 'square'); break;
      case 'warn': seq([740, 620], .14, .13, .12, 'square'); break;
      case 'cry': for (let i = 0; i < 4; i++) this.tone('sawtooth', 620 - i * 30, 380, .38, .13, i * .42); break;
      case 'roar': this.tone('sawtooth', 120, 45, 1.1, .4); this.nz(700, 150, 1.1, .5, 'bandpass'); break;
      case 'fart': this.tone('sawtooth', 110, 62, .7, .4); this.tone('square', 85, 48, .7, .25); this.nz(400, 120, .7, .4); break;
      case 'win': seq([523, 659, 784, 1047, 784, 1047, 1319], .12, .4); break;
      case 'over': seq([392, 370, 349, 262], .28, .5, .25); break;
      case 'fall': this.tone('sine', 1100, 120, .9, .3); this.nz(900, 150, .5, .5, 'lowpass', .85); break;
      case 'zap': for (let i = 0; i < 5; i++) this.tone('square', 1600 * v, 200, .07, .12, i * .07); break;
      case 'turn': seq([660, 880], .09, .16, .16); break;
      case 'shield': this.tone('triangle', 1200, 1800, .3, .25); this.nz(6000, 3000, .2, .2, 'highpass'); break;
    }
  }
  private run() {
    clearInterval(this.timer); this.next = this.ctx!.currentTime + .1;
    this.timer = window.setInterval(() => {
      const c = this.ctx!; if (c.state !== 'running' || document.hidden || !this.on.music) return;
      if (this.next < c.currentTime) this.next = c.currentTime + .05;
      while (this.next < c.currentTime + .25) {
        const m = TRACKS[this.track], i = this.i++, at = this.next - c.currentTime, bar = Math.floor(i / 8), chord = [0, 3, 1, 4][bar % 4];
        const beat = 60 / (m.tempo * (1 + this.tension * .55)) / 2, S = m.scale, N = (d: number) => m.root * 2 ** ((S[d % S.length] + 12 * Math.floor(d / S.length)) / 12);
        if (this.track === 'shark') { if (i % 2 === 0) this.tone('sawtooth', i % 4 ? 87 : 82, i % 4 ? 87 : 82, beat * 1.2, .16 + this.tension * .4, at, this.bgm); }
        else if (i % 4 === 0) this.tone('sine', N(chord) / 4, N(chord) / 4, beat * 3.5, .5, at, this.bgm);
        if (i % 8 === 0 || i % 8 === 5) this.tone('sine', 120, 40, .16, .5, at, this.bgm);
        if (i % 2 === 1) this.nz(7000, 5000, .04, .12, 'highpass', at, this.bgm);
        const r = Math.abs(Math.sin(i % 64 * 12.9898 + (bar % 8) * 4.1) * 43758.5) % 1; if (r < (i % 2 ? .4 : .75)) { const f = N(chord + Math.floor(r * 7) % 5); this.tone(m.wave, f, f, beat * 1.4, .26, at, this.bgm); }
        this.next += beat;
      }
    }, 80);
  }
}
export const audio = new AudioManager();
