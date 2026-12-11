import { foodModel } from './Food.js';
import { rand } from '../core/util.js';
import { sfx } from '../audio/SoundManager.js';

/**
 * 소닉 링처럼 음식이 튕겨 나가는 시스템.
 * 맞으면 가진 음식 일부가 사방으로 튀어 나가고(중력·바닥 튕김·회전), 잠시 뒤 깜빡이다 사라진다.
 * 사라지기 전에 다시 주울 수 있다.
 */
const MAX_DROP = 10, MAX_ACTIVE = 48;
export class FoodDropSystem {
  constructor(game) { this.game = game; this.list = []; }
  /** 이번에 떨어뜨릴 개수: 최대 10개, 가진 것의 1/3 이하 → 한 번에 전부 잃지 않는다 */
  static dropCount(total) { if (total <= 1) return 0; return Math.min(MAX_DROP, Math.max(1, Math.floor(total / 3))); }
  scatter(x, y, inv) {
    const n = FoodDropSystem.dropCount(inv.total); if (!n) return 0;
    const taken = inv.takeRandom(n);
    taken.forEach((id, i) => {
      const a = Math.PI * (0.15 + 0.7 * (i + 0.5) / taken.length) + rand(-0.12, 0.12), s = rand(5, 8.5);
      this.spawn(id, x, y + 1, Math.cos(a) * s, Math.sin(a) * s + 2, 8, 0.75);
    });
    sfx('drop'); this.game.hud?.refresh();
    return taken.length;
  }
  /** 상자에서 튀어나오는 음식 (오래 남는다) */
  burst(x, y, ids) { ids.forEach((id, i) => this.spawn(id, x, y + 0.8, rand(-3, 3), rand(5, 8), 30, 0.35)); }
  spawn(food, x, y, vx, vy, life, noPick) {
    if (this.list.length >= MAX_ACTIVE) this.remove(this.list[0]);
    const m = foodModel(food); m.position.set(x, y, 0); this.game.scene.add(m);
    this.list.push({ food, m, x, y, vx, vy, hw: 0.18, hh: 0.3, onGround: false, ground: null, dropT: 0, t: 0, life, noPick, spin: rand(-12, 12) });
  }
  remove(d) { this.game.scene.remove(d.m); d.dead = true; }
  update(dt) {
    const w = this.game.world, p = this.game.player;
    for (const d of this.list) {
      d.t += dt;
      const vy0 = d.vy;
      d.vy -= 24 * dt;
      const wall = w.move(d, dt, { step: 0 });
      if (wall) d.vx = -d.vx * 0.5; // 벽에 맞고 튕김
      if (d.onGround) {
        if (vy0 < -2.5) { d.vy = -vy0 * 0.5; d.onGround = false; d.vx *= 0.75; }  // 바닥에 튕김
        else { d.vx *= Math.exp(-6 * dt); d.spin *= Math.exp(-5 * dt); }
      }
      if (d.y < -8 || w.inWater(d.x, d.y - 0.1)) { if (w.inWater(d.x, d.y)) this.game.fx.splash(d.x, -1.1, 0, 4); this.remove(d); continue; }
      d.m.position.set(d.x, d.y + 0.2, 0); d.m.rotation.z += d.spin * dt; d.m.rotation.y += dt * 2;
      // 사라지기 전 깜빡임
      d.m.visible = d.t < d.life - 2 || Math.floor(d.t * 12) % 2 === 0;
      if (d.t > d.life) { this.remove(d); continue; }
      // 다시 줍기
      if (p && !p.dead && d.t > d.noPick && Math.abs(p.x - d.x) < 0.7 && d.y > p.y - 0.4 && d.y < p.y + p.hh + 0.2) {
        p.inventory.add(d.food, 1); this.game.fx.sparkle(d.x, d.y + 0.3, 0, 0xfff2a8, 3, 0.3); sfx('pickup'); this.remove(d);
        this.game.hud?.foodPop(d.food); this.game.hud?.refresh();
      }
    }
    this.list = this.list.filter((d) => !d.dead);
  }
  clear() { for (const d of this.list) this.game.scene.remove(d.m); this.list = []; }
}
