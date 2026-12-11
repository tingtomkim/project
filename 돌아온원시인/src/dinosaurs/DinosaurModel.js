import * as THREE from 'three';
import { Geo, toon, shade } from '../core/Geo.js';
import { damp, kf, clamp } from '../core/util.js';

/**
 * 공룡 3D 모델 (외부 GLB 가 없을 때 쓰는 대체 모델).
 * THREE.Bone 계층(엉덩이→목→머리→턱, 꼬리 2마디, 다리 4개×무릎)에 몸 조각을 붙인다.
 * 종별 외형은 dinosaurs.json 의 look(색·장식)으로 정한다: 프릴·뿔·골판·갑옷·곤봉 …
 * 등에 탑승 지점(saddle), 머리 위에 별 지점(starPoint)이 있다.
 */
const bone = (name, x = 0, y = 0, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); return b; };
const hex = (s) => parseInt(String(s).replace('#', ''), 16);

export class DinosaurModel {
  constructor(sp, grade) {
    this.sp = sp; this.grade = grade;
    this.root = new THREE.Group(); this.root.name = 'dino:' + sp.id;
    // 맞았을 때 번쩍이도록 공룡마다 재질을 따로 쓴다
    this.mat = toon({ emissive: 0x000000 });
    this.B = {}; this.P = {}; this.t = Math.random() * 10;
    this.buildQuad();
  }
  part(parent, geo) { const m = new THREE.Mesh(geo.build(), this.mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }

  buildQuad() {
    const L = this.sp.look, f = new Set(L.features), g = this.grade;
    const tint = (c) => shade(hex(c), g.tint);
    const C = tint(L.body), BEL = tint(L.belly), ACC = g.gold ? 0xffd23f : tint(L.accent), HORN = g.gold ? 0xfff3b0 : 0xf3ead2;
    const B = this.B, add = (n, p, x, y, z) => { const b = bone(n, x, y, z); p.add(b); B[n] = b; return b; };
    const legH = 0.85;
    this.hipY = legH + 0.4;
    const hips = add('hips', this.root, 0, this.hipY, 0);
    const neck = add('neck', hips, 0, 0.12, 1.0), head = add('head', neck, 0, 0.08, 0.5), jaw = add('jaw', head, 0, -0.12, 0.12);
    const tail1 = add('tail1', hips, 0, 0.05, -1.05), tail2 = add('tail2', tail1, 0, -0.05, -0.85);
    const legs = [['FL', 0.48, 0.62], ['FR', -0.48, 0.62], ['BL', 0.5, -0.6], ['BR', -0.5, -0.6]];
    for (const [n, x, z] of legs) { const l = add('leg' + n, hips, x, -0.25, z); add('knee' + n, l, 0, -0.5, 0.02); }

    // 몸통
    const body = new Geo();
    body.ball(0.78, 0.68, 1.22, C, 0, 0, 0).ball(0.62, 0.45, 1.0, BEL, 0, -0.26, 0.05);
    // 등 무늬
    for (let i = 0; i < 6; i++) body.ball(0.16, 0.06, 0.12, shade(C, -0.18), (i % 2 ? 0.25 : -0.25), 0.6 - Math.abs(i - 2.5) * 0.04, -0.7 + i * 0.28);
    if (f.has('plates')) for (let i = 0; i < 7; i++) body.box(0.08, 0.5 - Math.abs(i - 3) * 0.08, 0.36, i % 2 ? ACC : shade(ACC, -0.15), (i % 2 ? 0.1 : -0.1), 0.78 - Math.abs(i - 3) * 0.05, -0.9 + i * 0.3, 0, 0, 0, 0.3);
    if (f.has('armor')) for (let i = 0; i < 12; i++) body.cone(0.1, 0.2, ACC, ((i % 3) - 1) * 0.42, 0.62 - Math.abs((i % 3) - 1) * 0.15, -0.8 + Math.floor(i / 3) * 0.5, 0, 0, ((i % 3) - 1) * -0.6, 5);
    if (g.crown) for (let i = 0; i < 5; i++) body.cone(0.07, 0.25, 0xffd23f, 0, 0.7, -0.6 + i * 0.3, 0, 0, 0, 5);
    this.part(hips, body);
    // 안장 (탑승 지점) – 처음엔 안 보이고 탔을 때만 보인다
    this.saddle = new THREE.Group(); this.saddle.position.set(0, 0.6, -0.08); hips.add(this.saddle);
    const sg = new Geo(); sg.box(0.9, 0.12, 0.7, 0x8d5a2b, 0, 0, 0, 0, 0, 0, 0.4).box(0.95, 0.06, 0.74, 0xe9c46a, 0, 0.05, 0, 0, 0, 0, 0.4).torus(0.62, 0.03, 0x5a3a20, 0, -0.35, 0, 0, Math.PI / 2, 0);
    this.saddleMesh = this.part(this.saddle, sg); this.saddleMesh.visible = false;

    // 목·머리
    const nk = new Geo(); nk.ball(0.42, 0.42, 0.55, C, 0, 0, -0.1).ball(0.32, 0.3, 0.4, BEL, 0, -0.15, 0); this.part(neck, nk);
    const hd = new Geo();
    hd.ball(0.42, 0.4, 0.52, C, 0, 0, 0.05).ball(0.3, 0.24, 0.32, BEL, 0, -0.12, 0.32);
    if (f.has('beak')) hd.cone(0.17, 0.36, 0x5a4a3a, 0, -0.08, 0.66, Math.PI / 2, 0, 0, 7);
    if (f.has('horns3')) {
      hd.cone(0.09, 0.32, HORN, 0, 0.13, 0.5, 0.7, 0, 0, 7);
      hd.cone(0.1, 0.75, HORN, 0.2, 0.42, 0.18, 1.05, 0, -0.15, 7).cone(0.1, 0.75, HORN, -0.2, 0.42, 0.18, 1.05, 0, 0.15, 7);
    }
    if (f.has('frill')) {
      hd.cyl(0.92, 0.92, 0.1, ACC, 0, 0.42, -0.34, -1.05, 0, 0, 14);
      hd.cyl(0.76, 0.76, 0.12, shade(ACC, 0.18), 0, 0.42, -0.31, -1.05, 0, 0, 14);
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 - 1.4 + (i / 8) * 2.8; hd.ball(0.1, 0.1, 0.06, g.gold ? 0xffffff : shade(C, -0.1), Math.cos(a) * 0.86, 0.42 + Math.sin(-a) * 0.86 * 0.5 + 0.05, -0.34 - Math.sin(-a) * 0.86 * 0.86 * 0.5); }
    }
    if (g.crown) for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; hd.cone(0.07, 0.3, 0xffd23f, Math.sin(a) * 0.5, 1.05 + Math.cos(a) * 0.15, -0.5, -0.4, 0, -a * 0.6, 5); }
    this.part(head, hd);
    // 눈 (기절하면 감는다)
    const eg = new Geo();
    for (const s of [1, -1]) eg.ball(0.11, 0.12, 0.08, 0xffffff, 0.3 * s, 0.1, 0.32).ball(0.065, 0.075, 0.05, 0x1d1410, 0.33 * s, 0.1, 0.36).ball(0.025, 0.025, 0.02, 0xffffff, 0.35 * s, 0.13, 0.39);
    this.eyes = this.part(head, eg); this.eyes.geometry.translate(0, -0.1, 0); this.eyes.position.y = 0.1;
    const jw = new Geo(); jw.ball(0.24, 0.1, 0.3, BEL, 0, -0.02, 0.28); if (f.has('beak')) jw.cone(0.13, 0.28, 0x4a3a2a, 0, -0.03, 0.55, Math.PI / 2, 0, 0, 6); this.part(jaw, jw);
    // 별이 도는 자리
    this.starPoint = new THREE.Group(); this.starPoint.position.set(0, 0.8, 0); head.add(this.starPoint);

    // 꼬리
    const t1 = new Geo(); t1.cyl(0.42, 0.26, 0.95, C, 0, 0, -0.42, Math.PI / 2, 0, 0, 10); this.part(tail1, t1);
    const t2 = new Geo(); t2.cone(0.27, 1.0, C, 0, 0, -0.45, -Math.PI / 2, 0, 0, 10);
    if (f.has('thagomizer')) for (let i = 0; i < 4; i++) t2.cone(0.06, 0.4, HORN, (i % 2 ? 0.15 : -0.15), 0.15, -0.5 - Math.floor(i / 2) * 0.3, -0.6, 0, (i % 2 ? -1 : 1) * 0.9, 5);
    if (f.has('club')) t2.ball(0.3, 0.22, 0.3, ACC, 0, 0, -0.95);
    this.part(tail2, t2);

    // 다리
    for (const [n] of legs) {
      const up = new Geo(), lo = new Geo();
      up.ball(0.25, 0.3, 0.28, C, 0, 0.05, 0).cyl(0.2, 0.17, 0.5, C, 0, -0.25, 0);
      lo.cyl(0.16, 0.15, 0.42, shade(C, -0.05), 0, -0.2, 0).cyl(0.2, 0.22, 0.12, shade(C, -0.1), 0, -0.44, 0.03);
      for (let k = 0; k < 3; k++) lo.ball(0.06, 0.05, 0.06, HORN, (k - 1) * 0.1, -0.47, 0.2);
      this.part(B['leg' + n], up); this.part(B['knee' + n], lo);
    }
    this.legH = legH;
    for (const k of Object.keys(B)) this.P[k] = { x: 0, y: 0, z: 0 };
    this.P.hy = 0;
  }

  /** s: { state, t, speed(0..1), face, windup, charge } */
  target(s) {
    const T = this.t, P = {}; for (const k of Object.keys(this.B)) P[k] = { x: 0, y: 0, z: 0 };
    P.hy = 0; const st = s.state, sp = s.speed ?? 0;
    const gait = (f, a) => {
      const w = T * f;
      P.legFL.x = Math.sin(w) * a; P.legBR.x = Math.sin(w) * a; P.legFR.x = -Math.sin(w) * a; P.legBL.x = -Math.sin(w) * a;
      P.kneeFL.x = Math.max(0, -Math.cos(w)) * a * 1.2; P.kneeBR.x = Math.max(0, -Math.cos(w)) * a * 1.2; P.kneeFR.x = Math.max(0, Math.cos(w)) * a * 1.2; P.kneeBL.x = Math.max(0, Math.cos(w)) * a * 1.2;
      P.hy = Math.abs(Math.sin(w)) * a * 0.12; P.hips.z = Math.sin(w) * a * 0.06; P.tail1.y = Math.sin(w * 0.5) * 0.2; P.tail2.y = Math.sin(w * 0.5 - 0.6) * 0.3;
      P.neck.x = Math.sin(w * 2) * 0.03;
    };
    const breathe = () => { const b = Math.sin(T * 2); P.hy = b * 0.02; P.neck.x = b * 0.04; P.tail1.y = Math.sin(T * 0.8) * 0.15; P.tail2.y = Math.sin(T * 0.8 - 0.7) * 0.25; };
    if (st === 'idle' || st === 'detect' || st === 'waiting') { breathe(); if (st === 'detect') { P.neck.x = -0.45; P.head.x = -0.3; P.jaw.x = 0.5 + Math.sin(T * 30) * 0.08; } }
    else if (st === 'patrol' || st === 'walk') gait(6, 0.45);
    else if (st === 'chase' || st === 'escape' || st === 'run') gait(10, 0.7);
    else if (st === 'mounted') { if (sp > 0.05) gait(6 + sp * 5, 0.35 + sp * 0.35); else breathe(); }
    else if (st === 'windup') {
      const k = clamp(s.t / 0.6, 0, 1);
      P.neck.x = 0.35 * k; P.head.x = 0.3 * k; P.hy = -0.12 * k; P.hips.x = 0.1 * k;
      P.legFL.x = Math.sin(T * 22) * 0.4 * k; P.kneeFL.x = 0.5 * k; P.tail1.y = Math.sin(T * 20) * 0.3; P.tail1.x = -0.3;
    } else if (st === 'charge') { gait(16, 0.85); P.neck.x = 0.4; P.head.x = 0.3; P.hips.x = 0.06; }
    else if (st === 'recover') { breathe(); P.neck.x = 0.25; P.head.x = 0.2; P.hy = -0.05; }
    else if (st === 'roar') { P.neck.x = -0.55; P.head.x = -0.4; P.jaw.x = 0.75 + Math.sin(T * 40) * 0.08; P.hips.x = -0.15; P.legFL.x = -0.3; P.legFR.x = -0.3; P.tail1.x = 0.2; }
    else if (st === 'stomp') {
      const p = s.p ?? 0;
      P.hips.x = kf(p, [[0, 0], [0.4, -0.55], [0.6, -0.6], [0.72, 0.1], [1, 0]]); P.hy = kf(p, [[0, 0], [0.4, 0.5], [0.6, 0.6], [0.72, -0.15], [1, 0]]);
      P.legFL.x = P.legFR.x = kf(p, [[0, 0], [0.4, -1.0], [0.72, 0.2], [1, 0]]); P.kneeFL.x = P.kneeFR.x = kf(p, [[0, 0], [0.4, 1.2], [0.72, 0], [1, 0]]);
      P.neck.x = kf(p, [[0, 0], [0.4, -0.4], [0.72, 0.4], [1, 0]]); P.jaw.x = kf(p, [[0, 0], [0.4, 0.6], [0.72, 0.2], [1, 0]]);
    } else if (st === 'bite' || st === 'ability') {
      const p = s.p ?? 0; breathe();
      P.neck.x = kf(p, [[0, 0], [0.4, -0.5], [0.55, 0.55], [1, 0]]); P.head.x = kf(p, [[0, 0], [0.4, -0.3], [0.55, 0.4], [1, 0]]);
      P.jaw.x = kf(p, [[0, 0], [0.4, 0.7], [0.55, 0], [1, 0]]); P.hips.x = kf(p, [[0, 0], [0.4, -0.1], [0.55, 0.12], [1, 0]]);
    } else if (st === 'hit') { const k = 1 - clamp(s.t / 0.3, 0, 1); P.hips.x = -0.2 * k; P.neck.x = -0.5 * k; P.head.x = -0.2 * k; P.jaw.x = 0.5 * k; P.hy = 0.05 * k; P.tail1.x = 0.4 * k; }
    else if (st === 'stunned' || st === 'rideable') {
      const k = clamp(s.t / 0.6, 0, 1), sw = Math.sin(T * 2.4);
      P.hy = -this.legH * 0.72 * k; P.hips.z = 0.12 * k + sw * 0.04; P.neck.x = 0.45 * k + sw * 0.05; P.head.x = 0.25 * k; P.head.z = sw * 0.12; P.jaw.x = 0.2 * k;
      for (const n of ['FL', 'FR', 'BL', 'BR']) { P['leg' + n].z = (n[1] === 'L' ? 1 : -1) * 0.9 * k; P['leg' + n].x = (n[0] === 'F' ? -0.6 : 0.6) * k; P['knee' + n].x = 0.3 * k; }
      P.tail1.y = sw * 0.1; P.tail2.y = sw * 0.2;
    } else if (st === 'death') {
      const k = clamp(s.t / 0.8, 0, 1); P.hips.z = 1.5 * k; P.hy = -this.legH * 0.5 * k; P.neck.x = 0.3 * k; P.jaw.x = 0.4;
      for (const n of ['FL', 'FR', 'BL', 'BR']) P['leg' + n].x = (n[0] === 'F' ? -0.4 : 0.4) * k;
    }
    return P;
  }
  update(dt, s) {
    this.t += dt;
    const P = this.target(s), k = s.state === 'stomp' || s.state === 'hit' ? 30 : 12;
    for (const n of Object.keys(this.B)) {
      const c = this.P[n], t = P[n]; c.x = damp(c.x, t.x, k, dt); c.y = damp(c.y, t.y, k, dt); c.z = damp(c.z, t.z, k, dt);
      this.B[n].rotation.set(c.x, c.y, c.z);
    }
    this.P.hy = damp(this.P.hy, P.hy, k, dt); this.B.hips.position.y = this.hipY + this.P.hy;
    const closed = s.state === 'stunned' || s.state === 'rideable' || s.state === 'death';
    this.eyes.scale.y = closed ? 0.12 : (Math.sin(this.t * 0.9) > 0.985 ? 0.15 : 1);
  }
  flash(v) { this.mat.emissive.setRGB(v, v * 0.9, v * 0.8); }
}
