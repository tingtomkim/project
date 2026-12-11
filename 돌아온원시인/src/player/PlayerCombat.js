import { sign } from '../core/util.js';
import { sfx } from '../audio/SoundManager.js';

/**
 * 공격: J 근접 공격(무기마다 동작·사거리·속도·효과가 다르다), K 던지기(돌멩이 / 창)
 * 근접 공격은 동작의 정해진 순간(타격 프레임)에 앞쪽 판정 상자로 공룡·상자·바위를 때린다.
 */
const HIT_AT = { swing: 0.5, smash: 0.62, thrust: 0.5, throw: 0.55 };
const HIT_SFX = { axe: 'hitAxe', club: 'hitClub', woodSpear: 'hitSpear', stoneSpear: 'hitSpear', fireSpear: 'hitFire' };
const SWING_SFX = { swing: 'swing', smash: 'smash', thrust: 'thrust' };
export class PlayerCombat {
  constructor(p) { this.p = p; this.anim = null; this.cool = 0; this.rideSwing = 0; }
  get attacking() { return !!this.anim; }
  update(dt) {
    const p = this.p, g = p.game, inp = g.input;
    this.cool -= dt;
    if (this.rideSwing > 0) this.rideSwing -= dt;
    if (this.anim) {
      const a = this.anim; a.t += dt; a.p = Math.min(1, a.t / a.dur);
      if (!a.done && a.p >= a.hitAt) { a.done = true; a.kind === 'melee' ? this.strike(a.w) : this.release(a); }
      if (a.p >= 1) this.anim = null;
    }
    p.attackT = this.anim ? 1 : 0;
    if (p.riding || p.dead || g.cutscene || p.climbing || p.dodgeT > 0 || p.hurtT > 0) return;
    if (inp.pressed('attack') && this.cool <= 0) this.melee();
    if (inp.pressed('throw') && this.cool <= 0) this.throw();
  }
  melee() {
    const w = this.p.game.weapons.current;
    this.anim = { kind: 'melee', w, anim: w.anim, t: 0, p: 0, dur: Math.max(0.32, w.attackSpeed), hitAt: HIT_AT[w.anim] ?? 0.5, done: false };
    this.cool = w.attackSpeed * 0.9; sfx(SWING_SFX[w.anim] ?? 'swing');
  }
  /** 근접 타격 판정 */
  strike(w) {
    const p = this.p, g = p.game, f = p.face, reach = w.range;
    const x0 = f > 0 ? p.x - 0.2 : p.x - reach - 0.3, x1 = f > 0 ? p.x + reach + 0.3 : p.x + 0.2;
    const hits = g.dinos.inBox(x0, x1, p.y - 0.3, p.y + 2.1);
    let any = false;
    for (const d of hits) if (d.damage(w.damage, f, w, false)) { any = true; if (w.effect === 'burn') d.ignite(2.5); }
    const hx = p.x + f * (reach * 0.75), hy = p.y + (w.anim === 'smash' ? 0.5 : 1.0);
    if (g.items.hitBreakables(hx, hy, reach * 0.45, w.damage, f, 'melee')) any = true;
    if (any) sfx(HIT_SFX[w.id] ?? 'hitAxe');
    if (w.anim === 'smash' && p.onGround) { g.fx.dust(hx, p.y, 0.4, 6); g.cam.shake(0.12, 0.12); }
  }
  /** K: 창이면 창을, 아니면 돌멩이를 던진다 */
  throw() {
    const p = this.p, g = p.game, w = g.weapons.current;
    const stone = !w.throwable;
    if (stone && (g.save.stones ?? 0) <= 0) { sfx('no'); g.hud?.toast('돌멩이가 없어요! 돌무더기에서 주워요'); this.cool = 0.3; return; }
    if (p.riding) { g.weapons.throw(p.x + p.face * 0.6, p.y + 1.6, p.face); sfx('throw'); this.rideSwing = 0.5; this.cool = 0.4; return; }
    this.anim = { kind: 'throw', w, anim: 'throw', t: 0, p: 0, dur: stone ? 0.38 : 0.5, hitAt: HIT_AT.throw, done: false };
    this.cool = stone ? 0.4 : 0.85;
  }
  release() {
    const p = this.p, g = p.game;
    if (g.weapons.throw(p.x + p.face * 0.5, p.y + 1.45, p.face)) { sfx('throw'); if (g.weapons.current.throwable) { const h = g.weapons.held; if (h) { h.scale.setScalar(0.01); g.weapons.grow = 0; } } }
  }
  /** 모델 애니메이션에 넘겨줄 공격 동작 */
  pose() {
    if (this.p.riding) return this.rideSwing > 0 ? { anim: 'ride', p: 1 - this.rideSwing / 0.5 } : null;
    return this.anim ? { anim: this.anim.anim, p: this.anim.p } : null;
  }
}
export { sign };
