import * as THREE from 'three';
import { CFG } from '../config/gameConfig';
import { WIND, richMat, sharedMat, toon } from '../core/geo';
import { DECOR, TREE_KINDS, buildDecor, rs, treeMesh, type DecorKind, type DecorTheme, type Placed } from './Decor';
import { TAU, lrand, rand } from '../core/util';
import { qLv, save, type MapId } from '../save/SaveManager';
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
  zones: Zone[] = []; props: Prop[] = []; solids: { x: number; z: number; r: number; cover?: boolean }[] = [];
  /** 지형물: 종류 · 개수 (맵마다 바꾼다) · 절벽 능선 수 · 언덕 높이 · 흙길 색 */
  decorList: [DecorKind, number][] = [['jungleTree', 8], ['pine', 30], ['boulder', 16], ['bush', 34], ['fern', 60], ['log', 8], ['stump', 8]];
  ridges = 3; hill = 1.1; path = 0xb59a6a; edge: DecorKind[] = ['pine', 'jungleTree'];
  get dtheme(): DecorTheme { return { leaf: this.theme.leaf, leaf2: this.theme.leaf2, rock: this.theme.rock, wood: 0x6e4a2c }; }
  bushes: { x: number; z: number; r: number }[] = []; private pathPts: [number, number][] = [];
  sun!: THREE.DirectionalLight; hemi!: THREE.HemisphereLight;
  protected t = 0; private meteors: { m: THREE.Mesh; x: number; z: number; r: number; t: number; dmg: number; warned: boolean }[] = [];
  private amb: THREE.Points | null = null; private ambV = new THREE.Vector3(); private ambFlutter = 0;
  protected tickDmg = 0; private sway = { value: 0 }; private hurtCd = 0;
  constructor(public g: GameScene) { }

  build() {
    const s = this.g.scene; s.background = new THREE.Color(this.sky); s.fog = new THREE.Fog(this.sky, this.fog[0], this.fog[1]);
    this.hemi = new THREE.HemisphereLight(0xe4eeff, 0x6b5a3e, 1.25); this.sun = new THREE.DirectionalLight(0xffe4bc, 2.7); // 따뜻한 햇빛 + 또렷한 그림자
    this.sun.castShadow = true; const sh = this.sun.shadow, n = [512, 1024, 2048, 4096][qLv()]; sh.mapSize.set(n, n); sh.radius = qLv() >= 2 ? 4 : 1; const c = sh.camera; c.left = c.bottom = -24; c.right = c.top = 24; c.near = 1; c.far = 70; sh.bias = -0.0015; sh.normalBias = 0.04;
    s.add(this.hemi, this.sun, this.sun.target);
    this.setup(); this.buildGround(); this.buildZones(); this.placeDecor(); this.placeProps();
  }
  /** 지형지물·구역·조명 등 맵 고유 설정 */
  protected abstract setup(): void;
  protected abstract tick(dt: number): void;

  /** 지형 높이: 완만한 언덕 · 물가는 움푹 · 사냥터 밖은 산으로 솟는다. 시작 자리는 평평 */
  hAt(x: number, z: number) {
    const R = CFG.worldR, r = Math.hypot(x, z);
    let h = (Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.06) + Math.sin(x * 0.031 + z * 0.027 + 2) * 0.8 + Math.sin(x * 0.13 - z * 0.11) * 0.35) * this.hill * 0.55;
    h *= Math.min(1, Math.max(0, (Math.hypot(x, z - 6) - 5) / 10));
    for (const q of this.zones) { const d = Math.hypot(x - q.x, z - q.z) - q.r; if (d < 3.5) { const k = Math.max(0, 1 - d / 3.5); h = h * (1 - k) + (q.type === 'lava' ? -0.15 : -0.55) * k; } }
    if (r > R - 2) h += Math.pow(r - R + 2, 1.35) * 0.55 * (1 + Math.sin(Math.atan2(x, z) * 7) * 0.25);
    return h;
  }
  private pathDist(x: number, z: number) { let best = 99; const P = this.pathPts; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return best; }
  private buildGround() {
    const R = CFG.worldR, size = (R + 46) * 2, seg = [70, 110, 140, 170][qLv()], geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
    // 꾸불꾸불한 흙길
    this.pathPts = []; const a0 = lrand(0, TAU); for (let i = 0; i <= 24; i++) { const u = i / 24 * 2 - 1; this.pathPts.push([Math.sin(a0) * u * R + Math.sin(u * 5 + a0) * 9, Math.cos(a0) * u * R + Math.cos(u * 4) * 7]); }
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), cs = this.ground.map(c => new THREE.Color(c)), mud = new THREE.Color(this.path), low = cs[0].clone().lerp(new THREE.Color(0x5a4a32), 0.35), c = new THREE.Color();
    const noise = (x: number, z: number) => Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) + Math.sin(x * 0.31 + z * 0.23) * 0.5 + Math.sin(x * 0.9) * Math.cos(z * 1.1) * 0.2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = this.hAt(x, z); p.setY(i, h);
      const v = noise(x, z) * 0.5 + 0.5; c.copy(cs[0]).lerp(cs[1], Math.min(1, v * 1.6)).lerp(cs[2], Math.max(0, v * 2 - 1.1));
      if (h > 1) c.lerp(cs[2], Math.min(0.5, (h - 1) * 0.2)); if (h < -0.1) c.lerp(low, Math.min(1, -h * 1.6));
      const pd = this.pathDist(x, z); if (pd < 2.6) c.lerp(mud, (1 - pd / 2.6) * 0.85);
      c.toArray(col, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, toon({}, 'ground')); m.receiveShadow = true; this.g.scene.add(m);
  }
  /** 장식용 풀 (인스턴싱 + 바람 흔들림) */
  protected tufts(n: number, colors: number[], h = 0.45) {
    n = Math.round(n * [0.35, 0.8, 1.5, 2.2][qLv()]);
    const geo = new THREE.ConeGeometry(0.09, h, 3); geo.translate(0, h / 2, 0);
    const mat = new THREE.MeshLambertMaterial(); mat.onBeforeCompile = sh => { sh.uniforms.uT = this.sway; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(uT*2.2 + instanceMatrix[3].x*.6 + instanceMatrix[3].z*.4) * .3 * position.y;'); };
    const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * CFG.worldR; o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); if (this.zones.some(z => Math.hypot(z.x - o.position.x, z.z - o.position.z) < z.r + 0.4)) o.position.y = -5; else o.position.y = this.hAt(o.position.x, o.position.z); o.rotation.set(rand(-.3, .3), rand(0, 6), rand(-.3, .3)); o.scale.set(rand(.8, 1.4), rand(.6, 1.6), rand(.8, 1.4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[i % colors.length])); }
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
  /** 물 · 용암 · 오아시스: 물결이 움직이고 반짝이는 수면 */
  private liquid(type: Zone['type']) {
    const lava = type === 'lava', col = lava ? 0xff5a14 : type === 'water' ? 0x2f8fd0 : 0x2fc2b8;
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: lava ? 0.6 : 0.08, metalness: lava ? 0 : 0.15, transparent: !lava, opacity: 0.82, emissive: lava ? 0xff3a0a : 0x000000, emissiveIntensity: lava ? 1.4 : 0 });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uWind = WIND;
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uWind; varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float t = uWind; vec2 q = vWp.xz;
          float wx = sin(q.x * 1.3 + t * 1.7) * .5 + sin(q.x * 2.9 - q.y * 1.7 + t * 2.3) * .3 + sin(q.y * 4.1 + t * 3.1) * .2;
          float wz = cos(q.y * 1.1 - t * 1.5) * .5 + cos(q.y * 3.3 + q.x * 1.9 - t * 2.1) * .3 + cos(q.x * 3.7 - t * 2.7) * .2;
          normal = normalize(normal + (viewMatrix * vec4(wx * ${lava ? '.12' : '.22'}, 0., wz * ${lava ? '.12' : '.22'}, 0.)).xyz); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${lava ? 'totalEmissiveRadiance *= .65 + .5 * sin(vWp.x * .8 + uWind * 1.2) * sin(vWp.z * .7 - uWind);' : ''}`);
    };
    return mat;
  }
  private buildZones() {
    for (const z of this.zones) {
      const rim = z.type === 'lava' ? 0x2a1a16 : 0xcdb88a;
      const r = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.2, z.r + 0.55, 48), new THREE.MeshStandardMaterial({ color: rim, roughness: 0.95, transparent: true, opacity: z.type === 'lava' ? 0.9 : 0.55 })); r.rotation.x = -Math.PI / 2; r.position.set(z.x, z.type === 'lava' ? 0.0 : -0.2, z.z); r.receiveShadow = true;
      const m = new THREE.Mesh(new THREE.CircleGeometry(z.r + 0.25, 48), this.liquid(z.type)); m.rotation.x = -Math.PI / 2; m.position.set(z.x, z.type === 'lava' ? -0.02 : -0.16, z.z); m.receiveShadow = z.type !== 'lava'; z.m = m;
      const inner = new THREE.Mesh(new THREE.RingGeometry(z.r * 0.45, z.r * 0.55, 30), new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: z.type === 'lava' ? 0.5 : 0 })); inner.position.z = 0.02; m.add(inner); // 용암 빛
      this.g.scene.add(r, m);
    }
  }
  /** 지형물 배치: 절벽 능선(협곡 길목) → 큰 나무·바위 → 덤불·고사리 → 먼 산 */
  private placeDecor() {
    const R = CFG.worldR, list: Placed[] = [], trees: Placed[] = [], ok = (x: number, z: number, rr: number) => Math.hypot(x, z) < R - 3 && Math.hypot(x, z - 6) > 9 + rr && !this.blocked(x, z, rr + 0.6) && !list.some(p => p.r > 0 && Math.hypot(p.x - x, p.z - z) < p.r + rr + 0.8) && this.pathDist(x, z) > rr + 1.2 && !this.roadAt(x, z);
    const put = (kind: DecorKind, x: number, z: number, s: number) => {
      const d = DECOR[kind], rr = d.r * s;
      if (TREE_KINDS.includes(kind)) { trees.push({ kind, x, z, r: rr, s, rot: lrand(0, TAU) }); return; } // 나무는 부술 수 있는 오브젝트로
      list.push({ kind, x, z, r: rr, s, rot: lrand(0, TAU) });
      if (rr > 0) this.solids.push({ x, z, r: rr, cover: d.cover }); if (d.bush) this.bushes.push({ x, z, r: 1.6 * s });
    };
    // 절벽 능선: 호를 따라 이어 붙이고 가운데를 비워 좁은 길목을 만든다
    for (let k = 0; k < this.ridges; k++) {
      const cx = lrand(-R * 0.6, R * 0.6), cz = lrand(-R * 0.6, R * 0.6), rad = lrand(9, 16), a0 = lrand(0, TAU), span = lrand(1.6, 2.6), gap = lrand(0.35, 0.65);
      for (let u = 0; u <= 1; u += 0.075) { if (Math.abs(u - gap) < 0.09) continue; const a = a0 + u * span, x = cx + Math.sin(a) * rad, z = cz + Math.cos(a) * rad, s = lrand(0.95, 1.3); if (ok(x, z, 2.2 * s * 0.6)) put('cliff', x, z, s); }
    }
    const mul = [0.55, 0.8, 1, 1.15][qLv()];
    for (const [kind, n0] of this.decorList) { const d = DECOR[kind], n = Math.round(n0 * (d.r ? 1 : mul)); for (let i = 0; i < n; i++) for (let t = 0; t < 20; t++) { const a = lrand(0, TAU), rr = Math.sqrt(lrand(0.02, 1)) * (R - 4), x = Math.sin(a) * rr, z = Math.cos(a) * rr, s = rs(d); if (ok(x, z, d.r * s)) { put(kind, x, z, s); break; } } }
    // 물가 갈대
    for (const q of this.zones) if (q.type !== 'lava') for (let i = 0; i < q.r * 2.2; i++) { const a = lrand(0, TAU), rr = q.r + lrand(0.2, 1.2); list.push({ kind: 'reeds', x: q.x + Math.sin(a) * rr, z: q.z + Math.cos(a) * rr, r: 0, s: lrand(0.8, 1.3), rot: lrand(0, TAU) }); }
    // 사냥터 가장자리 숲 + 먼 산맥
    for (let i = 0; i < 90; i++) { const a = i / 90 * TAU + lrand(-0.02, 0.02), rr = R + lrand(1, 7); list.push({ kind: this.edge[i % this.edge.length], x: Math.sin(a) * rr, z: Math.cos(a) * rr, r: 0, s: lrand(1, 1.5), rot: lrand(0, TAU) }); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, rr = R + lrand(20, 34); list.push({ kind: 'mountain', x: Math.sin(a) * rr, z: Math.cos(a) * rr, r: 0, s: lrand(1, 1.9), rot: lrand(0, TAU) }); }
    buildDecor(this.g.scene, list, this.dtheme, (x, z) => this.hAt(x, z));
    trees.forEach((p, i) => {
      const m = treeMesh(p.kind, this.dtheme, i % 2); m.position.set(p.x, this.hAt(p.x, p.z) - 0.05, p.z); m.rotation.y = p.rot; m.scale.setScalar(p.s); this.g.scene.add(m);
      this.props.push({ kind: 'bigTree', x: p.x, z: p.z, radius: Math.max(0.5, p.r), hits: PROPS.bigTree.hits + Math.round(p.s * 2), alive: true, back: 0, shake: 0, m, scale: p.s, ph: rand(0, 6) });
    });
  }
  // ───────── 지형을 이용한 전투 ─────────
  /** 이 점을 엄폐물(바위·나무·절벽·통나무)이 막고 있나 */
  blocksShot(x: number, z: number) { return this.solids.some(q => q.cover !== false && Math.hypot(q.x - x, q.z - z) < q.r) || this.props.some(q => q.alive && PROPS[q.kind].solid && q.radius > 0.55 && Math.hypot(q.x - x, q.z - z) < q.radius); }
  /** a 에서 b 가 보이나 (큰 엄폐물이 가리면 안 보인다) */
  los(ax: number, az: number, bx: number, bz: number) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
    for (const q of this.solids) { if (q.cover === false || q.r < 0.8) continue; const t = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.z - az) * dz) / (L * L))); if (t > 0.05 && t < 0.95 && Math.hypot(ax + dx * t - q.x, az + dz * t - q.z) < q.r * 0.85) return false; }
    return true;
  }
  /** 덤불 속에 있나 (적이 잘 못 찾는다) */
  inBush(x: number, z: number) { return this.bushes.some(b => Math.hypot(b.x - x, b.z - z) < b.r); }
  /** 앞이 막혔으면 옆으로 비켜 가는 방향 (장애물 우회) */
  steer(x: number, z: number, yaw: number, r: number) {
    const free = (a: number) => { const px = x + Math.sin(a) * (r + 1.6), pz = z + Math.cos(a) * (r + 1.6); return !this.solids.some(q => Math.hypot(q.x - px, q.z - pz) < q.r + r * 0.6) && !this.props.some(q => q.alive && PROPS[q.kind].solid && Math.hypot(q.x - px, q.z - pz) < q.radius + r * 0.5); };
    if (free(yaw)) return yaw;
    for (const d of [0.55, -0.55, 1.1, -1.1, 1.6, -1.6]) if (free(yaw + d)) return yaw + d;
    return yaw;
  }
  /** 소품을 두면 안 되는 곳 (도로 등) */
  protected roadAt(_x: number, _z: number) { return false; }
  blocked(x: number, z: number, r: number) { return this.zones.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r + 0.5) || this.solids.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r) || this.props.some(q => Math.hypot(q.x - x, q.z - z) < q.radius + r); }
  private placeProps() {
    for (const [kind, n0] of this.propList) for (let i = 0, n = Math.round(n0 * 1.7); i < n; i++) for (let k = 0; k < 30; k++) {
      const a = lrand(0, TAU), r = Math.sqrt(lrand(0.03, 1)) * (CFG.worldR - 2), x = Math.sin(a) * r, z = Math.cos(a) * r, d = PROPS[kind];
      if (Math.hypot(x, z - 6) < 6 || this.roadAt(x, z) || this.blocked(x, z, d.radius + 0.8)) continue;
      const m = propMesh(kind, this.theme, i % 2), s = lrand(0.9, 1.3); m.position.set(x, this.hAt(x, z), z); m.rotation.y = lrand(0, TAU); m.scale.setScalar(s); this.g.scene.add(m);
      this.props.push({ kind, x, z, radius: d.radius * s, hits: d.hits, alive: true, back: 0, shake: 0, m, scale: s, ph: rand(0, 6) }); break;
    }
    // 탐험 보상: 가장자리 큰 바위·나무 바로 뒤에 보물 상자 5개 (한 판에 한 번씩만 열린다)
    const big = this.solids.filter(q => q.r >= 1 && Math.hypot(q.x, q.z) > CFG.worldR * 0.45 && Math.hypot(q.x, q.z) < CFG.worldR - 4);
    for (let i = 0, tries = 0; i < 5 && tries < 200; tries++) {
      const q = big.length ? big[Math.floor(lrand(0, big.length))] : null, a = q ? Math.atan2(q.x, q.z) + lrand(-0.5, 0.5) : lrand(0, TAU), rr = q ? q.r + 1.2 : 0;
      const x = q ? q.x + Math.sin(a) * rr : Math.sin(a) * CFG.worldR * 0.8, z = q ? q.z + Math.cos(a) * rr : Math.cos(a) * CFG.worldR * 0.8;
      if (Math.hypot(x, z) > CFG.worldR - 2 || this.blocked(x, z, 0.9) || this.props.some(p => p.kind === 'chest' && Math.hypot(p.x - x, p.z - z) < 20)) continue;
      const m = propMesh('chest', this.theme, 0); m.position.set(x, this.hAt(x, z), z); m.rotation.y = Math.atan2(-x, -z); this.g.scene.add(m);
      this.props.push({ kind: 'chest', x, z, radius: PROPS.chest.radius, hits: PROPS.chest.hits, alive: true, back: 0, shake: 0, m, scale: 1, ph: 0, once: true }); i++;
    }
  }
  hitProp(q: Prop, dmg: number) {
    const d = PROPS[q.kind], g = this.g; q.hits -= dmg; q.shake = 1; sfx('brk');
    g.fx.burst(q.x, 1, q.z, d.fx, q.hits <= 0 ? 16 : 6, 'chip', 6, 0.22); g.fx.impact(q.x, 1, q.z, 0xffffff, 1.8);
    if (q.hits <= 0) {
      q.alive = false; q.m.visible = false; q.back = rand(30, 50); g.drops.fromSource(q.kind, q.x, q.z); g.addScore(10);
      if (q.kind === 'bigTree') { g.fx.burst(q.x, 3, q.z, [this.dtheme.leaf, this.dtheme.leaf2, 0x7d5230], 22, 'chip', 7, 0.3); g.fx.shake(0.15); }
      if (q.kind === 'chest') { g.chests++; g.fx.burst(q.x, 1.2, q.z, [0xffc42e, 0xfff27a, 0xffffff], 30, 'star', 8, 0.3); g.fx.text(q.x, 2.4, q.z, '보물 상자!', '#ffc42e', 30); sfx('rare'); }
    }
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
    this.t += dt; this.sway.value = this.t; WIND.value = this.t; this.hurtCd -= dt; const p = this.g.player.pos;
    this.sun.position.set(p.x + 14, 28, p.z + 9); this.sun.target.position.set(p.x, 0, p.z);
    for (const q of this.props) {
      if (q.kind === 'bigTree') { const mat = q.m.material as THREE.MeshStandardMaterial, hide = q.alive && q.z > p.z - 0.5 && q.z - p.z < 10 && Math.abs(q.x - p.x) < 3.2 + q.scale, op = hide ? 0.28 : 1; if (Math.abs(mat.opacity - op) > 0.01) { mat.opacity += (op - mat.opacity) * Math.min(1, dt * 8); if (Math.abs(mat.opacity - op) < 0.02) mat.opacity = op; mat.transparent = mat.opacity < 0.99; mat.depthWrite = !mat.transparent; } }
      if (q.kind === 'chest' && q.alive && Math.random() < dt * 3) this.g.fx.puff(q.x + rand(-.5, .5), 1.1, q.z + rand(-.5, .5), 0xffe27a, 1, 0.14, 1.6); // 반짝반짝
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
