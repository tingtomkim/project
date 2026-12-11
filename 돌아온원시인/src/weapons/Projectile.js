import * as THREE from 'three';
import { weaponModel } from './WeaponModels.js';

/**
 * 던진 돌멩이·창. 2.5D 평면(z≈0)에서 날아간다.
 * 돌은 포물선(중력 큼), 창은 거의 직선(중력 작음).
 */
export class Projectile {
  constructor(game, w, x, y, dir, fromDino = false) {
    this.game = game; this.w = w; this.alive = true; this.t = 0; this.hitSet = new Set(); this.fromDino = fromDino;
    const spear = w.id !== 'stone';
    this.x = x; this.y = y; this.vx = dir * w.projectileSpeed; this.vy = spear ? 1.6 : 5.5; this.g = spear ? 7 : 22; this.spear = spear;
    this.damage = w.id === 'stone' ? w.damage : w.damage * 1.15; this.pierce = w.effect === 'pierce'; this.burn = w.effect === 'burn';
    this.m = weaponModel(w.id); this.m.scale.setScalar(spear ? 0.95 : 1.2); game.scene.add(this.m);
    if (this.m.children.find((c) => c.isPointLight)) this.m.children.find((c) => c.isPointLight).intensity = 0.8;
    this.r = spear ? 0.35 : 0.22; this.spin = dir * -16;
    this.update(0);
  }
  update(dt) {
    this.t += dt; this.vy -= this.g * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.spear) this.m.rotation.set(0, 0, Math.atan2(this.vy, this.vx) - Math.PI / 2);
    else this.m.rotation.z += this.spin * dt;
    this.m.position.set(this.x, this.y, 0.1);
    if (this.burn && Math.random() < 0.7) this.game.fx.fire(this.x, this.y, 0.1, 1, 0.8);
    if (this.t > 3 || this.y < -12) this.kill();
  }
  kill() { if (!this.alive) return; this.alive = false; this.game.scene.remove(this.m); }
}
