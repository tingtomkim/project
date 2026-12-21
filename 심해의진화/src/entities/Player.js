// 플레이어: 헤엄·잠수·수면 점프, 레벨과 먹이, 산소와 체력
import * as THREE from 'three';
import { CONFIG } from '../data/config.js';
import { foodNeeded, stageOf } from '../data/levels.js';
import { GROUPS, speciesById } from '../data/species.js';
import { createSpecies } from '../creatures/factory.js';
import { waveY } from '../world/water.js';
import { SHARED } from '../creatures/material.js';

const C = CONFIG.player, O = CONFIG.oxygen, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Player {
  // hooks: splash, breathe, hurt, die, levelUp, evolve, dash, bite, warn
  constructor(scene, hooks) { this.scene = scene; this.hooks = hooks; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.look = new THREE.Vector2(); this.creature = null; }

  start(run, x, y) {
    this.species = speciesById(run.species); this.stats = GROUPS[this.species.group].stats;
    this.level = run.level; this.food = Math.min(run.food, foodNeeded(run.level)); this.stage = stageOf(this.level); this.setModel(this.stage);
    this.hp = clamp(run.hp ?? 1e9, 1, this.maxHp); this.o2 = clamp(run.o2 ?? 1e9, 0, this.maxO2);
    this.pos.set(x, y, 0); this.vel.set(0, 0, 0); this.face = 1; this.yaw = -.28; this.pitch = 0; this.dashT = 0; this.dashCd = 0; this.biteCd = 0; this.inv = 1.5; this.dead = false; this.wet = y < 0; this.warnT = 0; this.breathing = false; this.flash = 0; this.pushT = 0;
    this.place();
  }
  setModel(stage) { this.creature?.dispose(); this.stage = stage; this.creature = createSpecies(this.species.id, stage, C.length[stage]); this.creature.group.rotation.order = 'YXZ'; this.scene.add(this.creature.group); }

  get len() { return C.length[this.stage]; }
  get maxHp() { return Math.round((C.hp + (this.level - 1) * C.hpPerLevel) * this.stats.hp); }
  get maxO2() { return O.max + this.stage * O.maxPerStage; }
  get need() { return foodNeeded(this.level); }
  get speed() { return (C.speed + C.speedPerStage * this.stage) * this.stats.speed; }
  get biteDamage() { return (C.biteDamage + C.biteDamagePerLevel * (this.level - 1)) * this.stats.atk; }
  get bodyR() { return Math.min(this.len * .26, this.creature.size.y * this.creature.scale * .42); }
  get eatR() { return (this.len * .12 + .24) * this.stats.reach; }
  mouth(out = new THREE.Vector2()) { const [mx, my] = this.creature.mouthLocal(), c = Math.cos(this.pitch), s = Math.sin(this.pitch), x = mx * .92; return out.set(this.pos.x + (x * c - my * s) * this.face, this.pos.y + x * s + my * c); }

  // 먹이 값을 더하고, 필요한 만큼 모이면 레벨업(한 번에 여러 레벨도 가능)
  addFood(v) {
    this.hp = Math.min(this.maxHp, this.hp + v * C.healPerFood); if (this.level >= CONFIG.maxLevel) return;
    this.food += v;
    while (this.level < CONFIG.maxLevel && this.food >= this.need) {
      this.food -= this.need; this.level++; const st = stageOf(this.level), evo = st > this.stage || this.level === CONFIG.maxLevel;
      this.hp = this.maxHp; this.o2 = Math.max(this.o2, this.maxO2 * .6);
      if (evo) { if (this.level === CONFIG.maxLevel) this.food = 0; this.hooks.evolve(st, this.level); return; }
      this.hooks.levelUp(this.level);
    }
  }
  hurt(dmg, fromX, fromY) {
    if (this.inv > 0 || this.dead) return false; this.hp -= dmg; this.inv = C.hurtInvincible; this.creature.hurt(); this.hooks.hurt(dmg);
    if (fromX !== undefined) { const a = Math.atan2(this.pos.y - fromY, this.pos.x - fromX); this.vel.x += Math.cos(a) * 11; this.vel.y += Math.sin(a) * 9; this.pushT = .22; }
    if (this.hp <= 0) this.die(); return true;
  }
  die() { if (this.dead) return; this.hp = 0; this.dead = true; this.hooks.die(); }

  update(dt, input, world) {
    const d = this.dead ? { x: 0, y: 0 } : input.dir(), act = input.take(), t = SHARED.uTime.value, surf = waveY(this.pos.x, t);
    this.dashT -= dt; this.dashCd -= dt; this.biteCd -= dt; this.inv -= dt; this.pushT -= dt;
    if (act.dash && this.dashCd <= 0 && !this.dead) { this.dashT = C.dashTime; this.dashCd = C.dashCooldown; const l = Math.hypot(d.x, d.y), k = this.speed * C.dashSpeed; if (l > .1) { this.vel.x = d.x / l * k; this.vel.y = d.y / l * k; } else this.vel.x = this.face * k; this.hooks.dash(); }
    if (act.bite && this.biteCd <= 0 && !this.dead) { this.biteCd = C.biteCooldown; this.creature.bite(); this.vel.x += this.face * Math.cos(this.pitch) * 2.5; this.hooks.bite(); }

    const max = this.speed, air = this.pos.y > surf + .1;
    if (air) { this.vel.y -= 19 * dt; this.vel.x += d.x * max * .6 * dt; }
    else {
      const k = this.dashT > 0 ? .4 : this.pushT > 0 ? 1.5 : Math.hypot(d.x, d.y) > .05 ? C.accel : 2.3, q = 1 - Math.exp(-k * dt);
      if (this.dead) { this.vel.x *= .97; this.vel.y += (-.8 - this.vel.y) * q; }
      else { this.vel.x += (d.x * max - this.vel.x) * q; this.vel.y += (d.y * max * .88 - this.vel.y) * q; }
      // 수면 가까이에서 멈추면 물결을 타고 둥둥 떠 있음
      if (this.pos.y > -1.1 && d.y >= 0 && this.dashT <= 0 && !this.dead) { const want = surf - .12; if (this.pos.y > surf - .5) this.vel.y += ((want - this.pos.y) * 6 - this.vel.y) * Math.min(1, dt * (d.y > .2 ? 9 : 4)); }
    }
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt;
    const H = world.map.half; if (Math.abs(this.pos.x) > H) { this.pos.x = clamp(this.pos.x, -H, H); this.vel.x = 0; }
    const fl = world.floorY(this.pos.x) + this.bodyR * .8; if (this.pos.y < fl) { this.pos.y = fl; this.vel.y = Math.max(0, this.vel.y); }
    const wet = this.pos.y < surf + .1; if (wet !== this.wet) { this.wet = wet; const p = Math.abs(this.vel.y); if (p > 2) this.hooks.splash(this.pos.x, Math.min(12, p)); }

    // 산소
    const up = this.pos.y > surf - O.surfaceDepth - this.len * .06;
    if (!this.dead) {
      if (up) { this.o2 = Math.min(this.maxO2, this.o2 + O.recover * dt); if (!this.breathing && this.o2 < this.maxO2 * .97) this.hooks.breathe(); }
      else { this.o2 = Math.max(0, this.o2 - O.drain / this.stats.o2 * dt); if (this.o2 <= 0) { this.hp -= O.damage * (1 + this.stage * .25) * dt; this.lowHurt = (this.lowHurt || 0) - dt; if (this.lowHurt <= 0) { this.lowHurt = 1; this.creature.hurt(); this.hooks.hurt(0); } if (this.hp <= 0) this.die(); } }
      this.breathing = up; this.warnT -= dt; if (!up && this.o2 < this.maxO2 * .25 && this.warnT <= 0) { this.warnT = 3; this.hooks.warn(); }
    }

    // 방향과 몸 휘기
    if (Math.abs(d.x) > .12) this.face = Math.sign(d.x);
    const wantYaw = this.face > 0 ? -.28 : -Math.PI + .28; this.yaw += (wantYaw - this.yaw) * (1 - Math.exp(-dt * 9));
    const sp = Math.hypot(this.vel.x, this.vel.y), wantP = this.dead ? -.5 : sp > .4 ? clamp(Math.atan2(this.vel.y, Math.abs(this.vel.x) + max * .28), -1.1, 1.1) : 0, old = this.pitch;
    this.pitch += (wantP - this.pitch) * (1 - Math.exp(-dt * 7)); const rate = clamp((this.pitch - old) / Math.max(dt, .001), -3, 3);
    this.creature.update(dt, { speed: this.dead ? .05 : this.dashT > 0 ? 2 : sp / max, bend: clamp(rate * .09, -.22, .22), look: this.look, hungry: this.hungry || 0 });
    this.flash = Math.max(0, this.flash - dt * 1.8); this.creature.u.uFlash.value = this.flash;
    this.creature.mesh.visible = !(this.inv > 0 && !this.dead && this.level && Math.sin(t * 34) > .55 && this.creature.u.uHurt.value < .2);
    this.place();
  }
  place() { const g = this.creature.group; g.position.copy(this.pos); g.rotation.set(0, this.yaw, this.pitch); }
}
