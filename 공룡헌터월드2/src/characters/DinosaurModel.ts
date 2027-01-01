import * as THREE from 'three';
import { toon } from '../core/geo';
import { TAU, damp, kf, rand } from '../core/util';
import { getRig, getStarGeo, type Rig } from './DinosaurRig';
import type { Species, SpecialAnim } from './DinosaurData';

const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23a });
export type Action = 'slash' | 'smash' | 'spin' | 'bite' | SpecialAnim;
export interface AnimState {
  move: number; run: boolean; action: Action | null; t: number; alt: number;
  hit: number; stun: number; down: number; victory: boolean; tired: boolean;
}
export const newAnim = (): AnimState => ({ move: 0, run: false, action: null, t: 0, alt: 0, hit: 0, stun: 0, down: 0, victory: false, tired: false });

/** 공룡 3D 모델 + 절차적 애니메이션. 앞 방향은 +Z, 오른손은 -X */
export class DinosaurModel {
  root = new THREE.Group();
  mat = toon({ emissive: 0xffffff, emissiveIntensity: 0 }, 'skin');
  rig: Rig;
  height: number;
  slot = new THREE.Group();
  weapon: THREE.Object3D | null = null;
  private tilt = new THREE.Group();
  private head: THREE.Group; private tail: THREE.Group; private tail2: THREE.Group;
  private armYaw = new THREE.Group(); private arm = new THREE.Group(); private armL: THREE.Group | null = null;
  private legs: THREE.Group[] = [];
  private stars: THREE.Group | null = null;
  private gear: Record<'helmet' | 'armor', THREE.Object3D | null> = { helmet: null, armor: null };
  private phase = rand(0, 10); private time = rand(0, 10);

  constructor(public sp: Species, scale = sp.scale) {
    const r = this.rig = getRig(sp);
    this.height = r.height * scale;
    const mk = (g: THREE.BufferGeometry, p: readonly number[], parent: THREE.Object3D) => {
      const grp = new THREE.Group(), me = new THREE.Mesh(g, this.mat);
      me.castShadow = true; grp.add(me); grp.position.set(p[0], p[1], p[2]); parent.add(grp); return grp;
    };
    this.root.add(this.tilt); this.root.scale.setScalar(scale);
    mk(r.body, [0, 0, 0], this.tilt);
    this.head = mk(r.head, r.headP, this.tilt);
    this.tail = mk(r.tail, r.tailP, this.tilt);
    this.tail2 = mk(r.tail2, r.tail2P, this.tail);
    for (const l of r.legs) this.legs.push(mk(l.g, l.p, this.tilt));
    if (r.armL) this.armL = mk(r.armL, r.armP, this.tilt);
    this.armYaw.position.set(0, r.armP[1], 0); this.tilt.add(this.armYaw);
    this.arm.position.set(-r.armP[0], 0, r.armP[2]); this.armYaw.add(this.arm);
    mk(r.arm, [0, 0, 0], this.arm);
    this.slot.position.y = r.armLen; this.arm.add(this.slot);
    this.arm.rotation.order = 'YXZ';
  }
  setWeapon(w: THREE.Object3D | null) {
    if (this.weapon) this.slot.remove(this.weapon);
    this.weapon = w;
    if (w) this.slot.add(w);
  }
  /** 투구는 머리에, 갑옷은 등에 걸친다 */
  setGear(slot: 'helmet' | 'armor', o: THREE.Object3D | null) {
    this.gear[slot]?.removeFromParent(); this.gear[slot] = o; if (!o) return;
    const r = this.rig;
    if (slot === 'helmet') { o.position.set(...r.hatP); o.scale.setScalar(r.hatS); this.head.add(o); }
    else { o.position.set(...r.backP); o.scale.set(...r.backS); o.rotation.x = r.backTilt; this.tilt.add(o); }
  }
  setFlash(hex: number, v: number) { this.mat.emissive.setHex(hex); this.mat.emissiveIntensity = v; }

  animate(dt: number, s: AnimState) {
    this.time += dt;
    const T = this.time, t = s.t, tl = this.tilt, K = 14, mv = s.move;
    this.phase += dt * (2 + mv * (s.run ? 13 : 9)) / Math.sqrt(this.sp.scale);
    const ph = this.phase;
    // 대기 / 걷기 / 달리기
    let ty = Math.abs(Math.sin(ph)) * 0.12 * mv + Math.sin(T * 2.4) * 0.02, tp = (s.run ? 0.14 : 0.05) * mv, tyaw = 0, troll = Math.sin(ph) * 0.06 * mv;
    let hx = Math.sin(T * 2) * 0.05 + (s.run ? -0.1 : 0) * mv, hy = mv > 0.1 ? 0 : Math.sin(T * 0.7) * 0.35;
    let tailY = Math.sin(T * 2.2 + ph * 0.5) * (0.2 + mv * 0.2), tailX = 0;
    let ax = 0.7 + Math.sin(ph) * 0.15 * mv + Math.sin(T * 2) * 0.04, ay = -0.35, az = 0.35, ayw = 0, sx = 1, sy = 1;
    let legK = (s.run ? 0.95 : 0.65) * mv, armLx = Math.sin(ph) * 0.4 * mv, hard = false;

    if (s.tired && !s.action) { hx += 0.35 + Math.sin(T * 6) * 0.08; tp += 0.12; tailX -= 0.25; ty -= 0.04; sy = 1 + Math.sin(T * 6) * 0.025; ax = 1.5; }
    if (s.victory) { ty += Math.abs(Math.sin(T * 6)) * 0.7; hx = -0.45; ax = 0.05 + Math.sin(T * 12) * 0.35; az = 0.1; tyaw = Math.sin(T * 3) * 0.5; tailY = Math.sin(T * 12) * 0.5; legK = 0; }

    if (s.action) {
      hard = true;
      switch (s.action) {
        case 'slash': // 좌우 번갈아 휘두르기, 3타째는 올려치기
          if (s.alt === 2) {
            ax = kf(t, [[0, 0.7], [0.25, 2.3], [0.6, -0.5], [1, 0.7]]); ay = -0.1; az = 0; ayw = kf(t, [[0, 0], [0.25, 0.25], [0.6, 0.2], [1, 0]]);
            tp += kf(t, [[0, 0], [0.25, 0.25], [0.6, -0.3], [1, 0]]); ty += kf(t, [[0, 0], [0.6, 0.35], [1, 0]]);
          } else {
            const sw = kf(t, [[0, 0], [0.22, -1], [0.62, 1], [1, 0]]) * (s.alt ? -1 : 1);
            az = 0.1; ax = kf(t, [[0, 0.7], [0.2, 1.45], [0.75, 1.5], [1, 0.7]]);
            ay = sw; ayw = sw * 0.55 + 0.2; tyaw = sw * 0.6; tp += 0.12; hx = -0.1; tailY = -sw * 0.5;
          }
          break;
        case 'smash':
          ax = kf(t, [[0, 0.7], [0.38, -0.95], [0.5, -1.05], [0.62, 1.95], [0.8, 1.9], [1, 0.7]]); ay = 0.05; az = kf(t, [[0, 0.3], [0.38, 0], [1, 0.1]]); ayw = kf(t, [[0, 0], [0.4, 0.15], [0.62, 0.35], [1, 0]]);
          tp = kf(t, [[0, 0], [0.4, -0.35], [0.62, 0.45], [0.8, 0.4], [1, 0]]); ty += kf(t, [[0, 0], [0.3, 0], [0.48, 0.75], [0.62, 0], [1, 0]]); sy = kf(t, [[0, 1], [0.2, 0.88], [0.45, 1.1], [0.64, 0.8], [0.85, 1]]); hx = tp * -0.5; break;
        case 'spin':
          tyaw = kf(t, [[0, 0], [0.1, -0.5], [0.85, TAU * 2], [1, TAU * 2]]); ax = kf(t, [[0, 0.7], [0.12, 1.5], [0.85, 1.5], [1, 0.7]]); ay = -1.25; az = 0; troll = Math.sin(t * 30) * 0.08; tailY = 0.6; ty += 0.1; break;
        case 'bite': tp = kf(t, [[0, 0], [0.4, -0.35], [0.6, 0.4], [1, 0]]); hx = kf(t, [[0, 0], [0.4, -0.5], [0.6, 0.35], [1, 0]]); ty += kf(t, [[0, 0], [0.45, 0.25], [0.65, 0], [1, 0]]); break;
        case 'roar':
          hx = kf(t, [[0, 0], [0.25, 0.4], [0.42, -0.75], [0.8, -0.7], [1, 0]]) + (t > 0.4 && t < 0.8 ? Math.sin(T * 60) * 0.06 : 0); tp = kf(t, [[0, 0], [0.25, 0.25], [0.45, -0.3], [0.8, -0.3], [1, 0]]);
          sx = kf(t, [[0, 1], [0.45, 1.12], [0.8, 1.1], [1, 1]]); ax = kf(t, [[0, 0.7], [0.45, 0], [0.8, 0], [1, 0.7]]); break;
        case 'flurry': tyaw = Math.sin(t * 40) * 0.6; ay = Math.sin(t * 40) * 1.1; ax = 1.4; az = 0; hx = Math.cos(t * 40) * 0.25; armLx = Math.sin(t * 40) * 1.4; ty += Math.abs(Math.sin(t * 20)) * 0.2; tp = 0.25; break;
        case 'whirl': tyaw = kf(t, [[0, 0], [0.1, 0.4], [0.9, -TAU * 2], [1, -TAU * 2]]); tailY = kf(t, [[0, 0], [0.2, -0.5], [0.9, -0.5], [1, 0]]); tp = kf(t, [[0, 0], [0.2, 0.3], [0.9, 0.3], [1, 0]]); tailX = 0.25; break;
        case 'charge': tp = kf(t, [[0, 0], [0.18, -0.25], [0.3, 0.32], [0.9, 0.3], [1, 0]]); hx = kf(t, [[0, 0], [0.18, 0.3], [0.3, 0.35], [0.9, 0.3], [1, 0]]); legK = 1.2; this.phase += dt * 16; ax = 1.9; break;
        case 'stomp': {
          const u = (t * 3) % 1; ty += kf(u, [[0, 0], [0.4, 0.75], [0.65, 0], [1, 0]]); tp = kf(u, [[0, 0], [0.35, -0.3], [0.65, 0.2], [1, 0]]);
          sy = kf(u, [[0, 1], [0.4, 1.1], [0.68, 0.82], [1, 1]]); ax = kf(u, [[0, 0.7], [0.4, -0.4], [0.65, 1.8], [1, 0.7]]); break;
        }
        case 'shoot': hx = kf(t, [[0, 0], [0.2, -0.5], [0.3, 0.2], [0.5, -0.4], [0.6, 0.2], [1, 0]]); tp = -hx * 0.4; sx = 1 + Math.sin(t * 20) * 0.05; break;
        case 'leap':
          tp = kf(t, [[0, 0], [0.12, 0.3], [0.35, -0.6], [0.7, 0.5], [0.85, 0.35], [1, 0]]); sy = kf(t, [[0, 1], [0.12, 0.75], [0.3, 1.15], [0.78, 0.75], [1, 1]]);
          ax = kf(t, [[0, 0.7], [0.4, -1], [0.65, -1], [0.78, 1.9], [1, 0.7]]); legK = 0.7; break;
        case 'neck': hx = kf(t, [[0, 0], [0.4, -0.9], [0.6, 1.25], [0.75, 1.2], [1, 0]]); tp = kf(t, [[0, 0], [0.4, -0.35], [0.6, 0.15], [1, 0]]); hy = 0; break;
        case 'tailslam': tyaw = kf(t, [[0, 0], [0.35, Math.PI], [0.75, Math.PI], [1, TAU]]); tailX = kf(t, [[0, 0], [0.4, 1.1], [0.58, -0.45], [0.8, -0.3], [1, 0]]); tp = kf(t, [[0, 0], [0.4, -0.3], [0.58, 0.25], [1, 0]]); break;
        case 'sweep': tyaw = kf(t, [[0, 0], [0.15, 0.5], [0.8, -TAU], [1, -TAU]]); tailY = kf(t, [[0, 0], [0.2, 0.7], [0.5, -0.6], [1, 0]]); troll = kf(t, [[0, 0], [0.4, 0.2], [1, 0]]); tailX = 0.15; break;
        case 'headbutt': tp = kf(t, [[0, 0], [0.22, -0.4], [0.36, 0.5], [0.7, 0.45], [1, 0]]); hx = kf(t, [[0, 0], [0.22, -0.5], [0.36, 0.6], [0.7, 0.5], [1, 0]]); legK = 1; break;
        case 'punch': {
          const u = Math.sin(t * 5.2 * TAU / 1.9); tyaw = u * 0.6; armLx = -1.5 - u * 0.7; ax = 1.4 - u * 0.6; az = 0;
          tp = kf(t, [[0, 0.15], [0.65, -0.3], [0.82, 0.4], [1, 0]]); ty += kf(t, [[0.6, 0], [0.72, 0.5], [0.83, 0], [1, 0]]); break;
        }
        case 'bounce': ty += Math.sin(((t * 4) % 1) * Math.PI) * 0.4; troll = Math.sin(t * 4 * Math.PI) * 0.35; tp = 0.25; ax = 1.4; ay = Math.sin(t * 26) * 0.8; break;
      }
    }
    if (s.hit > 0) { tp -= 0.5 * s.hit; hx -= 0.5 * s.hit; troll += Math.sin(T * 50) * 0.12 * s.hit; sy *= 1 - 0.12 * s.hit; }
    if (s.stun > 0 && !s.down) { troll += Math.sin(T * 5) * 0.14; hx += 0.2; hy = Math.sin(T * 5) * 0.4; legK = 0; ax = 1.6; }
    if (s.down > 0) { const u = Math.min(1, s.down * 2.6); troll = -1.45 * u * u; ty = Math.sin(u * Math.PI) * 0.7 + 0.42 * u; tp = 0; hx = 0.2; hy = 0; legK = 0.25; tailY *= 0.4; ax = 1.7; tyaw = 0; hard = true; }

    tl.position.y = hard ? ty : damp(tl.position.y, ty, K * 1.6, dt);
    if (hard) tl.rotation.set(tp, tyaw, troll);
    else { const ry = tl.rotation.y % TAU; tl.rotation.set(damp(tl.rotation.x, tp, K, dt), Math.abs(ry) > 3 ? 0 : damp(ry, tyaw, K, dt), damp(tl.rotation.z, troll, K, dt)); }
    const wide = sx * Math.sqrt(2 - sy);
    tl.scale.set(wide, sy, wide);
    this.head.rotation.set(damp(this.head.rotation.x, hx, 22, dt), damp(this.head.rotation.y, hy, 6, dt), 0);
    this.tail.rotation.set(damp(this.tail.rotation.x, tailX, 18, dt), tailY, 0);
    this.tail2.rotation.set(tailX * 0.5, tailY * 1.2, 0);
    if (this.sp.plan === 'heli') { this.head.rotation.set(0, T * 24, 0); this.tail.rotation.set(0, tailY * 0.3, 0); this.tail2.rotation.set(T * 30, 0, 0); }
    else if (this.sp.unit && this.sp.plan !== 'soldier') this.tail.rotation.set(0, 0, 0);
    const k2 = hard ? 60 : K, r = this.arm.rotation;
    r.set(damp(r.x, ax, k2, dt), damp(r.y, ay, k2, dt), damp(r.z, az, k2, dt), 'YXZ');
    this.armYaw.rotation.y = damp(this.armYaw.rotation.y, ayw, k2, dt);
    if (this.armL) this.armL.rotation.x = damp(this.armL.rotation.x, armLx, 20, dt);
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i === 1 ? Math.PI : i === 2 ? 0.3 : 0)) * legK; });
    // 기절하면 머리 위로 별이 빙글빙글
    if (s.down > 0 || s.stun > 0) {
      if (!this.stars) {
        this.stars = new THREE.Group();
        for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(getStarGeo(), starMat); m.scale.setScalar(0.17); this.stars.add(m); }
        this.root.add(this.stars);
      }
      this.stars.visible = true; this.stars.position.y = s.down > 0 ? 1.5 : this.rig.height + 0.25;
      this.stars.children.forEach((c, i) => { const q = T * 4 + i * TAU / 4; c.position.set(Math.sin(q) * 0.75, Math.sin(q * 2) * 0.08, Math.cos(q) * 0.75); c.rotation.y = T * 5; });
    } else if (this.stars) this.stars.visible = false;
  }
  dispose() { this.mat.dispose(); this.root.removeFromParent(); }
}
