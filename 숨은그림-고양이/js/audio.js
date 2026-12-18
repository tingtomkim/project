/*
 * AudioManager - 외부 음원 파일 없이 Web Audio API로 효과음과 배경음을 직접 만듭니다.
 * (나중에 mp3 파일로 교체하려면 play() 안에서 new Audio(src).play() 로 바꾸면 됩니다.)
 */
window.CG = window.CG || {};

CG.Audio = (function () {
  let ctx = null, master = null, bgmGain = null, bgmTimer = null, bgmStep = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    bgmGain = ctx.createGain(); bgmGain.gain.value = 0.16; bgmGain.connect(master);
    return true;
  }

  function tone(freq, start, dur, { type = 'sine', vol = 0.3, slide = 0, out = null } = {}) {
    const t0 = ctx.currentTime + start;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(out || master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(start, dur, vol = 0.25, hp = 1200) {
    const t0 = ctx.currentTime + start;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t0);
  }

  const SFX = {
    tap() { tone(660, 0, 0.06, { type: 'triangle', vol: 0.12 }); },
    found() { tone(784, 0, 0.12, { type: 'triangle', vol: 0.3 }); tone(1046, 0.08, 0.18, { type: 'triangle', vol: 0.3 }); tone(1318, 0.16, 0.25, { type: 'sine', vol: 0.22 }); },
    wrong() { tone(220, 0, 0.18, { type: 'square', vol: 0.12, slide: -80 }); },
    combo() { [880, 1108, 1318, 1760].forEach((f, i) => tone(f, i * 0.05, 0.12, { type: 'square', vol: 0.09 })); },
    coin() { tone(988, 0, 0.08, { type: 'square', vol: 0.12 }); tone(1318, 0.07, 0.2, { type: 'square', vol: 0.12 }); },
    meow() { tone(700, 0, 0.32, { type: 'sawtooth', vol: 0.08, slide: 350 }); tone(1050, 0.12, 0.28, { type: 'sine', vol: 0.12, slide: -500 }); },
    crash() { noise(0, 0.35, 0.35, 2500); tone(1800, 0, 0.1, { type: 'square', vol: 0.06 }); tone(2400, 0.05, 0.12, { type: 'square', vol: 0.05 }); },
    puff() { noise(0, 0.4, 0.2, 400); },
    boing() { tone(300, 0, 0.3, { type: 'sine', vol: 0.25, slide: 500 }); },
    hint() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.3, { type: 'sine', vol: 0.18 })); },
    clear() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.12, 0.3, { type: 'triangle', vol: 0.22 })); },
    fail() { [392, 349, 311, 262].forEach((f, i) => tone(f, i * 0.18, 0.35, { type: 'triangle', vol: 0.2 })); },
    star() { tone(1318, 0, 0.15, { type: 'triangle', vol: 0.25 }); tone(1760, 0.08, 0.3, { type: 'sine', vol: 0.2 }); },
    click() { tone(520, 0, 0.05, { type: 'triangle', vol: 0.14 }); },
  };

  // 간단한 배경음악: 부드러운 펜타토닉 멜로디 + 베이스
  const MEL = [523, 0, 659, 784, 0, 659, 880, 784, 0, 659, 587, 0, 523, 587, 659, 0];
  const BASS = [131, 131, 165, 165, 175, 175, 196, 196];
  function bgmTick() {
    if (!ctx) return;
    const m = MEL[bgmStep % MEL.length];
    if (m) tone(m, 0, 0.28, { type: 'triangle', vol: 0.22, out: bgmGain });
    if (bgmStep % 2 === 0) tone(BASS[(bgmStep / 2) % BASS.length], 0, 0.5, { type: 'sine', vol: 0.3, out: bgmGain });
    bgmStep++;
  }

  return {
    unlock() { ensure(); },
    play(name) {
      if (!CG.Save.data.settings.sfx) return;
      if (!ensure() || !SFX[name]) return;
      try { SFX[name](); } catch (e) { /* 소리 실패는 게임에 영향 없음 */ }
    },
    startBgm() {
      if (!CG.Save.data.settings.bgm || bgmTimer) return;
      if (!ensure()) return;
      bgmTimer = setInterval(bgmTick, 300);
    },
    stopBgm() { clearInterval(bgmTimer); bgmTimer = null; },
    refreshBgm() { if (CG.Save.data.settings.bgm) this.startBgm(); else this.stopBgm(); },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
  };
})();
