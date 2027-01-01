import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { rand } from '../core/util';
import type { CritterKind, PropKind } from '../weapons/WeaponData';
import { GameMap, mapInfo } from './GameMap';

/** 사막: 모래 언덕, 선인장, 동굴, 오아시스, 고대 화석, 모래바람 */
export class DesertMap extends GameMap {
  info = mapInfo('desert'); theme = { rock: 0xc98f55, leaf: 0x5aa84a, leaf2: 0x86c95a }; dust = 0xe8c98a;
  ground = [0xd9ab62, 0xe6bd74, 0xf2d08c]; sky = 0xf7dca4; fog: [number, number] = [32, 60];
  /** 화석 사막: 거대한 공룡 뼈 · 모래 언덕 · 붉은 협곡 · 야자수 */
  decorList: [import('./Decor').DecorKind, number][] = [['bones', 12], ['palm', 18], ['boulder', 14], ['pillar', 10], ['deadTree', 8], ['bush', 12]];
  ridges = 6; hill = 1.9; path = 0xc99a58; edge: import('./Decor').DecorKind[] = ['pillar', 'palm'];
  get dtheme() { return { leaf: 0x5aa84a, leaf2: 0x86c95a, rock: 0xb8734a, wood: 0x8a6a3a }; }
  propList: [PropKind, number][] = [['cactus', 24], ['rock', 18], ['fossil', 12], ['fruitTree', 5], ['grass', 8], ['mushroom', 4], ['pumpkin', 4], ['fishPool', 2]];
  critters: CritterKind[] = ['camel', 'camel', 'camel', 'goat', 'goat', 'rabbit', 'bird', 'bird'];
  private next = 14; private storm = 0; private dir = 1;
  protected setup() {
    this.zones = [{ x: 18, z: -12, r: 5.5, type: 'oasis' }, { x: -24, z: 14, r: 4, type: 'oasis' }];
    const add = (g: Geo, x: number, z: number, ry = 0) => { const m = new THREE.Mesh(g.build(), sharedMat); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.g.scene.add(m); };
    // 동굴
    add(new Geo().rock(5.5, 0xb87a45, 0, 2, -2, 1).rock(3.6, 0xc98f55, 5, 1.6, 0).rock(3.6, 0xa96c3a, -5, 1.6, 0).rock(3, 0xd29c60, 2, 5.5, -2).ball(2.3, 2.8, 1.2, 0x2a1a12, 0, 1.2, 3), -2, -39); this.solids.push({ x: -2, z: -40, r: 6.5 }, { x: 3, z: -39, r: 3.5 }, { x: -7, z: -39, r: 3.5 });
    // 모래 언덕
    for (const [x, z, r] of [[-30, -18, 5], [32, 8, 5.5], [12, 34, 5], [-14, 32, 4.5]]) { add(new Geo().ball(r, r * 0.32, r * 0.75, 0xe9c27a, 0, -0.2, 0).ball(r * 0.6, r * 0.25, r * 0.5, 0xf2d08c, r * 0.4, 0, r * 0.3), x, z, rand(-0.4, 0.4)); this.solids.push({ x, z, r: r * 0.72 }); }
    // 거대한 공룡 화석
    const f = new Geo(); for (let i = 0; i < 8; i++) f.ball(0.5, 0.45, 0.5, 0xfff0d2, 0, 0.35, -i * 1.1); for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { f.cyl(0.16, 0.22, 1.8, 0xfff0d2, s * 1.0, 0.8, -i * 1.15, 0, 0, s * -0.9).cyl(0.06, 0.16, 1.4, 0xfff0d2, s * 1.7, 1.9, -i * 1.15, 0, 0, s * 0.25); }
    f.box(1.7, 1.2, 2, 0xfff3d6, 0, 0.9, 1.4).box(1.2, 0.7, 1.2, 0xfff3d6, 0, 0.7, 2.8); for (const s of [-1, 1]) f.ball(0.3, 0.35, 0.2, 0x3a281a, s * 0.75, 1.2, 1.9); add(f, -12, -6, 0.7);
    for (const [x, z] of [[17, -17], [23, -10], [-28, 12]]) { const p = new Geo().cyl(0.22, 0.36, 4, 0x9a6a3a, 0, 2, 0, 0, 0, 0.12); for (let i = 0; i < 7; i++) { const a = i * 0.9; p.ball(0.35, 0.1, 1.2, i % 2 ? 0x4fa03c : 0x74c24f, Math.sin(a) - 0.2, 4, Math.cos(a), 0.35, a); } add(p, x, z); this.solids.push({ x, z, r: 0.5 }); }
    this.tufts(220, [0xb5a050, 0xc9b565], 0.35); this.ambient(160, 0xf5dca0, 0.13, [5, -0.2, 1], 0.6);
  }
  protected tick(dt: number) {
    const g = this.g, fog = g.scene.fog as THREE.Fog;
    if (this.storm > 0) { this.storm -= dt; this.ambBoost = 5 * this.dir; const p = g.player; if (p.hp > 0 && !p.action) p.pos.x += 1.3 * this.dir * dt; }
    else { this.ambBoost = this.dir; if ((this.next -= dt) <= 0) { this.next = rand(26, 36); this.storm = 8; this.dir = Math.random() < 0.5 ? 1 : -1; g.hud.banner('모래바람이 불어요!', '바람에 밀리지 않게 조심!'); } }
    const on = this.storm > 0 ? 1 : 0, k = Math.min(1, dt * 1.5); fog.near += ((on ? 12 : this.fog[0]) - fog.near) * k; fog.far += ((on ? 36 : this.fog[1]) - fog.far) * k;
  }
}
