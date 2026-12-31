import * as THREE from 'three';
import { toon } from '../core/geo';
import { TAU, damp, rand } from '../core/util';
import { getRig, getStarGeo, type Rig } from './DinosaurRig';
import { SKINS, dressUp } from './Skins';
import type { Species } from './DinosaurData';

const TINT = new THREE.Color();
const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23a });
/** eat·hit·roar 는 1→0 으로 줄어드는 진행도, down 은 쓰러진 뒤 흐른 시간(초) */
export interface AnimState { move: number; run: boolean; dash: boolean; air: boolean; eat: number; hit: number; roar: number; stun: boolean; slip: boolean; tired: boolean; down: number; victory: boolean }
export const newAnim = (): AnimState => ({ move: 0, run: false, dash: false, air: false, eat: 0, hit: 0, roar: 0, stun: false, slip: false, tired: false, down: 0, victory: false });

/** 공룡 3D 모델 + 절차적 애니메이션. 앞 방향은 +Z */
export class DinosaurModel {
  root = new THREE.Group(); mat = toon({ emissive: 0xffffff, emissiveIntensity: 0 }); rig: Rig;
  private tilt = new THREE.Group(); private core: THREE.Group; private head: THREE.Group; private tail: THREE.Group; private tail2: THREE.Group;
  private arms: THREE.Group[] = []; private legs: THREE.Group[] = []; private stars: THREE.Group | null = null;
  private phase = rand(0, 10); private time = rand(0, 10);

  constructor(public sp: Species, scale = sp.scale) {
    const r = this.rig = getRig(sp);
    const mk = (g: THREE.BufferGeometry, p: readonly number[], parent: THREE.Object3D, flip = false) => {
      const grp = new THREE.Group(), me = new THREE.Mesh(g, this.mat); me.castShadow = true; if (flip) me.scale.x = -1;
      grp.add(me); grp.position.set(p[0], p[1], p[2]); parent.add(grp); return grp;
    };
    this.root.add(this.tilt); this.root.scale.setScalar(scale);
    this.core = mk(r.body, [0, 0, 0], this.tilt);
    this.head = mk(r.head, r.headP, this.tilt); this.tail = mk(r.tail, r.tailP, this.tilt); this.tail2 = mk(r.tail2, r.tail2P, this.tail);
    for (const l of r.legs) this.legs.push(mk(l.g, l.p, this.tilt));
    if (r.armL) this.arms = [mk(r.armL, r.armP, this.tilt), mk(r.armL, [-r.armP[0], r.armP[1], r.armP[2]], this.tilt, true)];
    this.setSkin(0);
  }
  tier = -1; private skinTint = 0xffffff; private deco: THREE.Object3D[] = [];
  /** 성장 단계: 0 아기 1 성장 2 청년 3 성체 4 왕 5 신. 머리·몸통·꼬리 비율과 색, 장식이 함께 바뀐다 */
  setSkin(tier: number, wear = true) { if (tier === this.tier) return; this.tier = tier; for (const o of this.deco) o.removeFromParent(); this.deco = wear ? dressUp(tier, this.rig, this.head, this.tilt) : []; const k = SKINS[tier]; this.head.scale.setScalar(this.sp.plan === 'sauropod' ? 1 - (k.head - 1) * 0.7 : k.head); /* 목이 긴 공룡은 아기 때 목이 짧다 */ this.tail.scale.setScalar(k.tail); this.core.scale.set(k.body, 1, 1); this.paint(); this.setFlash(0, 0); }
  /** 보스는 성장 단계 색 대신 자기 색으로 빛난다 */
  aura: number | null = null;
  /** 꾸미기 색 (보스·주간 보상) */
  setTint(hex: number) { this.skinTint = hex; this.paint(); }
  private paint() { this.mat.color.setHex(this.skinTint).multiply(TINT.setHex(this.aura === null ? SKINS[Math.max(0, this.tier)].tint : 0xffffff)); }
  /** 은신·땅굴 표현 */
  setAlpha(v: number) { const t = v < 0.99; if (this.mat.transparent !== t) { this.mat.transparent = t; this.mat.needsUpdate = true; } this.mat.opacity = v; for (const o of this.deco) o.visible = v > 0.6; }
  /** 잠깐 번쩍임. 없을 때는 변신 단계의 은은한 색을 띤다 */
  setFlash(hex: number, v: number) { const s = SKINS[Math.max(0, this.tier)]; const pw = this.aura === null ? s.power : 0.22; if (v < pw) { hex = this.aura ?? s.glow; v = pw; } this.mat.emissive.setHex(hex); this.mat.emissiveIntensity = v; }

  animate(dt: number, s: AnimState) {
    this.time += dt;
    const T = this.time, sp = this.sp, tl = this.tilt, mv = s.move, heavy = sp.plan === 'sauropod';
    this.phase += dt * (2 + mv * (s.run || s.dash ? 14 : 9.5)) * sp.freq; const ph = this.phase;
    // 대기 · 걷기 · 달리기: 공룡마다 빠르기·튐·흔들림이 다르다
    let ty = Math.abs(Math.sin(ph)) * sp.bounce * mv * (s.run ? 1.6 : 1) + Math.sin(T * 2.4) * 0.02, tp = (s.run ? 0.15 : 0.04) * mv, tyaw = 0, troll = Math.sin(ph) * sp.sway * mv;
    let hx = Math.sin(T * 2) * 0.05 + Math.sin(ph * 2) * 0.06 * mv - (s.run ? 0.1 : 0), hy = mv > 0.1 ? 0 : Math.sin(T * 0.7) * 0.4;
    let tailY = Math.sin(T * 2.2 + ph * 0.5) * (0.2 + mv * 0.22), tailX = s.run ? 0.15 : 0, legK = (s.run ? 0.95 : 0.65) * mv * (heavy ? 0.75 : 1), armX = Math.sin(ph) * 0.45 * mv, sy = 1;
    if (s.tired) { hx += 0.3 + Math.sin(T * 6) * 0.08; tp += 0.1; tailX -= 0.2; }
    if (s.dash) { tp = 0.35; hx = -0.2; tailX = 0.4; legK = 1.1; }
    if (s.slip) { tyaw = Math.sin(T * 12) * 0.7; troll = Math.sin(T * 15) * 0.3; legK = 1; this.phase += dt * 20; armX = Math.sin(T * 25); }
    if (s.air) { tp = -0.25; legK = 0.5; tailX = -0.4; armX = -2 + Math.sin(T * 20) * 0.4; hx = -0.3; }
    if (s.eat > 0) { const u = Math.sin(s.eat * Math.PI); hx += u * (heavy ? 1.1 : 0.8) + Math.sin(s.eat * 25) * 0.12; tp += u * 0.22; sy = 1 + Math.sin(s.eat * Math.PI * 2) * 0.1; }
    if (s.roar > 0) { const u = Math.sin(s.roar * Math.PI); hx -= u * 0.7 + Math.sin(T * 60) * 0.05; tp -= u * 0.3; sy *= 1 + u * 0.08; armX = -1.4 * u; }
    if (s.hit > 0) { tp -= 0.5 * s.hit; hx -= 0.4 * s.hit; troll += Math.sin(T * 50) * 0.12 * s.hit; sy *= 1 - 0.15 * s.hit; }
    if (s.stun) { troll += Math.sin(T * 5) * 0.16; hx += 0.25; hy = Math.sin(T * 5) * 0.5; legK = 0; }
    if (s.victory) { const j = Math.abs(Math.sin(T * 5)); ty += j * 0.9; hx = -0.45 - j * 0.2; tyaw = Math.sin(T * 2.5) * 0.6; tailY = Math.sin(T * 12) * 0.5; legK = 0.3; armX = -1.8 + Math.sin(T * 14) * 0.5; sy = 0.92 + j * 0.14; }
    if (s.down > 0) { const u = Math.min(1, s.down * 1.4); tyaw = s.down * 13 * (1 - u * 0.5); troll = -1.4 * u; ty = Math.sin(Math.min(1, s.down * 1.8) * Math.PI) * 1.6 + 0.4 * u; tp = 0; hx = 0.2; legK = 0.3; }

    tl.position.y = damp(tl.position.y, ty, 22, dt);
    if (s.down > 0) tl.rotation.set(tp, tyaw, troll); else tl.rotation.set(damp(tl.rotation.x, tp, 14, dt), damp(tl.rotation.y, tyaw, 14, dt), damp(tl.rotation.z, troll, 14, dt));
    const wide = Math.sqrt(Math.max(0.5, 2 - sy)); tl.scale.set(wide, sy, wide);
    this.head.rotation.set(damp(this.head.rotation.x, hx, 20, dt), damp(this.head.rotation.y, hy, 6, dt), 0);
    this.tail.rotation.set(damp(this.tail.rotation.x, tailX, 14, dt), tailY, 0); this.tail2.rotation.set(tailX * 0.5, tailY * 1.2, 0);
    this.arms.forEach((a, i) => a.rotation.x = damp(a.rotation.x, i && !s.air && !s.victory && s.roar <= 0 ? -armX : armX, 20, dt));
    const P = [0, Math.PI, 0.4, Math.PI + 0.4]; // 대각선 걸음
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + P[i]) * legK; });
    if (s.down > 0 || s.stun) { // 머리 위로 별이 빙글빙글
      if (!this.stars) { this.stars = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(getStarGeo(), starMat); m.scale.setScalar(0.18); this.stars.add(m); } this.root.add(this.stars); }
      this.stars.visible = true; this.stars.position.y = s.down > 0 ? 1.8 : this.rig.height + 0.25;
      this.stars.children.forEach((c, i) => { const q = T * 4 + i * TAU / 4; c.position.set(Math.sin(q) * 0.8, Math.sin(q * 2) * 0.08, Math.cos(q) * 0.8); c.rotation.y = T * 5; });
    } else if (this.stars) this.stars.visible = false;
  }
  dispose() { this.mat.dispose(); this.root.removeFromParent(); }
}
