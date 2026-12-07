import * as T from 'three';
import { GeoBuilder } from './GeoBuilder';
import { OBJECTS, type ObjDef } from '../../data/objects';
import type { MapDef } from '../../data/maps';
import { CFG } from '../../data/config';
import type { Game } from '../core/Game';

export interface Obj {
  d: ObjDef; x: number; y: number; z: number; rot: number; s: number; tint: T.Color;
  hp: number; state: 0 | 1 | 2; t: number; shake: number; cd: number; dx: number; dz: number; slot: number; msgCd: number;
  hx: number; hz: number;                         // 사각 충돌 절반 크기(회전 반영). 원형이면 0
  ax: number; az: number; vx: number; vz: number; // 동물: 집 위치와 속도
  fear: number; dur: number; puff: number; chain: number;
}
export type HitResult = 'cooldown' | 'locked' | 'damaged' | 'destroyed';

const CELL = 16, BLOCK = 28;
const _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color(), _ax = new T.Vector3(), UP = new T.Vector3(0, 1, 0);

/** 맵의 모든 파괴 가능한 물체: 배치, 인스턴싱 렌더링, 충돌 검색, 파괴와 재생성 */
export class World {
  group = new T.Group();
  objs: Obj[] = [];
  private grid = new Map<number, Obj[]>();
  private meshes = new Map<string, { m: T.InstancedMesh; dmg: T.InstancedBufferAttribute; n: number }>();
  private animals: Obj[] = []; private active = new Set<Obj>(); private dead: Obj[] = [];
  private refreshT = 0; private seed = 7;
  readonly roads: number[] = [];

  constructor(private g: Game, public map: MapDef) { this.populate(); this.makeMeshes(); this.refresh(); }

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private key(x: number, z: number) { return (Math.floor(x / CELL) + 512) * 2048 + Math.floor(z / CELL) + 512; }

  // ---------------------------------------------------------- 배치
  private add(id: string, x: number, z: number, rot: number) {
    const d = OBJECTS[id], s = 1 + (this.rnd() - .5) * (d.box ? .1 : d.jitter ?? .25);
    const quarter = Math.abs(Math.sin(rot)) > .7, b = d.box;
    const o: Obj = { d, x, y: 0, z, rot, s, tint: new T.Color(d.tints ? d.tints[Math.floor(this.rnd() * d.tints.length)] : 0xffffff), hp: d.hp, state: 0, t: 0, shake: 0, cd: 0, dx: 0, dz: 0, slot: -1, msgCd: 0,
      hx: b ? (quarter ? b[1] : b[0]) * s : 0, hz: b ? (quarter ? b[0] : b[1]) * s : 0, ax: x, az: z, vx: 0, vz: 0, fear: 0, dur: 1, puff: 0, chain: 0 };
    this.objs.push(o);
    if (d.animal) this.animals.push(o);
    else { const k = this.key(x, z); (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(o); }
  }
  private free(x: number, z: number, r: number) {
    let ok = true;
    this.near(x, z, r + 8, o => { if (Math.hypot(o.x - x, o.z - z) < r + Math.max(o.d.r, o.hx, o.hz) * (o.d.decor ? .4 : 1.15) + .3) ok = false; });
    return ok;
  }
  isRoad(x: number, z: number) {
    if (this.map.layout !== 'city' || Math.hypot(x, z) < 66) return false;
    const f = (v: number) => Math.abs(((v % BLOCK) + BLOCK) % BLOCK - BLOCK / 2) < 4.2;
    return f(x) || f(z);
  }
  private populate() {
    for (const z of this.map.zones) {
      const [r0, r1] = z.r, cells: [number, number][] = [];
      for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const r = Math.hypot(i, j) * BLOCK; if (r >= r0 + 4 && r < r1 + 4) cells.push([i * BLOCK, j * BLOCK]); }
      cells.sort(() => this.rnd() - .5);
      if (z.blocks) {
        // 블록 안의 자리(건물 크기에 따라 1칸 또는 4칸)에 섞어서 배치
        const big: string[] = [], small: string[] = [];
        for (const [id, n] of z.blocks) for (let i = 0; i < n; i++) (Math.max(...(OBJECTS[id].box ?? [OBJECTS[id].r, 0])) > 3.6 ? big : small).push(id);
        big.sort(() => this.rnd() - .5); small.sort(() => this.rnd() - .5);
        for (const [cx, cz] of cells) {
          if (big.length && (this.rnd() < big.length / cells.length || !small.length)) { this.add(big.pop()!, cx, cz, Math.floor(this.rnd() * 4) * Math.PI / 2); continue; }
          for (const [ox, oz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { const id = small.pop(); if (id) this.add(id, cx + ox, cz + oz, (Math.abs(oz) > 0 && oz > 0 ? 0 : Math.PI)); }
        }
      }
      if (z.corner) for (const [cx, cz] of cells) if (this.rnd() < .75) this.add(z.corner, cx + 9.2, cz + 9.2, Math.floor(this.rnd() * 4) * Math.PI / 2);
      for (const [id, n] of z.road ?? []) for (let i = 0; i < n; i++) for (let t = 0; t < 12; t++) {
        const a = this.rnd() * 6.283, r = Math.sqrt(r0 * r0 + this.rnd() * (r1 * r1 - r0 * r0)); let x = Math.cos(a) * r, zz = Math.sin(a) * r; const alongZ = this.rnd() < .5, side = this.rnd() < .5 ? 1 : -1;
        const snap = (v: number) => Math.round((v - BLOCK / 2) / BLOCK) * BLOCK + BLOCK / 2 + side * 1.9;
        if (alongZ) x = snap(x); else zz = snap(zz);
        if (Math.hypot(x, zz) > 68 && Math.hypot(x, zz) < 250 && this.free(x, zz, 3)) { this.add(id, x, zz, alongZ ? (side > 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2)); break; }
      }
      // 무리: 꽃밭, 숲, 동물 떼
      for (const [id, groups, per, spread] of z.herds ?? []) {
        const d = OBJECTS[id], lo = Math.max(14, r0 + 2);
        for (let k = 0; k < groups; k++) {
          let cx = 0, cz = 0;
          for (let t = 0; t < 12; t++) { const a = this.rnd() * 6.283, r = Math.sqrt(lo * lo + this.rnd() * ((r1 - 6) ** 2 - lo * lo)); cx = Math.cos(a) * r; cz = Math.sin(a) * r; if (!this.isRoad(cx, cz) && this.free(cx, cz, spread * .4)) break; }
          for (let i = 0; i < per; i++) for (let t = 0; t < 8; t++) {
            const a = this.rnd() * 6.283, q = Math.sqrt(this.rnd()) * spread, x = cx + Math.cos(a) * q, zz = cz + Math.sin(a) * q;
            if (Math.hypot(x, zz) < 9 || Math.hypot(x, zz) > 248 || this.isRoad(x, zz)) continue;
            if (d.animal || this.free(x, zz, d.decor ? .2 : d.r)) { this.add(id, x, zz, d.box ? 0 : this.rnd() * 6.283); break; }
          }
        }
      }
      for (const [id, n] of z.free) {
        const d = OBJECTS[id];
        for (let i = 0; i < n; i++) for (let t = 0; t < 10; t++) {
          // 작은 물체는 중심에 조금 더 몰리게
          const a = this.rnd() * 6.283, u = this.rnd(), r = r0 + (r1 - r0) * Math.pow(u, r0 < 10 ? .72 : .6), x = Math.cos(a) * r, zz = Math.sin(a) * r;
          if (r > 250 - d.r || this.isRoad(x, zz)) continue;
          if (d.animal || this.free(x, zz, d.decor ? .3 : d.r)) { this.add(id, x, zz, d.box ? Math.floor(this.rnd() * 4) * Math.PI / 2 : this.rnd() * 6.283); break; }
        }
      }
    }
  }

  // ---------------------------------------------------------- 렌더링(인스턴싱)
  private makeMeshes() {
    const count = new Map<string, number>();
    for (const o of this.objs) count.set(o.d.id, (count.get(o.d.id) ?? 0) + 1);
    const lit = new T.MeshLambertMaterial({ vertexColors: true }), glow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    // 손상될수록 균열이 퍼지는 셰이더
    lit.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDmg;varying float vDmg;varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDmg=aDmg;vOP=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vDmg;varying vec3 vOP;
        float ch(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
        float cn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        if(vDmg>.01){float r=abs(cn(vOP*.9+3.)+cn(vOP*2.3)*.5-.75);diffuseColor.rgb*=mix(1.,.16,(1.-smoothstep(.0,.006+.028*vDmg,r))*min(1.,vDmg*2.5));}`);
    };
    for (const [id, n] of count) {
      const b = new GeoBuilder(); OBJECTS[id].build(b);
      const geo = b.build(), dmg = new T.InstancedBufferAttribute(new Float32Array(n), 1); dmg.setUsage(T.DynamicDrawUsage);
      geo.setAttribute('aDmg', dmg);
      const m = new T.InstancedMesh(geo, [lit, glow], n);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, _c.set(0xffffff)); m.frustumCulled = false;
      m.castShadow = !OBJECTS[id].decor; m.receiveShadow = !OBJECTS[id].decor; m.count = 0;
      this.group.add(m); this.meshes.set(id, { m, dmg, n: 0 });
    }
  }
  /** 가까운 물체만 다시 채워 그린다 */
  private refresh() {
    const { x, z } = this.g.focus, H = this.g.focusHeight, far = this.g.viewFar, farSmall = 55 + H * 5;
    for (const e of this.meshes.values()) e.n = 0;
    for (const o of this.objs) {
      o.slot = -1;
      if (o.state === 2) continue;
      const dx = o.x - x, dz = o.z - z, lim = o.d.decor ? farSmall : o.d.h < 4 ? Math.min(far, farSmall * 1.8) : far + 30;
      if (dx * dx + dz * dz > lim * lim) continue;
      const e = this.meshes.get(o.d.id)!; o.slot = e.n++;
      this.write(o);
    }
    for (const e of this.meshes.values()) { e.m.count = e.n; e.m.visible = e.n > 0; this.dirty(e); }
  }
  private dirty(e: { m: T.InstancedMesh; dmg: T.InstancedBufferAttribute }) { e.m.instanceMatrix.needsUpdate = true; e.m.instanceColor!.needsUpdate = true; e.dmg.needsUpdate = true; }
  private write(o: Obj) {
    if (o.slot < 0) return;
    const e = this.meshes.get(o.d.id)!, dmg = 1 - Math.max(0, o.hp) / o.d.hp;
    _q.setFromAxisAngle(UP, o.rot); _p.set(o.x, o.y, o.z); _s.setScalar(o.s);
    if (o.shake > 0) { const k = o.shake * .12; _q2.setFromAxisAngle(_ax.set(o.dz, 0, -o.dx), Math.sin(o.shake * 38) * k * Math.min(1, 3 / o.d.h)); _q.premultiply(_q2); }
    if (o.state === 1) {
      const k = Math.min(1, o.t / o.dur);
      if (o.d.fall === 'topple') { const a = Math.min(1, k / .65); _q2.setFromAxisAngle(_ax.set(o.dz, 0, -o.dx), a * a * 1.5); _q.premultiply(_q2); if (k > .75) { _s.multiplyScalar(1 - (k - .75) * 4 + .001); } }
      else if (o.d.fall === 'collapse') { _p.y -= o.d.h * 1.1 * k * k; _p.x += Math.sin(o.t * 60) * .22; _p.z += Math.cos(o.t * 53) * .22; _q2.setFromAxisAngle(_ax.set(o.dz, 0, -o.dx), k * .22); _q.premultiply(_q2); }
      else if (o.d.fall === 'launch') { _q2.setFromAxisAngle(_ax.set(o.dz, 0, -o.dx), o.t * 11); _q.premultiply(_q2); _s.multiplyScalar(k > .7 ? Math.max(.001, (1 - k) / .3) : 1); }
      else _s.multiplyScalar(Math.max(.001, 1 - k));
    } else if (o.d.animal && (o.vx || o.vz)) _p.y += Math.abs(Math.sin(o.t * 11)) * .22 * o.d.h * .5;
    _m.compose(_p, _q, _s); e.m.setMatrixAt(o.slot, _m);
    e.m.setColorAt(o.slot, _c.copy(o.tint).multiplyScalar(1 - dmg * .3));
    e.dmg.setX(o.slot, o.d.animal ? 0 : dmg);
  }

  // ---------------------------------------------------------- 검색
  near(x: number, z: number, r: number, fn: (o: Obj) => void) {
    const a = Math.floor((x - r) / CELL), b = Math.floor((x + r) / CELL), c = Math.floor((z - r) / CELL), d = Math.floor((z + r) / CELL);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = this.grid.get((i + 512) * 2048 + j + 512); if (l) for (const o of l) if (o.state === 0) fn(o); }
    for (const o of this.animals) if (o.state === 0 && Math.abs(o.x - x) < r && Math.abs(o.z - z) < r) fn(o);
  }
  /** 원 안에 걸치는 물체들 */
  inCircle(x: number, z: number, r: number) {
    const out: Obj[] = [];
    this.near(x, z, r + 8, o => { if (this.overlap(o, x, z, r)) out.push(o); });
    return out;
  }
  /** 겹치면 밀어낼 벡터를 반환 */
  overlap(o: Obj, x: number, z: number, r: number): { nx: number; nz: number; pen: number } | null {
    if (o.hx) {
      const qx = T.MathUtils.clamp(x, o.x - o.hx, o.x + o.hx), qz = T.MathUtils.clamp(z, o.z - o.hz, o.z + o.hz), dx = x - qx, dz = z - qz, d2 = dx * dx + dz * dz;
      if (d2 > r * r) return null;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); return { nx: dx / d, nz: dz / d, pen: r - d }; }
      const px = o.hx + r - Math.abs(x - o.x), pz = o.hz + r - Math.abs(z - o.z);
      return px < pz ? { nx: Math.sign(x - o.x) || 1, nz: 0, pen: px } : { nx: 0, nz: Math.sign(z - o.z) || 1, pen: pz };
    }
    const R = r + o.d.r * o.s, dx = x - o.x, dz = z - o.z, d2 = dx * dx + dz * dz;
    if (d2 > R * R) return null;
    const d = Math.sqrt(d2) || .001; return { nx: dx / d, nz: dz / d, pen: R - d };
  }
  /** 카메라 가림 검사용: 점이 큰 물체 안에 있는가 */
  solidAt(x: number, y: number, z: number) {
    const l = this.grid.get(this.key(x, z)); let hit = false;
    this.near(x, z, 8, o => { if (!hit && o.hx && o.d.h * o.s > y && Math.abs(x - o.x) < o.hx + .4 && Math.abs(z - o.z) < o.hz + .4) hit = true; });
    void l; return hit;
  }

  // ---------------------------------------------------------- 타격과 파괴
  hit(o: Obj, dmg: number, dx: number, dz: number, levelBonus = 0): HitResult {
    if (o.state !== 0 || o.cd > 0) return 'cooldown';
    const g = this.g, lv = g.prog.level + levelBonus, len = Math.hypot(dx, dz) || 1; o.dx = dx / len; o.dz = dz / len;
    o.cd = CFG.hitCooldown; o.shake = 1; this.active.add(o);
    const hy = Math.min(o.d.h * .6, g.player.H * .7);
    if (lv < o.d.minLevel) {
      if (o.msgCd <= 0) { o.msgCd = 1.2; g.text.add(o.x, Math.min(o.d.h, g.player.H * 1.2) + .5, o.z, `🔒 ${o.d.name} Lv.${o.d.minLevel}`, 'lock'); g.audio.play('clang'); }
      return 'locked';
    }
    o.hp -= dmg;
    if (o.hp > 0) {
      g.audio.play('hit', Math.min(1, o.d.h / 12));
      g.fx.chunks(o.x - o.dx * (o.hx || o.d.r) * .9, hy, o.z - o.dz * (o.hz || o.d.r) * .9, o.d.debris, 4, .12 + g.player.H * .035, 3 + g.player.H * .6, -o.dx * .3, -o.dz * .3);
      g.fx.puff(o.x - o.dx * o.d.r, hy * .5, o.z - o.dz * o.d.r, 2, .3 + g.player.H * .12);
      g.fx.addShake(.12);
      return 'damaged';
    }
    this.destroy(o);
    return 'destroyed';
  }
  /** 도미노: 쓰러지거나 날아가는 물체가 자기보다 크지 않은 이웃을 함께 부순다 */
  private domino(o: Obj, x: number, z: number, r: number) {
    if (o.chain >= CFG.chainMax) return;
    for (const n of this.inCircle(x, z, r)) {
      if (this.g.mode !== 'play') return;
      if (n === o || n.d.h > o.d.h * 1.5 || n.d.minLevel > this.g.prog.level) continue;
      n.cd = 0; n.chain = o.chain + 1; this.hit(n, this.g.player.attack, n.x - o.x + o.dx, n.z - o.z + o.dz);
      if (n.state === 0) n.chain = 0;
    }
  }
  private destroy(o: Obj) {
    const g = this.g, H = o.d.h, big = Math.min(1, H / 20);
    o.hp = 0; o.state = 1; o.t = 0; o.puff = 0;                       // state 가 0 이 아니면 다시는 보상하지 않는다
    o.dur = { pop: .16, topple: 1.15, collapse: .9 + big * 1.2, launch: .95, shatter: .12 }[o.d.fall];
    this.active.add(o);
    const sz = o.d.decor ? .1 : .16 + Math.min(1.1, H * .05), n = o.d.decor ? 3 : Math.min(22, 6 + H * .6);
    if (o.d.animal) { g.fx.sparks(o.x, H * .7, o.z, 8, .35 + H * .1, 0xffe25a, 4 + H); g.fx.puff(o.x, .2, o.z, 4, .3 + H * .12, 0xffffff); g.text.add(o.x, H + .6, o.z, '💫', 'star'); g.audio.play('animal', Math.min(1, H / 3)); }
    else {
      g.fx.chunks(o.x, Math.min(H * .4, g.player.H), o.z, o.d.debris, n, sz, 3 + Math.min(14, H * .8) + g.player.H * .3, o.dx * .5, o.dz * .5);
      if (!o.d.decor) g.fx.puff(o.x, .3, o.z, 3 + Math.round(big * 12), .4 + Math.min(4, H * .14));
      g.audio.play(o.d.decor ? 'rustle' : o.d.fall === 'topple' ? 'wood' : o.d.fall === 'collapse' ? 'collapse' : o.d.box ? 'crash' : 'smash', big);
    }
    if (H > 2.5) { g.fx.addShake(.2 + big * .6); g.hitStop(.02 + big * .05); g.vibrate(20 + big * 60); }
    g.onDestroyed(o);
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt: number) {
    const g = this.g, P = g.player;
    this.refreshT -= dt;
    const full = this.refreshT <= 0;
    // 동물 AI: 배회 / 플레이어가 다가오면 도망
    for (const o of this.animals) {
      if (o.state !== 0) continue;
      const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz);
      if (d > 90) continue;
      const sp = o.d.animal!.speed * .7;
      if (d < 2.5 + P.H * 1.3 && g.mode === 'play') { if (o.fear <= 0) { g.text.add(o.x, o.d.h + .5, o.z, '❗', 'star'); o.fear = 1.6 + this.rnd() * 2; const a = Math.atan2(dx, dz) + (this.rnd() - .5) * .7; o.vx = Math.sin(a) * sp; o.vz = Math.cos(a) * sp; } }
      o.fear -= dt; o.t += dt;
      if (o.fear <= 0 && this.rnd() < dt * .5) { if (this.rnd() < .5) { const back = Math.hypot(o.x - o.ax, o.z - o.az) > 14, a = back ? Math.atan2(o.ax - o.x, o.az - o.z) : this.rnd() * 6.28; o.vx = Math.sin(a) * sp * .25; o.vz = Math.cos(a) * sp * .25; } else o.vx = o.vz = 0; }
      if (o.vx || o.vz) {
        o.x += o.vx * dt; o.z += o.vz * dt;
        const a = Math.atan2(o.vx, o.vz); o.rot += Math.atan2(Math.sin(a - o.rot), Math.cos(a - o.rot)) * Math.min(1, dt * 8);
        if (Math.hypot(o.x, o.z) > 245) { o.vx = -o.x * .02 * sp; o.vz = -o.z * .02 * sp; }
      }
      if (o.cd > 0) { o.cd -= dt; o.shake = Math.max(0, o.shake - dt * 2.5); o.msgCd -= dt; }
      if (!full && o.slot >= 0) { this.write(o); this.meshes.get(o.d.id)!.m.instanceMatrix.needsUpdate = true; }
    }
    for (const o of this.active) {
      o.cd -= dt; o.msgCd -= dt; o.shake = Math.max(0, o.shake - dt * 2.8);
      if (o.state === 1) {
        const t0 = o.t / o.dur; o.t += dt; const t1 = o.t / o.dur;
        if (o.d.fall === 'topple' && t0 < .5 && t1 >= .5) this.domino(o, o.x + o.dx * o.d.h * .55, o.z + o.dz * o.d.h * .55, o.d.h * .5);
        if (o.d.fall === 'launch' && t1 < .6) this.domino(o, o.x, o.z, o.d.r + .25);
        if (o.d.fall === 'launch') { const v = 6 + P.H * 1.4; o.x += o.dx * v * dt; o.z += o.dz * v * dt; o.y = Math.max(0, (4 + P.H) * 2.2 * o.t - 9 * (1 + P.H * .22) * o.t * o.t); }
        if (o.d.fall === 'collapse') { o.puff -= dt; if (o.puff <= 0) { o.puff = .13; const r = o.hx || o.d.r; g.fx.puff(o.x + (Math.random() - .5) * r * 2, .5, o.z + (Math.random() - .5) * r * 2, 3, 1 + r * .35); g.fx.chunks(o.x, o.d.h * (1 - o.t / o.dur) * .6, o.z, o.d.debris, 2, .3 + r * .08, 6); g.fx.addShake(.12 + o.d.h * .006); } }
        if (o.t >= o.dur) {
          if (o.d.fall === 'topple') g.fx.puff(o.x + o.dx * o.d.h * .5, .2, o.z + o.dz * o.d.h * .5, 5, .4 + o.d.h * .1);
          if (o.d.fall === 'launch') g.fx.puff(o.x, Math.max(0, o.y), o.z, 3, .4);
          o.state = 2; o.t = CFG.respawnSec + Math.random() * 15; this.dead.push(o); this.active.delete(o);
          if (o.slot >= 0) { _m.makeScale(0, 0, 0); this.meshes.get(o.d.id)!.m.setMatrixAt(o.slot, _m); this.meshes.get(o.d.id)!.m.instanceMatrix.needsUpdate = true; o.slot = -1; }
          continue;
        }
      } else if (o.shake <= 0 && o.cd <= 0 && o.msgCd <= 0) this.active.delete(o);
      if (!full && o.slot >= 0) { this.write(o); this.dirty(this.meshes.get(o.d.id)!); }
    }
    // 재생성: 시간이 지나고 플레이어에게서 떨어져 있을 때
    for (let i = this.dead.length - 1; i >= 0; i--) {
      const o = this.dead[i]; o.t -= dt;
      if (o.t <= 0 && Math.hypot(o.ax - P.x, o.az - P.z) > 14 + P.H * 4) { Object.assign(o, { x: o.ax, y: 0, z: o.az, hp: o.d.hp, state: 0, t: 0, shake: 0, cd: 0, chain: 0, vx: 0, vz: 0, fear: 0 }); this.dead.splice(i, 1); }
    }
    if (full) { this.refreshT = .3; this.refresh(); }
  }
  /** 이 맵에서 해당 레벨에 새로 부술 수 있게 되는 것들 */
  unlockedAt(lv: number) { return [...this.meshes.keys()].map(k => OBJECTS[k]).filter(d => d.minLevel === lv).map(d => d.name); }
  dispose() { this.group.removeFromParent(); for (const e of this.meshes.values()) { e.m.geometry.dispose(); e.m.dispose(); } this.meshes.clear(); this.objs = []; }
}
