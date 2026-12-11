import * as THREE from 'three';
import { CavemanModel } from './CavemanModel.js';
import { PlayerController } from './PlayerController.js';
import { PlayerCombat } from './PlayerCombat.js';
import { PlayerInventory } from './PlayerInventory.js';
import { PlayerHealth } from './PlayerHealth.js';
import { weaponModel } from '../weapons/WeaponModels.js';
import { assets } from '../core/AssetManager.js';
import { save, persist } from '../core/SaveManager.js';
import { damp } from '../core/util.js';
import { sfx } from '../audio/SoundManager.js';

/**
 * 주인공 원시인.
 * 모델(뼈대 애니메이션) + 이동(Controller) + 전투(Combat) + 음식(Inventory) + 체력(Health)
 * 애니메이션 상태: idle walk run jump jump2 fall land attack throw hurt knockback dodge climb ride death victory
 */
export class Player {
  constructor(game) {
    this.game = game;
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.hw = 0.35; this.hh = 1.75; this.onGround = false; this.ground = null; this.dropT = 0;
    this.face = 1; this.yaw = Math.PI / 2; this.safe = { x: 0, y: 0 };
    this.hurtT = 0; this.dodgeT = 0; this.dodgeCool = 0; this.landT = 0; this.attackT = 0; this.jumpAt = 0; this.jumpKind = 'jump';
    this.speedT = 0; this.jumpT = 0; this.invincibleT = 0; this.dead = false; this.deadT = 0; this.riding = null; this.climbing = null; this.victory = false;
    this.model = new CavemanModel('man');
    // GLB 모델이 등록되어 있으면 추가로 표시 (대체 모델 대신 쓰려면 manifest 에 player 를 등록)
    const glb = assets.model('player'); if (glb) { this.model.body.visible = false; this.model.root.add(glb.scene); }
    game.scene.add(this.model.root);
    this.controller = new PlayerController(this); this.combat = new PlayerCombat(this);
    this.inventory = new PlayerInventory(); this.health = new PlayerHealth(this);
    this.state = 'idle'; this.stateT = 0;
    // 무적(황금 열매) 반짝이 테두리
    this.aura = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.25, depthWrite: false }));
    this.aura.scale.set(0.8, 1.15, 0.8); this.aura.visible = false; this.model.root.add(this.aura); this.aura.position.y = 0.95;
  }
  get hp() { return this.health.hp; }
  place(x, y) { this.x = x; this.y = y; this.vx = this.vy = 0; this.safe = { x, y }; this.model.root.position.set(x, y, 0); }

  /** 음식별 효과 */
  applyFood(f) {
    const g = this.game;
    if (f.effect === 'heal') { const h = this.health.heal(f.amount); if (h > 0) g.hitfx.text(this.x, this.y + 2, 0, `+${h}♥`, 'heal'); }
    else if (f.effect === 'speed') { this.speedT = f.amount; g.hud?.toast('🍌 빨라졌어요!'); }
    else if (f.effect === 'jump') { this.jumpT = f.amount; g.hud?.toast('🍄 높이 뛰어요!'); }
    else if (f.effect === 'invincible') { this.invincibleT = f.amount; g.hud?.banner('🌟 무적!', '5초 동안 아무것도 무섭지 않아요'); }
    else if (f.effect === 'dino' && this.riding) { const d = this.riding; d.hp = Math.min(d.maxHp, d.hp + f.amount); d.hearts.set(d.hp, d.maxHp); g.hitfx.text(d.x, d.y + d.hh + 1, 0, '+1♥', 'heal'); }
  }

  /** E: 공룡 타기 > 보물 상자 > 무기 줍기 */
  interact() {
    const g = this.game;
    if (this.riding) return; // 내리기는 DinosaurMount 가 처리
    const d = g.mount.candidate(this); if (d) { g.mount.mount(d); return; }
    const it = g.items.interactable(this); if (it) { g.items.interact(it); this.combat.anim = null; return; }
  }
  /** E 를 누르면 무엇을 하는지 (HUD 안내) */
  prompt() {
    const g = this.game; if (this.dead || g.cutscene) return null;
    if (this.riding) return '내리기';
    const d = g.mount.candidate(this); if (d) return `${d.sp.name} 타기`;
    const it = g.items.interactable(this); if (it) return it.kind === 'chest' ? '보물 상자 열기' : '무기 줍기';
    return null;
  }

  die() {
    if (this.dead) return;
    const g = this.game;
    if (this.riding) g.mount.dismount(true);
    this.dead = true; this.deadT = 0; this.climbing = null; this.vx = 0; sfx('death');
    g.hud?.toast('으악! 쓰러졌어요…');
  }
  respawn(cp) {
    const g = this.game;
    this.dead = false; this.health.reset(); this.hurtT = 0; this.dodgeT = 0; this.combat.anim = null; this.climbing = null;
    this.place(cp.x + 1, cp.y + 0.1); this.face = 1; this.yaw = Math.PI / 2; this.model.update(0.016, { state: 'idle', t: 0, snap: true });
    g.fx.sparkle(this.x, this.y + 1, 0, 0xfff2a8, 16, 0.8); sfx('checkpoint'); g.hud?.refresh();
  }

  update(dt) {
    const g = this.game, inp = g.input;
    this.hurtT -= dt; this.landT -= dt; this.speedT -= dt; this.jumpT -= dt; this.invincibleT -= dt; this.jumpAt += dt;
    this.health.update(dt);
    if (this.dead) { this.deadT += dt; this.vy -= 30 * dt; g.world.move(this, dt); this.animate(dt); return; }
    if (!this.riding) {
      if (!g.cutscene) {
        if (inp.pressed('interact')) this.interact();
        if (inp.pressed('switch')) g.weapons.cycle(1);
        for (let i = 1; i <= 6; i++) if (inp.pressed('w' + i)) g.weapons.select(i - 1);
      }
      this.controller.update(dt);
      // 물·낭떠러지: 마지막 안전한 땅으로 (하트 1 감소)
      if (g.world.inWater(this.x, this.y) || this.y < -6) {
        if (g.world.inWater(this.x, this.y)) { g.fx.splash(this.x, -1.1, 0, 18); sfx('splash'); }
        const hurt = this.health.hp > 1 || this.invincibleT <= 0;
        this.place(this.safe.x, this.safe.y + 0.2); this.health.invT = 0;
        if (hurt) this.health.hurt(1, this.x - this.face); this.vx = 0; this.vy = 0;
      }
    }
    this.combat.update(dt);
    if (this.invincibleT > 0 && Math.random() < 0.5) g.fx.sparkle(this.x, this.y + 1, 0.3, 0xffe066, 1, 0.6);
    this.animate(dt);
  }

  /** 상태 → 애니메이션 */
  animate(dt) {
    const prev = this.state; let s;
    if (this.forceState) s = this.forceState;
    else if (this.victory) s = 'victory';
    else if (this.dead) s = 'death';
    else if (this.riding) s = 'ride';
    else if (this.climbing) s = 'climb';
    else if (this.hurtT > 0) s = this.hurtT > 0.3 && Math.abs(this.vx) > 6 ? 'knockback' : 'hurt';
    else if (this.dodgeT > 0) s = 'dodge';
    else if (!this.onGround) s = this.jumpKind === 'jump2' && this.jumpAt < 0.45 ? 'jump2' : this.vy > 0 ? 'jump' : 'fall';
    else if (this.landT > 0 && Math.abs(this.vx) < 2) s = 'land';
    else if (Math.abs(this.vx) > 0.4) s = Math.abs(this.vx) > 6 ? 'run' : 'walk';
    else s = 'idle';
    if (s !== prev) { this.state = s; this.stateT = 0; } else this.stateT += dt;
    const m = this.model;
    if (!this.riding) {
      // 방향 전환: 정면을 거쳐 반대쪽을 바라본다
      this.yaw = damp(this.yaw, this.face > 0 ? Math.PI / 2 : -Math.PI / 2, 12, dt);
      m.root.position.set(this.x, this.y, 0); m.root.rotation.y = this.yaw;
    }
    m.update(dt, { state: s, t: this.stateT, speed: Math.abs(this.vx) / 7.6, vy: this.vy, attack: this.combat.pose() });
    // 맞은 뒤 무적: 깜빡임
    const blink = this.health.invT > 0 && !this.dead && Math.floor(this.health.invT * 14) % 2 === 0;
    m.body.visible = !blink;
    this.aura.visible = this.invincibleT > 0; if (this.aura.visible) this.aura.scale.setScalar(1 + Math.sin(this.stateT * 10) * 0.05).multiply(new THREE.Vector3(0.8, 1.15, 0.8));
  }
  /** 무기 모델 붙이기 (처음) */
  equipCurrent() { this.model.setWeapon(weaponModel(save.weapon)); }
  persistHp() { save.hp = this.health.hp; persist(); }
}
