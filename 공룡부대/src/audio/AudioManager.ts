export type Sfx = 'jump' | 'coin' | 'gem' | 'hurt' | 'bite' | 'hit' | 'kill' | 'rescue' | 'click' | 'clear' | 'fail' | 'stomp' | 'bump';

/** 파일 없이 WebAudio 로 만드는 짧은 효과음. 첫 터치/클릭 때 unlock() 해야 소리가 난다 */
export class AudioManager {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private last = new Map<Sfx, number>();

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide?: number, delay = 0): void {
    const ctx = this.ctx!, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq = 900): void {
    const ctx = this.ctx!, t = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
  }

  play(name: Sfx): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.last.get(name) ?? 0) < 40) return; // 같은 소리 겹침 방지
    this.last.set(name, now);
    switch (name) {
      case 'jump': this.tone(320, 0.18, 'square', 0.18, 640); break;
      case 'coin': this.tone(988, 0.07, 'square', 0.12); this.tone(1319, 0.14, 'square', 0.12, undefined, 0.06); break;
      case 'gem': [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.18, undefined, i * 0.05)); break;
      case 'hurt': this.tone(220, 0.3, 'sawtooth', 0.22, 90); this.noise(0.15, 0.3, 600); break;
      case 'bump': this.noise(0.18, 0.4, 400); break;
      case 'bite': this.noise(0.07, 0.3, 2400); this.tone(180, 0.08, 'square', 0.15, 120); break;
      case 'hit': this.noise(0.06, 0.25, 1600); break;
      case 'stomp': this.tone(160, 0.2, 'square', 0.25, 60); this.noise(0.12, 0.3, 500); break;
      case 'kill': this.tone(660, 0.1, 'triangle', 0.2, 330); this.tone(880, 0.15, 'square', 0.1, undefined, 0.08); break;
      case 'rescue': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.22, undefined, i * 0.09)); break;
      case 'click': this.tone(660, 0.06, 'triangle', 0.15); break;
      case 'clear': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'square', 0.14, undefined, i * 0.13)); break;
      case 'fail': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.2, undefined, i * 0.18)); break;
    }
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}
