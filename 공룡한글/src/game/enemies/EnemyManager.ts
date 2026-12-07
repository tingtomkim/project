import * as T from 'three';
import { GeoBuilder } from '../world/GeoBuilder';
import { ENEMIES, type EnemyDef } from '../../data/enemies';
import { CFG, attackAt, hpAt, speedAt, xpNeed } from '../../data/config';
import type { Game } from '../core/Game';

export interface Enemy { d: EnemyDef; m: T.Group; bar: T.Mesh; x: number; y: number; z: number; s: number; hp: number; max: number; cd: number; wind: number; act: number; hitCd: number; t: number; vx: number; vz: number; flash: number; mats: T.MeshLambertMaterial; dead: number; pat: number }
interface Warn { m: T.Group; x: number; z: number; r: number; t: number; dur: number; dmg: number; on: boolean; fx: 'slam' | 'meteor' }
interface Shot { x: number; y: number; z: number; vx: number; vz: number; t: number; r: number; dmg: number }

/** 적, 탄환, 경고 장판, 운석, 보스. 맵의 enemies 설정이 null 이면(유아) 아무것도 나오지 않는다. */
export class EnemyManager {
  list: Enemy[] = []; boss: Enemy | null = null; gauge = 0;
  private shots: Shot[] = []; private shotMesh: T.InstancedMesh; private warns: Warn[] = [];
  private spawnT = 6; private meteorT = 8; private geos = new Map<string, T.BufferGeometry>(); private _m = new T.Matrix4(); private _c = new T.Color();
  group = new T.Group();
  constructor(private g: Game) {
    this.shotMesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), 90); this.shotMesh.frustumCulled = false; this.shotMesh.count = 0; this.shotMesh.setColorAt(0, this._c.set(0xffffff));
    this.group.add(this.shotMesh);
    const disc = new T.CircleGeometry(1, 40); disc.rotateX(-Math.PI / 2); const ring = new T.RingGeometry(.92, 1, 40); ring.rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) { const m = new T.Group(), mk = (geo: T.BufferGeometry, o: number) => { const q = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: o, depthWrite: false })); q.renderOrder = 1; m.add(q); }; mk(disc, .32); mk(ring, .9); m.visible = false; this.group.add(m); this.warns.push({ m, x: 0, z: 0, r: 1, t: 0, dur: 1, dmg: 0, on: false, fx: 'slam' }); }
  }
  private get cfg() { return this.g.map.enemies!; }
  private baseDmg() { return hpAt(this.g.prog.level) * this.cfg.dmg; }

  spawn(id: string, x: number, z: number) {
    const d = ENEMIES[id], g = this.g; let geo = this.geos.get(id);
    if (!geo) { const b = new GeoBuilder(); d.build(b); geo = b.build(); this.geos.set(id, geo); }
    const mats = new T.MeshLambertMaterial({ vertexColors: true }), mesh = new T.Mesh(geo, [mats, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })]); mesh.castShadow = true;
    const m = new T.Group(); m.add(mesh);
    const bar = new T.Mesh(new T.PlaneGeometry(1, .1), new T.MeshBasicMaterial({ color: 0xff5050, depthTest: false, fog: false })); bar.position.y = 1.45; bar.renderOrder = 5; bar.visible = false; m.add(bar);
    this.group.add(m);
    const max = attackAt(g.prog.level) * g.player.def.atk * d.hits * this.cfg.hp, s = Math.max(d.minSize, g.player.H * d.size);
    const e: Enemy = { d, m, bar, x, y: 0, z, s, hp: max, max, cd: 1 + Math.random() * d.cd, wind: 0, act: 0, hitCd: 0, t: Math.random() * 9, vx: 0, vz: 0, flash: 0, mats, dead: 0, pat: 0 };
    this.list.push(e); g.fx.puff(x, .3, z, 6, s * .4, d.color); return e;
  }
  inCircle(x: number, z: number, r: number) { return this.list.filter(e => !e.dead && Math.hypot(e.x - x, e.z - z) < r + e.s * .45); }
  damage(e: Enemy, dmg: number) {
    if (e.dead) return; const g = this.g;
    e.hp -= dmg; e.flash = .12; g.text.add(e.x, e.y + e.s * 1.2, e.z, String(Math.round(dmg)), 'dmg'); g.audio.play('hit', .4); g.fx.sparks(e.x, e.y + e.s * .5, e.z, 8, .2 + e.s * .1, 0xffe0a0, 4 + e.s); g.fx.addShake(.12);
    if (e.hp > 0) return;
    e.dead = .01; g.fx.chunks(e.x, e.y + e.s * .4, e.z, [e.d.color, 0x555555, 0xdddddd], e.d.ai === 'boss' ? 40 : 12, e.s * .14, 5 + e.s * 1.5); g.fx.puff(e.x, .4, e.z, 8, e.s * .4); g.fx.sparks(e.x, e.s * .5, e.z, 24, .3 + e.s * .15, e.d.color, 6 + e.s * 2); g.audio.play('crash', .7); g.hitStop(.05);
    if (e === this.boss) { this.boss = null; this.gauge = 0; g.fx.ring(e.x, e.z, e.s * 4, e.d.color, 1); g.fx.addShake(1.2); this.shots.length = 0; g.onBossDefeated(e.d.name, e.x, e.s, e.z); }
    else g.onEnemyKilled(Math.max(5, Math.round(xpNeed(g.prog.level) * e.d.xp * .6 / g.map.xpMul)), e.x, e.s, e.z);
  }
  /** 물체를 부술 때마다 보스 게이지가 찬다 */
  addGauge(n: number) {
    if (!this.g.map.enemies || this.boss) return;
    this.gauge += n;
    if (this.gauge >= this.cfg.bossEvery) { this.gauge = 0; const p = this.g.player, a = p.heading, d = 16 + p.H * 5, l = Math.min(1, (CFG.worldRadius - 10) / Math.hypot(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)); this.boss = this.spawn(this.cfg.boss, (p.x + Math.sin(a) * d) * l, (p.z + Math.cos(a) * d) * l); this.boss.cd = 3; this.g.banner(`⚠️ 보스 등장!`, this.boss.d.name, 'boss'); this.g.audio.play('alarm'); }
  }
  private warn(x: number, z: number, r: number, dur: number, dmg: number, fx: Warn['fx'] = 'slam') { const w = this.warns.find(v => !v.on); if (w) { Object.assign(w, { x, z, r, t: 0, dur, dmg, on: true, fx }); w.m.visible = true; } }
  private shoot(e: Enemy, ang: number, speed: number, dmg: number) { if (this.shots.length >= 90) return; const r = .18 + e.s * .1; this.shots.push({ x: e.x + Math.sin(ang) * e.s * .5, y: e.y + e.s * .6, z: e.z + Math.cos(ang) * e.s * .5, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, t: 4, r, dmg }); }

  update(dt: number) {
    const g = this.g, p = g.player; if (!g.map.enemies) return;
    const lv = g.prog.level, C = this.cfg, pSpeed = speedAt(p.H), base = this.baseDmg();
    // 생성
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = C.every * (.8 + Math.random() * .4);
      if (this.list.filter(e => !e.dead && e !== this.boss).length < Math.max(2, Math.round(C.max * (this.boss ? .4 : Math.min(1, .5 + lv / 30))))) { const ok = C.list.filter(v => lv >= v.from), a = Math.random() * 6.28, d = 18 + p.H * 5, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (Math.hypot(x, z) < CFG.worldRadius - 5) this.spawn(ok[Math.floor(Math.random() * ok.length)].id, x, z); }
    }
    // 운석
    if (C.meteor) { this.meteorT -= dt; if (this.meteorT <= 0) { this.meteorT = C.meteor * (.7 + Math.random() * .6); for (let i = 0; i < 3; i++) this.warn(p.x + p.vx * 1.1 + (i ? (Math.random() - .5) * p.H * 9 : 0), p.z + p.vz * 1.1 + (i ? (Math.random() - .5) * p.H * 9 : 0), 1.5 + p.H * .75, 1.5, base * 1.3, 'meteor'); } }

    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i], B = e.d.ai === 'boss';
      if (e.dead) { e.dead += dt; e.m.scale.setScalar(Math.max(.01, e.s * (1 - e.dead * 4))); if (e.dead > .25) { this.remove(i); } continue; }
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, reach = p.r + e.s * .45, sp = pSpeed * e.d.speed;
      if (d > 70 + p.H * 12) { if (B) { e.x = p.x - nx * (20 + p.H * 5); e.z = p.z - nz * (20 + p.H * 5); } else { this.remove(i); continue; } }
      e.t += dt; e.cd -= dt; e.hitCd -= dt; e.flash -= dt;
      // 이동
      let mvx = 0, mvz = 0;
      if (e.wind <= 0) {
        if (e.d.ai === 'melee') { if (d > reach * 1.05) { mvx = nx; mvz = nz; } }
        else { const want = B ? reach + p.H * 1.4 : reach + 6 + p.H * 1.8; const k = d > want * 1.15 ? 1 : d < want * .7 && !B ? -.7 : 0; mvx = nx * k - nz * .5 * Math.sin(e.t * .6); mvz = nz * k + nx * .5 * Math.sin(e.t * .6); }
      }
      for (const o of this.list) if (o !== e && !o.dead) { const ox = e.x - o.x, oz = e.z - o.z, q = Math.hypot(ox, oz), m = (e.s + o.s) * .5; if (q < m && q > .01) { mvx += ox / q * .6; mvz += oz / q * .6; } }
      const k = 1 - Math.exp(-dt * 5); e.vx += (mvx * sp - e.vx) * k; e.vz += (mvz * sp - e.vz) * k; e.x += e.vx * dt; e.z += e.vz * dt;
      const q = Math.hypot(e.x, e.z); if (q > CFG.worldRadius) { e.x *= CFG.worldRadius / q; e.z *= CFG.worldRadius / q; }
      e.y = e.d.ai === 'fly' ? p.H * .35 + Math.sin(e.t * 2) * .25 * e.s : 0;

      // 플레이어가 들이받음
      if (d < reach && e.hitCd <= 0 && Math.abs(p.y - e.y) < Math.max(p.H, e.s)) {
        const ps = Math.hypot(p.vx, p.vz), facing = (p.vx * -nx + p.vz * -nz) / (ps || 1);
        if (p.dash || (ps > 2 && facing > .2) || p.vy < -3) { e.hitCd = .4; this.damage(e, p.attack * (p.dash ? p.dash.power : g.input.running ? CFG.runDamageMul : 1)); if (!B) { e.vx -= nx * (8 + p.H * 2.5); e.vz -= nz * (8 + p.H * 2.5); e.wind = 0; e.cd = Math.max(e.cd, .9); } p.bash = 1; p.vx += nx * (2 + p.H * .4); p.vz += nz * (2 + p.H * .4); if (e.dead) continue; }
        if (!p.dash) { const pen = reach - d; p.x += nx * pen * .5; p.z += nz * pen * .5; e.x -= nx * pen * .5; e.z -= nz * pen * .5; }
      }
      // 공격: 예고(wind) -> 실행
      if (e.wind > 0) { e.wind -= dt; if (e.wind <= 0) this.attack(e, nx, nz, pSpeed, base); }
      else if (e.cd <= 0) {
        if (e.d.ai === 'melee') { if (d < reach * 1.5) { e.cd = e.d.cd; e.act = 0; e.wind = .01; this.warn(e.x + nx * e.s * .6, e.z + nz * e.s * .6, reach * .95, .6, base * e.d.dmg); } }
        else if (d < 30 + p.H * 6) { e.cd = e.d.cd; e.wind = .5; e.flash = .5; }
      }
      // 표시
      const ang = Math.atan2(dx, dz); e.m.position.set(e.x, e.y + (e.d.ai === 'melee' ? Math.abs(Math.sin(e.t * 9)) * .08 * e.s : 0), e.z); e.m.rotation.y += Math.atan2(Math.sin(ang - e.m.rotation.y), Math.cos(ang - e.m.rotation.y)) * Math.min(1, dt * 6); e.m.scale.setScalar(e.s * (e.wind > 0 ? 1 + Math.sin(e.t * 40) * .04 : 1));
      e.mats.emissive.setScalar(e.flash > 0 ? .5 + Math.sin(e.t * 50) * .4 : 0);
      e.bar.visible = e.hp < e.max && !B; if (e.bar.visible) { e.bar.scale.x = e.hp / e.max; e.bar.quaternion.copy(e.m.quaternion).invert().multiply(g.cam.cam.quaternion); }
    }
    this.updateShots(dt); this.updateWarns(dt);
  }
  private attack(e: Enemy, nx: number, nz: number, ps: number, base: number) {
    const g = this.g, p = g.player, a = Math.atan2(nx, nz), v = ps * 1.15, dmg = base * e.d.dmg;
    if (e.d.ai === 'melee') return;
    g.audio.play('shoot');
    if (e.d.ai !== 'boss') { for (let i = 0; i < e.d.shots; i++) this.shoot(e, a + (i - (e.d.shots - 1) / 2) * .22, v, dmg); return; }
    const hard = g.map.id === 'space', low = e.hp < e.max * .5;
    switch (e.pat++ % (hard ? 4 : 3)) {
      case 0: for (let i = 0; i < e.d.shots; i++) this.shoot(e, a + i / e.d.shots * 6.283, v * .75, dmg * .8); break;
      case 1: this.warn(p.x, p.z, 2 + p.H * 1.1, hard ? .8 : 1.1, dmg * 1.3); if (low) for (let i = 0; i < 3; i++) this.warn(p.x + (Math.random() - .5) * p.H * 7, p.z + (Math.random() - .5) * p.H * 7, 1.5 + p.H * .8, 1.2, dmg); break;
      case 2: for (let i = -2; i <= 2; i++) this.shoot(e, a + i * .17, v * 1.1, dmg * .8); break;
      case 3: for (let i = 0; i < 2 && this.list.length < 10; i++) this.spawn('bug', e.x + (i - .5) * e.s * 2, e.z); this.warn(e.x, e.z, e.s * 1.6, 1, dmg * 1.4); break;
    }
    if (low) e.cd *= .7;
  }
  private updateShots(dt: number) {
    const p = this.g.player; let n = 0;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t -= dt; s.x += s.vx * dt; s.z += s.vz * dt; s.y += (Math.min(p.H * .45, 3) - s.y) * dt;
      const hit = Math.hypot(s.x - p.x, s.z - p.z) < s.r + p.r * .85 && s.y > p.y - s.r && s.y < p.y + p.H;
      if (hit) { p.hurt(s.dmg, s.x - s.vx, s.z - s.vz); this.g.fx.sparks(s.x, s.y, s.z, 8, s.r * 2, 0xff7a4a, 5); }
      if (hit || s.t <= 0) this.shots.splice(i, 1);
    }
    for (const s of this.shots) { this._m.makeScale(s.r, s.r, s.r).setPosition(s.x, s.y, s.z); this.shotMesh.setMatrixAt(n, this._m); this.shotMesh.setColorAt(n++, this._c.set(this.g.map.id === 'space' ? 0xff4fd8 : 0xff8a3c)); }
    this.shotMesh.count = n; this.shotMesh.instanceMatrix.needsUpdate = true; if (this.shotMesh.instanceColor) this.shotMesh.instanceColor.needsUpdate = true;
  }
  private updateWarns(dt: number) {
    const g = this.g, p = g.player;
    for (const w of this.warns) {
      if (!w.on) continue; w.t += dt; const k = w.t / w.dur; w.m.position.set(w.x, .12, w.z); w.m.scale.set(w.r, 1, w.r); w.m.children[0].scale.setScalar(Math.min(1, k));
      if (w.fx === 'meteor' && k > .6) { const h = (1 - k) * 60; g.fx.sparks(w.x, h, w.z, 2, .8 + p.H * .15, 0xff8a3c, 1, 1, 0); }
      if (k >= 1) {
        w.on = false; w.m.visible = false; g.fx.ring(w.x, w.z, w.r * 1.2, w.fx === 'meteor' ? 0xff8a3c : 0xff5050, .4); g.fx.puff(w.x, .2, w.z, 6, w.r * .4);
        if (w.fx === 'meteor') { g.fx.chunks(w.x, .5, w.z, [0x554455, 0xff7a3c], 8, w.r * .15, 5 + w.r); g.audio.play('smash', .5); }
        if (Math.hypot(p.x - w.x, p.z - w.z) < w.r + p.r * .3 && p.y < w.r * .5 + .6) p.hurt(w.dmg, w.x, w.z);
      }
    }
  }
  private remove(i: number) { const e = this.list[i]; e.m.removeFromParent(); e.mats.dispose(); if (e === this.boss) this.boss = null; this.list.splice(i, 1); }
  clear() { while (this.list.length) this.remove(0); this.shots.length = 0; this.shotMesh.count = 0; for (const w of this.warns) { w.on = false; w.m.visible = false; } this.boss = null; this.spawnT = 6; this.meteorT = 8; }
}
