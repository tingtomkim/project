import { dinoById } from './DinosaurConfig.js';
import { gradeStats } from './DinosaurGrowth.js';
import { DinosaurModel } from './DinosaurModel.js';
import { updateAI } from './DinosaurAI.js';
import { HeartBar } from '../ui/DinosaurHealthUI.js';
import { StarEffect } from '../effects/StarEffect.js';
import { damp, clamp } from '../core/util.js';
import { sfx } from '../audio/SoundManager.js';
import { assets } from '../core/AssetManager.js';

/**
 * 공룡 한 마리: 능력치·하트 에너지·상태(FSM)·물리·모델.
 * 상태: idle patrol detect chase attack(windup/charge/recover/stomp/roar) hit stunned rideable mounted escape death
 */
export class Dinosaur {
  constructor(game, spId, grade, x, range, boss = false) {
    this.game = game; this.sp = dinoById(spId); this.st = gradeStats(this.sp, grade); this.gradeIdx = grade; this.boss = boss;
    this.maxHp = this.st.maxHp; this.hp = this.maxHp; this.alive = true;
    const s = this.st.scale;
    this.hw = 1.25 * s; this.hh = 2.1 * s; this.x = x; this.y = game.world.groundBelow(x, 60, false); this.vx = 0; this.vy = 0;
    this.onGround = true; this.ground = null; this.dropT = 0;
    this.face = -1; this.yaw = -Math.PI / 2; this.home = { x, range: range ?? [x - 8, x + 8] };
    this.state = 'idle'; this.t = 0; this.cool = 1 + Math.random(); this.invT = 0; this.burnT = 0; this.burnTick = 0; this.flashT = 0;
    this.rider = null; this.seen = false; this.patrolTo = x; this.speed01 = 0;
    // 모델: GLB 가 등록되어 있으면 그것을, 없으면 코드로 만든 모델
    this.model = new DinosaurModel(this.sp, this.st.grade);
    const glb = assets.model('dino:' + this.sp.id); if (glb) this.model.root.add(glb.scene);
    this.model.root.scale.setScalar(s); game.scene.add(this.model.root);
    this.stars = new StarEffect(3, 0.75); this.model.starPoint.add(this.stars.group);
    this.hearts = new HeartBar(game.scene); this.hearts.set(this.hp, this.maxHp);
    if (this.st.grade.aura) this.auraColor = this.st.grade.aura;
  }
  get name() { return `${this.st.grade.name} ${this.sp.name}`; }
  get stunned() { return this.state === 'stunned' || this.state === 'rideable'; }
  /** 플레이어 공격에 맞을 수 있는가 (기절·탑승·죽음은 아님) */
  get canBeHit() { return this.alive && !this.stunned && this.state !== 'mounted' && this.state !== 'death'; }
  /** 공격 판정이 살아 있는가 */
  get dangerous() { return this.alive && !this.stunned && this.state !== 'mounted' && this.state !== 'death' && this.state !== 'escape' && this.state !== 'hit' && this.state !== 'waiting' && !this.friendly; }
  set(state) { if (this.state !== state) { this.state = state; this.t = 0; } }

  /** 하트 에너지 감소. 공격력이 셀수록 많이 깎인다 */
  damage(dmg, dir, w, ranged = false) {
    if (!this.canBeHit || this.invT > 0) return false;
    const g = this.game, real = Math.max(0.5, Math.round(dmg * (1 - this.st.defense * 0.4) * 2) / 2);
    this.hp = Math.max(0, this.hp - real); this.invT = ranged ? 0.08 : 0.18; this.flashT = 0.15;
    this.hearts.set(this.hp, this.maxHp); this.hearts.pop();
    const kb = w?.effect === 'knockback' ? 9 : ranged ? 2.5 : 4.5;
    this.vx = dir * kb / Math.max(0.8, this.st.scale); this.vy = w?.effect === 'knockback' ? 4 : 1.5;
    const hx = this.x - dir * this.hw * 0.4, hy = this.y + this.hh * 0.6;
    g.fx.hit(hx, hy, 0.6, w?.effect === 'burn' ? [0xffb703, 0xfb8500, 0xffffff] : [0xfff3b0, 0xffd166, 0xffffff], 14, 6);
    g.hitfx.ring(hx, hy, 0.6, 0xffffff, 1.4); g.hitfx.text(hx, hy + 0.8, 0, `-${'♥'.repeat(Math.floor(real))}${real % 1 ? '½' : ''}`, 'dmg');
    sfx('dinoHit'); g.cam.shake(w?.effect === 'knockback' ? 0.25 : 0.12, 0.15);
    g.hitstop(w?.effect === 'knockback' ? 0.07 : 0.045);
    if (!this.seen) { this.seen = true; this.set('chase'); }
    g.hud?.focusDino(this);
    if (this.hp <= 0) this.stun();
    else if (this.state !== 'charge' && this.state !== 'stomp') this.set('hit');
    return true;
  }
  ignite(t) { this.burnT = Math.max(this.burnT, t); }
  /** 하트가 모두 사라지면 기절: 공격 중단 → 별 → 반짝이 → 탑승 가능 */
  stun() {
    const g = this.game;
    this.set('stunned'); this.stunT = this.boss ? 30 : 16; this.vx *= 0.3; this.burnT = 0;
    sfx('stun'); g.cam.shake(0.3, 0.3); g.fx.sparkle(this.x, this.y + this.hh, 0.5, 0xfff2a8, 16, 1.2);
    g.hitfx.text(this.x, this.y + this.hh + 0.6, 0, '기절!', 'stun');
    g.hud?.focusDino(this);
    if (this.sp.rideable) g.hud?.hint('stun', '공룡이 기절했어요! 가까이 가서 E (탑승) 를 눌러요');
    g.events.emit('dinoStunned', this);
  }
  /** 강이나 낭떠러지에 빠지면 죽는다 (기절과 다름) */
  die() {
    if (this.state === 'death') return;
    this.set('death'); this.hearts.visible(false); this.game.fx.splash(this.x, -1.1, 0, 14);
  }
  remove() { this.alive = false; this.game.scene.remove(this.model.root); this.hearts.dispose(); }

  update(dt) {
    const g = this.game;
    this.t += dt; this.invT -= dt; this.cool -= dt;
    if (this.state === 'death') {
      this.vy -= 20 * dt; this.y += this.vy * dt * 0.3;
      if (this.t > 1.6) { this.model.root.scale.multiplyScalar(Math.exp(-dt * 4)); if (this.t > 2.5) { this.remove(); g.dinos.scheduleRespawn(this); return; } }
      this.syncModel(dt); return;
    }
    if (this.state === 'mounted') g.mount.updateRidden(this, dt);
    else updateAI(this, dt);
    // 물리
    if (this.state !== 'mounted') {
      this.vy -= 30 * dt;
      if (this.onGround && !['charge', 'hit', 'escape', 'chase', 'patrol'].includes(this.state)) this.vx = damp(this.vx, 0, 8, dt);
      g.world.move(this, dt, { step: 0.55 * this.st.scale, noOneWay: false });
      if (this.y < -5 || (g.world.inWater(this.x, this.y) && this.sp.ability.id !== 'swim')) this.die();
    }
    // 불붙음 (화염창)
    if (this.burnT > 0) {
      this.burnT -= dt; this.burnTick -= dt;
      if (Math.random() < 0.8) g.fx.fire(this.x + (Math.random() - 0.5) * this.hw, this.y + this.hh * 0.5, 0.4, 1, 1.2);
      if (this.burnTick <= 0 && this.canBeHit) { this.burnTick = 0.7; this.hp = Math.max(0, this.hp - 0.5); this.hearts.set(this.hp, this.maxHp); this.flashT = 0.1; if (this.hp <= 0) this.stun(); }
    }
    // 기절: 반짝이 파티클
    if (this.stunned && Math.random() < 0.25) g.fx.sparkle(this.x, this.y + this.hh * 0.7, 0.5, 0xfff2a8, 1, this.hw);
    if (this.auraColor && Math.random() < 0.3) g.fx.sparkle(this.x, this.y + this.hh * 0.5, 0, this.auraColor, 1, this.hw);
    this.syncModel(dt);
  }
  syncModel(dt) {
    const m = this.model;
    // 진행 방향을 바라본다 (부드럽게 돈다)
    const want = this.face > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.yaw = damp(this.yaw, want, this.state === 'mounted' ? 10 : 6, dt);
    m.root.position.set(this.x, this.y, 0); m.root.rotation.y = this.yaw;
    this.speed01 = clamp(Math.abs(this.vx) / Math.max(1, this.st.speed * 1.4), 0, 1);
    const ms = this.state === 'mounted' && this.abilityT > 0 ? (this.sp.ability.id === 'charge' ? 'charge' : 'ability') : this.state;
    m.update(dt, { state: ms, t: this.t, speed: this.speed01, p: this.attackP });
    this.flashT -= dt; m.flash(this.flashT > 0 ? 0.6 : 0);
    this.stars.update(dt, this.stunned);
    const showHearts = this.state !== 'death' && (this.boss || this.seen || this.hp < this.maxHp || this.state === 'mounted' || Math.abs(this.game.player.x - this.x) < 9);
    this.hearts.visible(showHearts && this.state !== 'stunned' && this.state !== 'rideable');
    this.hearts.update(this.x, this.y + this.hh + 0.55 + (this.state === 'mounted' ? 1.4 : 0), dt);
  }
}
