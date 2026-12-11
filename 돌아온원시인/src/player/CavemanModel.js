import * as THREE from 'three';
import { Geo, mesh } from '../core/Geo.js';
import { damp, kf, lerp, clamp } from '../core/util.js';

/**
 * 원시인 3D 모델 (외부 GLB 가 없을 때 쓰는 대체 모델).
 * THREE.Bone 계층으로 뼈대를 만들고 각 뼈에 몸 조각을 붙인다.
 * 무기는 오른손 뼈(handR)의 소켓에 장착한다.
 * 애니메이션은 상태마다 목표 자세를 계산하고 부드럽게 섞는다 (상태 전환이 자연스럽다).
 *
 * variant: 'man' (주인공) | 'woman' (아내) | 'baby' (아기)
 */
const SKIN = 0xd99a64, SKIN_D = 0xb97a48, HAIR = 0x3a2416, FUR = 0x9c6b3c, FUR_D = 0x6b4424, FUR_L = 0xc79a62, BONE = 0xf3ead2, EYE = 0x1d1410;

const bone = (name, x = 0, y = 0, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); return b; };

export class CavemanModel {
  constructor(variant = 'man') {
    this.variant = variant;
    this.root = new THREE.Group(); this.root.name = 'caveman';
    this.body = new THREE.Group(); this.root.add(this.body); // 구르기·공중제비 회전용
    this.bones = {}; this.pose = {}; this.t = Math.random() * 10;
    this.build();
    this.blink = 2;
  }

  build() {
    const v = this.variant, woman = v === 'woman', baby = v === 'baby';
    const B = this.bones, add = (name, parent, x, y, z) => { const b = bone(name, x, y, z); parent.add(b); B[name] = b; return b; };
    const hipY = baby ? 0.42 : woman ? 0.9 : 0.95;
    const hips = add('hips', this.body, 0, hipY, 0);
    const spine = add('spine', hips, 0, 0.08, 0);
    const head = add('head', spine, 0, baby ? 0.42 : 0.62, 0);
    const shW = baby ? 0.2 : woman ? 0.29 : 0.36, shY = baby ? 0.3 : 0.5;
    const shL = add('shL', spine, shW, shY, 0), shR = add('shR', spine, -shW, shY, 0);
    const armLen = baby ? 0.16 : 0.34;
    const elL = add('elL', shL, 0, -armLen, 0), elR = add('elR', shR, 0, -armLen, 0);
    const handR = add('handR', elR, 0, -armLen * 0.95, 0.02);
    add('handL', elL, 0, -armLen * 0.95, 0.02);
    const legX = baby ? 0.1 : 0.15, legLen = baby ? 0.18 : 0.42;
    const lgL = add('lgL', hips, legX, -0.05, 0), lgR = add('lgR', hips, -legX, -0.05, 0);
    const knL = add('knL', lgL, 0, -legLen, 0), knR = add('knR', lgR, 0, -legLen, 0);
    this.legLen = legLen;

    // 무기 소켓: 손에서 앞쪽을 향하도록 (+Y 로 만든 무기가 앞을 가리킨다)
    this.socket = new THREE.Group(); this.socket.rotation.x = Math.PI / 2; this.socket.position.set(0, -0.02, 0.02); handR.add(this.socket);

    const s = baby ? 0.55 : 1;
    // ── 골반: 가죽 치마 + 허리띠 + 허리 가방
    const pel = new Geo();
    if (baby) { pel.ball(0.2, 0.15, 0.17, FUR_L, 0, -0.02, 0); }
    else {
      pel.cyl(woman ? 0.27 : 0.3, woman ? 0.4 : 0.36, woman ? 0.5 : 0.36, woman ? FUR_L : FUR, 0, woman ? -0.18 : -0.1, 0, 0, 0, 0, 9);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; pel.cone(0.08, 0.16, woman ? FUR_L : FUR, Math.sin(a) * 0.33, woman ? -0.47 : -0.33, Math.cos(a) * 0.33, Math.PI, 0, 0, 5); }
      pel.ball(0.12, 0.08, 0.12, FUR_D, 0.12, -0.02, 0.28).ball(0.06, 0.06, 0.06, FUR_D, -0.15, -0.06, 0.28);
      pel.torus(0.31, 0.035, 0x5a3a20, 0, 0.06, 0, Math.PI / 2, 0, 0);
      if (!woman) pel.box(0.17, 0.2, 0.11, 0x7b5230, -0.32, -0.06, 0.05, 0, 0, 0.1).box(0.18, 0.06, 0.12, 0x5a3a20, -0.32, 0.05, 0.05, 0, 0, 0.1).ball(0.03, 0.03, 0.03, BONE, -0.32, 0.02, 0.12);
    }
    hips.add(mesh(pel));

    // ── 몸통
    const tor = new Geo();
    if (baby) tor.ball(0.21, 0.24, 0.19, SKIN, 0, 0.14, 0).ball(0.19, 0.14, 0.17, FUR_L, 0, 0.02, 0);
    else if (woman) {
      tor.ball(0.26, 0.34, 0.2, SKIN, 0, 0.27, 0);
      tor.ball(0.27, 0.22, 0.22, FUR_L, 0, 0.3, 0.01).cyl(0.06, 0.06, 0.5, FUR_L, 0.12, 0.45, 0, 0, 0, 0.5);
      for (let i = 0; i < 5; i++) tor.ball(0.035, 0.035, 0.035, [0x3d9ea0, 0xe9c46a, 0xe76f51][i % 3], -0.16 + i * 0.08, 0.53 - Math.abs(i - 2) * 0.03, 0.17);
    } else {
      tor.ball(0.33, 0.37, 0.25, SKIN, 0, 0.28, 0).ball(0.12, 0.1, 0.06, SKIN_D, 0.13, 0.4, 0.2).ball(0.12, 0.1, 0.06, SKIN_D, -0.13, 0.4, 0.2);
      // 한쪽 어깨에 걸친 가죽 + 무늬
      tor.box(0.2, 0.86, 0.54, FUR, 0.06, 0.32, 0, 0, 0, -0.62, 0.4);
      tor.ball(0.05, 0.07, 0.02, FUR_D, 0.02, 0.36, 0.27).ball(0.04, 0.05, 0.02, FUR_D, 0.18, 0.55, 0.22).ball(0.05, 0.05, 0.02, FUR_D, -0.12, 0.12, 0.27);
      tor.cyl(0.035, 0.035, 0.7, 0x5a3a20, -0.02, 0.3, 0.24, 0, 0, 0.62);
      tor.cone(0.03, 0.1, BONE, -0.1, 0.18, 0.28, 0.3, 0, 0.6, 5);
    }
    spine.add(mesh(tor));

    // ── 머리
    const hd = new Geo(), hr = baby ? 0.24 : 0.27;
    hd.ball(hr, hr * 1.05, hr * 0.98, SKIN, 0, 0.18, 0);
    if (!baby) hd.cyl(0.11, 0.13, 0.2, SKIN, 0, -0.05, 0);
    hd.ball(0.06 * s + 0.01, 0.06 * s, 0.05, SKIN_D, hr * 1.02, 0.17, 0).ball(0.06 * s + 0.01, 0.06 * s, 0.05, SKIN_D, -hr * 1.02, 0.17, 0); // 귀
    hd.ball(0.075 * (baby ? 0.7 : 1), 0.06, 0.07, SKIN_D, 0, 0.13, hr * 0.98); // 코
    if (!baby) hd.box(0.36, 0.07, 0.1, woman ? SKIN : SKIN_D, 0, 0.27, hr * 0.85, 0.2, 0, 0, 0.5); // 눈썹 뼈
    // 머리카락
    const hair = (x, y, z, r) => hd.ball(r, r * 0.9, r, HAIR, x, y, z);
    if (baby) { hair(0, 0.4, 0, 0.09); hair(0.05, 0.43, 0.04, 0.05); }
    else {
      const N = woman ? 13 : 11;
      for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; hair(Math.sin(a) * 0.19, 0.36 + Math.cos(a * 3) * 0.03, Math.cos(a) * 0.16 - 0.04, 0.13); }
      hair(0, 0.43, -0.02, 0.17); hair(0.1, 0.4, 0.14, 0.1); hair(-0.12, 0.39, 0.13, 0.09);
      if (woman) { for (let i = 0; i < 6; i++) hd.ball(0.16 - i * 0.012, 0.13, 0.13, HAIR, 0, 0.2 - i * 0.14, -0.2 - Math.sin(i * 0.5) * 0.05); hd.cyl(0.02, 0.02, 0.34, BONE, 0, 0.45, -0.1, 0, 0, 1.2).ball(0.07, 0.05, 0.05, 0xe76f51, 0.16, 0.37, 0.1); }
      else for (let i = 0; i < 6; i++) hair(Math.sin(i * 1.4) * 0.17, 0.12 - i * 0.03, -0.2, 0.12);
    }
    // 수염
    if (v === 'man') {
      for (let i = 0; i < 9; i++) { const a = -1.2 + (i / 8) * 2.4; hd.ball(0.09, 0.1, 0.08, HAIR, Math.sin(a) * 0.2, 0.0 - Math.cos(a) * 0.06, Math.cos(a) * 0.17 + 0.02); }
      hd.ball(0.12, 0.12, 0.09, HAIR, 0, -0.08, 0.19).ball(0.07, 0.03, 0.04, HAIR, 0.07, 0.07, 0.25).ball(0.07, 0.03, 0.04, HAIR, -0.07, 0.07, 0.25);
    }
    // 입
    hd.ball(0.06, 0.022, 0.02, 0x6b2f22, 0, baby ? 0.06 : 0.04, hr * 0.92);
    head.add(mesh(hd));
    // 눈 (깜빡이기 위해 따로)
    const eyeG = new Geo(), er = baby ? 0.055 : 0.05, ex = baby ? 0.09 : 0.1, ey = baby ? 0.2 : 0.21;
    eyeG.ball(er, er * 1.1, er * 0.6, 0xffffff, ex, ey, hr * 0.88).ball(er, er * 1.1, er * 0.6, 0xffffff, -ex, ey, hr * 0.88);
    eyeG.ball(er * 0.58, er * 0.66, er * 0.4, EYE, ex, ey - 0.005, hr * 0.92).ball(er * 0.58, er * 0.66, er * 0.4, EYE, -ex, ey - 0.005, hr * 0.92);
    eyeG.ball(er * 0.2, er * 0.2, er * 0.2, 0xffffff, ex + 0.012, ey + 0.015, hr * 0.95).ball(er * 0.2, er * 0.2, er * 0.2, 0xffffff, -ex + 0.012, ey + 0.015, hr * 0.95);
    this.eyes = mesh(eyeG, undefined, false); head.add(this.eyes);
    this.eyes.geometry.translate(0, -ey, 0); this.eyes.position.y = ey;

    // ── 팔
    const armR = baby ? 0.06 : woman ? 0.065 : 0.085;
    for (const [sh, el, side] of [[shL, elL, 1], [shR, elR, -1]]) {
      const ua = new Geo(), fa = new Geo();
      ua.ball(armR * 1.35, armR * 1.4, armR * 1.35, SKIN, 0, -0.02, 0).cyl(armR * 1.1, armR, armLen, SKIN, 0, -armLen / 2, 0);
      if (!baby && side === 1 && v === 'man') ua.cyl(armR * 1.25, armR * 1.25, 0.08, FUR_D, 0, -0.08, 0);
      fa.cyl(armR, armR * 0.85, armLen * 0.95, SKIN, 0, -armLen * 0.47, 0).ball(armR * 1.3, armR * 1.25, armR * 1.15, SKIN, 0, -armLen * 0.98, 0.01);
      if (!baby) fa.cyl(armR * 1.05, armR * 1.05, 0.07, woman ? 0x3d9ea0 : FUR_D, 0, -armLen * 0.72, 0);
      sh.add(mesh(ua)); el.add(mesh(fa));
    }
    // ── 다리 (가죽으로 감싼 발)
    const legR = baby ? 0.07 : 0.1;
    for (const [lg, kn] of [[lgL, knL], [lgR, knR]]) {
      const th = new Geo(), sh = new Geo();
      th.cyl(legR * 1.15, legR, legLen, SKIN, 0, -legLen / 2, 0);
      sh.cyl(legR, legR * 0.85, legLen * 0.95, SKIN, 0, -legLen * 0.48, 0);
      if (!baby) sh.cyl(legR * 1.15, legR * 1.1, legLen * 0.35, FUR, 0, -legLen * 0.8, 0).torus(legR * 1.1, 0.02, 0x5a3a20, 0, -legLen * 0.68, 0, Math.PI / 2, 0, 0);
      sh.box(legR * 2.2, legR * 0.9, legR * 3.3, baby ? SKIN : FUR_D, 0, -legLen - legR * 0.2, legR * 0.75, 0, 0, 0, 0.45);
      lg.add(mesh(th)); kn.add(mesh(sh));
    }
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    // 기본 자세 저장
    for (const k of ['hips', 'spine', 'head', 'shL', 'shR', 'elL', 'elR', 'lgL', 'lgR', 'knL', 'knR']) this.pose[k] = { x: 0, y: 0, z: 0 };
    this.pose.hy = 0; this.hipY = hipY;
  }

  /** 오른손 무기 장착: 이전 무기는 떼어내고 새 무기를 붙인다 */
  setWeapon(obj) {
    while (this.socket.children.length) this.socket.remove(this.socket.children[0]);
    if (obj) this.socket.add(obj);
    this.weapon = obj ?? null;
  }

  /**
   * 목표 자세 계산.
   * s: { state, t(상태 경과), speed(0..1 걷기/달리기 비율), vy, attack:{anim, p(0..1)}, face }
   */
  target(s) {
    const T = this.t, P = {}, z = () => ({ x: 0, y: 0, z: 0 });
    for (const k of ['hips', 'spine', 'head', 'shL', 'shR', 'elL', 'elR', 'lgL', 'lgR', 'knL', 'knR']) P[k] = z();
    P.hy = 0; let tumble = 0;
    const st = s.state, sp = s.speed ?? 0, baby = this.variant === 'baby';
    // 기본 팔: 살짝 벌림
    P.shL.z = 0.18; P.shR.z = -0.18; P.elL.x = -0.25; P.elR.x = -0.25;

    if (st === 'idle' || st === 'land') {
      const b = Math.sin(T * 2.2);
      P.spine.x = 0.02 + b * 0.02; P.head.x = -b * 0.03; P.shL.z = 0.2 + b * 0.03; P.shR.z = -0.2 - b * 0.03; P.hy = b * 0.01;
      P.lgL.z = 0.06; P.lgR.z = -0.06; P.lgL.x = -0.05; P.lgR.x = 0.05;
      if (st === 'land') { const k = 1 - clamp(s.t / 0.18, 0, 1); P.hy = -0.2 * k; P.lgL.x -= 0.6 * k; P.lgR.x -= 0.6 * k; P.knL.x = 1.0 * k; P.knR.x = 1.0 * k; P.spine.x += 0.3 * k; }
    } else if (st === 'walk' || st === 'run') {
      const run = st === 'run', f = run ? 11 : 7.5, w = T * f, a = run ? 0.95 : 0.6;
      P.lgL.x = Math.sin(w) * a; P.lgR.x = -Math.sin(w) * a;
      P.knL.x = Math.max(0, -Math.cos(w)) * (run ? 1.5 : 0.9) + 0.1; P.knR.x = Math.max(0, Math.cos(w)) * (run ? 1.5 : 0.9) + 0.1;
      P.shL.x = -Math.sin(w) * a * 0.9; P.shR.x = Math.sin(w) * a * 0.9; P.elL.x = run ? -1.2 : -0.4; P.elR.x = run ? -1.2 : -0.4;
      P.hy = Math.abs(Math.cos(w)) * (run ? 0.09 : 0.05) - 0.03; P.spine.x = run ? 0.28 : 0.08; P.spine.y = Math.sin(w) * 0.12; P.head.x = run ? -0.18 : -0.04;
      P.hips.y = -Math.sin(w) * 0.1;
    } else if (st === 'jump' || st === 'jump2' || st === 'fall') {
      const up = clamp((s.vy ?? 0) / 10, -1, 1);
      P.lgL.x = -0.9 + up * 0.2; P.knL.x = 1.3; P.lgR.x = 0.3; P.knR.x = 0.6 + up * 0.3;
      P.shL.x = -2.2 * (0.5 + up * 0.4); P.shR.x = -2.0 * (0.5 + up * 0.4); P.shL.z = 0.5; P.shR.z = -0.5; P.elL.x = -0.6; P.elR.x = -0.6;
      if (st === 'fall') { const fl = Math.sin(T * 14) * 0.4; P.shL.x = -2.4 + fl; P.shR.x = -2.4 - fl; P.shL.z = 0.9; P.shR.z = -0.9; P.lgL.x = -0.3 + fl * 0.5; P.lgR.x = 0.1 - fl * 0.5; P.knL.x = 0.7; P.knR.x = 0.7; }
      if (st === 'jump2') { tumble = clamp(s.t / 0.42, 0, 1) * Math.PI * 2; P.lgL.x = P.lgR.x = -1.3; P.knL.x = P.knR.x = 2; P.shL.x = P.shR.x = -0.8; P.spine.x = 0.5; }
    } else if (st === 'climb') {
      const w = T * 6 * (s.speed > 0.05 ? 1 : 0.15);
      P.shL.x = -2.8 + Math.sin(w) * 0.35; P.shR.x = -2.8 - Math.sin(w) * 0.35; P.elL.x = -0.4; P.elR.x = -0.4;
      P.lgL.x = -0.6 + Math.sin(w) * 0.5; P.lgR.x = -0.6 - Math.sin(w) * 0.5; P.knL.x = 1.0; P.knR.x = 1.0; P.head.x = -0.4;
    } else if (st === 'ride') {
      P.hy = -0.05; P.lgL.x = -1.35; P.lgR.x = -1.35; P.lgL.z = 0.55; P.lgR.z = -0.55; P.knL.x = 1.5; P.knR.x = 1.5;
      P.shL.x = -0.9; P.shR.x = -0.9; P.elL.x = -0.8; P.elR.x = -0.8; P.spine.x = 0.3 + Math.sin(T * 9) * 0.04 * sp; P.head.x = -0.25;
    } else if (st === 'hurt' || st === 'knockback') {
      const k = st === 'knockback';
      P.spine.x = -0.5; P.head.x = 0.4; P.shL.x = -1.2; P.shR.x = -1.2; P.shL.z = 1.1; P.shR.z = -1.1; P.lgL.x = -0.7; P.knL.x = 0.8; P.lgR.x = 0.3;
      if (k) tumble = -clamp(s.t / 0.5, 0, 1) * Math.PI * 2 * 0.5 * (s.t < 0.5 ? 1 : 0);
    } else if (st === 'dodge') {
      tumble = clamp(s.t / 0.42, 0, 1) * Math.PI * 2; P.hy = -0.35 * Math.sin(clamp(s.t / 0.42, 0, 1) * Math.PI);
      P.spine.x = 0.9; P.head.x = 0.4; P.lgL.x = P.lgR.x = -1.6; P.knL.x = P.knR.x = 2.2; P.shL.x = P.shR.x = -1.2; P.elL.x = P.elR.x = -1.6;
    } else if (st === 'death') {
      const k = clamp(s.t / 0.7, 0, 1);
      P.hips.x = -1.45 * k; P.hy = lerp(0, -this.hipY + 0.22, k); P.shL.x = -2.6 * k; P.shR.x = -2.4 * k; P.shL.z = 0.9; P.shR.z = -0.9;
      P.lgL.x = -0.2; P.lgR.x = 0.3; P.head.x = 0.3 * k;
    } else if (st === 'victory') {
      const j = Math.abs(Math.sin(T * 5));
      P.hy = j * 0.25; P.shL.x = -2.9; P.shR.x = -2.9; P.shL.z = 0.5 + Math.sin(T * 10) * 0.2; P.shR.z = -0.5 - Math.sin(T * 10) * 0.2; P.elL.x = P.elR.x = -0.3;
      P.lgL.x = -0.2 * j; P.lgR.x = -0.2 * j; P.knL.x = P.knR.x = 0.4 * j; P.head.x = -0.3;
    } else if (st === 'wave') {
      P.shR.x = -2.8; P.shR.z = -0.4 + Math.sin(T * 9) * 0.35; P.elR.x = -0.4; P.head.x = -0.1; P.spine.x = -0.05;
    } else if (st === 'cheer') {
      const j = Math.abs(Math.sin(T * 7)); P.hy = j * (baby ? 0.1 : 0.18);
      P.shL.x = -2.7 + Math.sin(T * 14) * 0.2; P.shR.x = -2.7 - Math.sin(T * 14) * 0.2; P.shL.z = 0.4; P.shR.z = -0.4; P.elL.x = P.elR.x = -0.6;
    } else if (st === 'sit') {
      P.hy = -this.legLen * 0.95; P.lgL.x = P.lgR.x = -1.5; P.knL.x = P.knR.x = 0.3; P.lgL.z = 0.35; P.lgR.z = -0.35;
      const c = Math.sin(T * 7) * 0.5 + 0.5; P.shL.x = -1.2; P.shR.x = -1.2; P.shL.z = 0.2 + c * 0.5; P.shR.z = -0.2 - c * 0.5; P.elL.x = -0.6; P.elR.x = -0.6; P.hy += Math.abs(Math.sin(T * 7)) * 0.04;
    } else if (st === 'hug') {
      P.shL.x = -1.5; P.shR.x = -1.5; P.shL.z = -0.3; P.shR.z = 0.3; P.elL.x = -1.2; P.elR.x = -1.2; P.spine.x = 0.15; P.hy = Math.sin(T * 3) * 0.02;
    }

    // 공격 동작은 하체 상태 위에 덮어쓴다
    const at = s.attack;
    if (at) {
      const p = at.p;
      if (at.anim === 'swing') {
        P.shR.x = kf(p, [[0, -0.6], [0.3, -2.9], [0.55, -0.4], [1, -0.6]]); P.elR.x = kf(p, [[0, -0.3], [0.3, -1.1], [0.55, -0.1], [1, -0.3]]);
        P.spine.y = kf(p, [[0, 0], [0.3, 0.35], [0.55, -0.3], [1, 0]]); P.spine.x += kf(p, [[0, 0], [0.3, -0.15], [0.55, 0.35], [1, 0]]);
        P.shL.x = kf(p, [[0, 0], [0.3, -0.6], [0.55, 0.3], [1, 0]]);
      } else if (at.anim === 'smash') {
        const a = kf(p, [[0, -0.6], [0.4, -3.1], [0.62, -0.7], [1, -0.6]]);
        P.shR.x = a; P.shL.x = a; P.shL.z = -0.25; P.shR.z = 0.25; P.elR.x = P.elL.x = kf(p, [[0, -0.3], [0.4, -0.9], [0.62, 0], [1, -0.3]]);
        P.spine.x += kf(p, [[0, 0], [0.4, -0.3], [0.62, 0.5], [1, 0]]); P.hy += kf(p, [[0, 0], [0.4, 0.04], [0.62, -0.15], [1, 0]]);
        if (st === 'idle' || st === 'land') { P.knL.x = P.knR.x = kf(p, [[0, 0], [0.62, 0.7], [1, 0]]); P.lgL.x = P.lgR.x = kf(p, [[0, 0], [0.62, -0.5], [1, 0]]); }
      } else if (at.anim === 'thrust') {
        P.shR.x = kf(p, [[0, -1.0], [0.3, -0.7], [0.5, -1.55], [1, -1.0]]); P.elR.x = kf(p, [[0, -1.2], [0.3, -1.9], [0.5, -0.05], [1, -1.2]]);
        P.shL.x = kf(p, [[0, -1.0], [0.3, -1.2], [0.5, -1.4], [1, -1.0]]); P.elL.x = -0.8;
        P.spine.x += kf(p, [[0, 0.05], [0.3, -0.1], [0.5, 0.35], [1, 0.05]]); P.spine.y = kf(p, [[0, 0], [0.3, 0.4], [0.5, -0.3], [1, 0]]);
      } else if (at.anim === 'throw') {
        P.shR.x = kf(p, [[0, -0.5], [0.35, -2.7], [0.55, -0.9], [1, -0.5]]); P.elR.x = kf(p, [[0, -0.3], [0.35, -1.5], [0.55, -0.1], [1, -0.3]]);
        P.spine.y = kf(p, [[0, 0], [0.35, 0.5], [0.55, -0.35], [1, 0]]); P.spine.x += kf(p, [[0, 0], [0.35, -0.2], [0.55, 0.3], [1, 0]]);
        P.shL.x = kf(p, [[0, 0], [0.35, -1.2], [0.6, 0.4], [1, 0]]);
      } else if (at.anim === 'ride') {
        P.shR.x = kf(p, [[0, -0.9], [0.3, -2.8], [0.6, -0.5], [1, -0.9]]); P.shL.x = kf(p, [[0, -0.9], [0.3, -2.6], [0.6, -0.5], [1, -0.9]]);
      }
    }
    return { P, tumble };
  }

  /** 매 프레임: 목표 자세로 부드럽게 이동 */
  update(dt, s) {
    this.t += dt;
    const { P, tumble } = this.target(s), k = s.snap ? 60 : s.attack ? 26 : 15;
    for (const key of ['hips', 'spine', 'head', 'shL', 'shR', 'elL', 'elR', 'lgL', 'lgR', 'knL', 'knR']) {
      const c = this.pose[key], t = P[key], b = this.bones[key];
      c.x = damp(c.x, t.x, k, dt); c.y = damp(c.y, t.y, k, dt); c.z = damp(c.z, t.z, k, dt);
      b.rotation.set(c.x, c.y, c.z);
    }
    this.pose.hy = damp(this.pose.hy, P.hy, k, dt);
    // 공중제비·구르기: 몸 중심(cy)을 축으로 회전
    const cy = this.hipY * 0.75;
    this.body.position.set(0, cy, 0); this.body.rotation.x = tumble;
    this.bones.hips.position.y = this.hipY + this.pose.hy - cy;
    // 눈 깜빡임
    this.blink -= dt; const bl = this.blink < 0.12 ? 0.1 : 1; if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    this.eyes.scale.y = s.state === 'death' ? 0.15 : bl;
  }
}
