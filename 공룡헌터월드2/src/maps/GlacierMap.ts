import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { rand } from '../core/util';
import type { CritterKind, PropKind } from '../weapons/WeaponData';
import { GameMap, mapInfo } from './GameMap';

/** 빙하: 눈 덮인 나무, 얼음 바위, 얼음 호수(느려짐), 빙산, 가끔 눈보라 */
export class GlacierMap extends GameMap {
  info = mapInfo('ice'); theme = { rock: 0xb9d6e6, leaf: 0xeaf6fc, leaf2: 0xffffff }; dust = 0xeaf6ff;
  ground = [0xd6e9f3, 0xe6f2f9, 0xf6fbfe]; sky = 0xcbe4f2; fog: [number, number] = [30, 60];
  /** 설원 빙하: 눈 덮인 소나무 숲 · 얼음 기둥 · 눈 덮인 바위 절벽 */
  decorList: [import('./Decor').DecorKind, number][] = [['snowPine', 34], ['iceSpike', 18], ['boulder', 16], ['bush', 10], ['log', 6]];
  ridges = 4; hill = 1.4; path = 0xb9cfdc; edge: import('./Decor').DecorKind[] = ['snowPine'];
  get dtheme() { return { leaf: 0x2f5a44, leaf2: 0x3f6f54, rock: 0x9fb8c8, wood: 0x5a4a3a, snow: true }; }
  propList: [PropKind, number][] = [['tree', 22], ['rock', 20], ['fishPool', 6], ['fossil', 6], ['mushroom', 4], ['grass', 6]];
  critters: CritterKind[] = ['rabbit', 'rabbit', 'rabbit', 'goat', 'goat', 'bird', 'bird', 'boar'];
  private next = 16; private blizzard = 0;
  protected setup() {
    this.zones = [{ x: -20, z: 10, r: 6, type: 'water' }, { x: 18, z: -16, r: 5, type: 'water' }, { x: 8, z: 26, r: 4, type: 'water' }];
    const add = (g: Geo, x: number, z: number, ry = 0) => { const m = new THREE.Mesh(g.build(), sharedMat); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; this.g.scene.add(m); };
    // 빙산 (뾰족한 얼음 봉우리)
    for (const [x, z, s] of [[-4, -40, 1.4], [26, 30, 1], [-32, -14, 1.1], [33, -6, 0.9]]) {
      const g = new Geo().cone(3.4 * s, 9 * s, 0xcfe9f7, 0, 4.5 * s, 0, 0, 0, 0, 6).cone(2.2 * s, 6 * s, 0xffffff, 2.2 * s, 3 * s, 1 * s, 0, 0, -0.15, 5).cone(1.8 * s, 5 * s, 0xa9d4ee, -2.3 * s, 2.5 * s, 0.5 * s, 0, 0, 0.2, 5);
      add(g, x, z, rand(0, 6)); this.solids.push({ x, z, r: 3.6 * s });
    }
    // 눈사람
    for (const [x, z] of [[10, 4], [-14, -24]]) { add(new Geo().ball(0.9, 0.85, 0.9, 0xffffff, 0, 0.8, 0).ball(0.6, 0.58, 0.6, 0xffffff, 0, 2.0, 0).cone(0.08, 0.35, 0xff8a2a, 0, 2.05, 0.6, 1.57).ball(0.06, 0.06, 0.04, 0x2b1d14, 0.2, 2.2, 0.52).ball(0.06, 0.06, 0.04, 0x2b1d14, -0.2, 2.2, 0.52).cyl(0.62, 0.62, 0.14, 0xd9452f, 0, 1.6, 0), x, z); this.solids.push({ x, z, r: 0.9 }); }
    this.tufts(300, [0xcfe3ee, 0xe9f4fa], 0.3); this.ambient(220, 0xffffff, 0.16, [0.6, -1.6, 0.3], 0.8);
  }
  protected tick(dt: number) {
    const g = this.g, fog = g.scene.fog as THREE.Fog;
    if (this.blizzard > 0) { this.blizzard -= dt; this.ambBoost = 6; }
    else { this.ambBoost = 1; if ((this.next -= dt) <= 0) { this.next = rand(28, 38); this.blizzard = 8; g.hud.banner('눈보라가 불어요!', '앞이 잘 안 보여요. 조심!'); } }
    const on = this.blizzard > 0, k = Math.min(1, dt * 1.5); fog.near += ((on ? 8 : this.fog[0]) - fog.near) * k; fog.far += ((on ? 28 : this.fog[1]) - fog.far) * k;
  }
}
