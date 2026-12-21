// 소리 파일 없이 WebAudio로 만드는 효과음과 배경음악
export class Sound {
  constructor(settings) { this.s = settings; this.ctx = null; this.mood = 'calm'; this.beat = 0; this.next = 0; }
  // 브라우저는 첫 터치 뒤에만 소리를 허용함
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A();
    const comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.sfx = c.createGain(); this.music = c.createGain(); this.sfx.connect(comp);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 2600; this.music.connect(this.lp).connect(comp);
    const d = c.createDelay(1), f = c.createGain(); d.delayTime.value = .38; f.gain.value = .34; this.echo = c.createGain(); this.echo.gain.value = .5; this.echo.connect(d); d.connect(f).connect(d); d.connect(this.music);
    const n = this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), x = n.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    const sea = c.createBufferSource(), sf = c.createBiquadFilter(), sg = c.createGain(); sea.buffer = n; sea.loop = true; sf.type = 'lowpass'; sf.frequency.value = 260; sg.gain.value = .22; sea.connect(sf).connect(sg).connect(this.music); sea.start();
    this.apply(); this.next = c.currentTime + .2; this.timer = setInterval(() => this.schedule(), 120);
  }
  apply() { if (!this.ctx) return; this.sfx.gain.value = this.s.sfx * .7; this.music.gain.value = this.s.music * .5; }
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }

  tone(f, t = 0, len = .2, vol = .3, type = 'sine', to = f, bus = this.sfx) {
    if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), s = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + len); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .012); g.gain.exponentialRampToValueAtTime(.0008, s + len); o.connect(g).connect(bus); o.start(s); o.stop(s + len + .02);
  }
  noise(t, len, vol, f0, f1, type = 'lowpass') {
    if (!this.ctx) return; const c = this.ctx, b = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), s = c.currentTime + t;
    b.buffer = this.noiseBuf; b.loop = true; f.type = type; f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(f1, s + len); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.0008, s + len); b.connect(f).connect(g).connect(this.sfx); b.start(s, Math.random()); b.stop(s + len + .02);
  }
  eat(combo = 0) { const now = performance.now(); if (now - (this.lastEat || 0) < 35) return; this.lastEat = now; const f = 420 * Math.pow(2, Math.min(14, combo * .5) / 12); this.tone(f, 0, .09, .28, 'triangle', f * 1.7); this.tone(f * 2, .05, .07, .12, 'sine', f * 2.6); }
  bite() { this.noise(0, .09, .3, 2400, 500); this.tone(180, 0, .09, .25, 'square', 90); }
  hit() { this.noise(0, .14, .4, 900, 200); this.tone(140, 0, .16, .35, 'triangle', 60); }
  hurt() { this.tone(330, 0, .22, .35, 'sawtooth', 110); this.noise(0, .16, .3, 700, 180); }
  dash() { this.noise(0, .32, .3, 500, 2400, 'bandpass'); }
  splash() { this.noise(0, .5, .35, 3200, 500); this.tone(520, .05, .12, .1, 'sine', 900); }
  breath() { this.noise(0, .35, .16, 900, 2600, 'bandpass'); }
  bubble() { for (let i = 0; i < 3; i++) this.tone(380 + i * 130, i * .05, .09, .16, 'sine', 760 + i * 160); }
  warn() { this.tone(660, 0, .12, .18, 'square', 660); this.tone(520, .15, .14, .18, 'square', 520); }
  click() { this.tone(620, 0, .07, .2, 'triangle', 880); }
  levelUp() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * .08, .3, .24, 'triangle')); }
  evolveCharge() { this.tone(110, 0, 1.7, .25, 'sawtooth', 880); this.noise(0, 1.7, .14, 300, 6000, 'bandpass'); }
  evolve() { this.noise(0, .8, .4, 6000, 300); [262, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .05 + i * .07, 1.1, .2, 'triangle')); this.tone(65, 0, 1, .5, 'sine', 40); }
  gameOver() { [440, 392, 330, 262].forEach((f, i) => this.tone(f, i * .22, .4, .24, 'triangle', f * .97)); }
  quake() { this.noise(0, 5.5, .8, 120, 60); this.tone(48, 0, 5, .5, 'sawtooth', 30); this.noise(.8, 3, .3, 500, 120); }
  roar() { this.tone(95, 0, 2.2, .4, 'sawtooth', 48); this.tone(140, .1, 1.9, .2, 'sine', 70); this.noise(0, 1.8, .2, 420, 90); }

  // 느린 화음 + 펜타토닉 멜로디를 조금씩 만들어 이어 붙임
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return; if (this.next < c.currentTime) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .4) {
      const t = this.next - c.currentTime, b = this.beat++, deep = this.mood === 'deep', bar = Math.floor(b / 8) % 4, root = (deep ? [98, 87.3, 73.4, 82.4] : [130.8, 110, 87.3, 98])[bar], mn = deep || bar === 1;
      if (b % 8 === 0) for (const r of [1, 1.5, mn ? 2.378 : 2.52]) this.tone(root * r, t, 3.4, .085, 'triangle', root * r, this.music);
      if (b % 8 === 0 || b % 8 === 5) this.tone(root / 2, t, .9, .16, 'sine', root / 2, this.music);
      const penta = deep ? [1, 1.2, 1.5, 1.8, 2, 2.4] : [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25], k = (b * 5 + Math.floor(b / 8) * 3 + (Math.random() < .3 ? 1 : 0)) % penta.length;
      if (Math.random() < (deep ? .38 : .62)) this.tone((deep ? 196 : 523.25) * penta[k], t, .5, .05, 'sine', (deep ? 196 : 523.25) * penta[k], this.echo);
      this.next += deep ? .42 : .31;
    }
  }
}
