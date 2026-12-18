import * as THREE from 'three';
import { Geo, mesh, toon, toonGradient, glowMat, shade } from '../core/Geo.js';
import { seeded, smooth, lerp, rand, clamp } from '../core/util.js';

/**
 * 배경과 살아 있는 연출:
 *  - 하늘(시간이 갈수록 노을), 서로 다른 속도로 움직이는 먼 산·화산·구름 (패럴랙스)
 *  - 깊이감 있는 정글 나무(잎이 흔들린다), 앞쪽 풀숲, 꽃
 *  - 폭포와 강물(물결 셰이더), 동굴(종유석·횃불·반딧불), 보스 지역
 *  - 새 떼, 나비, 물고기, 떨어지는 잎
 */
const U = { time: { value: 0 } };
/** 잎이 바람에 흔들리는 재질 (정점 셰이더에서 높이에 비례해 흔든다) */
function swayMat() {
  const m = toon();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = max(0.0, position.y - 2.0) * 0.022;
      transformed.x += sin(uTime * 1.5 + position.x * 0.35 + position.z * 0.25) * sw;
      transformed.z += cos(uTime * 1.2 + position.x * 0.3) * sw * 0.6;`);
  };
  return m;
}

/** 스테이지 배경 설정 (스테이지 데이터의 env). 빠진 값은 정글(스테이지 1) 값을 쓴다 */
export function envOf(d) {
  const e = d.env ?? {}, w = d.water?.[0], c = d.ceiling;
  return {
    sky: [0x4fa8e8, 0xd9f2d4], dusk: [0xf28f6b, 0xffd29a], sun: [0xfff0d0, 0xffb27a], light: 1,
    mountains: 0x7fa6c7, hills: 0x5d9a5a, volcano: 70, cloud: 0xffffff,
    trees: { jungle: 0.45, palm: 0.3, giant: 0.25 }, leaf: 0x3f8f3a, trunk: 0x6e4a2a, fern: 0x5aa83f, flowers: true, front: 0.55,
    river: w ? { x0: w.x0 - 2, x1: w.x1 + 2, fall: (w.x0 + w.x1) / 2 + 1, deep: 0x1f7fae, light: 0x7fd6f0, bed: 0x3a6f7a, fish: true } : null,
    cave: c ? { x0: c.x0 - 2, x1: c.x1 } : null,
    dead: [], rocks: [[90, 160]], boss: d.boss ? { x0: d.boss.range[0] - 2, bones: [d.boss.range[0] + 5, d.boss.range[0] + 19, d.boss.range[0] + 33] } : null,
    nests: [[219, -3.4, 1], [238, -4, 0.8]], butterflies: true, birds: true, leavesFall: true, snow: false, embers: false,
    ...e,
    river: w ? { x0: w.x0 - 2, x1: w.x1 + 2, fall: (w.x0 + w.x1) / 2 + 1, deep: 0x1f7fae, light: 0x7fd6f0, bed: 0x3a6f7a, fish: true, ...(e.river ?? {}) } : null,
  };
}

export class Environment {
  constructor(game, world) { this.game = game; this.world = world; this.t = 0; this.layers = []; this.birds = []; this.butterflies = []; this.fish = []; this.torches = []; this.dark = 0; }

  build() {
    const s = this.game.scene, r = seeded(20261210 + (this.world.data.seed ?? 0)), E = this.E = envOf(this.world.data);
    this.sky(); this.parallax(r);
    const sway = swayMat(), solid = new Geo(), leaves = new Geo(), front = new Geo();
    const cv = E.cave, rv = E.river, [B0, B1] = this.world.data.bounds;
    const inCave = (x) => cv && x > cv.x0 - 2 && x < cv.x1 + 2, inRiver = (x) => (this.world.data.water ?? []).some((w) => x > w.x0 - 2 && x < w.x1 + 2);
    const T = E.trees, tk = Object.keys(T), tw = tk.reduce((a, k) => a + T[k], 0);
    const pickTree = (k) => { let acc = 0; for (const n of tk) { acc += T[n] / tw; if (k < acc) return n; } return tk[tk.length - 1]; };
    // ── 나무: 뒤쪽 여러 줄 (깊이감)
    for (let x = B0 - 8; x < B1 + 6; x += 2.2 + r() * 2.6) {
      if (inCave(x)) continue;
      const dead = E.dead.some(([a, b]) => x > a && x < b);
      for (let row = 0; row < 3; row++) {
        const z = -5 - row * 7 - r() * 5, k = r();
        if (dead && k < 0.6) { if (row === 0 && r() < 0.5) this.deadTree(solid, x, z, r); continue; }
        const kind = pickTree(r());
        if (k > 0.85) continue;
        if (kind === 'jungle') this.jungleTree(solid, leaves, x + r() * 2, z, 0.8 + r() * 0.9 + row * 0.25, r);
        else if (kind === 'palm') this.palm(solid, leaves, x + r() * 2, z, 0.9 + r() * 0.6 + row * 0.2, r);
        else if (kind === 'giant') { if (row > 0 && r() < 0.5) this.giantTree(solid, leaves, x, z - 4, r); }
        else if (kind === 'pine') this.pine(solid, leaves, x + r() * 2, z, 0.8 + r() * 0.8 + row * 0.25, r);
        else if (kind === 'dead') this.deadTree(solid, x + r() * 2, z, r);
        else if (kind === 'spire') { if (row > 0) this.spire(solid, x + r() * 2, z - 6, 0.6 + r() * 0.8 + row * 0.25, r); else if (r() < 0.5) this.deadTree(solid, x + r() * 2, z, r); }
      }
      // 뒤쪽 덤불·고사리 (길 바로 뒤)
      if (!inRiver(x) && E.fern) {
        const y = this.world.groundBelow(x, 30, false); if (y > -50) for (let i = 0; i < 2; i++) this.fern(leaves, x + r() * 2, y, -3.2 - r() * 1.2, 0.7 + r() * 0.6, r);
      }
      // 앞쪽 풀숲 (화면을 많이 가리지 않게 낮게)
      if (r() < E.front && !inRiver(x) && !inCave(x)) {
        const y = this.world.groundBelow(x, 30, false);
        if (y > -50) { if (!E.flowers || r() < 0.6) { if (E.fern) this.fern(front, x, y - 0.3, 3.2 + r() * 1.2, 0.55 + r() * 0.3, r); else solid.rock(0.3 + r() * 0.4, shade(E.rockColor ?? 0x8a8580, (r() - 0.5) * 0.2), x, y, 3 + r(), 0.8); } else this.flowers(front, x, y, 2.7 + r() * 0.6, r); }
      }
    }
    // ── 바위 무더기
    for (const [a, b] of E.rocks) for (let x = a; x < b; x += 4 + r() * 5) solid.rock(1 + r() * 1.6, shade(E.rockColor ?? 0x8a8580, (r() - 0.5) * 0.2), x, 0.3, -6 - r() * 6, 0.8);
    // ── 강과 폭포
    this.fallFoot = null;
    (this.world.data.water ?? []).forEach((w, i) => this.river(w.x0 - 2, w.x1 + 2, r, solid, leaves, i === 0 ? rv.fall : null));
    // ── 동굴
    if (cv) this.cave(cv.x0, cv.x1, r, solid);
    // ── 보스 지역: 뼈와 바위 기둥
    if (E.boss) { for (let i = 0; i < 6; i++) { const x = E.boss.x0 + 4 + i * 8 + r() * 3; solid.rock(1.5 + r(), E.bossRock ?? 0xa88f6a, x, 1, -9 - r() * 6, 1.6); } for (const x of E.boss.bones) this.bones(solid, x, -3.5); }
    // ── 공룡 둥지 (서식지)
    for (const [x, z, k] of E.nests) this.nest(solid, x, z, k);

    const ms = mesh(solid); ms.receiveShadow = true; s.add(ms);
    const ml = new THREE.Mesh(leaves.build(), sway); ml.castShadow = true; ml.receiveShadow = true; s.add(ml);
    const mf = new THREE.Mesh(front.build(), sway); s.add(mf);
    this.living(r);
  }

  sky() {
    const geo = new THREE.SphereGeometry(300, 24, 12);
    this.skyU = { top: { value: new THREE.Color(this.E.sky[0]) }, bottom: { value: new THREE.Color(this.E.sky[1]) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = smoothstep(-0.1, 0.6, vP.y); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }',
    });
    this.skyM = new THREE.Mesh(geo, mat); this.skyM.renderOrder = -10; this.game.scene.add(this.skyM);
  }
  /** 먼 배경: 카메라를 따라 느리게 움직여 패럴랙스를 만든다 (k: 1 이면 화면에 고정, 0 이면 월드에 고정) */
  parallax(r) {
    const mk = (k, z) => { const g = new THREE.Group(); g.userData.k = k; g.position.z = z; this.game.scene.add(g); this.layers.push(g); return g; };
    // 가장 먼 산맥
    const far = new Geo();
    for (let x = -260; x < 260; x += 18 + r() * 14) far.cone(22 + r() * 18, 30 + r() * 30, shade(this.E.mountains, (r() - 0.5) * 0.15), x, 8, r() * -20, 0, r(), 0, 6);
    const lf = mk(0.85, -170); lf.add(mesh(far, toon({ fog: true }), false));
    // 화산 + 연기
    const vol = new Geo(); vol.cyl(9, 34, 44, 0x6d5a55, 0, 16, 0, 0, 0, 0, 10).cyl(7, 9, 4, 0x4a3b38, 0, 39, 0, 0, 0, 0, 10).cyl(4.5, 6.5, 2, 0xff7b25, 0, 41, 0, 0, 0, 0, 10);
    const lv = mk(0.8, -150); const vm = mesh(vol, toon({ fog: true }), false); vm.position.x = this.E.volcano ?? 70; vm.visible = this.E.volcano !== null; lv.add(vm); this.volcano = { g: lv, x: this.E.volcano ?? 70, y: 43, on: this.E.volcano !== null };
    this.smoke = [];
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 0), new THREE.MeshLambertMaterial({ color: 0x8b8682, transparent: true, opacity: 0.6, fog: true })); lv.add(m); this.smoke.push({ m, t: i / 10 }); }
    // 중간 언덕
    const mid = new Geo();
    for (let x = -200; x < 200; x += 12 + r() * 10) mid.ball(14 + r() * 10, 8 + r() * 8, 8, shade(this.E.hills, (r() - 0.5) * 0.2), x, -2, r() * -10);
    const lm = mk(0.55, -90); lm.add(mesh(mid, toon({ fog: true }), false));
    // 구름
    this.clouds = mk(0.9, -120);
    for (let i = 0; i < 9; i++) {
      const c = new Geo(), n = 3 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) c.ball(5 + r() * 4, 3 + r() * 2, 3, this.E.cloud, k * 5 - n * 2.5, r() * 2, 0);
      const m = mesh(c, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x666666, fog: false }), false);
      m.position.set(-180 + i * 45 + r() * 20, 30 + r() * 25, 0); this.clouds.add(m);
    }
  }

  /** 바늘잎나무 (설원은 눈 모자를 쓴다) */
  pine(g, l, x, z, s, r) {
    const y = Math.max(0, this.world.groundBelow(x, 30, false)), h = 6 * s, c = shade(this.E.leaf, (r() - 0.5) * 0.2);
    g.cyl(0.18 * s, 0.3 * s, h * 0.5, shade(this.E.trunk, (r() - 0.5) * 0.2), x, y + h * 0.25, z, 0, 0, 0, 6);
    for (let i = 0; i < 4; i++) { const k = i / 4; l.cone((1.8 - k * 1.2) * s, 1.8 * s, c, x, y + h * 0.3 + k * h * 0.55, z, 0, 0, 0, 7); if (this.E.snow) l.cone((1.2 - k * 0.8) * s, 0.7 * s, 0xf4fbff, x, y + h * 0.3 + k * h * 0.55 + 0.8 * s, z, 0, 0, 0, 7); }
  }
  /** 뾰족한 바위 기둥 (구름 산맥·바닷가 절벽) */
  spire(g, x, z, s, r) {
    const y = Math.max(-2, this.world.groundBelow(x, 30, false)), h = (6 + r() * 6) * s, c = shade(this.E.rockColor ?? 0x9a8f85, (r() - 0.5) * 0.2);
    g.cyl(0.6 * s, 1.8 * s, h, c, x, y + h / 2, z, 0, r(), (r() - 0.5) * 0.1, 7);
    if (this.E.leaf) for (let i = 0; i < 3; i++) g.ball(1.1 * s, 0.5 * s, 1.1 * s, shade(this.E.leaf, (r() - 0.5) * 0.2), x + (r() - 0.5) * s, y + h + 0.2, z);
  }
  jungleTree(g, l, x, z, s, r) {
    const y = Math.max(0, this.world.groundBelow(x, 30, false)), h = 5 * s;
    g.cyl(0.25 * s, 0.4 * s, h, shade(this.E.trunk, (r() - 0.5) * 0.2), x, y + h / 2, z, 0, 0, (r() - 0.5) * 0.1, 7);
    for (let i = 0; i < 3; i++) g.cyl(0.08 * s, 0.25 * s, 1.2 * s, 0x5e3b1c, x + (i - 1) * 0.4 * s, y + 0.3, z + 0.2, 0, 0, (i - 1) * 0.8, 5);
    const c = shade(this.E.leaf, (r() - 0.5) * 0.3);
    for (let i = 0; i < 6; i++) l.ball((1.1 + r() * 0.8) * s, (0.8 + r() * 0.4) * s, (1.1 + r() * 0.6) * s, shade(c, (r() - 0.5) * 0.2), x + (r() - 0.5) * 2.4 * s, y + h + (r() - 0.2) * 1.4 * s, z + (r() - 0.5) * 1.5 * s);
    if (r() < 0.4) for (let i = 0; i < 4; i++) l.cyl(0.03, 0.03, 2 + r() * 2, 0x3f7a28, x + (r() - 0.5) * 2 * s, y + h - 1.5, z + 1, 0, 0, 0, 4);
  }
  palm(g, l, x, z, s, r) {
    const y = Math.max(0, this.world.groundBelow(x, 30, false)), h = 6 * s, lean = (r() - 0.5) * 0.4;
    for (let i = 0; i < 6; i++) { const k = i / 6; g.cyl(0.2 * s, 0.24 * s, h / 6 + 0.05, i % 2 ? 0x8a6a40 : 0x7a5a34, x + Math.sin(lean) * h * k * k, y + h * k + h / 12, z, 0, 0, -lean * k * 2, 7); }
    const tx = x + Math.sin(lean) * h, ty = y + h;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; l.box(2.6 * s, 0.06, 0.55 * s, shade(0x4caf50, (r() - 0.5) * 0.3), tx + Math.cos(a) * 1.2 * s, ty - 0.35 * s, z + Math.sin(a) * 1.2 * s, 0, -a, -0.45, 0.4); }
    for (let i = 0; i < 3; i++) g.ball(0.18 * s, 0.2 * s, 0.18 * s, 0x6b4a2a, tx + (i - 1) * 0.2, ty - 0.3, z + 0.25);
  }
  giantTree(g, l, x, z, r) {
    const y = Math.max(0, this.world.groundBelow(x, 30, false)), h = 16;
    g.cyl(1.2, 2, h, 0x5e3f24, x, y + h / 2, z, 0, 0, 0, 9);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.box(0.5, 2.4, 2.4, 0x5e3f24, x + Math.cos(a) * 1.6, y + 1, z + Math.sin(a) * 1.6, 0, -a, 0, 0.3); }
    for (let i = 0; i < 9; i++) l.ball(3 + r() * 2, 2 + r(), 3 + r() * 2, shade(0x2f7d32, (r() - 0.5) * 0.25), x + (r() - 0.5) * 8, y + h + (r() - 0.3) * 3, z + (r() - 0.5) * 5);
  }
  deadTree(g, x, z, r) {
    const y = Math.max(0, this.world.groundBelow(x, 30, false));
    g.cyl(0.2, 0.35, 4, 0x7d6650, x, y + 2, z, 0, 0, 0.1, 6).cyl(0.08, 0.15, 2, 0x7d6650, x + 0.6, y + 3.4, z, 0, 0, -0.9, 5).cyl(0.06, 0.12, 1.6, 0x7d6650, x - 0.5, y + 3, z, 0, 0, 0.8, 5);
  }
  fern(l, x, y, z, s, r) {
    const c = shade(this.E.fern, (r() - 0.5) * 0.3);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + r(); l.box(1.1 * s, 0.05, 0.3 * s, c, x + Math.cos(a) * 0.45 * s, y + 0.35 * s, z + Math.sin(a) * 0.45 * s, 0, -a, 0.5, 0.4); }
    l.ball(0.3 * s, 0.25 * s, 0.3 * s, shade(c, -0.15), x, y + 0.15, z);
  }
  flowers(l, x, y, z, r) {
    const cs = [0xff6b9d, 0xffd166, 0xf8f9fa, 0xc77dff, 0xff9f1c];
    for (let i = 0; i < 3; i++) {
      const fx = x + (r() - 0.5) * 1.2, fz = z + (r() - 0.5) * 0.5, h = 0.3 + r() * 0.3, c = cs[Math.floor(r() * cs.length)];
      l.cyl(0.02, 0.02, h, 0x4f8f3a, fx, y + h / 2, fz, 0, 0, 0, 4);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; l.ball(0.07, 0.03, 0.07, c, fx + Math.cos(a) * 0.08, y + h, fz + Math.sin(a) * 0.08); }
      l.ball(0.05, 0.04, 0.05, 0xffe066, fx, y + h + 0.02, fz);
    }
  }
  bones(g, x, z) {
    g.cyl(0.12, 0.12, 4, 0xefe6d0, x, 0.3, z, 0, 0, Math.PI / 2, 6);
    for (let i = 0; i < 5; i++) g.torus(0.9 - i * 0.08, 0.08, 0xefe6d0, x - 1.5 + i * 0.75, 0.75, z, 0, Math.PI / 2, 0, Math.PI);
    g.ball(0.5, 0.4, 0.6, 0xefe6d0, x + 2.3, 0.4, z).ball(0.12, 0.12, 0.12, 0x3a2a20, x + 2.4, 0.5, z + 0.4);
  }
  nest(g, x, z, s = 1) {
    g.torus(1.0 * s, 0.35 * s, 0x9c7a48, x, 0.3, z, Math.PI / 2, 0, 0);
    for (let i = 0; i < 3; i++) g.ball(0.28 * s, 0.38 * s, 0.28 * s, i === 1 ? 0xbfe0c8 : 0xf3ead2, x - 0.35 * s + i * 0.35 * s, 0.45, z + (i % 2) * 0.2);
  }

  river(x0, x1, r, solid, leaves, fallX) {
    const s = this.game.scene, w = x1 - x0 + 4;
    // 강물: 물결치는 셰이더
    const geo = new THREE.PlaneGeometry(w, 16, Math.ceil(w), 16); geo.rotateX(-Math.PI / 2);
    const RV = this.E.river;
    this.waterU = { time: U.time, deep: { value: new THREE.Color(RV.deep) }, light: { value: new THREE.Color(RV.light) } };
    const wm = new THREE.ShaderMaterial({
      uniforms: this.waterU, transparent: true, fog: false,
      vertexShader: `uniform float time; varying vec2 vU; varying float vH;
        void main(){ vec3 p = position; float h = sin(p.x * 0.9 + time * 2.0) * 0.08 + sin(p.z * 1.3 - time * 1.6 + p.x * 0.3) * 0.06; p.y += h; vH = h; vU = vec2(p.x, p.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float time; uniform vec3 deep; uniform vec3 light; varying vec2 vU; varying float vH;
        void main(){ float f = smoothstep(0.02, 0.12, vH); float foam = step(0.93, sin(vU.x * 2.3 + vU.y * 1.7 + time * 3.0) * 0.5 + 0.5) * 0.5;
        vec3 c = mix(deep, light, f * 0.8 + 0.2 + foam); gl_FragColor = vec4(c, 0.88); }`,
    });
    const water = new THREE.Mesh(geo, wm); water.position.set((x0 + x1) / 2, -1.15, -2); s.add(water);
    // 강둑 아래 진흙 + 강바닥
    solid.box(w, 0.6, 16, RV.bed, (x0 + x1) / 2, -2.6, -2, 0, 0, 0, 0.05);
    for (let i = 0; i < 8; i++) solid.rock(0.5 + r() * 0.9, 0x6f7a78, x0 + 3 + r() * (w - 6), -1.2, -1 - r() * 6, 0.6);
    // 폭포: 뒤쪽 절벽에서 쏟아진다 (없는 스테이지도 있다)
    if (fallX == null) return;
    const fx = fallX, fz = -11;
    for (let i = 0; i < 12; i++) solid.rock(2.5 + r() * 2, shade(0x7c766e, (r() - 0.5) * 0.2), fx - 9 + (i % 6) * 3.6 + (i > 5 ? 8 : 0) * (r() - 0.5), 2 + (i % 4) * 3.5, fz - 2 - r() * 2, 1.1);
    solid.box(30, 18, 6, 0x6f6a63, fx, 7, fz - 4.5, 0, 0, 0, 0.1);
    for (let i = 0; i < 10; i++) leaves.ball(2 + r(), 1.2, 2, shade(0x3f8f3a, (r() - 0.5) * 0.3), fx - 14 + i * 3, 16.2 + r(), fz - 3);
    this.fallU = { time: U.time };
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(5, 15.5, 1, 1), new THREE.ShaderMaterial({
      uniforms: this.fallU, transparent: true, fog: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float time; varying vec2 vU;
        void main(){ float s = sin(vU.x * 40.0 + sin(vU.x * 7.0) * 3.0) * 0.5 + 0.5; float st = fract(vU.y * 3.0 + time * 1.8 + s * 0.4);
        vec3 c = mix(vec3(0.45, 0.78, 0.95), vec3(0.95, 0.99, 1.0), smoothstep(0.55, 1.0, st) * 0.8 + s * 0.15);
        float edge = smoothstep(0.0, 0.12, vU.x) * smoothstep(1.0, 0.88, vU.x); gl_FragColor = vec4(c, 0.92 * edge); }`,
    }));
    fall.position.set(fx, 6.6, fz + 0.3); s.add(fall);
    this.fallFoot = { x: fx, y: -1, z: fz + 1 };
  }

  cave(x0, x1, r, solid) {
    // 뒷벽, 천장, 종유석, 수정, 횃불
    solid.box(x1 - x0 + 4, 14, 2, 0x3b302c, (x0 + x1) / 2, 3, -5, 0, 0, 0, 0.05);
    solid.box(x1 - x0 + 2, 4, 5, 0x2f2624, (x0 + x1) / 2, 8.6, -3.2, 0, 0, 0, 0.05);
    for (let x = x0; x < x1; x += 0.9 + r() * 1.4) {
      solid.cone(0.25 + r() * 0.3, 0.8 + r() * 1.6, shade(0x5d524c, (r() - 0.5) * 0.3), x, 6.2, -1.5 - r() * 2.5, Math.PI, 0, 0, 5);
      if (r() < 0.35) solid.rock(0.4 + r() * 0.7, 0x4a3f3a, x, 0.2 + r() * 4, -4 + r() * 0.5, 1.2);
    }
    // 입구 아치
    for (const ax of [x0 - 1, x1 + 1]) for (let i = 0; i < 6; i++) solid.rock(1.6 + r() * 0.6, 0x5d524c, ax + (r() - 0.5), i * 1.4, -2 + (r() - 0.5) * 2, 1);
    const crystal = new Geo();
    for (let i = 0; i < 14; i++) { const x = x0 + 3 + r() * (x1 - x0 - 6), c = [0x64dfdf, 0xb388ff, 0x80ffdb][i % 3]; for (let k = 0; k < 3; k++) crystal.cone(0.15, 0.6 + r() * 0.6, c, x + (k - 1) * 0.18, 0.3, -3.8 + r() * 0.3, 0, 0, (k - 1) * 0.4, 5); }
    const cm = mesh(crystal, glowMat, false); this.game.scene.add(cm);
    for (let x = x0 + 4; x < x1 - 2; x += 9) {
      const y = Math.max(0, this.world.groundBelow(x, 6, false)) + 2.6;
      solid.cyl(0.06, 0.08, 0.9, 0x5e3b1c, x, y - 0.3, -3.6, 0.3, 0, 0).cyl(0.14, 0.1, 0.22, 0x3e2723, x, y + 0.15, -3.45);
      this.torches.push({ x, y: y + 0.35, z: -3.4 });
    }
    // 동굴 조명: 횃불 몇 개만 실제 조명을 켠다 (성능)
    this.torchLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff9a3c, 0, 9, 1.6); this.game.scene.add(l); return l; });
  }

  living(r) {
    const s = this.game.scene;
    // 새 떼
    const birdGeo = new Geo(); birdGeo.box(0.5, 0.06, 0.18, 0x2b2b2b, -0.25, 0, 0, 0, 0, 0.3).box(0.5, 0.06, 0.18, 0x2b2b2b, 0.25, 0, 0, 0, 0, -0.3).ball(0.1, 0.08, 0.16, 0x2b2b2b, 0, 0, 0);
    const bg = birdGeo.build();
    const [B0, B1] = this.world.data.bounds;
    if (this.E.birds) for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(bg, toon()); s.add(m); this.birds.push({ m, x: rand(B0, B1), y: rand(10, 18), z: rand(-35, -20), sp: rand(4, 7), ph: rand(0, 6), off: i % 4 }); }
    // 나비
    const bf = new Geo(); bf.box(0.16, 0.02, 0.12, 0xffffff, 0.09, 0, 0, 0, 0, 0, 0.5).box(0.16, 0.02, 0.12, 0xffffff, -0.09, 0, 0, 0, 0, 0, 0.5);
    const bfg = bf.build();
    if (this.E.butterflies) for (let i = 0; i < 16; i++) {
      const x = rand(B0, B1 * 0.7); if ((this.world.data.water ?? []).some((w) => x > w.x0 - 2 && x < w.x1 + 2)) continue;
      const m = new THREE.Mesh(bfg, new THREE.MeshBasicMaterial({ color: [0xffd166, 0xff8fab, 0x9bf6ff, 0xcaffbf][i % 4], side: THREE.DoubleSide }));
      s.add(m); this.butterflies.push({ m, x, y: rand(0.8, 2.5), z: rand(-2.5, 2.5), ph: rand(0, 6) });
    }
    // 강에서 뛰어오르는 물고기
    const fg = new Geo(); fg.ball(0.28, 0.14, 0.09, 0xff9f43, 0, 0, 0).cone(0.12, 0.18, 0xff7b25, -0.32, 0, 0, 0, 0, Math.PI / 2, 4).ball(0.03, 0.03, 0.03, 0x111111, 0.18, 0.04, 0.07);
    const fgeo = fg.build();
    if (this.E.river?.fish) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(fgeo, toon()); m.visible = false; s.add(m); this.fish.push({ m, t: rand(-4, 0), x: 0, z: 0 }); }
  }

  update(dt) {
    this.t += dt; U.time.value = this.t;
    const g = this.game, cam = g.sm.camera, cx = cam.position.x, px = g.player?.x ?? cx;
    for (const l of this.layers) l.position.x = cx * l.userData.k;
    this.skyM.position.set(cx, 0, 0);
    // 연기
    if (this.volcano.on) for (const sm of this.smoke) {
      sm.t += dt * 0.05; if (sm.t > 1) sm.t -= 1;
      const k = sm.t; sm.m.position.set(this.volcano.x + Math.sin(k * 5) * 3 + k * 14, this.volcano.y + k * 40, 0); sm.m.scale.setScalar(0.6 + k * 2.2); sm.m.material.opacity = 0.6 * (1 - k);
    }
    for (const c of this.clouds.children) { c.position.x += dt * 0.8; if (c.position.x > 220) c.position.x = -220; }

    // ── 분위기: 진행할수록 노을 / 동굴은 어둡게
    const E = this.E, [B0, B1] = this.world.data.bounds, len = B1 - B0;
    const prog = clamp((px - B0 - len * 0.39) / (len * 0.58), 0, 1);
    const cave = E.cave ? smooth((px - E.cave.x0 + 2) / 5) * (1 - smooth((px - E.cave.x1 + 2) / 5)) : 0;
    this.dark = cave;
    const sm = g.sm, top = new THREE.Color(E.sky[0]).lerp(new THREE.Color(E.dusk[0]), smooth(prog * 1.1 - 0.1)), bot = new THREE.Color(E.sky[1]).lerp(new THREE.Color(E.dusk[1]), prog);
    top.lerp(new THREE.Color(0x0d0a12), cave); bot.lerp(new THREE.Color(0x1b1418), cave);
    this.skyU.top.value.copy(top); this.skyU.bottom.value.copy(bot);
    sm.scene.fog.color.copy(bot); sm.scene.fog.near = lerp(40, 10, cave); sm.scene.fog.far = lerp(150, 40, cave);
    sm.hemi.intensity = lerp(1.25 * E.light, 0.18, cave); sm.sun.intensity = lerp(lerp(2.4, 1.9, prog) * E.light, 0.15, cave); sm.ambient.intensity = lerp(0.25, 0.12, cave);
    sm.sun.color.set(E.sun[0]).lerp(new THREE.Color(E.sun[1]), prog);
    // 날씨: 눈송이 / 화산 불티
    if (E.snow && cave < 0.5) g.fx.snow(cx + rand(-18, 18), rand(8, 12), rand(-4, 3), 1);
    if (E.fireflies && Math.random() < 0.3) g.fx.sparkle(cx + rand(-14, 14), rand(0.5, 5), rand(-3, 1), 0xd4ff6a, 1, 0.1);
    if (E.embers && Math.random() < 0.35) g.fx.sparkle(cx + rand(-16, 16), rand(0, 4), rand(-5, 1), [0xff7b25, 0xffb347, 0xff4d1a][Math.floor(rand(0, 3))], 1, 0.08);
    // 횃불: 플레이어 가까운 3개만 불을 켠다
    if (this.torches.length) {
      const near = [...this.torches].sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px)).slice(0, 3);
      this.torchLights.forEach((l, i) => { const t = near[i]; l.position.set(t.x, t.y + 0.3, t.z + 1.2); l.intensity = cave * (14 + Math.sin(this.t * 13 + i) * 3); });
      for (const t of near) if (Math.random() < 0.6) g.fx.fire(t.x, t.y, t.z, 1, 0.9);
      if (cave > 0.3 && Math.random() < 0.3) g.fx.sparkle(px + rand(-10, 10), rand(0.5, 5), rand(-3, 1), 0xd4ff6a, 1, 0.1); // 반딧불
    }
    // 새
    for (const b of this.birds) {
      b.x += b.sp * dt; if (b.x > cx + 60) { b.x = cx - 60 - rand(0, 30); b.y = rand(10, 18); }
      const f = Math.sin(this.t * 10 + b.ph);
      b.m.position.set(b.x + b.off * 1.2, b.y + Math.sin(this.t + b.ph) * 0.6 - b.off * 0.5, b.z); b.m.scale.set(1, 1 + f * 0.6, 1); b.m.rotation.z = f * 0.25;
    }
    for (const b of this.butterflies) {
      const t = this.t + b.ph; b.m.position.set(b.x + Math.sin(t * 0.7) * 1.5, b.y + Math.sin(t * 2.3) * 0.3, b.z + Math.cos(t * 0.5));
      b.m.scale.set(Math.abs(Math.sin(t * 14)) + 0.15, 1, 1); b.m.rotation.y = Math.sin(t * 0.7) * 1.5;
    }
    // 물고기
    for (const f of this.fish) {
      f.t += dt;
      if (f.t > 1.1) { if (Math.abs(px - (E.river.x0 + E.river.x1) / 2) < 40 && Math.random() < 0.01) { f.t = 0; f.x = rand(E.river.x0 + 4, E.river.x1 - 4); f.z = rand(-6, 1); g.fx.splash(f.x, -1.1, f.z, 6); } else { f.m.visible = false; continue; } }
      const y = -1.1 + Math.sin((f.t / 1.1) * Math.PI) * 2.2; f.m.visible = true; f.m.position.set(f.x + f.t * 1.6, y, f.z); f.m.rotation.z = Math.cos((f.t / 1.1) * Math.PI) * 1.1;
      if (f.t > 1.05 && f.t - dt <= 1.05) g.fx.splash(f.x + 1.7, -1.1, f.z, 5);
    }
    // 폭포 물보라, 떨어지는 잎
    if (this.fallFoot && Math.abs(px - this.fallFoot.x) < 35 && Math.random() < 0.8) g.fx.splash(this.fallFoot.x + rand(-2, 2), this.fallFoot.y, this.fallFoot.z, 1);
    if (E.leavesFall && cave < 0.2 && Math.random() < 0.08) g.fx.leaves(cx + rand(-14, 14), 9, rand(-2, 1));
  }
}
