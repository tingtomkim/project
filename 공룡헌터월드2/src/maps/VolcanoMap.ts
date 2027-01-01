import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { TAU, rand } from '../core/util';
import { sfx } from '../audio/AudioManager';
import type { CritterKind, PropKind } from '../weapons/WeaponData';
import { GameMap, mapInfo } from './GameMap';

/** 화산: 용암 호수, 붉은 균열, 주기적인 분화와 불돌 */
export class VolcanoMap extends GameMap {
  info = mapInfo('volcano'); theme = { rock: 0x3d3432, leaf: 0x6b7a3a, leaf2: 0x8f9a45 }; dust = 0x6b5750;
  ground = [0x4d3b36, 0x5c4740, 0x6e5549]; sky = 0x8a4a3a; fog: [number, number] = [30, 60];
  /** 화산 지대: 검은 화산암 절벽 · 불탄 나무 · 바위 기둥 */
  decorList: [import('./Decor').DecorKind, number][] = [['deadTree', 26], ['boulder', 20], ['pillar', 12], ['stump', 10]];
  ridges = 5; hill = 1.5; path = 0x3a2c28; edge: import('./Decor').DecorKind[] = ['deadTree', 'pillar'];
  get dtheme() { return { leaf: 0x5a3a2a, leaf2: 0xff6a2a, rock: 0x2e2826, wood: 0x2b211c }; }
  propList: [PropKind, number][] = [['rock', 26], ['burntTree', 22], ['fossil', 8], ['mushroom', 8], ['grass', 8], ['flower', 4], ['pumpkin', 5], ['carrot', 4], ['corn', 4]];
  critters: CritterKind[] = ['boar', 'boar', 'boar', 'goat', 'goat', 'bird', 'cow'];
  private next = 12; private smoke = 0; private cracks!: THREE.MeshBasicMaterial; private glow!: THREE.PointLight;
  protected setup() {
    this.zones = [{ x: -18, z: -14, r: 5.5, type: 'lava' }, { x: 20, z: -4, r: 5, type: 'lava' }, { x: -8, z: 24, r: 4.5, type: 'lava' }, { x: 12, z: 24, r: 3, type: 'lava' }, { x: 0, z: -24.5, r: 3, type: 'lava' }];
    const g = new Geo().cyl(3.2, 11, 11, 0x43342f, 0, 5.5, 0, 0, 0, 0, 11).cyl(2.6, 2.6, 0.3, 0xff6a1f, 0, 11, 0, 0, 0, 0, 11);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; g.box(0.9, 8, 0.4, i % 2 ? 0xff6a1f : 0xffa52e, Math.sin(a) * 6.6, 6, Math.cos(a) * 6.6, -Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.rock(1.6, 0x352925, Math.sin(a) * 10, 0.6, Math.cos(a) * 10); }
    const m = new THREE.Mesh(g.build(), sharedMat); m.position.set(0, 0, -38); this.g.scene.add(m); this.solids.push({ x: 0, z: -38, r: 10 });
    // 붉은 균열
    this.cracks = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.8, depthWrite: false });
    const c = new Geo(); for (let i = 0; i < 26; i++) { let x = rand(-36, 36), z = rand(-30, 36), a = rand(0, TAU); for (let k = 0; k < 4; k++) { c.box(0.22 - k * 0.04, 0.01, 1.3, 0xffffff, x, 0.05, z, 0, a, 0, 0); x += Math.sin(a) * 1.2; z += Math.cos(a) * 1.2; a += rand(-0.9, 0.9); } }
    this.g.scene.add(new THREE.Mesh(c.build(), this.cracks));
    this.hemi.color.set(0xffd9c0); this.hemi.groundColor.set(0x8a3a20); this.sun.color.set(0xffd0a0);
    this.glow = new THREE.PointLight(0xff5a1f, 60, 22, 1.6); this.g.scene.add(this.glow);
    this.tufts(160, [0x6b7a3a, 0x7a5a3a], 0.35); this.ambient(110, 0xffa060, 0.12, [0.6, 0.9, 0.2], 0.8);
  }
  protected tick(dt: number) {
    const g = this.g, p = g.player.pos; this.cracks.opacity = 0.55 + Math.sin(this.t * 2.4) * 0.3;
    const z = this.zones.reduce((a, b) => Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b); this.glow.position.set(z.x, 2.5, z.z); this.glow.intensity = 50 + Math.sin(this.t * 5) * 12;
    if ((this.smoke -= dt) <= 0) { this.smoke = 0.12; g.fx.puff(rand(-2, 2), 11.5, -38 + rand(-2, 2), 0x5a4d48, 1, 1.6, 3); if (Math.random() < 0.4) { const q = this.zones[Math.floor(Math.random() * this.zones.length)]; g.fx.puff(q.x + rand(-q.r, q.r) * 0.6, 0.2, q.z + rand(-q.r, q.r) * 0.6, 0xffb03a, 1, 0.35, 2); } }
    if ((this.next -= dt) <= 0) {
      this.next = rand(17, 24); g.hud.banner('화산이 폭발해요!', '빨간 동그라미를 피하세요'); sfx('quake'); g.fx.shake(0.6); g.fx.burst(0, 12, -38, [0xff6a1f, 0xffd23a], 24, 'chip', 12, 0.7);
      for (let i = 0; i < 6; i++) g.map.meteor(p.x + rand(-9, 9), p.z + rand(-9, 9), 2.2, 1.6 + i * 0.25, 11 + g.mlv);
    }
  }
}
