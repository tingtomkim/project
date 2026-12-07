import * as T from 'three';
import { MonsterModel, type AnimState } from './MonsterModel';
import { charById, type CharDef } from '../../data/characters';
import { CFG, attackAt, heightAt, hpAt, speedAt, stageOf } from '../../data/config';
import type { Game } from '../core/Game';

/** 플레이어 괴수: 이동, 점프, 중력, 몸통 충돌 */
export class Player {
  def: CharDef; model: MonsterModel;
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; heading = 0;
  H = 1; r = .4; hp = 100; maxHp = 100;
  onGround = true; invul = 0;
  bash = 0; roar = 0; spin = 0; breath = false;
  /** 능력 효과 */
  speedMul = 1; dmgMul = 1; rainbowMul = 1; dash: { t: number; power: number; speed: number } | null = null; slam: { power: number; range: number; phase: 0 | 1 } | null = null;
  private visH = 1; private flaps = 0; private sinceHit = 99; private jumpBuf = 0; private coyote = 0;

  constructor(private g: Game, id: string, level: number) {
    this.def = charById(id); this.model = new MonsterModel(this.def, stageOf(level));
    this.refreshStats(level, true); this.visH = this.H;
  }
  get attack() { return attackAt(this.g.prog.level) * this.def.atk * this.dmgMul; }
  refreshStats(level: number, heal: boolean) {
    this.H = heightAt(level) * this.def.size; this.r = this.H * .3;
    const m = Math.round(hpAt(level) * this.def.hp); if (heal) this.hp = m; else this.hp = Math.min(m, this.hp + m - this.maxHp); this.maxHp = m;
  }
  setStage(stage: number) {
    const m = new MonsterModel(this.def, stage), old = this.model; m.root.position.copy(old.root.position); m.root.rotation.copy(old.root.rotation); m.root.scale.copy(old.root.scale);
    m.onStep = old.onStep; this.g.scene.add(m.root); old.dispose(); this.model = m;
  }
  respawn() { this.x = this.z = this.y = this.vx = this.vy = this.vz = 0; this.hp = this.maxHp; this.invul = 3; this.dash = null; this.slam = null; this.speedMul = this.dmgMul = 1; this.breath = false; this.spin = 0; }

  hurt(dmg: number, fx: number, fz: number) {
    if (this.invul > 0 || this.hp <= 0 || this.g.mode !== 'play') return;
    this.hp -= dmg; this.invul = .45; this.sinceHit = 0; this.model.flash();
    const dx = this.x - fx, dz = this.z - fz, d = Math.hypot(dx, dz) || 1, k = 5 + this.H; this.vx += dx / d * k; this.vz += dz / d * k;
    this.g.text.add(this.x, this.y + this.H * 1.15, this.z, `-${Math.round(dmg)}`, 'hurt');
    this.g.fx.addShake(.35); this.g.vibrate(60); this.g.audio.play('hurt'); this.g.ui({ hurtFlash: performance.now() });
    if (this.hp <= 0) { this.hp = 0; this.g.onDeath(); }
  }

  update(dt: number) {
    const g = this.g, inp = g.input, map = g.map, baseSpeed = speedAt(this.H) * this.def.spd * this.speedMul * this.rainbowMul;
    this.invul -= dt; this.sinceHit += dt;
    this.bash = Math.max(0, this.bash - dt * 4); this.roar = Math.max(0, this.roar - dt * 1.1);
    const reg = map.enemies; if (!reg || this.sinceHit > reg.regenDelay) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * (reg ? reg.regen : .1) * dt);

    // --- 이동 (카메라 기준)
    const mv = inp.move(), mag = Math.min(1, Math.hypot(mv.x, mv.y)), run = mag > .1 && inp.running;
    const yaw = g.cam.yaw, sn = Math.sin(yaw), cs = Math.cos(yaw);
    let tx = (-mv.x * cs + mv.y * sn), tz = (mv.x * sn + mv.y * cs);
    const l = Math.hypot(tx, tz) || 1, sp = baseSpeed * mag * (run ? CFG.runMul : 1); tx = tx / l * sp; tz = tz / l * sp;
    if (this.dash) {
      this.dash.t -= dt; tx = Math.sin(this.heading) * this.dash.speed; tz = Math.cos(this.heading) * this.dash.speed; this.vx = tx; this.vz = tz; this.bash = 1;
      g.fx.puff(this.x, .2, this.z, 1, this.H * .18); if (this.dash.t <= 0) this.dash = null;
    }
    const acc = 1 - Math.exp(-dt * (this.onGround ? 11 : 5)); this.vx += (tx - this.vx) * acc; this.vz += (tz - this.vz) * acc;
    if (mag > .1 && !this.dash) { const a = Math.atan2(tx, tz); this.heading += Math.atan2(Math.sin(a - this.heading), Math.cos(a - this.heading)) * (1 - Math.exp(-dt * 12)); }

    // --- 점프
    const grav = map.gravity * (1 + this.H * .1), jv = Math.sqrt(2 * grav * (1.1 + this.H * .62));
    this.jumpBuf -= dt; this.coyote = this.onGround ? .12 : this.coyote - dt;
    if (inp.takeJump()) this.jumpBuf = .15;
    if (this.jumpBuf > 0) {
      if (this.coyote > 0) { this.vy = jv; this.jumpBuf = 0; this.coyote = 0; this.flaps = this.def.flyer ? 3 : 0; g.audio.play('jump'); g.fx.puff(this.x, .1, this.z, 4, this.H * .2); }
      else if (this.flaps > 0) { this.flaps--; this.vy = jv * .85; this.jumpBuf = 0; g.audio.play('jump'); g.fx.puff(this.x, this.y, this.z, 3, this.H * .16, 0xffffff); }
    }
    this.vy -= grav * dt * (this.def.flyer && inp.jumpHeld && this.vy < 0 ? .28 : 1) * (this.slam?.phase === 1 ? 2.6 : 1);
    if (this.slam && this.slam.phase === 0 && this.vy < 0) this.slam.phase = 1;
    this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0;
      if (!this.onGround && this.vy < -4) { g.fx.puff(this.x, .1, this.z, 5, this.H * .25); g.audio.play('land', Math.min(1, this.H / 12)); if (this.H > 3) g.fx.addShake(.1 + this.H * .015); }
      if (this.slam && this.slam.phase === 1) { g.abilities.slamLand(this.slam); this.slam = null; }
      this.vy = 0; this.onGround = true;
    } else if (this.y > .05) this.onGround = false;

    // --- 세계 경계
    const d = Math.hypot(this.x, this.z), lim = CFG.worldRadius - this.r; if (d > lim) { this.x *= lim / d; this.z *= lim / d; }

    this.collide(run);

    // --- 모델
    this.visH += (this.H - this.visH) * (1 - Math.exp(-dt * 4));
    const R = this.model.root; R.position.set(this.x, this.y, this.z); R.rotation.y = this.heading; R.scale.setScalar(this.visH);
    R.visible = this.invul <= 0 || this.invul > 1.2 || Math.sin(this.invul * 50) > -.4;
    this.model.update(dt, this.anim(run));
  }
  anim(run = false): AnimState { return { speed: Math.hypot(this.vx, this.vz), run, air: !this.onGround, vy: this.vy, bash: this.bash, roar: Math.min(1, this.roar), spin: this.spin, breath: this.breath }; }

  /** 몸으로 들이받기. 부서지면 그대로 뚫고 지나가고, 안 부서지면 밀려난다. */
  private collide(run: boolean) {
    const g = this.g, W = g.world, dmg = this.attack * (run ? CFG.runDamageMul : 1) * (this.dash ? this.dash.power : 1);
    W.near(this.x, this.z, this.r + 9, o => {
      if (o.state !== 0) return;
      const top = o.d.h * o.s; let stomp = false;
      if (this.y > top * .9) { if (this.vy < 0 && this.y < top + this.H * .25 && !o.d.decor) stomp = true; else return; }
      const ov = W.overlap(o, this.x, this.z, this.r * (o.d.animal || o.d.decor ? 1.8 : 1) + (o.d.animal ? .15 : 0)); if (!ov) return;
      const res = W.hit(o, dmg * (stomp ? 1.6 : 1), -ov.nx + this.vx * .05, -ov.nz + this.vz * .05, this.dash ? CFG.abilityLevelBonus : 0);
      if (res === 'destroyed') { if (!o.d.decor) { this.bash = Math.max(this.bash, .8); const k = this.dash || o.d.animal || o.d.h < this.H * 1.6 ? 1 : 1 - .18 / this.def.impact; this.vx *= k; this.vz *= k; } if (stomp) this.vy = 7 + this.H * .5; return; }
      if (o.d.animal || o.d.decor) return;
      if (stomp) { this.vy = 6 + this.H * .6; return; }
      // 밀어내기 + 반동
      this.x += ov.nx * ov.pen; this.z += ov.nz * ov.pen;
      const vn = this.vx * ov.nx + this.vz * ov.nz; if (vn < 0) { this.vx -= ov.nx * vn; this.vz -= ov.nz * vn; }
      if (res !== 'cooldown') { this.bash = 1; const kb = (res === 'locked' ? 6 : 3.5) * (1 + this.H * .12) / this.def.impact; this.vx += ov.nx * kb; this.vz += ov.nz * kb; if (res === 'locked') this.dash = null; }
    });
  }
}
