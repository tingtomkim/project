import { tone, hiss } from '../core/AudioManager.js';

/** 효과음: 음원 파일 없이 WebAudio 로 합성한다 */
const mel = (type, fs, gap, len, vol) => fs.forEach((f, i) => tone(type, f, f, len, vol, i * gap));
const SFX = {
  step: () => hiss(180, 90, 0.07, 0.16),
  stepBig: () => { tone('sine', 70, 35, 0.2, 0.5); hiss(200, 80, 0.15, 0.3); },
  jump: () => tone('square', 260, 520, 0.12, 0.12),
  jump2: () => { tone('square', 380, 820, 0.14, 0.12); hiss(2000, 4000, 0.1, 0.15, 2); },
  land: () => hiss(260, 90, 0.12, 0.35),
  dodge: () => hiss(900, 300, 0.22, 0.35, 1.2),
  swing: () => hiss(700, 2200, 0.16, 0.35, 1.5),
  smash: () => hiss(300, 1500, 0.28, 0.5, 1.4),
  thrust: () => { hiss(1500, 3200, 0.12, 0.3, 3); tone('triangle', 600, 900, 0.08, 0.12); },
  throw: () => hiss(1200, 2600, 0.14, 0.3, 2),
  hitAxe: () => { tone('square', 300, 90, 0.11, 0.3); hiss(2200, 600, 0.09, 0.5); },
  hitClub: () => { tone('sine', 160, 40, 0.25, 0.8); hiss(800, 150, 0.2, 0.5); },
  hitSpear: () => { tone('triangle', 900, 400, 0.1, 0.25); hiss(3500, 1200, 0.08, 0.4, 2); },
  hitStone: () => { tone('square', 520, 200, 0.07, 0.25); hiss(3000, 1500, 0.05, 0.3); },
  hitFire: () => { hiss(900, 300, 0.4, 0.55, 0.6); tone('sawtooth', 200, 90, 0.2, 0.15); },
  roar: () => { tone('sawtooth', 150, 62, 0.8, 0.3); tone('sawtooth', 226, 80, 0.75, 0.18); hiss(500, 180, 0.8, 0.45, 0.7); },
  roarBig: () => { tone('sawtooth', 110, 40, 1.3, 0.4); tone('sawtooth', 165, 55, 1.2, 0.25); hiss(400, 120, 1.2, 0.6, 0.6); },
  dinoHit: () => { tone('sawtooth', 340, 180, 0.18, 0.2); hiss(1200, 400, 0.12, 0.3); },
  stun: () => { mel('triangle', [1200, 900, 1300, 1000], 0.07, 0.12, 0.15); tone('sine', 300, 80, 0.5, 0.3); },
  mount: () => { mel('square', [392, 523, 659, 784], 0.06, 0.1, 0.12); hiss(400, 150, 0.2, 0.3); },
  dismount: () => mel('square', [659, 523, 392], 0.06, 0.1, 0.1),
  charge: () => { tone('sawtooth', 90, 180, 0.5, 0.3); hiss(400, 1200, 0.5, 0.4, 0.8); },
  pickup: () => mel('triangle', [880, 1320], 0.05, 0.09, 0.2),
  pickupBig: () => mel('triangle', [660, 880, 1100, 1320], 0.05, 0.12, 0.22),
  drop: () => { mel('square', [900, 700, 500, 350], 0.04, 0.08, 0.12); hiss(1500, 400, 0.3, 0.3); },
  hurt: () => { tone('sawtooth', 320, 130, 0.25, 0.25); hiss(700, 200, 0.16, 0.4); },
  death: () => mel('triangle', [523, 466, 415, 349, 262], 0.16, 0.3, 0.25),
  crate: () => { hiss(1300, 250, 0.22, 0.6, 0.8); tone('square', 170, 70, 0.12, 0.25); },
  chest: () => mel('triangle', [523, 659, 784, 1047, 1319, 1568], 0.07, 0.25, 0.22),
  weapon: () => { mel('square', [523, 784, 1047], 0.07, 0.15, 0.12); tone('triangle', 1568, 2093, 0.3, 0.15, 0.2); },
  splash: () => { hiss(800, 200, 0.5, 0.6, 0.5); tone('sine', 400, 120, 0.3, 0.2); },
  checkpoint: () => mel('triangle', [523, 659, 784, 1047], 0.09, 0.2, 0.25),
  eat: () => { tone('square', 300, 200, 0.06, 0.12); tone('square', 320, 220, 0.06, 0.12, 0.09); },
  power: () => { mel('square', [523, 659, 784, 1047, 1319], 0.05, 0.1, 0.12); },
  boulder: () => { tone('sine', 90, 30, 0.6, 0.9); hiss(400, 80, 0.6, 0.8, 0.6); },
  clear: () => { mel('square', [523, 523, 523, 698, 880, 784, 880, 1047], 0.14, 0.25, 0.12); mel('triangle', [262, 262, 262, 349, 440, 392, 440, 523], 0.14, 0.25, 0.25); },
  cheer: () => { mel('triangle', [784, 988, 1175, 1568], 0.1, 0.2, 0.2); hiss(3000, 2000, 0.6, 0.15, 0.5); },
  baby: () => { tone('sine', 900, 1400, 0.15, 0.15); tone('sine', 1100, 1600, 0.15, 0.15, 0.18); },
  ui: () => tone('triangle', 620, 780, 0.07, 0.2),
  no: () => tone('square', 180, 140, 0.15, 0.14),
};
let last = {};
/** 같은 소리가 한 프레임에 겹쳐 너무 커지지 않게 짧은 간격을 둔다 */
export function sfx(name) {
  const now = performance.now(); if (now - (last[name] ?? 0) < 35) return; last[name] = now;
  try { SFX[name]?.(); } catch { }
}
