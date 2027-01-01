import * as THREE from 'three';
import { CFG } from '../config/gameConfig';
import { sharedMat, toon } from '../core/geo';
import { TAU, lrand, rand } from '../core/util';
import { save, type MapId } from '../save/SaveManager';
import { sfx } from '../audio/AudioManager';
import type { CritterKind, PropKind } from '../weapons/WeaponData';
import { PROPS, propMesh, type Theme } from './Props';
import type { GameScene } from '../scenes/GameScene';

export interface Zone { x: number; z: number; r: number; type: 'lava' | 'water' | 'oasis'; m?: THREE.Mesh }
export interface Prop { kind: PropKind; x: number; z: number; radius: number; hits: number; alive: boolean; back: number; shake: number; m: THREE.Mesh; scale: number; ph: number; once?: boolean }
export interface MapInfo { id: MapId; name: string; desc: string; stars: number; lv: number; species: string[]; boss: string; bossName: string; css: string }
export const MAPS: MapInfo[] = [
  { id: 'grass', name: '바람 초원', desc: '꽃과 나무가 가득한 평화로운 들판. 처음이라면 여기부터!', stars: 1, lv: 1, species: ['trike', 'brachio', 'para', 'igua', 'veloci'], boss: 'trike', bossName: '거대 트리케라톱스', css: '#5aa845' },
  { id: 'desert', name: '모래 사막', desc: '모래바람이 부는 뜨거운 땅. 오아시스에서 쉬어 가요.', stars: 2, lv: 3, species: ['spino', 'giga', 'dilo', 'utah', 'pachy'], boss: 'spino', bossName: '거대 스피노사우루스', css: '#d99a3d' },
  { id: 'volcano', name: '불꽃 화산', desc: '용암이 흐르는 위험한 곳. 떨어지는 불돌을 조심해요!', stars: 3, lv: 6, species: ['trex', 'carno', 'allo', 'anky', 'stego'], boss: 'trex', bossName: '거대 티라노사우루스', css: '#d9482b' },
  { id: 'ice', name: '얼음 빙하', desc: '눈보라가 몰아치는 하얀 얼음 땅. 얼음 호수에 빠지면 느려져요!', stars: 4, lv: 7, species: ['cryolo', 'yutyr', 'pachyrhino', 'edmonto', 'troodon'], boss: 'yutyr', bossName: '거대 유티라누스', css: '#7fc8ee' },
  { id: 'city', name: '도시 공원', desc: '63빌딩과 자유의 여신상이 보이는 도시! 군인·장갑차·탱크·헬기를 물리쳐요. 트램펄린, 달리는 자동차, 낙하산 보급 상자가 있어요!', stars: 4, lv: 7, species: ['soldier', 'soldier', 'soldier', 'apc', 'tank', 'heli', 'heli'], boss: 'megatank', bossName: '강철 대왕 전차', css: '#3f8ae0' },
];
export const mapInfo = (id: MapId) => MAPS.find(m => m.id === id)!;

export abstract class GameMap {
  abstract readonly info: MapInfo; abstract theme: Theme; abstract dust: number;
  abstract ground: number[]; abstract sky: number; abstract fog: [number, number];
  abstract propList: [PropKind, number][]; abstract critters: CritterKind[];
  zones: Zone[] = []; props: Prop[] = []; solids: { x: number; z: number; r: number }[] = [];
  sun!: THREE.DirectionalLight; hemi!: THREE.HemisphereLight;
  protected t = 0; private meteors: { m: THREE.Mesh; x: number; z: number; r: number; t: number; dmg: number; warned: boolean }[] = [];
  private amb: THREE.Points | null = null; private ambV = new THREE.Vector3(); private ambFlutter = 0;
  protected tickDmg = 0; private sway = { value: 0 }; private hurtCd = 0;
  constructor(public g: GameScene) { }

  build() {
    const s = this.g.scene; s.background = new THREE.Color(this.sky); s.fog = new THREE.Fog(this.sky, this.fog[0], this.fog[1]);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.5); this.sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
    this.sun.castShadow = true; const sh = this.sun.shadow, n = save.set.quality === 'high' ? 2048 : 1024; sh.mapSize.set(n, n); const c = sh.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 70; sh.bias = -0.0015; sh.normalBias = 0.04;
    s.add(this.hemi, this.sun, this.sun.target);
    this.setup(); this.buildGround(); this.buildZones(); this.placeProps();
  }
  /** 지형지물·구역·조명 등 맵 고유 설정 */
  protected abstract setup(): void;
  protected abstract tick(dt: number): void;

  private buildGround() {
    const size = 190, seg = 95, geo = new THREE.PlaneGeometry(size, size, seg, seg).toNonIndexed(); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), cs = this.ground.map(c => new THREE.Color(c));
    const noise = (x: number, z: number) => Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) + Math.sin(x * 0.31 + z * 0.23) * 0.5 + Math.sin(x * 1.7) * Math.cos(z * 1.9) * 0.18;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > CFG.worldR + 2) p.setY(i, Math.min(1, (r - CFG.worldR - 2) / 16) * (z > 0 ? 2 : 6) * (1 + noise(x * 2, z * 2) * 0.4)); }
    for (let i = 0; i < p.count; i += 3) { // 면 단위 색상 → 카툰 느낌의 얼룩
      const v = noise((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3), c = cs[v > 0.75 ? 2 : v < -0.65 ? 0 : 1];
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, toon()); m.receiveShadow = true; this.g.scene.add(m);
    // 사냥터 경계
    const edge = propMesh('rock', this.theme, 0).geometry, inst = new THREE.InstancedMesh(edge, sharedMat, 70), o = new THREE.Object3D();
    for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, r = CFG.worldR + rand(1.2, 2.8); o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = rand(0, 6); o.scale.setScalar(rand(1.2, 2.2)); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); }
    this.g.scene.add(inst);
  }
  /** 장식용 풀 (인스턴싱 + 바람 흔들림) */
  protected tufts(n: number, colors: number[], h = 0.45) {
    if (save.set.quality === 'low') n = Math.round(n * 0.4);
    const geo = new THREE.ConeGeometry(0.09, h, 3); geo.translate(0, h / 2, 0);
    const mat = new THREE.MeshLambertMaterial(); mat.onBeforeCompile = sh => { sh.uniforms.uT = this.sway; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(uT*2.2 + instanceMatrix[3].x*.6 + instanceMatrix[3].z*.4) * .3 * position.y;'); };
    const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * CFG.worldR; o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); if (this.zones.some(z => Math.hypot(z.x - o.position.x, z.z - o.position.z) < z.r + 0.4)) o.position.y = -5; else o.position.y = 0; o.rotation.set(rand(-.3, .3), rand(0, 6), rand(-.3, .3)); o.scale.set(rand(.8, 1.4), rand(.6, 1.6), rand(.8, 1.4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[i % colors.length])); }
    this.g.scene.add(m);
  }
  /** 플레이어 주변에 떠다니는 입자 (꽃잎/모래/화산재) */
  protected ambient(n: number, color: number, size: number, vel: [number, number, number], flutter = 1) {
    if (save.set.quality === 'low') n = Math.round(n * 0.5);
    const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = rand(-18, 18); a[i * 3 + 1] = rand(0, 10); a[i * 3 + 2] = rand(-18, 18); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.amb = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.9, depthWrite: false })); this.amb.frustumCulled = false; this.ambV.set(...vel); this.ambFlutter = flutter; this.g.scene.add(this.amb);
  }
  protected ambBoost = 1;
  private buildZones() {
    for (const z of this.zones) {
      const c = z.type === 'lava' ? 0xff5a14 : z.type === 'water' ? 0x4ab8ec : 0x36d6c8, rim = z.type === 'lava' ? 0x2a1a16 : z.type === 'water' ? 0xd9c58f : 0xe9d9a0;
      const r = new THREE.Mesh(new THREE.CircleGeometry(z.r + 0.7, 40), new THREE.MeshLambertMaterial({ color: rim })); r.rotation.x = -Math.PI / 2; r.position.set(z.x, 0.02, z.z); r.receiveShadow = true;
      const m = new THREE.Mesh(new THREE.CircleGeometry(z.r, 40), new THREE.MeshBasicMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.set(z.x, 0.045, z.z); z.m = m;
      const inner = new THREE.Mesh(new THREE.RingGeometry(z.r * 0.45, z.r * 0.55, 30), new THREE.MeshBasicMaterial({ color: z.type === 'lava' ? 0xffc23a : 0xc9f2ff, transparent: true, opacity: 0.6 })); inner.position.z = 0.02; m.add(inner);
      this.g.scene.add(r, m);
    }
  }
  /** 소품을 두면 안 되는 곳 (도로 등) */
  protected roadAt(_x: number, _z: number) { return false; }
  blocked(x: number, z: number, r: number) { return this.zones.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r + 0.5) || this.solids.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r) || this.props.some(q => Math.hypot(q.x - x, q.z - z) < q.radius + r); }
  private placeProps() {
    for (const [kind, n] of this.propList) for (let i = 0; i < n; i++) for (let k = 0; k < 30; k++) {
      const a = lrand(0, TAU), r = Math.sqrt(lrand(0.03, 1)) * (CFG.worldR - 2), x = Math.sin(a) * r, z = Math.cos(a) * r, d = PROPS[kind];
      if (Math.hypot(x, z - 6) < 6 || this.roadAt(x, z) || this.blocked(x, z, d.radius + 0.8)) continue;
      const m = propMesh(kind, this.theme, i % 2), s = lrand(0.9, 1.3); m.position.set(x, 0, z); m.rotation.y = lrand(0, TAU); m.scale.setScalar(s); this.g.scene.add(m);
      this.props.push({ kind, x, z, radius: d.radius * s, hits: d.hits, alive: true, back: 0, shake: 0, m, scale: s, ph: rand(0, 6) }); break;
    }
  }
  hitProp(q: Prop, dmg: number) {
    const d = PROPS[q.kind], g = this.g; q.hits -= dmg; q.shake = 1; sfx('brk');
    g.fx.burst(q.x, 1, q.z, d.fx, q.hits <= 0 ? 16 : 6, 'chip', 6, 0.22); g.fx.impact(q.x, 1, q.z, 0xffffff, 1.8);
    if (q.hits <= 0) { q.alive = false; q.m.visible = false; q.back = rand(30, 50); g.drops.fromSource(q.kind, q.x, q.z); g.addScore(10); }
  }
  collide(p: THREE.Vector3, r: number) {
    const l = Math.hypot(p.x, p.z), R = CFG.worldR - r * 0.5; if (l > R) { p.x *= R / l; p.z *= R / l; }
    const push = (x: number, z: number, rr: number) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = rr + r * 0.75; if (d < m && d > 0.001) { p.x = x + dx / d * m; p.z = z + dz / d * m; return true; } return false; };
    for (const s of this.solids) push(s.x, s.z, s.r);
    if (p.y < 1.5) for (const q of this.props) if (q.alive && PROPS[q.kind].solid && Math.abs(p.x - q.x) < 3 && Math.abs(p.z - q.z) < 3 && push(q.x, q.z, q.radius * 0.8) && p === this.g.player.pos && PROPS[q.kind].hurt && this.hurtCd <= 0) { this.hurtCd = 0.8; this.g.player.hurt(PROPS[q.kind].hurt!, new THREE.Vector3(q.x, 0, q.z), 9, true); }
  }
  slowAt(p: THREE.Vector3) { for (const z of this.zones) if (z.type === 'water' && Math.hypot(p.x - z.x, p.z - z.z) < z.r) return 0.6; return 1; }
  /** 하늘에서 떨어지는 불돌 등: 예고 원 → 낙하 → 폭발 */
  meteor(x: number, z: number, r: number, delay: number, dmg: number) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8), new THREE.MeshBasicMaterial({ color: this.info.id === 'volcano' ? 0xff6a1f : this.info.id === 'city' ? 0x3a3f45 : this.info.id === 'ice' ? 0xbfe8ff : 0xd9b070 })); m.visible = false; this.g.scene.add(m);
    this.meteors.push({ m, x, z, r, t: delay, dmg, warned: false }); this.g.fx.warnCircle(x, z, r, delay);
  }
  private updateMeteors(dt: number) {
    const g = this.g, p = g.player;
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const q = this.meteors[i]; q.t -= dt; if (q.t < 0.6) { q.m.visible = true; q.m.position.set(q.x + q.t * 5, q.t * 26 + 0.4, q.z - q.t * 4); q.m.rotation.x += dt * 8; }
      if (q.t <= 0) { g.fx.burst(q.x, 0.4, q.z, [0xff6a1f, 0xffd23a, this.dust], 14, 'chip', 7, 0.3); g.fx.ring(q.x, q.z, q.r, 0xffb03a); g.fx.shake(0.2); sfx('quake'); if (Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < q.r + 0.3) p.hurt(q.dmg, new THREE.Vector3(q.x, 0, q.z), 11); q.m.removeFromParent(); q.m.geometry.dispose(); (q.m.material as THREE.Material).dispose(); this.meteors.splice(i, 1); }
    }
  }
  update(dt: number) {
    this.t += dt; this.sway.value = this.t; this.hurtCd -= dt; const p = this.g.player.pos;
    this.sun.position.set(p.x + 12, 26, p.z + 10); this.sun.target.position.set(p.x, 0, p.z);
    for (const q of this.props) {
      if (!q.alive) { if (q.once) continue; if ((q.back -= dt) <= 0 && Math.hypot(p.x - q.x, p.z - q.z) > 4) { q.alive = true; q.hits = PROPS[q.kind].hits; q.m.visible = true; q.shake = 0; } continue; }
      if (q.shake > 0) { q.shake = Math.max(0, q.shake - dt * 3.5); q.m.rotation.z = Math.sin(q.shake * 25) * 0.18 * q.shake; const s = q.scale * (1 + q.shake * 0.1); q.m.scale.set(s, q.scale * (1 - q.shake * 0.12), s); }
      else if (PROPS[q.kind].sway) q.m.rotation.z = Math.sin(this.t * 1.6 + q.ph) * 0.04;
    }
    for (const z of this.zones) {
      const c = z.m!.children[0]; c.scale.setScalar(1 + Math.sin(this.t * 1.5 + z.x) * 0.35);
      if (Math.hypot(p.x - z.x, p.z - z.z) < z.r + (z.type === 'lava' ? 0.3 : 0) && this.g.player.hp > 0 && this.tickDmg <= 0) {
        if (z.type === 'lava') { this.tickDmg = 0.6; this.g.player.hurt(7, new THREE.Vector3(z.x, 0, z.z), 7, true); this.g.fx.burst(p.x, 0.4, p.z, [0xff6a1f, 0xffd23a], 8); }
        else if (z.type === 'oasis') { this.tickDmg = 0.7; this.g.player.heal(0.06); this.g.fx.burst(p.x, 0.5, p.z, [0x9ffff0, 0xffffff], 4, 'star', 3, 0.12); }
      }
    }
    this.tickDmg -= dt; this.updateMeteors(dt);
    if (this.amb) {
      const a = this.amb.geometry.attributes.position as THREE.BufferAttribute, v = this.ambV; this.amb.position.set(p.x, 0, p.z);
      for (let i = 0; i < a.count; i++) { let x = a.getX(i) + (v.x * this.ambBoost + Math.sin(this.t * 2 + i) * this.ambFlutter) * dt, y = a.getY(i) + v.y * dt, z = a.getZ(i) + (v.z + Math.cos(this.t * 1.7 + i) * this.ambFlutter) * dt; if (x > 18) x -= 36; if (x < -18) x += 36; if (z > 18) z -= 36; if (z < -18) z += 36; if (y < 0) y += 10; if (y > 10) y -= 10; a.setXYZ(i, x, y, z); }
      a.needsUpdate = true;
    }
    this.tick(dt);
  }
}
