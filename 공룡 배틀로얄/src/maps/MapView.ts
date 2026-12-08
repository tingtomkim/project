import * as THREE from 'three';
import { Geo, shade, sharedMat, toon } from '../core/geo';
import { TAU, pick, rand } from '../core/util';
import { CFG } from '../game/GameConfig';
import { save } from '../save/SaveManager';
import type { SafeZone } from '../systems/SafeZoneSystem';
import type { MapLayout, PropKind } from './MapData';

const WD = 0x7d5230;
interface Theme { ground: number[]; sky: number; leaf: number; leaf2: number; rock: number }
const THEME: Record<string, Theme> = {
  basic: { ground: [0x62ab45, 0x78c352, 0x92d564], sky: 0xa9dcf2, leaf: 0x4fa03c, leaf2: 0x74c24f, rock: 0x9a9a94 },
  special: { ground: [0x7ab8a0, 0x93cfae, 0xb4e0b4], sky: 0xc9c2f5, leaf: 0xff8fb8, leaf2: 0xffc1d8, rock: 0x9d8fc4 },
  kids: { ground: [0x8fd86a, 0xa6e57c, 0xc3f09a], sky: 0xbfeaff, leaf: 0xffb3d1, leaf2: 0xffd6e6, rock: 0xd8b8f0 },
};
const balls = (g: Geo, t: Theme, y: number, s: number) => g.ball(1.15 * s, 0.95 * s, 1.15 * s, t.leaf, 0, y, 0).ball(0.8 * s, 0.7 * s, 0.8 * s, t.leaf2, 0.6 * s, y + 0.35 * s, 0.3 * s).ball(0.75 * s, 0.65 * s, 0.75 * s, t.leaf, -0.6 * s, y + 0.25 * s, 0.1 * s).ball(0.65 * s, 0.6 * s, 0.65 * s, t.leaf2, 0, y + 0.8 * s, -0.1 * s);
const PROP: Record<PropKind, (g: Geo, t: Theme, v: number) => void> = {
  tree: (g, t) => { g.cyl(0.24, 0.38, 1.9, WD, 0, 0.9); balls(g, t, 2.4, 1.05); },
  pine: (g, t) => { g.cyl(0.22, 0.34, 1.6, WD, 0, 0.8); for (let i = 0; i < 3; i++) g.cone(1.35 - i * 0.32, 1.3, i % 2 ? t.leaf2 : t.leaf, 0, 1.9 + i * 0.75, 0, 0, i, 0, 7); },
  bigTree: (g, t) => {
    g.cyl(1.3, 2.1, 6, WD, 0, 3, 0, 0, 0, 0, 12); for (let i = 0; i < 6; i++) { const a = i * 1.05; g.cone(0.7, 3, 0x6b4526, Math.sin(a) * 1.8, 0.4, Math.cos(a) * 1.8, -Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, 6); }
    for (const [x, y, z, r] of [[0, 7, 0, 3.4], [2.5, 6.2, 1.2, 2.2], [-2.5, 6.4, 0.8, 2.4], [0.4, 6.2, 2.4, 2], [0, 9, 0, 2.4]]) g.ball(r, r * 0.75, r, y > 7 ? t.leaf2 : t.leaf, x, y, z);
    for (let i = 0; i < 12; i++) g.ball(0.28, 0.28, 0.28, 0xf0452f, Math.sin(i * 2.4) * 3.1, 5.6 + (i % 5) * 0.6, 0.8 + Math.cos(i * 2.4) * 2.3);
  },
  rock: (g, t, v) => { g.rock(0.95, t.rock, 0, 0.5, 0, 0.9).rock(0.55, shade(t.rock, 0.12), 0.7, 0.3, 0.35).rock(0.4, shade(t.rock, -0.15), -0.65, 0.25, 0.3 * v); },
  fossil: g => { g.ball(1.2, 0.2, 1, 0xcbb38a, 0, 0.02, 0).cyl(0.13, 0.15, 1.9, 0xfff0d2, 0, 0.45, 0, 0, 0, 1.57); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(0.13, 0.8, 0.13, 0xfff0d2, -0.7 + i * 0.38, 0.55, s * 0.36, s * 0.5); g.box(0.6, 0.5, 0.5, 0xfff3d6, 1.05, 0.55, 0).ball(0.12, 0.12, 0.06, 0x2b1d14, 1.12, 0.6, 0.25); },
  flower: (g, t, v) => { const cs = v ? [0xff7fb5, 0xffd93a, 0xffffff] : [0xffb03a, 0xff6f6f, 0xc58fff]; for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.sin(a) * 0.35, z = Math.cos(a) * 0.35, h = 0.35 + (i % 2) * 0.12; g.cyl(0.03, 0.03, h, 0x55a33c, x, h / 2, z, 0, 0, 0, 4); for (let k = 0; k < 4; k++) { const b = k / 4 * TAU; g.add(new THREE.SphereGeometry(1, 5, 4), cs[i % 3], x + Math.sin(b) * 0.1, h, z + Math.cos(b) * 0.1, 0, 0, 0, 0.1, 0.05, 0.1); } } g.ball(0.3, 0.06, 0.3, t.leaf, 0, 0.04, 0); },
  grass: (g, t) => { for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.12; g.cone(0.1, 0.4 + (i % 3) * 0.14, i % 2 ? shade(t.ground[0], -0.12) : t.ground[2], Math.sin(a) * r, 0.2, Math.cos(a) * r, Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4, 4); } },
  mushroom: (g, _, v) => { for (const [x, z, s] of [[0, 0, 0.6], [0.35, 0.2, 0.4]]) g.cyl(0.12 * s, 0.16 * s, 0.6 * s, 0xfff1dc, x, 0.3 * s, z).ball(0.45 * s, 0.3 * s, 0.45 * s, v ? 0x9c7bd6 : 0xc98a5a, x, 0.6 * s, z); },
  block: (g, _, v) => { const c = v ? [0xff6f6f, 0xffd24a, 0x5fb8ff] : [0x6fd08a, 0xff9f4a, 0xb48cff]; g.box(1.5, 1.5, 1.5, c[0], 0, 0.75, 0, 0, 0.3, 0, 0.1).box(1.1, 1.1, 1.1, c[1], 0.1, 2, 0, 0, 0.9, 0, 0.1).cone(0.7, 0.9, c[2], 0.1, 3, 0); },
  rainbow: g => [0xff6b6b, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0xb197fc].forEach((c, i) => g.add(new THREE.TorusGeometry(7 - i * 0.5, 0.27, 6, 32, Math.PI), c)),
  lolly: (g, _, v) => { const c = v ? 0xff7fb5 : 0x6fd0ff; g.cyl(0.14, 0.14, 2.6, 0xffffff, 0, 1.3).cyl(1, 1, 0.45, c, 0, 3, 0, Math.PI / 2, 0, 0, 20).cyl(0.7, 0.7, 0.5, 0xffffff, 0, 3, 0, Math.PI / 2, 0, 0, 20).cyl(0.42, 0.42, 0.55, c, 0, 3, 0, Math.PI / 2, 0, 0, 20); },
};
/** 바닥 셰이더에 안전구역 원 · 다음 구역 점선 · 붉은 위험지역을 그린다 */
const uZone = { r: { value: 66 }, n: { value: 50 }, t: { value: 0 } };
function zoned<T extends THREE.Material>(m: T, rings = true): T {
  m.customProgramCacheKey = () => 'zone' + rings;
  m.onBeforeCompile = sh => {
    sh.uniforms.uR = uZone.r; sh.uniforms.uN = uZone.n; sh.uniforms.uT = uZone.t;
    sh.vertexShader = 'varying vec2 vZ;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 zw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n zw=instanceMatrix*zw;\n#endif\n vZ=(modelMatrix*zw).xz;');
    sh.fragmentShader = 'varying vec2 vZ; uniform float uR,uN,uT;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float zd=length(vZ); float o=smoothstep(uR-.2,uR+.2,zd);
      gl_FragColor.rgb=mix(gl_FragColor.rgb, gl_FragColor.rgb*vec3(.75,.22,.2)+vec3(.22,.01,.02), o*.8);
      ${rings ? `float ar=fract((vZ.x+vZ.y)*.16-uT*.4); gl_FragColor.rgb+=vec3(.12,.0,.0)*o*step(.5,ar);
      float dash=step(.45,fract(atan(vZ.x,vZ.y)*max(4.,floor(uN*.5))/3.14159));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),(1.-smoothstep(.16,.3,abs(zd-uN)))*dash*step(uN,uR-.5)*.85);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.1,.85,1.),1.-smoothstep(.22,.4,abs(zd-uR)));` : ''}`);
  };
  return m;
}
function wallTex() { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); }

export class MapView {
  sun = new THREE.DirectionalLight(0xfff1d6, 2.1); private wall: THREE.Mesh; private wallMat: THREE.MeshBasicMaterial; private t = 0;
  private flies: { g: THREE.Group; a: THREE.Mesh; b: THREE.Mesh; x: number; z: number; ph: number }[] = []; private own: { dispose(): void }[] = [];
  constructor(private scene: THREE.Scene, private map: MapLayout) {
    const th = THEME[map.id], low = save.set.quality === 'low';
    scene.background = new THREE.Color(th.sky); scene.fog = new THREE.Fog(th.sky, 55, 130);
    const sun = this.sun; sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.05;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.5), sun, sun.target);
    this.ground(th); this.water(); this.props(th);
    this.wallMat = new THREE.MeshBasicMaterial({ map: wallTex(), color: 0x35d6ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, fog: false });
    this.wall = new THREE.Mesh(this.keep(new THREE.CylinderGeometry(1, 1, 5, 96, 1, true)), this.wallMat); this.wall.position.y = 2.4; scene.add(this.wall);
    const wing = this.keep(new THREE.CircleGeometry(0.18, 8)); wing.translate(0.17, 0, 0);
    for (let i = 0; i < (low ? 0 : 16); i++) { const m = new THREE.MeshBasicMaterial({ color: pick([0xffd93a, 0xff8fc0, 0x7fd0ff, 0xffffff]), side: THREE.DoubleSide }), g = new THREE.Group(), a = new THREE.Mesh(wing, m), b = new THREE.Mesh(wing, m); g.add(a, b); scene.add(g); this.flies.push({ g, a, b, x: rand(-40, 40), z: rand(-40, 40), ph: rand(0, TAU) }); }
  }
  private keep<T extends { dispose(): void }>(x: T) { this.own.push(x); return x; }
  private ground(th: Theme) {
    const size = 240, seg = 110, geo = new THREE.PlaneGeometry(size, size, seg, seg).toNonIndexed(); geo.rotateX(-Math.PI / 2); this.keep(geo);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), cs = th.ground.map(c => new THREE.Color(c));
    const noise = (x: number, z: number) => Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) + Math.sin(x * 0.31 + z * 0.23) * 0.5 + Math.sin(x * 1.7) * Math.cos(z * 1.9) * 0.18;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, r > CFG.mapR + 3 ? Math.min(1, (r - CFG.mapR - 3) / 22) * (z > 0 ? 2 : 7) * (1 + noise(x * 2, z * 2) * 0.4) : this.map.height(x, z)); }
    for (let i = 0; i < p.count; i += 3) { const v = noise((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3), c = cs[v > 0.75 ? 2 : v < -0.65 ? 0 : 1]; for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, this.keep(zoned(toon()))); m.receiveShadow = true; this.scene.add(m);
  }
  private water() {
    for (const [pad, y, c] of [[0.8, 0.04, 0xe0cd96], [0, 0.07, 0x4ab8ec]]) {
      const g = new Geo(); for (const w of this.map.waters) g.add(new THREE.CircleGeometry(w.r + pad, 28), c, w.x, y, w.z, -Math.PI / 2);
      const m = new THREE.Mesh(this.keep(g.build()), this.keep(zoned(new THREE.MeshBasicMaterial({ vertexColors: true })))); m.renderOrder = pad ? 1 : 2; this.scene.add(m);
    }
  }
  /** 같은 모양끼리 묶어 한 번에 그린다 */
  private props(th: Theme) {
    const mat = this.keep(zoned(toon(), false)), o = new THREE.Object3D(), groups = new Map<string, { kind: PropKind; v: number; at: { x: number; z: number; s: number; ry: number; y: number }[] }>();
    const add = (kind: PropKind, v: number, x: number, z: number, s: number, ry: number, y = this.map.height(x, z)) => { const k = kind + v; let g = groups.get(k); if (!g) groups.set(k, g = { kind, v, at: [] }); g.at.push({ x, z, s, ry, y }); };
    this.map.props.forEach((p, i) => add(p.kind, i % 2, p.x, p.z, p.s, p.ry));
    for (let i = 0; i < 84; i++) { const a = i / 84 * TAU, r = CFG.mapR + rand(1.5, 3); add('rock', 0, Math.sin(a) * r, Math.cos(a) * r, rand(1.3, 2.4), rand(0, 6), 0); }
    for (let i = 0; i < 70; i++) { const a = rand(0, TAU), r = CFG.mapR + rand(6, 16); if (Math.cos(a) < 0.75) add(this.map.id === 'basic' ? pick(['tree', 'pine'] as const) : pick(['tree', 'lolly'] as const), 0, Math.sin(a) * r, Math.cos(a) * r, rand(1.2, 2), rand(0, 6), 0.8); }
    for (const { kind, v, at } of groups.values()) {
      const b = new Geo(); PROP[kind](b, th, v); const small = kind === 'grass' || kind === 'flower' || kind === 'mushroom', m = new THREE.InstancedMesh(this.keep(b.build()), mat, at.length);
      at.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.y = kind === 'lolly' ? Math.sin(p.x) * 0.5 : p.ry; o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.castShadow = !small; m.frustumCulled = false; this.scene.add(m);
    }
  }
  update(dt: number, zone: SafeZone, cx: number, cz: number, zoom: number) {
    this.t += dt; uZone.r.value = zone.r; uZone.n.value = zone.nextR; uZone.t.value = this.t;
    this.wall.scale.set(Math.max(0.01, zone.r), 1, Math.max(0.01, zone.r)); this.wallMat.opacity = 0.32 + Math.sin(this.t * 3) * 0.08; this.wallMat.color.setHex(zone.shrinking ? 0xff5a5a : 0x35d6ff);
    const s = 25 * zoom, c = this.sun.shadow.camera; if (Math.abs(c.right - s) > 1.5) { c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 110; c.updateProjectionMatrix(); }
    this.sun.position.set(cx + 16, 40, cz + 10); this.sun.target.position.set(cx, 0, cz - 2);
    for (const f of this.flies) { const t = this.t + f.ph; f.g.position.set(f.x + Math.sin(t * 0.6) * 4, 1.5 + Math.sin(t * 2.3) * 0.5, f.z + Math.cos(t * 0.47) * 4); f.g.rotation.set(-1.1, t * 0.6, 0); const w = Math.sin(t * 16) * 1.1; f.a.rotation.y = w; f.b.rotation.y = Math.PI - w; }
  }
  dispose() { for (const x of this.own) x.dispose(); this.wallMat.map?.dispose(); this.wallMat.dispose(); this.sun.shadow.map?.dispose(); }
}
/** 메뉴 무대에서 쓰는 장식 하나 */
export function propMesh(kind: PropKind, v: number) { const b = new Geo(); PROP[kind](b, THEME.basic, v); const m = new THREE.Mesh(b.build(), sharedMat); m.castShadow = true; return m; }
