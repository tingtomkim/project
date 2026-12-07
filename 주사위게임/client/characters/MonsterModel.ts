import * as T from 'three';
import { GeoBuilder } from './GeoBuilder';
import type { CharDef } from './characters';

/** 뼈대 하나 = Group + 합쳐진 메시 1개. 모든 캐릭터가 같은 뼈 이름을 써서 애니메이션을 공유한다. */
class Bone extends T.Group {
  gb = new GeoBuilder(true);
  constructor(parent: T.Object3D, x = 0, y = 0, z = 0) { super(); this.position.set(x, y, z); parent.add(this); }
}
interface Limb { o: T.Group; phase: number; side: number }
export interface AnimState { speed: number; run: boolean; air: boolean; vy: number; bash: number; roar: number; spin: number; breath: boolean }

export const gradient = (() => {
  const t = new T.DataTexture(new Uint8Array([120, 190, 255, 255]), 4, 1, T.RedFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
})();

const GOLD = 0xffcf3a;
const S = {
  head: [1.55, 1.25, 1, 1.02, 1.02], leg: [.55, .8, 1, 1.05, 1.1], neck: [.6, .8, 1, 1, 1.05], tail: [.5, .78, 1, 1.1, 1.2],
  feat: [.4, .7, 1, 1.22, 1.5], eye: [1.45, 1.2, 1, 1, 1], teeth: [0, .65, 1, 1.2, 1.4], body: [1.02, .98, 1, 1.1, 1.14], snout: [.6, .82, 1, 1, 1],
};

export class MonsterModel {
  root = new T.Group();       // 게임이 위치/크기를 정하는 노드
  protected pose = new T.Group(); // 찌그러짐/돌진 등의 연출 노드
  protected body!: Bone; protected neck!: Bone; protected head!: Bone; protected jaw!: Bone;
  eyePts!: { ex: number; ey: number; ez: number; er: number; hw: number; hh: number; hl: number }; h = 1;
  protected legs: Limb[] = []; protected arms: Limb[] = []; protected tail: Bone[] = []; protected wings: Limb[] = [];
  private spinners: { o: T.Object3D; speed: number; bob: number }[] = [];
  protected toon: T.MeshToonMaterial; private glow: T.MeshBasicMaterial; private outline: T.MeshBasicMaterial;
  private ph = 0; private t = 0; private squash = 0; private wasAir = false; private upright = 0;
  private bodyY = 0; private flashT = 0;
  /** 걸음이 땅에 닿을 때 호출 */
  onStep?: () => void;

  constructor(public def: CharDef, public stage: number) {
    this.toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: gradient });
    this.glow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.outline = new T.MeshBasicMaterial({ color: new T.Color(def.colors.main).multiplyScalar(.18), side: T.BackSide });
    this.outline.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.017;'); };
    this.root.add(this.pose);
    this.build();
  }

  // ------------------------------------------------------------ 모델 생성
  private build() {
    const { shape: P, colors, tag } = this.def, st = this.stage;
    const F = new Set(P.feats), f = S.feat[st];
    const mix = (a: number, b: number, k: number) => new T.Color(a).lerp(new T.Color(b), k).getHex();
    const main = [mix(colors.main, 0xffffff, .22), mix(colors.main, 0xffffff, .08), colors.main, mix(colors.main, 0x220a30, .12), mix(colors.main, 0x140a3a, .3)][st];
    const belly = st === 4 ? mix(colors.belly, colors.accent, .25) : colors.belly;
    const accent = colors.accent, god = st === 4;
    const aura = this.def.ability.color;
    const featC = god ? mix(accent, aura, .6) : st === 3 ? mix(accent, GOLD, .35) : accent;
    const dark = mix(main, 0x000000, .4), bone = 0xfff4da;
    const bw = P.body[0] * S.body[st], bh = P.body[1] * S.body[st], bl = P.body[2] * [.85, .95, 1, 1.02, 1.05][st];
    const leg = P.leg[0] * S.leg[st], lr = P.leg[1] * [1.05, 1, 1, 1.08, 1.1][st];
    const sp = Math.sin(P.pitch), cp = Math.cos(P.pitch), two = P.plan !== 'quad';
    this.upright = P.pitch;

    // 몸통
    const by = this.bodyY = leg + bh * (two ? .55 : .5);
    const body = this.body = new Bone(this.pose, 0, by, 0), B = body.gb;
    B.ell(bw, bh, bl, main, 0, 0, 0, { r: [-P.pitch, 0, 0] }, 22);
    B.ell(bw * .8, bh * .85, bl * .88, belly, 0, -cp * bh * .22, sp * bh * .24 + bl * .04, { r: [-P.pitch, 0, 0] }, 18);
    // u: -1 꼬리쪽 .. 1 머리쪽, 등 표면의 점
    const back = (u: number): [number, number, number] => {
      const c = Math.sqrt(Math.max(0, 1 - u * u)), y = c * bh * .97, z = u * bl;
      return [0, y * cp + z * sp, -y * sp + z * cp];
    };
    const onBack = (u: number, side: number): [number, number, number] => { const p = back(u * .9); return [side * bw * .55, p[1] * .8, p[2] * .95]; };

    // 다리
    const mkLeg = (x: number, z: number, phase: number) => {
      const L = new Bone(this.pose, x, leg * 1.02, z);
      L.gb.ell(lr * 1.15, leg * .55, lr * 1.3, main, 0, -leg * .25, 0).ell(lr * .85, leg * .45, lr * .85, main, 0, -leg * .6, 0)
        .ell(lr * 1.05, lr * .55, lr * 1.35, mix(main, 0, .12), 0, -leg + lr * .4, lr * .35);
      for (const k of [-1, 0, 1]) st >= 1 && tag !== 'mammal'
        ? L.gb.cone(lr * .22, lr * .55 * f, bone, k * lr * .55, -leg + lr * .28, lr * 1.55, { r: [1.5, 0, 0] })
        : L.gb.sph(lr * .26, tag === 'mammal' ? dark : bone, k * lr * .55, -leg + lr * .28, lr * 1.4, {}, 7);
      if (st >= 3) L.gb.tor(lr * .95, lr * .2, GOLD, 0, -leg * .72, 0, { r: [Math.PI / 2, 0, 0], glow: god }, 14);
      this.legs.push({ o: L, phase, side: Math.sign(x) });
    };
    const lx = bw * (P.plan === 'quad' ? .7 : .72);
    if (two) { mkLeg(-lx, -bl * .08, 0); mkLeg(lx, -bl * .08, Math.PI); }
    else { mkLeg(-lx, bl * .58, 0); mkLeg(lx, bl * .58, Math.PI); mkLeg(-lx, -bl * .58, Math.PI); mkLeg(lx, -bl * .58, 0); }

    // 팔
    if (P.arm) {
      const al = P.arm[0] * [.75, .88, 1, 1.05, 1.1][st], ar = P.arm[1], ape = P.plan === 'ape';
      for (const row of F.has('arms4') ? [0, 1] : [0]) for (const s of [-1, 1]) {
        const a = new Bone(body, s * bw * (ape ? .95 : .85), bl * .5 * sp * (row ? .2 : 1) - bh * .05, bl * .62 * cp + bh * sp * .25);
        a.gb.sph(ar * 1.35, main, 0, 0, 0).ell(ar, al * .34, ar, main, 0, -al * .28, 0).ell(ar * (ape ? 1.15 : .9), al * .3, ar, mix(main, 0, .08), 0, -al * .65, ar * .3).sph(ar * 1.2, ape ? belly : main, 0, -al * .95, ar * .5);
        if (!ape) for (const k of [-1, 0, 1]) a.gb.cone(ar * .3, ar * 1.1 * Math.max(.5, f), bone, k * ar * .6, -al - ar * .5, ar * .9, { r: [2.6, 0, 0] });
        if (st >= 3) a.gb.tor(ar * 1.15, ar * .28, GOLD, 0, -al * .72, ar * .3, { r: [Math.PI / 2, 0, 0], glow: god }, 14);
        this.arms.push({ o: a, phase: s > 0 ? 0 : Math.PI, side: s });
        a.userData.base = ape ? -.15 : -.75;
      }
    }

    // 꼬리 (4마디)
    if (P.tail[0] > 0) {
      const tl = P.tail[0] * S.tail[st], n = 4, seg = tl / n;
      let parent: T.Object3D = body, pos: [number, number, number] = [0, -sp * bl * .7 - .02, -cp * bl * .8];
      const bushy = F.has('mane');
      for (let i = 0; i < n; i++) {
        const b = new Bone(parent, ...pos), r = bushy ? P.tail[1] * [.6, .95, 1, .6][i] : P.tail[1] * (1 - i * .23), r2 = r * .82;
        b.gb.ell(r, r, seg * .85, i === n - 1 && bushy ? belly : main, 0, 0, -seg * .4);
        if (!bushy && r > .12) b.gb.ell(r * .78, r * .8, seg * .8, belly, 0, -r * .26, -seg * .4);
        if (F.has('ridge') || F.has('armor') || F.has('flames') || F.has('crystals')) this.spike(b.gb, F, 0, r * .85, -seg * .4, r * .6 * f, featC, god);
        if (F.has('stripes')) b.gb.tor(r, r * .22, accent, 0, 0, -seg * .4, {}, 12);
        if (F.has('plates') && i < 3) b.gb.cone(r * .7 * f, r * 1.6 * f, featC, 0, r + r * .5 * f, -seg * .4, { s: [.25, 1, 1], glow: god, r: [-.3, 0, 0] }, 4);
        if (i === n - 1) {
          if (F.has('thago')) for (const s of [-1, 1]) for (const z of [.2, .9]) b.gb.cone(.09 * f, .6 * f, bone, s * .22 * f, .12, -seg * z, { r: [-.4, 0, -s * 1.1], glow: god });
          if (F.has('club')) b.gb.ico(.36 * f, featC, 0, 0, -seg, { glow: god, smooth: false }, 1);
          if (F.has('bolts')) b.gb.add(zig(.5 * f), aura, 0, .15, -seg * 1.1, { r: [-.9, 0, 0], glow: true });
          if (F.has('flames')) b.gb.cone(.2 * f, .8 * f, 0xff9a2a, 0, .2, -seg, { r: [-.9, 0, 0], glow: true });
        }
        this.tail.push(b); parent = b; pos = [0, i === 0 ? -.01 : 0, -seg];
        void r2;
      }
    }

    // 목과 머리
    const nl = P.neck[0] * S.neck[st], na = P.neck[1], nr = P.neck[2];
    const neck = this.neck = new Bone(body, 0, sp * bl * .72 + bh * cp * .22, cp * bl * .72 + sp * bh * .1);
    const hx = P.head.map(v => v * S.head[st]) as [number, number, number], [hw, hh, hl] = hx;
    const ny = Math.sin(na) * nl, nz = Math.cos(na) * nl, steps = Math.max(3, Math.ceil(nl / .22));
    for (let i = 0; i <= steps; i++) { const k = i / steps; neck.gb.sph(nr + (hh * .75 - nr) * k, main, 0, ny * k, nz * k, {}, 14); if (nl > .5 && k < .95) neck.gb.sph((nr + (hh * .75 - nr) * k) * .82, belly, 0, ny * k - Math.cos(na) * nr * .28, nz * k + Math.sin(na) * nr * .28, {}, 12); }
    if (F.has('mane') || (F.has('fur') && P.plan === 'ape')) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; neck.gb.cone(.16, .5 * Math.max(.6, f), F.has('mane') ? belly : main, Math.cos(a) * nr, Math.sin(a) * nr + ny * .35, nz * .35, { r: [-1.1 * Math.sin(a) - .5, 0, -Math.cos(a) * 1.2], smooth: false }, 5); }
    const head = this.head = new Bone(neck, 0, ny + hh * .2, nz + hl * .25), H = head.gb;
    H.ell(hw, hh, hl, main, 0, 0, 0, {}, 22);
    const [sw, sh, sl0] = P.snout.map((v, i) => v * S.head[st] * (i === 2 ? S.snout[st] : 1)), beak = F.has('beak');
    const sl = sl0, sz = hl * .62, sy = -hh * .18, snC = beak ? mix(belly, 0xe0a030, .5) : tag === 'mammal' ? belly : main;
    H.ell(sw, sh, sl, snC, 0, sy, sz);
    if (!F.has('trunk')) { if (tag === 'mammal') H.ell(sw * .4, sh * .35, sw * .3, 0x2a1c1c, 0, sy + sh * .55, sz + sl * .85); else for (const s of [-1, 1]) H.sph(sw * .13, dark, s * sw * .4, sy + sh * .6, sz + sl * .75, {}, 6); }
    const jaw = this.jaw = new Bone(head, 0, sy - sh * .45, hl * .3);
    jaw.gb.ell(sw * .86, sh * .5, sl * .92, belly, 0, -sh * .15, sz - hl * .3).ell(sw * .6, sh * .3, sl * .7, 0xd8506a, 0, sh * .08, sz - hl * .3);
    if (F.has('teeth') && st > 0) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const u = .25 + i * .22, w = sw * Math.sqrt(1 - u * u * .85) * .8; H.cone(sw * .13, sw * .34 * S.teeth[st], 0xffffff, s * w, sy - sh * .6, sz + sl * u * .95, { r: [Math.PI, 0, 0] }, 5); }
    if (F.has('sabers')) for (const s of [-1, 1]) H.cone(.06, .55 * f, 0xffffff, s * sw * .5, sy - sh * .5 - .2 * f, sz + sl * .6, { r: [Math.PI + .2, 0, 0], glow: god });
    if (beak) H.cone(sw * .65, sl * .9, snC, 0, sy - sh * .1, sz + sl * .85, { r: [Math.PI / 2 + .35, 0, 0] }, 8);

    // 눈
    const er = hh * .27 * S.eye[st];
    const eye = (x: number, y: number, z: number, r: number) => {
      H.sph(r, god ? aura : 0xffffff, x, y, z, { glow: god }, 14);
      H.sph(r * .68, god ? 0xffffff : colors.eye, x * 1.03, y, z + r * .46, { glow: god }, 12);
      if (!god) H.sph(r * .24, 0xffffff, x * 1.03 + r * .2, y + r * .28, z + r * 1.02, {}, 6);
    };
    const ez = hl * .62, ex = hw * .52, ey = hh * .34;
    this.eyePts = { ex, ey, ez, er, hw, hh, hl };
    for (const s of [-1, 1]) {
      eye(s * ex, ey, ez, er);
      if (st >= 2) H.ell(er * .95, er * .28, er * .6, dark, s * ex, ey + er * .85, ez + er * .4, { r: [0, 0, s * .42] }, 8);
      if (st <= 1) H.ell(er * .5, er * .3, er * .2, 0xff8fa0, s * hw * .75, -hh * .1, hl * .62, { r: [0, s * .8, 0] }, 8);
    }
    if (F.has('eyes3')) eye(0, hh * .75, hl * .5, er * .9);

    // ---- 고유 특징 ----
    const around = (n: number, fn: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) fn(i / n * Math.PI * 2, i); };
    if (F.has('frill')) { H.cyl(hw * 1.9 * Math.max(.7, f * .85), hw * 1.4, .12, featC, 0, hh * .55, -hl * .4, { r: [Math.PI / 2 - .45, 0, 0], s: [1, 1, .85] }, 14); around(9, a => Math.sin(a * .5 + .2) > .25 && H.cone(.08, .22 * f, bone, Math.cos(a * .5) * hw * 1.75 * Math.max(.7, f * .85), hh * .7 + Math.sin(a * .5) * hw * 1.4 * Math.max(.7, f * .85), -hl * .8, { r: [0, 0, a * .5 - 1.57] })); }
    if (F.has('horns3')) { for (const s of [-1, 1]) H.cone(.1, .95 * f, bone, s * hw * .5, hh * .85, hl * .55 + .3 * f, { r: [1.05, 0, 0], glow: god }); H.cone(.09, .45 * f, bone, 0, sy + sh + .08 * f, sz + sl * .5, { r: [.5, 0, 0] }); }
    if (F.has('horns2')) for (const s of [-1, 1]) H.cone(.12, .75 * f, god ? aura : bone, s * hw * .55, hh * .9 + .2 * f, -hl * .25 - .15 * f, { r: [-.75, 0, -s * .35], glow: god });
    if (F.has('tusks') && st > 0) for (const s of [-1, 1]) { H.add(new T.TorusGeometry(.55 * f, .09, 6, 12, 2), bone, s * hw * .5, -hh * .45, hl * .6 + .1 * f, { r: [0, -Math.PI / 2, 0], glow: god }).sph(.09, bone, s * hw * .5, -hh * .4, hl * .7); }
    if (F.has('trunk')) for (let i = 0; i < 6; i++) jaw.gb.sph(.2 - i * .018, main, 0, -i * .2 * S.leg[st], .55 * S.head[st] * .8 + Math.sin(i * .6) * .1 + (i > 3 ? (i - 3) * .07 : 0), {}, 10);
    if (F.has('earsBig')) for (const s of [-1, 1]) H.ell(hw * .7, hh * .65, .07, main, s * hw * 1.35, hh * .1, -hl * .2, { r: [0, s * .5, 0] }).ell(hw * .5, hh * .45, .08, 0xe0a08a, s * hw * 1.33, hh * .08, -hl * .16, { r: [0, s * .5, 0] });
    if (F.has('earsRound')) for (const s of [-1, 1]) H.ell(hw * .34, hh * .34, .1, belly, s * hw * 1.02, hh * .1, 0, { r: [0, s * .3, 0] });
    if (F.has('earsCat')) for (const s of [-1, 1]) H.cone(hw * .34, hh * .75, main, s * hw * .62, hh * 1.05, -hl * .1, { r: [-.1, 0, -s * .3], s: [1, 1, .5] }, 8).cone(hw * .2, hh * .5, 0xffa6a6, s * hw * .62, hh * 1.02, -hl * .02, { r: [-.1, 0, -s * .3], s: [1, 1, .5] }, 8);
    if (F.has('crest')) H.cone(hw * .45, hl * 3 * Math.max(.6, f * .8), featC, 0, hh * .9, -hl * .9, { r: [-1.1, 0, 0], s: [.4, 1, 1], glow: god });
    if (F.has('feather')) for (let i = 0; i < 4; i++) H.cone(.1, .65 * f, i % 2 ? featC : GOLD, 0, hh * .9 - i * .06, -hl * (.1 + i * .25), { r: [-.6 - i * .25, 0, 0], s: [.4, 1, 1], glow: god });
    if (F.has('ridge') || F.has('crystals') || F.has('flames') || F.has('ice') || F.has('bolts')) for (let i = 0; i < 5; i++) { const p = back(-.75 + i * .33); this.spike(B, F, 0, p[1], p[2], (.2 + .16 * Math.sin((i + 1) / 6 * Math.PI)) * f, featC, god, P.pitch); if ((F.has('crystals') || F.has('ice')) && st >= 2) for (const s of [-1, 1]) { const q = onBack(-.7 + i * .33, s); this.spike(B, F, q[0], q[1], q[2], .18 * f, featC, god, P.pitch, s); } }
    if (F.has('ice')) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) B.cone(.13 * f, .55 * f, i % 2 ? 0xffffff : 0x8fe4ff, s * bw * (.75 + i * .1), bl * .62 * sp + .12 * i, -.05 * i, { r: [0, 0, -s * (.5 + i * .25)], glow: st >= 3 && i === 1, smooth: false }, 5);
    if (F.has('plates')) for (let i = 0; i < 6; i++) { const u = -.85 + i * .32, p = back(u), z = (.3 + .35 * Math.sin((i + .8) / 6.6 * Math.PI)) * f; B.cone(z * .75, z * 1.7, i % 2 ? featC : mix(featC, GOLD, .35), (i % 2 - .5) * .22, p[1] + z * .6, p[2], { s: [.22, 1, 1], glow: god, smooth: false }, 4); }
    if (F.has('sail')) { const pts: number[] = []; const N = 12; for (let i = 0; i < N; i++) { const q = (k: number) => { const u = -.9 + k / N * 1.8, p = back(u); return [p, Math.sin((k + .3) / (N + .6) * Math.PI) * 1.15 * f] as const; }; const [a, ah] = q(i), [b, bh2] = q(i + 1); for (const s of [1, -1]) { const A = [s * .04, a[1] - .1, a[2]], C = [s * .04, b[1] - .1, b[2]], Dd = [s * .015, a[1] + ah, a[2] - .1], E = [s * .015, b[1] + bh2, b[2] - .1]; s > 0 ? pts.push(...A, ...Dd, ...C, ...C, ...Dd, ...E) : pts.push(...A, ...C, ...Dd, ...C, ...E, ...Dd); } if (i % 2) B.cyl(.03, .05, ah + .1, dark, 0, a[1] + ah / 2, a[2] - .05, {}, 5); } B.tri(pts, featC, { glow: god, smooth: false }); }
    if (F.has('armor')) for (let r = 0; r < 5; r++) for (let c = -2; c <= 2; c++) { const u = -.75 + r * .36, p = back(u), k = Math.abs(c) / 2.6; B.cone(.15, (.2 + .1 * Math.abs(c)) * Math.max(.6, f), Math.abs(c) === 2 ? featC : bone, c * bw * .4, p[1] * Math.sqrt(1 - k * k) + .04, p[2], { r: [0, 0, -c * .4], glow: god && Math.abs(c) === 2 }, 5); }
    if (F.has('shell')) { B.ell(bw * 1.15, bh * 1.35, bl * 1.02, featC, 0, bh * .2, -.05, {}, 20).tor(1, .1, mix(featC, bone, .4), 0, bh * .12, -.05, { r: [Math.PI / 2, 0, 0], s: [bw * 1.18, bl * 1.05, 1.2] }, 28); for (let i = 0; i < 7; i++) { const a = i * 1.047, q = i === 6 ? 0 : .6; B.cone(.28, .28 * Math.max(.5, f * f), god ? aura : mix(featC, GOLD, .4), Math.sin(a) * bw * q, bh * (q ? 1.22 : 1.6), Math.cos(a) * bl * q - .05, { r: [Math.cos(a) * q, 0, -Math.sin(a) * q], glow: god, smooth: false }, 6); } }
    if (F.has('spots')) around(7, (a, i) => { const p = onBack(-.8 + i * .27, i % 2 ? 1 : -1); B.sph(.14, god ? aura : accent, p[0] * 1.25, p[1] * .9, p[2], { glow: god || F.has('tentacles') && st >= 2, s: [.5, 1, 1] }, 8); });
    if (F.has('stripes')) for (let i = 0; i < 4; i++) { const u = -.6 + i * .38, c = Math.sqrt(1 - u * u); B.tor(1, .07, accent, 0, 0, u * bl, { s: [bw * c * .99, bh * c * .99, 1], r: [-P.pitch, 0, 0], glow: god && F.has('bolts') }, 22); }
    if (F.has('fur') && P.plan === 'quad') { for (let i = 0; i < 26; i++) { const a = i * 2.4; B.cone(.16, .5, i % 2 ? main : dark, Math.cos(a) * bw * .85, -bh * .35, Math.sin(a) * bl * .85, { r: [Math.PI, 0, 0], smooth: false }, 5); } H.ell(hw * .7, hh * .35, hl * .7, dark, 0, hh * .95, -.05); }
    if (F.has('tentacles')) around(5, (a, i) => { const p = back(-.2 + (i % 3) * .3); for (let k = 0; k < 5; k++) B.sph((.12 - k * .017) * Math.max(.8, f), k === 4 ? aura : accent, Math.cos(a) * (.3 + k * .15) * f, p[1] + k * .17 * f, p[2] + Math.sin(a) * .3 - k * .05, { glow: k === 4 }, 8); });
    if (F.has('wings')) {
      const span = (this.def.id === 'ptera' ? 1.7 : 1.6) * [.6, .85, 1, 1.15, 1.35][st];
      for (const s of [-1, 1]) {
        const w = new Bone(body, s * bw * .6, bl * .45 * sp + bh * .65, bl * .25 * cp), b = w.gb;
        b.cyl(.06, .09, span, main, s * span / 2, 0, .12, { r: [0, 0, Math.PI / 2] }, 6);
        const pts: number[] = [], q: [number, number][] = [[0, .12], [span, .12], [span * 1.25, -.55 * span], [span * .75, -.5 * span], [span * .5, -.75 * span], [span * .25, -.5 * span], [0, -.6 * span]];
        for (let i = 1; i < q.length - 1; i++) for (const d of [1, -1]) { const a = q[0], bb = q[i], c = q[i + 1], o = d > 0 ? [a, bb, c] : [a, c, bb]; for (const v of o) pts.push(v[0] * s, d * .012, v[1]); }
        b.tri(pts, featC, { smooth: false });
        for (const v of [q[2], q[4]]) { const ang = Math.atan2(v[0] - span * .1, v[1]); b.cyl(.025, .05, Math.hypot(v[0], v[1]), main, v[0] / 2 * s, .02, v[1] / 2, { r: [Math.PI / 2, 0, -ang * s] }, 5); }
        this.wings.push({ o: w, phase: 0, side: s });
      }
    }

    // 크기를 1로 정규화 (장식 추가 전)
    this.finalize(this.pose);
    this.pose.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(this.pose), sz3 = box.getSize(new T.Vector3());
    const k = 1 / Math.max(sz3.y, sz3.z * .62);
    this.pose.scale.setScalar(k);
    this.pose.userData.k = k;
    this.h = sz3.y * k;

    // ---- 진화 단계 장식 ----
    const acc = new Bone(head), A = acc.gb, topY = hh * .86;
    if (st === 0) {
      if (tag === 'mammal') { for (const s of [-1, 1]) A.cone(hh * .32, hh * .5, 0xff6b8a, s * hh * .3, topY + hh * .18, 0, { r: [0, 0, s * 1.57] }, 10); A.sph(hh * .16, 0xffd0da, 0, topY + hh * .18, hh * .05); }
      else {  // 알껍데기 모자
        A.add(new T.SphereGeometry(hw * 1.06, 18, 8, 0, 6.29, 0, 1.15), 0xfff6e0, 0, hh * .18, -hl * .12, { s: [1, hh / hw * 1.05, hl / hw] });
        around(10, a => A.cone(hw * .2, hh * .26, 0xfff6e0, Math.sin(a) * hw * .97, hh * .58, Math.cos(a) * hl * .97 - hl * .12, { r: [Math.PI, 0, 0] }, 4));
        for (const [x, z] of [[.3, .1], [-.35, -.2], [0, -.6]]) A.ell(hw * .16, hw * .06, hw * .16, accent, x * hw, hh * 1.24, z * hl);
      }
    }
    if (st === 1) { neck.add(acc); acc.position.set(0, ny * .25, nz * .25); acc.gb.tor(nr * 1.12, nr * .22, accent, 0, 0, 0, { r: [na < .6 ? 0 : -na + .35, 0, 0] }, 18).cone(nr * .4, nr * .9, accent, 0, -nr * .5, nr * 1.1, { r: [Math.PI + .25, 0, 0], s: [1, 1, .4] }, 4); }
    if (st >= 3) {
      const cr = hw * .62, cy = topY + hh * .12;
      A.cyl(cr, cr * .92, hh * .28, GOLD, 0, cy, -hl * .1, { glow: god }, 12);
      around(6, (a, i) => { A.cone(cr * .28, hh * .5, GOLD, Math.sin(a) * cr * .85, cy + hh * .34, Math.cos(a) * cr * .85 - hl * .1, { glow: god }, 4); A.ico(cr * .15, i % 2 ? 0xff3b5c : 0x3bd0ff, Math.sin(a) * cr, cy, Math.cos(a) * cr - hl * .1, { glow: true }); });
      const nk = new Bone(neck, 0, ny * .1, nz * .1 + nr * .2);
      nk.gb.tor(nr * 1.15, nr * .16, GOLD, 0, 0, 0, { r: [na < .6 ? 0 : -na + .4, 0, 0] }, 20).ico(nr * .3, aura, 0, -nr * .75, nr * .95, { glow: true }, 1);
    }
    if (god) {
      const halo = new Bone(body, 0, bl * .7 * sp + bh * 1.1, -bh * .9);
      halo.gb.tor(1.25, .05, aura, 0, 0, 0, { glow: true }, 40).tor(1.05, .025, 0xffffff, 0, 0, 0, { glow: true }, 40);
      around(12, a => halo.gb.cone(.07, .35, aura, Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0, { r: [0, 0, a - 1.57], glow: true }, 4));
      halo.userData.axis = 'z'; this.spinners.push({ o: halo, speed: .5, bob: 0 });
      if (!F.has('wings')) for (const s of [-1, 1]) {  // 빛의 날개
        const w = new Bone(body, s * bw * .5, bl * .5 * sp + bh * .5, -bh * .5);
        for (let i = 0; i < 5; i++) { const a = .25 + i * .3, L = 1.9 - i * .22; w.gb.cone(.11, L, i % 2 ? aura : 0xffffff, s * Math.cos(a - .35) * L * .6, Math.sin(a - .35) * L * .6 + .1, -.15 - i * .04, { r: [0, 0, -s * (1.57 - (a - .35))], s: [1, 1, .3], glow: true }, 4); }
        this.wings.push({ o: w, phase: 1, side: s });
      }
      const orb = new Bone(this.pose, 0, by + bh * .3, 0);
      around(4, a => orb.gb.ico(.11, aura, Math.cos(a) * (bw + 1.1), 0, Math.sin(a) * (bw + 1.1), { glow: true }, 1));
      orb.userData.axis = 'y'; this.spinners.push({ o: orb, speed: 1.6, bob: .25 });
    }
    this.finalize(this.pose);
  }

  private spike(b: GeoBuilder, F: Set<string>, x: number, y: number, z: number, s: number, c: number, god: boolean, pitch = 0, side = 0) {
    const r: [number, number, number] = [-.5 - pitch * .6, 0, -side * .6];
    if (F.has('flames')) { b.cone(s * .65, s * 2.6, 0xff5a1f, x, y + s * .7, z, { r, glow: true }); b.cone(s * .35, s * 1.8, 0xffd84a, x, y + s * .8, z + s * .2, { r, glow: true }); }
    else if (F.has('ice')) b.cone(s * .5, s * 2.8, 0xbdeeff, x, y + s * .8, z, { r, glow: god, smooth: false }, 5);
    else if (F.has('crystals')) b.cone(s * .6, s * 2.9, c, x, y + s * .8, z, { r, glow: this.stage >= 2, smooth: false }, 5);
    else if (F.has('bolts')) b.add(zig(s * 1.4), this.stage >= 2 ? 0xfff06a : c, x, y + s * .6, z, { r, glow: this.stage >= 2 });
    else b.cone(s * .6, s * 1.5, c, x, y + s * .35, z, { r, glow: god }, 6);
  }

  private finalize(o: T.Object3D) {
    o.traverse(b => {
      if (!(b instanceof Bone) || b.userData.done || b.gb.empty) return;
      b.userData.done = true;
      const m = new T.Mesh(b.gb.build(), [this.toon, this.glow]); m.castShadow = true;
      queueAdd.push([b, m]);
      const lg = b.gb.litGeo();
      if (lg) queueAdd.push([b, new T.Mesh(lg, this.outline)]);
    });
    for (const [p, m] of queueAdd) p.add(m);
    queueAdd.length = 0;
  }

  // ------------------------------------------------------------ 애니메이션 (전 캐릭터 공용)
  update(dt: number, a: AnimState) {
    this.t += dt;
    const t = this.t, sc = this.root.scale.x || 1;
    const rate = Math.min(13, 3.5 + (a.speed / sc) * 1.15) * (a.speed > .3 ? 1 : 0);
    const prev = Math.sin(this.ph); this.ph += rate * dt;
    if (!a.air && a.speed > .5 && Math.sign(prev) !== Math.sign(Math.sin(this.ph))) this.onStep?.();
    const mv = Math.min(1, a.speed / (sc * 1.2 + 1)), amp = (a.run ? .85 : .6) * mv, sn = Math.sin(this.ph);
    for (const l of this.legs) l.o.rotation.x = a.air ? T.MathUtils.lerp(l.o.rotation.x, l.phase ? .7 : -.4, .2) : Math.sin(this.ph + l.phase) * amp;
    for (const l of this.arms) { const b = l.o.userData.base as number; l.o.rotation.x = b + Math.sin(this.ph + l.phase) * amp * .8 - a.bash * 1.6 - a.roar * .8; l.o.rotation.z = l.side * (.15 + a.roar * .9 + (a.air ? .6 : 0)); }
    const bob = Math.abs(Math.sin(this.ph)) * .09 * mv + Math.sin(t * 2.4) * .02;
    this.body.position.y = this.bodyY + bob;
    this.body.rotation.z = sn * .05 * mv;
    this.body.rotation.x = (a.run ? .08 : 0) * mv + a.bash * .28 * (1 - this.upright * .4) - a.roar * .18 + (a.air ? T.MathUtils.clamp(-a.vy * .012, -.25, .25) : 0);
    this.neck.rotation.x = Math.sin(t * 2.1) * .035 + Math.sin(this.ph * 2) * .05 * mv + a.bash * .38 - a.roar * .35;
    this.neck.rotation.y = mv < .1 ? Math.sin(t * .7) * .28 : 0;
    this.jaw.rotation.x = Math.max(a.roar * .65, a.bash * .4, a.breath ? .6 : 0, mv < .1 ? Math.max(0, Math.sin(t * 1.3) - .9) * 3 : 0);
    this.tail.forEach((b, i) => { b.rotation.y = Math.sin(t * 2.2 + sn * .3 * mv - i * .7) * (.14 + .1 * mv) ; b.rotation.x = (i === 0 ? (this.upright > .5 ? -.12 : .02) : .03) + Math.sin(t * 1.5 - i * .5) * .03; });
    const flap = a.air ? Math.sin(t * 14) * .7 : Math.sin(t * 2.2) * .16 + .18 + sn * .1 * mv;
    for (const w of this.wings) { w.o.rotation.z = w.side * (w.phase ? Math.sin(t * 2) * .12 : flap); w.o.rotation.y = a.air ? 0 : w.side * (w.phase ? .1 : .5); }
    for (const s of this.spinners) { (s.o.rotation as any)[s.o.userData.axis] += s.speed * dt; if (s.bob) s.o.position.y += Math.cos(t * 2) * s.bob * dt; }
    // 착지 찌그러짐
    if (this.wasAir && !a.air) this.squash = 1;
    this.wasAir = a.air; this.squash = Math.max(0, this.squash - dt * 4.5);
    const k = this.pose.userData.k as number, q = this.squash * .2 * Math.cos(this.squash * 6) + (a.air ? -.05 : 0) + a.bash * .05;
    this.pose.scale.set(k * (1 + q), k * (1 - q), k * (1 + q * .6));
    this.pose.position.z = a.bash * .22;
    this.pose.rotation.y = a.spin;
    if (this.flashT > 0) { this.flashT -= dt; this.toon.emissive.setRGB(this.flashT > 0 ? .55 : 0, 0, 0); }
  }
  flash() { this.flashT = .14; }
  /** 진화 연출용 흰색 실루엣 */
  setWhite(k: number) { this.toon.emissive.setRGB(k, k, k * .9); }
  dispose() { this.root.removeFromParent(); this.root.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose(); }); this.toon.dispose(); this.glow.dispose(); this.outline.dispose(); }
}
const queueAdd: [T.Object3D, T.Mesh][] = [];

/** 번개 모양 */
function zig(s: number) {
  const sh = new T.Shape([[-.12, 1], [.22, 1], [.08, .55], [.3, .55], [-.15, -.2], [0, .35], [-.22, .35]].map(([x, y]) => new T.Vector2(x * s, y * s)));
  const g = new T.ExtrudeGeometry(sh, { depth: .08 * s, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  return g;
}

/** 선택 화면용 썸네일을 한 장씩 그려 준다 */
export function* renderThumbs(list: CharDef[], stage: number, size = 160): Generator<[string, string]> {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(size, size);
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 50);
  sc.add(new T.HemisphereLight(0xffffff, 0xaa9988, 2.2));
  const d = new T.DirectionalLight(0xffffff, 2.2); d.position.set(2, 4, 4); sc.add(d);
  const idle: AnimState = { speed: 0, run: false, air: false, vy: 0, bash: 0, roar: 0, spin: 0, breath: false };
  for (const c of list) {
    const m = new MonsterModel(c, stage); sc.add(m.root); m.update(.01, idle); m.root.rotation.y = .6; m.root.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(m.root), ctr = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3());
    cam.position.set(ctr.x, ctr.y + .35, ctr.z + Math.max(s.x, s.y) * 2.15 + s.z * .3); cam.lookAt(ctr);
    r.render(sc, cam);
    yield [c.id, r.domElement.toDataURL('image/webp', .85)];
    m.dispose();
  }
  r.dispose(); r.forceContextLoss();
}
