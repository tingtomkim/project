import { CFG, OVERTIME, SHRINK_TIME, STAGES } from '../game/GameConfig';
import { clamp, lerp } from '../core/util';

const smooth = (u: number) => u * u * (3 - 2 * u);
/** 맵 중앙(0,0)의 원형 안전구역 */
export class SafeZone {
  t = 0; r = CFG.mapR; nextR = CFG.mapR * STAGES[1][1]; stage = 1; shrinking = false;
  toShrink = 0; toNext = 0; rate = 1;
  /** 축소가 시작된 순간에 true */
  update(dt: number) {
    this.t += dt * this.rate;
    let i = 0; while (i < STAGES.length - 1 && STAGES[i + 1][0] <= this.t) i++;
    this.stage = i + 1; const was = this.shrinking, from = STAGES[i][1]; let to = 0, start: number, end: number;
    if (i === STAGES.length - 1) { start = STAGES[i][0] + OVERTIME.wait; end = start + OVERTIME.shrink; }
    else { to = STAGES[i + 1][1]; end = STAGES[i + 1][0]; start = end - SHRINK_TIME; }
    this.r = CFG.mapR * lerp(from, to, smooth(clamp((this.t - start) / (end - start), 0, 1)));
    this.nextR = CFG.mapR * to; this.shrinking = this.t >= start && this.t < end;
    this.toShrink = Math.max(0, start - this.t) / this.rate; this.toNext = Math.max(0, end - this.t) / this.rate;
    return this.shrinking && !was;
  }
  /** 남은 경기 시간(초) */
  get left() { return Math.max(0, STAGES[STAGES.length - 1][0] - this.t) / this.rate; }
  inside(x: number, z: number, pad = 0) { return Math.hypot(x, z) <= this.r - pad; }
}
