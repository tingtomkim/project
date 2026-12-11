import { save } from '../core/SaveManager.js';
import { sfx } from '../audio/SoundManager.js';

/**
 * 플레이어 체력 (하트 5칸, 반 칸 단위).
 * 맞으면: Hurt 동작 · 넉백 · 짧은 무적 · 화면 흔들림 · 음식 일부가 튕겨 나감 · 효과음
 * 0 이 되면 쓰러지고 마지막 체크포인트에서 다시 시작한다.
 */
export class PlayerHealth {
  constructor(player) { this.p = player; this.max = 5; this.hp = Math.min(this.max, save.hp ?? this.max); this.invT = 0; }
  get full() { return this.hp >= this.max; }
  heal(n) { const before = this.hp; this.hp = Math.min(this.max, this.hp + n); return this.hp - before; }
  update(dt) { if (this.invT > 0) this.invT -= dt; }
  /** 반환: 실제로 맞았는가 */
  hurt(dmg, fromX) {
    const p = this.p, g = p.game;
    if (p.dead || this.invT > 0 || p.invincibleT > 0 || p.dodgeT > 0 || g.cutscene) return false;
    this.hp = Math.max(0, this.hp - dmg); this.invT = 1.4;
    const dir = p.x >= fromX ? 1 : -1;
    p.vx = dir * 8; p.vy = 7; p.onGround = false; p.hurtT = 0.45; p.climbing = null; p.face = -dir;
    sfx('hurt'); g.cam.shake(0.35, 0.3); g.fx.hit(p.x, p.y + 1.1, 0.5, [0xff6b6b, 0xffffff], 10, 5);
    g.hitstop(0.06); g.hud?.hurtFlash();
    g.drops.scatter(p.x, p.y, p.inventory);
    g.hud?.refresh();
    if (this.hp <= 0) p.die();
    return true;
  }
  reset() { this.hp = this.max; this.invT = 2; }
}
