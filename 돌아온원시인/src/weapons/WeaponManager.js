import * as THREE from 'three';
import { weaponById, MELEE } from './WeaponConfig.js';
import { weaponModel } from './WeaponModels.js';
import { Projectile } from './Projectile.js';
import { save, persist } from '../core/SaveManager.js';
import { sfx } from '../audio/SoundManager.js';

const V = new THREE.Vector3();
/** 가진 무기·장착·교체, 날아가는 투사체 관리 */
export class WeaponManager {
  constructor(game) { this.game = game; this.projectiles = []; this.held = null; }
  get current() { return weaponById(save.weapon); }
  get owned() { return MELEE.filter((w) => save.weapons.includes(w.id)); }
  has(id) { return save.weapons.includes(id); }
  /** 새 무기 획득 → 바로 장착 */
  gain(id, silent = false) {
    const fresh = !save.weapons.includes(id);
    if (fresh) save.weapons.push(id);
    this.equip(id); persist();
    if (!silent) { sfx('weapon'); this.game.hud?.banner(`${weaponById(id).icon} ${weaponById(id).name} 획득!`, weaponById(id).desc); }
    return fresh;
  }
  /** 손의 이전 무기를 떼고 새 무기를 붙인다 */
  equip(id) {
    if (!save.weapons.includes(id)) return;
    save.weapon = id;
    this.held = weaponModel(id);
    this.held.scale.setScalar(0.01); this.grow = 0; // 새 무기가 손에서 쏙 커지며 나타난다
    this.game.player?.model.setWeapon(this.held);
    this.game.hud?.refresh();
  }
  /** Q: 다음 무기로 */
  cycle(d = 1) {
    const list = this.owned; if (list.length < 2) return sfx('no');
    const i = list.findIndex((w) => w.id === save.weapon);
    this.equip(list[(i + d + list.length) % list.length].id); sfx('ui');
  }
  select(n) { const w = this.owned[n]; if (w) { this.equip(w.id); sfx('ui'); } }
  throw(x, y, dir) {
    const w = this.current;
    if (w.throwable) { this.projectiles.push(new Projectile(this.game, w, x, y, dir)); return true; }
    if (save.stones <= 0) return false;
    save.stones--; this.projectiles.push(new Projectile(this.game, weaponById('stone'), x, y, dir)); this.game.hud?.refresh();
    return true;
  }
  update(dt) {
    if (this.held && this.grow < 1) { this.grow = Math.min(1, this.grow + dt * 6); this.held.scale.setScalar(this.grow < 1 ? 0.01 + this.grow * 1.1 : 1); }
    // 화염창: 창끝에서 불꽃
    if (this.held && save.weapon === 'fireSpear' && this.held.parent) {
      V.copy(this.held.userData.tip); this.held.localToWorld(V);
      if (Math.random() < 0.6) this.game.fx.fire(V.x, V.y, V.z, 1, 0.7);
      const f = this.held.getObjectByName('flame'); if (f) f.scale.set(1, 0.85 + Math.random() * 0.3, 1);
    }
    const g = this.game;
    for (const p of this.projectiles) {
      p.update(dt); if (!p.alive) continue;
      // 공룡 명중
      for (const d of g.dinos.list) {
        if (p.hitSet.has(d) || !d.canBeHit) continue;
        if (Math.abs(d.x - p.x) < d.hw + p.r && p.y > d.y - 0.2 && p.y < d.y + d.hh + p.r) {
          p.hitSet.add(d); d.damage(p.damage, Math.sign(p.vx), p.w, true);
          if (p.burn) d.ignite(2.5);
          if (!p.pierce) { p.kill(); break; }
        }
      }
      if (!p.alive) continue;
      // 상자·바위
      if (g.items.hitBreakables(p.x, p.y, p.r, p.damage, Math.sign(p.vx), p.spear ? 'spear' : 'stone')) { p.kill(); continue; }
      // 땅에 닿으면 사라진다
      if (g.world.solidAt(p.x, p.y)) {
        g.fx.chips(p.x, p.y, 0, p.spear ? 0x8d5a2b : 0x8e9aa3, 5, 3); sfx('hitStone'); p.kill();
        // 땅에 떨어진 돌은 다시 주울 수 있다
        if (!p.spear) g.items.spawnStone(p.x - Math.sign(p.vx) * 0.3, p.y + 0.3);
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }
  clear() { for (const p of this.projectiles) p.kill(); this.projectiles = []; }
}
