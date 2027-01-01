import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { TAU, pick, rand } from '../core/util';
import type { CritterKind, PropKind } from '../weapons/WeaponData';
import { GameMap, mapInfo } from './GameMap';

/** 선사시대 원시림: 고대 거목 · 고사리 군락 · 절벽 협곡 · 호수와 강 · 쓰러진 고목 · 나비 */
export class GrasslandMap extends GameMap {
  info = mapInfo('grass'); theme = { rock: 0x8e887c, leaf: 0x3f7a30, leaf2: 0x6a9a3a }; dust = 0xb8a57a;
  ground = [0x4d7430, 0x648a39, 0x85a24a]; sky = 0xcfe3d6; fog: [number, number] = [30, 78];
  decorList: [import('./Decor').DecorKind, number][] = [['giantTree', 16], ['jungleTree', 14], ['pine', 14], ['boulder', 18], ['bush', 40], ['fern', 120], ['log', 12], ['stump', 10], ['pillar', 4]];
  ridges = 4; hill = 1.3; path = 0xa88c5c;
  propList: [PropKind, number][] = [['tree', 26], ['fruitTree', 9], ['rock', 12], ['grass', 22], ['flower', 24], ['pumpkin', 9], ['carrot', 10], ['mushroom', 9], ['corn', 8], ['fishPool', 3]];
  critters: CritterKind[] = ['goat', 'goat', 'cow', 'cow', 'cow', 'rabbit', 'rabbit', 'rabbit', 'bird', 'bird', 'boar'];
  private flies: { g: THREE.Group; a: THREE.Mesh; b: THREE.Mesh; x: number; z: number; ph: number }[] = [];
  protected setup() {
    // 큰 호수 + 구불구불한 강 + 작은 연못들
    this.zones = [{ x: -34, z: -8, r: 10, type: 'water' }, { x: 38, z: 26, r: 7.5, type: 'water' }];
    // 호수에서 흘러나가는 강: 원을 겹쳐 이어 붙인다
    for (let u = 0.08; u <= 1; u += 0.035) this.zones.push({ x: -34 + u * 30 + Math.sin(u * 7) * 6, z: -8 - u * 62 + Math.cos(u * 5) * 4, r: 3.1 + Math.sin(u * 11) * 0.5, type: 'water' });
    // 거대한 나무
    const g = new Geo().cyl(1.8, 2.8, 8, 0x7d5230, 0, 4, 0, 0, 0, 0, 12); for (let i = 0; i < 6; i++) { const a = i * 1.05; g.cone(0.9, 4, 0x6b4526, Math.sin(a) * 2.4, 0.5, Math.cos(a) * 2.4, -Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, 6); }
    for (const [x, y, z, r] of [[0, 9, 0, 4.2], [3, 8, 1.5, 2.8], [-3, 8.2, 1, 3], [0.5, 8.2, 3, 2.6], [0, 11.5, 0, 3]]) g.ball(r, r * 0.75, r, y > 9 ? 0x74c24f : 0x4fa03c, x, y, z);
    for (let i = 0; i < 14; i++) g.ball(0.35, 0.35, 0.35, 0xf0452f, Math.sin(i * 2.4) * 3.9, 7 + (i % 5) * 0.8, 1 + Math.cos(i * 2.4) * 2.8);
    const m = new THREE.Mesh(g.build(), sharedMat); m.position.set(6, this.hAt(6, -58), -58); m.castShadow = true; this.g.scene.add(m); this.solids.push({ x: 6, z: -58, r: 5, cover: true });
    this.tufts(5200, [0x4f8a34, 0x77a544, 0x648f3a, 0x8aa84e]); this.ambient(60, 0xffc4dc, 0.22, [1.6, -0.5, 0.4], 1.2);
    const wing = new THREE.CircleGeometry(0.18, 8); wing.translate(0.17, 0, 0);
    for (let i = 0; i < 12; i++) { const mat = new THREE.MeshBasicMaterial({ color: pick([0xffd93a, 0xff8fc0, 0x7fd0ff, 0xffffff]), side: THREE.DoubleSide }), f = new THREE.Group(), a = new THREE.Mesh(wing, mat), b = new THREE.Mesh(wing, mat); f.add(a, b); this.g.scene.add(f); this.flies.push({ g: f, a, b, x: rand(-25, 25), z: rand(-25, 25), ph: rand(0, TAU) }); }
  }
  protected tick() {
    for (const f of this.flies) { const t = this.t + f.ph; f.g.position.set(f.x + Math.sin(t * 0.6) * 4, 1.3 + Math.sin(t * 2.3) * 0.5, f.z + Math.cos(t * 0.47) * 4); f.g.rotation.set(-1.1, t * 0.6, 0); const w = Math.sin(t * 16) * 1.1; f.a.rotation.y = w; f.b.rotation.y = Math.PI - w; }
  }
}
