import { AnimationClip, Box3, Group, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { GeoBuilder, type V3 } from '../assets/GeoBuilder';
import { buildClips } from './DinoAnimations';
import type { SpeciesDef, SpeciesId } from './SpeciesData';

/**
 * GLB 가 없을 때 쓰는 직접 만든 3D 공룡.
 * 관절(노드) 이름이 애니메이션 클립과 맞물리므로 이름을 바꾸면 DinoAnimations 도 같이 바꿔야 한다.
 *   body / neck / head / jaw / tail1~3 / legBL·legBR(+shin) / armL·armR (두 발) / legFL·legFR(+shin) (네 발)
 */
export interface DinoTemplate { root: Group; clips: AnimationClip[]; height: number; length: number }

const templates = new Map<SpeciesId, DinoTemplate>();
let sharedMaterial: MeshStandardMaterial | null = null;

export function dinoMaterial(): MeshStandardMaterial {
  return (sharedMaterial ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 }));
}

const WHITE = '#ffffff', BLACK = '#1b1b1b', IVORY = '#fff4d6', DARK = '#3a2a1a';
const PI = Math.PI;

class Kit {
  readonly root = new Group();
  private builders = new Map<Object3D, GeoBuilder>();
  node(name: string, parent: Object3D, pos: V3): Group {
    const g = new Group();
    g.name = name;
    g.position.set(pos[0], pos[1], pos[2]);
    parent.add(g);
    return g;
  }
  geo(node: Object3D): GeoBuilder {
    let b = this.builders.get(node);
    if (!b) this.builders.set(node, (b = new GeoBuilder()));
    return b;
  }
  finish(): void {
    for (const [node, b] of this.builders) {
      if (b.empty) continue;
      const mesh = new Mesh(b.build(), dinoMaterial());
      mesh.castShadow = true;
      mesh.name = `${node.name}_mesh`;
      node.add(mesh);
    }
  }
}

function eyes(b: GeoBuilder, def: SpeciesDef, x: number, y: number, z: number, r: number): void {
  const angry = def.features.includes('angry');
  for (const s of [1, -1]) {
    b.add('sphere', angry ? '#ffe35a' : WHITE, [x, y, z * s], r);
    b.add('sphere', BLACK, [x + r * 0.45, y + r * 0.08, (z + r * 0.55) * s], r * 0.55);
    b.add('sphere', WHITE, [x + r * 0.7, y + r * 0.42, (z + r * 0.95) * s], r * 0.17);
    if (angry) b.add('box', DARK, [x + r * 0.1, y + r * 1.05, z * s], [r * 2.2, r * 0.38, r * 0.7], [0, 0, -0.45]);
  }
}

function tail(k: Kit, body: Object3D, def: SpeciesDef, at: V3, thick: number, long: number): void {
  const { main, accent } = def.colors;
  const f = new Set(def.features);
  const t1 = k.node('tail1', body, at);
  k.geo(t1).add('sphere', main, [-0.42 * long, 0, 0], [0.62 * long, 0.42 * thick, 0.4 * thick]);
  const t2 = k.node('tail2', t1, [-0.8 * long, 0.02, 0]);
  k.geo(t2).add('sphere', main, [-0.38 * long, 0, 0], [0.52 * long, 0.28 * thick, 0.26 * thick]);
  const t3 = k.node('tail3', t2, [-0.72 * long, 0, 0]);
  const b3 = k.geo(t3);
  b3.add('sphere', main, [-0.3 * long, 0, 0], [0.45 * long, 0.17 * thick, 0.16 * thick]);
  b3.add('cone', main, [-0.62 * long, 0, 0], [0.12 * thick, 0.45 * long, 0.12 * thick], [0, 0, PI / 2]);
  if (f.has('backSpikes')) {
    k.geo(t1).add('cone', accent, [-0.3, 0.38 * thick, 0], [0.1, 0.22, 0.07], [0, 0, 0.3]);
    k.geo(t2).add('cone', accent, [-0.25, 0.25 * thick, 0], [0.08, 0.18, 0.06], [0, 0, 0.3]);
  }
  if (f.has('club')) b3.add('dodec', accent, [-0.72 * long, 0, 0], [0.32, 0.24, 0.34]);
  if (f.has('plates')) for (const s of [1, -1]) {
    b3.add('cone', IVORY, [-0.55 * long, 0.08, 0.1 * s], [0.05, 0.42, 0.05], [0.9 * s, 0, 0.5]);
    b3.add('cone', IVORY, [-0.3 * long, 0.08, 0.1 * s], [0.05, 0.38, 0.05], [0.7 * s, 0, 0.4]);
  }
  if (f.has('armor')) k.geo(t2).add('cone', accent, [-0.3, 0, 0.22], [0.06, 0.2, 0.06], [PI / 2, 0, 0]).add('cone', accent, [-0.3, 0, -0.22], [0.06, 0.2, 0.06], [-PI / 2, 0, 0]);
}

function buildBiped(k: Kit, def: SpeciesDef): number {
  const { main, belly, accent } = def.colors;
  const f = new Set(def.features);
  const raptor = f.has('sickle'), pachy = f.has('dome'), para = f.has('crest');
  const bodyY = raptor || pachy ? 1.45 : 1.65;
  const torso: V3 = raptor ? [1.05, 0.6, 0.5] : pachy ? [0.95, 0.72, 0.62] : para ? [1.1, 0.78, 0.68] : [1.25, 0.85, 0.75];
  const body = k.node('body', k.root, [0, bodyY, 0]);
  const B = k.geo(body);
  B.add('sphere', main, [0, 0, 0], torso);
  B.add('sphere', belly, [0.18, -torso[1] * 0.26, 0], [torso[0] * 0.78, torso[1] * 0.72, torso[2] * 0.88]);
  if (f.has('backSpikes')) for (let i = 0; i < 4; i++) B.add('cone', accent, [-0.55 + i * 0.35, torso[1] * 0.9 - Math.abs(i - 1.5) * 0.06, 0], [0.12, 0.28, 0.08], [0, 0, 0.25]);
  if (raptor) for (let i = 0; i < 4; i++) B.add('cone', accent, [-0.5 + i * 0.28, torso[1] * 0.85, 0], [0.08, 0.3, 0.05], [0, 0, 0.6]);

  // 목·머리
  const neck = k.node('neck', body, [torso[0] * 0.72, torso[1] * 0.42, 0]);
  k.geo(neck).add('sphere', main, [0.12, 0.15, 0], raptor ? [0.3, 0.45, 0.28] : [0.45, 0.52, 0.42]);
  const head = k.node('head', neck, [0.32, raptor ? 0.5 : 0.45, 0]);
  const H = k.geo(head);
  const hs = raptor ? 0.78 : pachy ? 0.85 : 1;
  H.add('sphere', main, [0.3 * hs, 0.05, 0], [0.6 * hs, 0.44 * hs, 0.46 * hs]);
  H.add('sphere', main, [0.75 * hs, -0.03, 0], [0.5 * hs, para ? 0.24 : 0.3 * hs, 0.36 * hs]);
  if (para) H.add('sphere', belly, [1.12, -0.1, 0], [0.26, 0.1, 0.24]);
  eyes(H, def, 0.36 * hs, 0.2 * hs, 0.3 * hs, (raptor ? 0.13 : 0.16) * (def.role === 'ally' ? 1.25 : 1));
  for (const s of [1, -1]) H.add('sphere', DARK, [1.18 * hs, 0.1 * hs, 0.12 * s], 0.04);
  if (!pachy && !para) for (const x of [0.55, 0.78, 1.0]) for (const s of [1, -1]) H.add('cone', IVORY, [x * hs, -0.2 * hs, 0.24 * hs * s], [0.05, 0.13, 0.05], [PI, 0, 0]);
  if (pachy) {
    H.add('sphere', accent, [0.28, 0.32, 0], [0.48, 0.4, 0.44]);
    for (let i = 0; i < 5; i++) H.add('sphere', IVORY, [0.0 + i * 0.12, 0.08 + Math.sin(i) * 0.05, 0.38 * (i % 2 ? 1 : -1)], 0.06);
  }
  if (para) H.add('taper', accent, [0.1, 0.35, 0], [0.12, 1.15, 0.1], [0, 0, 2.15]);
  if (raptor) for (let i = 0; i < 3; i++) H.add('cone', accent, [-0.05 - i * 0.1, 0.35 - i * 0.05, 0], [0.06, 0.32, 0.04], [0, 0, 1.0 + i * 0.25]);
  const jaw = k.node('jaw', head, [0.2 * hs, -0.18 * hs, 0]);
  const J = k.geo(jaw);
  J.add('sphere', belly, [0.45 * hs, -0.06, 0], [0.58 * hs, 0.15, 0.33 * hs]);
  if (!pachy && !para) for (const x of [0.4, 0.62, 0.82]) for (const s of [1, -1]) J.add('cone', IVORY, [x * hs, 0.04, 0.22 * hs * s], [0.04, 0.1, 0.04]);

  // 팔
  for (const [name, s] of [['armL', 1], ['armR', -1]] as const) {
    const arm = k.node(name, body, [torso[0] * 0.55, -0.12, torso[2] * 0.68 * s]);
    const A = k.geo(arm);
    const len = raptor ? 0.42 : 0.28;
    A.add('sphere', main, [0.08, -len * 0.6, 0], [0.11, len, 0.11], [0, 0, 0.5]);
    A.add('cone', IVORY, [0.28 + len * 0.3, -len * 1.2, 0], [0.04, 0.12, 0.04], [0, 0, -2.2]);
    if (raptor) A.add('cone', accent, [-0.05, -0.2, 0], [0.06, 0.4, 0.03], [0, 0, 2.6]);
  }

  // 다리 (발바닥이 y=0 에 닿도록 정강이 길이를 계산)
  const hipY = -0.25, L1 = raptor || pachy ? 0.68 : 0.8, foot = 0.1;
  const L2 = bodyY + hipY - L1 - foot;
  for (const [name, s] of [['BL', 1], ['BR', -1]] as const) {
    const leg = k.node(`leg${name}`, body, [-0.1, hipY, torso[2] * 0.62 * s]);
    k.geo(leg).add('sphere', main, [0.02, -L1 * 0.42, 0], [raptor ? 0.32 : 0.42, L1 * 0.62, raptor ? 0.26 : 0.32]);
    const shin = k.node(`shin${name}`, leg, [0.05, -L1, 0]);
    const S = k.geo(shin);
    S.add('sphere', main, [0, -L2 * 0.45, 0], [0.16, L2 * 0.62, 0.16]);
    S.add('sphere', main, [0.16, -L2, 0], [0.32, foot, 0.22]);
    for (const z of [-0.12, 0, 0.12]) S.add('cone', IVORY, [0.46, -L2 - 0.02, z], [0.04, 0.12, 0.04], [0, 0, -PI / 2]);
    if (raptor) S.add('cone', accent, [0.2, -L2 + 0.12, 0], [0.05, 0.25, 0.05], [0, 0, -0.5]);
  }
  tail(k, body, def, [-torso[0] * 0.82, 0.06, 0], raptor ? 0.8 : 1, raptor ? 1.15 : 1);
  return bodyY;
}

function buildQuad(k: Kit, def: SpeciesDef): number {
  const { main, belly, accent } = def.colors;
  const f = new Set(def.features);
  const longNeck = f.has('longNeck'), armor = f.has('armor');
  const bodyY = longNeck ? 1.35 : 1.15;
  const torso: V3 = armor ? [1.15, 0.6, 0.85] : longNeck ? [1.15, 0.8, 0.72] : [1.1, 0.72, 0.7];
  const body = k.node('body', k.root, [0, bodyY, 0]);
  const B = k.geo(body);
  B.add('sphere', main, [0, 0, 0], torso);
  B.add('sphere', belly, [0.05, -torso[1] * 0.3, 0], [torso[0] * 0.85, torso[1] * 0.68, torso[2] * 0.9]);
  if (f.has('plates')) for (let i = 0; i < 6; i++) {
    const x = -0.85 + i * 0.32, h = 0.26 + Math.sin((i / 5) * PI) * 0.18;
    B.add('ico0', accent, [x, torso[1] * 0.88 + h * 0.6, (i % 2 ? 0.07 : -0.07)], [0.2, h, 0.05]);
  }
  if (armor) {
    for (let i = 0; i < 5; i++) for (const z of [-0.45, 0, 0.45]) B.add('sphere', accent, [-0.75 + i * 0.36, torso[1] * 0.8 - Math.abs(z) * 0.35, z], 0.11);
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) B.add('cone', IVORY, [-0.6 + i * 0.4, 0.05, torso[2] * 0.95 * s], [0.07, 0.26, 0.07], [PI / 2 * s, 0, 0]);
  }

  const neck = k.node('neck', body, longNeck ? [0.85, 0.35, 0] : [0.92, 0.12, 0]);
  const N = k.geo(neck);
  let headPos: V3 = [0.4, 0.08, 0];
  if (longNeck) {
    for (let i = 0; i < 5; i++) N.add('sphere', main, [0.12 * i, 0.3 * i, 0], [0.34 - i * 0.03, 0.34, 0.3 - i * 0.025]);
    headPos = [0.68, 1.42, 0];
  } else N.add('sphere', main, [0.12, 0.05, 0], [0.4, 0.38, 0.36]);
  const head = k.node('head', neck, headPos);
  const H = k.geo(head);
  const hs = longNeck ? 0.82 : 1;
  H.add('sphere', main, [0.22 * hs, 0.02, 0], [0.42 * hs, 0.34 * hs, 0.34 * hs]);
  H.add('sphere', main, [0.52 * hs, -0.08 * hs, 0], [0.3 * hs, 0.22 * hs, 0.27 * hs]);
  eyes(H, def, 0.25 * hs, 0.15 * hs, 0.24 * hs, 0.15 * hs);
  for (const s of [1, -1]) H.add('sphere', DARK, [0.78 * hs, -0.02, 0.1 * s], 0.035);
  if (f.has('horns')) {
    for (const s of [1, -1]) H.add('cone', IVORY, [0.28, 0.28, 0.16 * s], [0.06, 0.5, 0.06], [0, 0, -0.95]);
    H.add('cone', IVORY, [0.66, 0.08, 0], [0.06, 0.22, 0.06], [0, 0, -0.5]);
    H.add('cone', '#ffcf8a', [0.8, -0.14, 0], [0.09, 0.16, 0.09], [0, 0, -2.2]);
  }
  if (f.has('frill')) {
    H.add('cyl', accent, [-0.02, 0.22, 0], [0.58, 0.07, 0.62], [0, 0, PI / 2 + 0.55]);
    for (let i = 0; i < 7; i++) {
      const a = -1.3 + (i / 6) * 2.6;
      H.add('sphere', IVORY, [-0.12, 0.22 + Math.cos(a) * 0.55, Math.sin(a) * 0.6], 0.07);
    }
  }
  if (armor) H.add('cone', accent, [0.05, 0.2, 0.25], [0.06, 0.18, 0.06], [0.8, 0, 0.6]).add('cone', accent, [0.05, 0.2, -0.25], [0.06, 0.18, 0.06], [-0.8, 0, 0.6]);
  const jaw = k.node('jaw', head, [0.3 * hs, -0.16 * hs, 0]);
  k.geo(jaw).add('sphere', belly, [0.2 * hs, -0.03, 0], [0.3 * hs, 0.1, 0.22 * hs]);

  // 네 다리
  const hipY = -0.35, L1 = 0.45, foot = 0.1;
  const L2 = bodyY + hipY - L1 - foot;
  const fx = torso[0] * 0.55, bx = -torso[0] * 0.55, z = torso[2] * 0.6;
  for (const [name, x, s] of [['FL', fx, 1], ['FR', fx, -1], ['BL', bx, 1], ['BR', bx, -1]] as const) {
    const leg = k.node(`leg${name}`, body, [x, hipY, z * s]);
    k.geo(leg).add('sphere', main, [0, -L1 * 0.4, 0], [0.3, L1 * 0.75 + 0.12, 0.28]);
    const shin = k.node(`shin${name}`, leg, [0, -L1, 0]);
    const S = k.geo(shin);
    S.add('cyl', main, [0, -L2, 0], [0.2, L2, 0.2]);
    S.add('sphere', main, [0.05, -L2, 0], [0.26, foot, 0.25]);
    for (const zz of [-0.12, 0, 0.12]) S.add('sphere', IVORY, [0.27, -L2 - 0.02, zz], 0.055);
  }
  tail(k, body, def, [-torso[0] * 0.85, 0.08, 0], armor ? 0.85 : 0.9, longNeck ? 1.35 : 1);
  return bodyY;
}

/** 공룡 종마다 한 번만 만들고, 이후에는 clone() 으로 지오메트리를 공유한다 */
export function getDinoTemplate(def: SpeciesDef): DinoTemplate {
  const hit = templates.get(def.id);
  if (hit) return hit;
  const k = new Kit();
  k.root.name = `dino_${def.id}`;
  const bodyY = def.plan === 'biped' ? buildBiped(k, def) : buildQuad(k, def);
  k.finish();
  const box = new Box3().setFromObject(k.root);
  const size = box.getSize(new Vector3());
  const t: DinoTemplate = { root: k.root, clips: buildClips(def.plan, bodyY), height: size.y, length: size.x };
  templates.set(def.id, t);
  return t;
}

export function disposeDinoTemplates(): void {
  for (const t of templates.values()) t.root.traverse(o => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose(); });
  templates.clear();
  sharedMaterial?.dispose();
  sharedMaterial = null;
}
