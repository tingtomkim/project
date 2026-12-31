import { CFG, KIDS, bodyR } from '../game/GameConfig';
import { TAU, lerp, pick, rand, randInt } from '../core/util';
import type { Dino, Food } from '../game/GameState';
import type { World } from '../game/World';
import type { Diet } from '../characters/DinosaurData';
import { GOLD, foodsOf, type FoodKind } from './FoodData';

export const edible = (f: Food, d: Dino) => f.kind.diet === 'gold' || f.kind.diet === d.sp.diet;

/** 먹이 생성 · 획득 · 탈락 드롭 */
export class FoodSystem {
  list: Food[] = []; private timer: Record<Diet, number> = { carn: 0, herb: 0 };
  constructor(private w: World) { }
  add(kind: FoodKind, x: number, z: number, from?: { x: number; z: number }, fall = false) {
    const f: Food = { kind, x, z, fx: from?.x ?? x, fz: from?.z ?? z, fly: from ? 0.65 : fall ? 1.1 : 0, flyT: 0, fall, drop: !!from, gone: false };
    this.list.push(f); return f;
  }
  /** 겹치지 않는 자리 찾기: 항상 빨간 선 안쪽 */
  private spot(): { x: number; z: number } | null {
    const R = this.w.zone.r, gap = Math.min(3.6, R * 0.2);
    for (let k = 0; k < 14; k++) {
      const a = rand(0, TAU), r = Math.sqrt(Math.random()) * Math.max(1, R - 1.5), x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (this.w.map.blocked(x, z, 0.9) || this.list.some(f => Math.abs(f.x - x) < gap && Math.abs(f.z - z) < gap)) continue;
      return { x, z };
    }
    return null;
  }
  fill() { for (const d of ['carn', 'herb'] as Diet[]) for (let i = 0; i < CFG.foodMax; i++) this.spawn(d); }
  spawn(d: Diet, fall = false) { const p = this.spot(); if (p) this.add(pick(foodsOf(d)), p.x, p.z, undefined, fall); }
  gold() { const p = this.spot(); if (p) this.add(GOLD, p.x, p.z, undefined, true); }
  /** 탈락한 공룡: 자기 식성의 먹이 2~5개를 사방으로 */
  drop(b: Dino) { this.scatter(b.sp.diet, b.x, b.z, randInt(CFG.dropMin, CFG.dropMax)); }
  scatter(diet: Diet, x: number, z: number, n: number) {
    const a0 = rand(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * TAU + rand(-0.3, 0.3), r = rand(1.8, 3.8), q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }, k = Math.min(1, Math.max(0, this.w.zone.r - 1.5) / (Math.hypot(q.x, q.z) || 1)), p = this.w.map.push(q.x * k, q.z * k, 0.6);
      this.add(pick(foodsOf(diet)), p.x, p.z, { x, z });
    }
  }
  private eat(d: Dino, f: Food) {
    f.gone = true; const gain = f.kind.diet === 'gold' ? 2 : 1;
    d.level += gain; d.ate++; d.combo = d.comboT > 0 ? d.combo + 1 : 1; d.comboT = CFG.comboTime;
    this.w.emit({ t: 'eat', d, f, gain });
  }
  update(dt: number) {
    for (const f of this.list) if (f.flyT < f.fly) f.flyT += dt;
    for (const d of this.w.alive) {
      const grab = d.wantGrab && d.grabCd <= 0 && d.stunT <= 0; d.wantGrab = false; let got = false;
      const slow = this.w.kids && !d.isPlayer; // 유아용 맵의 AI 는 천천히 먹는다
      if (d.noEat || d.y > 1.5 || (d.buf.burrow ?? 0) > 0 || (slow && this.w.time < d.eatAt)) continue;
      const R = bodyR(d.level) + (grab ? CFG.grabR : 0.6) + d.st.reach;
      for (const f of this.list) if (!f.gone && f.flyT >= f.fly && edible(f, d) && (f.x - d.x) ** 2 + (f.z - d.z) ** 2 < R * R) { this.eat(d, f); got = true; if (slow) { d.eatAt = this.w.time + KIDS.eatEvery; break; } }
      if (grab && got) d.grabCd = CFG.grabCd;
    }
    const cap = Math.round(lerp(CFG.foodMin, CFG.foodMax, (this.w.zone.r / CFG.mapR) ** 1.2));
    for (const diet of ['carn', 'herb'] as Diet[]) {
      if ((this.timer[diet] -= dt) > 0) continue; this.timer[diet] = CFG.foodEvery * rand(0.7, 1.3);
      const inZone = this.list.reduce((s, f) => s + (!f.gone && f.kind.diet === diet && this.w.zone.inside(f.x, f.z) ? 1 : 0), 0);
      if (inZone < cap) this.spawn(diet);
    }
    for (const f of this.list) if (!this.w.zone.inside(f.x, f.z, -1.5)) f.gone = true; // 선 밖의 먹이는 유혹이 되지 않게 치운다
    this.list = this.list.filter(f => !f.gone);
  }
}
