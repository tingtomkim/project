import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { TAU, pick, rand } from '../core/util';
import { sfx } from '../audio/AudioManager';
import { serverNow } from '../net/firebase';
import { PROPS, propMesh } from './Props';
import type { CritterKind, PropKind } from '../weapons/WeaponData';
import { GameMap, mapInfo } from './GameMap';

const ROAD_R = 30, ROAD_W = 5.5;
/** 도시 공원: 아파트·주택·백화점·자유의 여신상·63빌딩이 둘러싼 공원
 *  새 기능: ① 트램펄린(높이 뛰어 착지할 때 충격파) ② 순환 도로의 자동차(부딪히면 날아감, 적도 쾅!) ③ 낙하산 보급 상자 ④ 분수대(체력 회복) */
export class CityMap extends GameMap {
  info = mapInfo('city'); theme = { rock: 0xb8b8b0, leaf: 0x4fa03c, leaf2: 0x74c24f }; dust = 0xc9c9c0;
  ground = [0x67ad4a, 0x76bd55, 0x86c963]; sky = 0x9fd6f5; fog: [number, number] = [44, 110];
  decorList: [import('./Decor').DecorKind, number][] = [['bush', 24], ['pine', 14], ['boulder', 4]];
  ridges = 0; hill = 0; path = 0x76bd55;
  propList: [PropKind, number][] = [['tree', 22], ['flower', 26], ['bench', 9], ['hydrant', 6], ['vending', 5], ['car', 5], ['lamp', 8], ['trash', 7], ['grass', 10], ['fruitTree', 4]];
  critters: CritterKind[] = ['person', 'person', 'person', 'person', 'dog', 'dog', 'cat', 'cat', 'chick', 'chick', 'chick'];
  pads: { x: number; z: number; m: THREE.Mesh; squash: number }[] = [];
  cars: { a: number; a0: number; v: number; m: THREE.Mesh; hit: number }[] = [];
  private crates: { x: number; z: number; y: number; m: THREE.Group }[] = [];
  private nextCrate = 18; private flying = false; private flyT = 0; private honk = 0;

  protected roadAt(x: number, z: number) { const r = Math.hypot(x, z); return Math.abs(r - ROAD_R) < ROAD_W / 2 + 1.2 || (Math.abs(x) < ROAD_W / 2 + 1 && z > ROAD_R); }
  protected setup() {
    const s = this.g.scene;
    this.zones = [{ x: 0, z: -12, r: 3.4, type: 'oasis' }];
    // 도로 + 차선
    const road = new THREE.Mesh(new THREE.RingGeometry(ROAD_R - ROAD_W / 2, ROAD_R + ROAD_W / 2, 96), new THREE.MeshLambertMaterial({ color: 0x55585e })); road.rotation.x = -Math.PI / 2; road.position.y = 0.03; road.receiveShadow = true; s.add(road);
    const lines = new Geo(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; lines.box(0.18, 0.01, 1.6, 0xffffff, Math.sin(a) * ROAD_R, 0.05, Math.cos(a) * ROAD_R, 0, a + Math.PI / 2, 0, 0); }
    for (const r of [ROAD_R - ROAD_W / 2 - 0.3, ROAD_R + ROAD_W / 2 + 0.3]) for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; lines.box(0.5, 0.16, r * TAU / 90 + 0.05, 0xd9d6cc, Math.sin(a) * r, 0.08, Math.cos(a) * r, 0, a + Math.PI / 2, 0, 0); }
    // 공원 산책로 (분수대 쪽으로)
    for (let i = 0; i < 6; i++) lines.box(1.8, 0.02, 4, 0xe9cf98, 0, 0.04, ROAD_R - 4 - i * 3.4, 0, 0, 0, 0);
    const lm = new THREE.Mesh(lines.build(), sharedMat); lm.receiveShadow = true; s.add(lm);
    // 분수대
    const f = new Geo().cyl(3.6, 3.8, 0.6, 0xd9d6cc, 0, 0.3, 0, 0, 0, 0, 24).cyl(0.5, 0.7, 1.8, 0xd9d6cc, 0, 0.9, 0, 0, 0, 0, 12).cyl(1.3, 1.1, 0.25, 0xd9d6cc, 0, 1.6, 0, 0, 0, 0, 16).ball(0.45, 0.6, 0.45, 0x9fe8ff, 0, 2.2, 0);
    const fm = new THREE.Mesh(f.build(), sharedMat); fm.position.set(0, 0, -12); s.add(fm);
    this.background();
    // 트램펄린 4개
    const pg = new Geo().cyl(1.3, 1.3, 0.35, 0x3a3f45, 0, 0.3, 0, 0, 0, 0, 20).cyl(1.15, 1.15, 0.06, 0x2b2b2b, 0, 0.5, 0, 0, 0, 0, 20);
    for (let i = 0; i < 8; i++) pg.cyl(0.08, 0.08, 0.36, 0xffc42e, Math.sin(i * TAU / 8) * 1.2, 0.15, Math.cos(i * TAU / 8) * 1.2);
    const padGeo = pg.build(), top = new THREE.CircleGeometry(1.1, 20); top.rotateX(-Math.PI / 2);
    for (const [x, z, c] of [[-14, 4, 0xff5a8a], [15, -2, 0x5fb2ff], [-8, -24, 0x6cc04a], [12, 18, 0xffd93a]] as const) {
      const m = new THREE.Mesh(padGeo, sharedMat), t = new THREE.Mesh(top, new THREE.MeshLambertMaterial({ color: c })); t.position.y = 0.54; m.add(t); m.position.set(x, 0, z); s.add(m); this.pads.push({ x, z, m, squash: 0 });
    }
    // 순환 도로를 달리는 자동차 3대
    for (let i = 0; i < 3; i++) { const m = propMesh('car', this.theme, i); m.castShadow = true; s.add(m); this.cars.push({ a: 0, a0: i * TAU / 3, v: (i % 2 ? -1 : 1) * [0.18, 0.2, 0.16][i], m, hit: 0 }); }
    this.tufts(700, [0x5fa53f, 0x8fd45f, 0x74bd4c]); this.ambient(50, 0xffc4dc, 0.2, [1.2, -0.4, 0.3], 1.1);
  }
  /** 사냥터 밖 배경: 아파트·주택·백화점·63빌딩·자유의 여신상 */
  private background() {
    const s = this.g.scene, put = (g: Geo, x: number, z: number, ry = Math.atan2(-x, -z)) => { const m = new THREE.Mesh(g.build(), sharedMat); m.position.set(x, 0, z); m.rotation.y = ry; s.add(m); return m; };
    // 63빌딩: 금빛 유리 고층 빌딩
    const b63 = new Geo().box(9, 46, 6, 0xffcf5a, 0, 23, 0, 0, 0, 0, 0.05).box(9.2, 0.4, 6.2, 0xb5862a, 0, 46, 0, 0, 0, 0, 0);
    for (let i = 0; i < 22; i++) b63.box(9.1, 0.18, 6.1, 0xd99a1a, 0, 2 + i * 2, 0, 0, 0, 0, 0);
    b63.box(5, 4, 4, 0xffcf5a, 0, 48, 0).cyl(0.2, 0.2, 5, 0xd9d6cc, 0, 52, 0).ball(0.5, 0.5, 0.5, 0xff3a3a, 0, 54.5, 0);
    put(b63, -11, -53, 0.2).castShadow = false;
    // 자유의 여신상
    const lib = new Geo().box(7, 6, 7, 0xd9c9a0, 0, 3, 0, 0, 0, 0, 0.05).box(5, 3, 5, 0xc9b990, 0, 7.5, 0).cyl(1.6, 2.3, 9, 0x6fc4a8, 0, 13.5, 0, 0, 0, 0, 12).ball(1.1, 1.2, 1.1, 0x6fc4a8, 0, 19, 0);
    for (let i = 0; i < 7; i++) lib.cone(0.25, 1.4, 0x6fc4a8, Math.sin((i - 3) * 0.4) * 1.1, 20.4, 0.3 + Math.cos((i - 3) * 0.4) * 0.2, -0.3, 0, -(i - 3) * 0.4, 4);
    lib.box(0.7, 6, 0.7, 0x6fc4a8, 1.9, 19.5, 0, 0, 0, -0.15).cyl(0.4, 0.3, 1, 0xffc42e, 2.35, 22.8, 0).ball(0.5, 0.8, 0.5, 0xff8a1f, 2.35, 23.7, 0).box(1.6, 2, 0.4, 0x6fc4a8, -1.8, 14.5, 0.9, 0, 0, 0.3);
    put(lib, 12, -50, -0.3);
    // 아파트 단지 · 주택 · 백화점
    const apt = (w: number, h: number, c: number) => { const g = new Geo().box(w, h, 5, c, 0, h / 2, 0, 0, 0, 0, 0.03); for (let y = 2; y < h - 1; y += 2.2) for (let x = -w / 2 + 1.2; x < w / 2 - 0.8; x += 1.8) g.box(1.1, 1.2, 0.1, 0x7fc8ff, x, y, 2.52, 0, 0, 0, 0); g.box(w + 0.2, 0.5, 5.2, 0x8a8f9a, 0, h, 0, 0, 0, 0, 0).box(3, 1.2, 0.2, 0x5fb2ff, 0, h - 1.5, 2.6, 0, 0, 0, 0); return g; };
    const house = (c: number, roof: number) => new Geo().box(5, 3.4, 4.5, c, 0, 1.7, 0, 0, 0, 0, 0.05).cone(4.2, 2.6, roof, 0, 4.7, 0, 0, Math.PI / 4, 0, 4).box(1, 1.8, 0.1, 0x8a5a2b, 0, 0.9, 2.26, 0, 0, 0, 0).box(1, 0.9, 0.1, 0x7fc8ff, -1.5, 2, 2.26, 0, 0, 0, 0).box(1, 0.9, 0.1, 0x7fc8ff, 1.5, 2, 2.26, 0, 0, 0, 0).box(0.5, 1.4, 0.5, 0xb5463a, 1.4, 5, 0);
    const dept = new Geo().box(24, 12, 9, 0xf2ead8, 0, 6, 0, 0, 0, 0, 0.03).box(24.3, 1.6, 9.3, 0xe0403a, 0, 12.3, 0, 0, 0, 0, 0).box(20, 4, 0.2, 0x7fc8ff, 0, 2.4, 4.6, 0, 0, 0, 0).box(20, 3.6, 0.2, 0x7fc8ff, 0, 7.6, 4.6, 0, 0, 0, 0).box(9, 1.8, 0.3, 0xe0403a, 0, 10.5, 4.7, 0, 0, 0, 0).box(7, 0.6, 0.3, 0xffffff, 0, 10.5, 4.86, 0, 0, 0, 0);
    for (let i = 0; i < 5; i++) dept.box(3.6, 0.5, 2, [0xff5a5a, 0xffd93a, 0x5fb2ff, 0x6cc04a, 0xff8fc0][i], -8 + i * 4, 4.8, 5.4, 0.3, 0, 0, 0.2);
    put(dept, -55, 2);
    const ring: [number, () => Geo][] = [];
    for (let i = 0; i < 10; i++) ring.push([0, () => apt(rand(10, 14), rand(16, 28), pick([0xf2ead8, 0xe8e0f0, 0xdfeee0, 0xf5e0d0]))]);
    for (let i = 0; i < 9; i++) ring.push([1, () => house(pick([0xfff3d6, 0xffe0e0, 0xe0f0ff, 0xf0ffe0]), pick([0xd9452f, 0x3f6fa8, 0x6b4526, 0x4f8f3a]))]);
    // 북쪽(63빌딩·여신상) ±0.75 rad 와 서쪽 백화점 자리는 비워 두고 빙 둘러 세운다
    let ang = Math.PI + 0.75; for (const [k, mk] of ring.sort(() => Math.random() - 0.5)) { ang += (TAU - 1.5) / ring.length; const r = k ? rand(49, 51) : rand(54, 60), x = Math.sin(ang) * r, z = Math.cos(ang) * r; if (Math.abs(x + 55) < 14 && Math.abs(z - 2) < 10) continue; put(mk(), x, z); }
  }
  private landing() {
    const g = this.g, p = g.player.pos; g.fx.ring(p.x, p.z, 4.5, 0xffd93a, 0.5); g.fx.burst(p.x, 0.4, p.z, [0xffffff, 0xffd93a, this.dust], 18, 'chip', 7, 0.3); g.fx.shake(0.45); sfx('quake');
    g.combat.playerHit({ x: p.x, z: p.z, yaw: 0, range: 4.5, arc: 7, mul: 1.6, kb: 15, kind: 'special', stun: 0.8, set: new Set() });
  }
  protected tick(dt: number) {
    const g = this.g, pl = g.player, p = pl.pos;
    // ① 트램펄린
    for (const q of this.pads) {
      q.squash = Math.max(0, q.squash - dt * 4); q.m.scale.set(1 + q.squash * 0.15, 1 - q.squash * 0.4, 1 + q.squash * 0.15);
      if (pl.hp > 0 && p.y < 0.2 && pl.vy <= 0 && Math.hypot(p.x - q.x, p.z - q.z) < 1.3) { pl.vy = 15; p.y = 0.25; q.squash = 1; this.flying = true; this.flyT = 0; sfx('up'); g.fx.burst(q.x, 0.6, q.z, [0xffffff, 0xffd93a], 10, 'star', 5); }
      for (const m of g.monsters) if (m.hp > 0 && !m.boss && m.pos.y < 0.2 && m.vy <= 0 && Math.hypot(m.pos.x - q.x, m.pos.z - q.z) < 1.2) { m.vy = 12; m.pos.y = 0.2; q.squash = 1; m.say('😵', 1); }
    }
    if (this.flying) { this.flyT += dt; if (p.y <= 0 && this.flyT > 0.2) { this.flying = false; this.landing(); } }
    // ② 자동차
    this.honk -= dt;
    for (const c of this.cars) {
      c.a = c.a0 + c.v * serverNow() / 1000; c.hit -= dt; const x = Math.sin(c.a) * (ROAD_R + (c.v > 0 ? -1.3 : 1.3)), z = Math.cos(c.a) * (ROAD_R + (c.v > 0 ? -1.3 : 1.3)), yaw = c.a + (c.v > 0 ? Math.PI / 2 : -Math.PI / 2);
      c.m.position.set(x, 0, z); c.m.rotation.y = yaw;
      const near = Math.hypot(p.x - x, p.z - z);
      if (near < 7 && this.honk <= 0) { this.honk = 2.5; sfx('warn'); }
      if (pl.hp > 0 && p.y < 1 && near < 1.8 && c.hit <= 0) { c.hit = 1.2; pl.hurt(8 + g.mlv, new THREE.Vector3(x, 0, z), 18); g.hud.toast('<b>빵빵! 자동차 조심!</b><br>도로에서는 좌우를 살펴요'); }
      if (!g.guest) for (const m of g.monsters) if (m.hp > 0 && m.pos.y < 1 && Math.hypot(m.pos.x - x, m.pos.z - z) < m.radius + 1.2) { g.combat.hitMonster(m, 1.4, 16, 'special', 0.6); m.say('💫', 1); }
    }
    // ③ 낙하산 보급 상자
    if (!g.guest && (this.nextCrate -= dt) <= 0) {
      this.nextCrate = rand(22, 30);
      for (let k = 0; k < 20; k++) {
        const a = rand(0, TAU), r = rand(4, 10), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
        if (Math.hypot(x, z) > 40 || this.roadAt(x, z) || this.blocked(x, z, 1)) continue;
        this.dropCrate(x, z); g.net?.crate(x, z); break;
      }
    }
    this.updateCrates(dt);
  }
  hostNow() { this.nextCrate = 20; }
  /** 낙하산 보급 상자 떨어뜨리기 */
  dropCrate(x: number, z: number) {
    const g = this.g;
        const o = new THREE.Group(), box = propMesh('crate', this.theme, 0), chute = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xff5a5a, side: THREE.DoubleSide }));
        chute.position.y = 3.6; chute.scale.y = 0.7; o.add(box, chute);
        const st = new Geo(); for (let i = 0; i < 4; i++) st.cyl(0.02, 0.02, 2.6, 0xffffff, Math.sin(i * 1.57 + 0.78) * 0.7, 2.4, Math.cos(i * 1.57 + 0.78) * 0.7, Math.cos(i * 1.57 + 0.78) * -0.3, 0, Math.sin(i * 1.57 + 0.78) * 0.3);
        o.add(new THREE.Mesh(st.build(), sharedMat)); o.position.set(x, 18, z); g.scene.add(o); this.crates.push({ x, z, y: 18, m: o }); g.fx.warnCircle(x, z, 1.2, 4.5);
        g.hud.banner('보급 상자가 떨어져요!', '부수면 좋은 아이템이 나와요', 'gold'); sfx('rare');
  }
  private updateCrates(dt: number) {
    const g = this.g;
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i]; c.y -= dt * 4; c.m.position.y = Math.max(0, c.y); c.m.rotation.y = Math.sin(this.t * 1.5) * 0.25; c.m.rotation.z = Math.sin(this.t * 2) * 0.08;
      if (c.y <= 0) {
        g.scene.remove(c.m); this.crates.splice(i, 1); g.fx.puff(c.x, 0.4, c.z, 0xffffff, 8, 0.6); sfx('brk');
        const m = propMesh('crate', this.theme, 0); m.position.set(c.x, 0, c.z); g.scene.add(m);
        this.props.push({ kind: 'crate', x: c.x, z: c.z, radius: PROPS.crate.radius, hits: PROPS.crate.hits, alive: true, back: 0, shake: 0, m, scale: 1, ph: 0, once: true });
      }
    }
  }
}
