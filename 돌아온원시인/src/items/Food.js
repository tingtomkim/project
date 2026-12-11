import * as THREE from 'three';
import data from '../data/foods.json';
import { Geo, mesh } from '../core/Geo.js';

/** 음식 정보 (data/foods.json) 와 음식별 3D 모델 */
export const FOODS = data;
const BY = new Map(FOODS.map((f) => [f.id, f]));
export const foodById = (id) => BY.get(id);

const BUILD = {
  meat: (g) => { g.ball(0.26, 0.2, 0.17, 0xc8553d, 0.05, 0, 0).ball(0.2, 0.15, 0.14, 0xe07a5f, 0.1, 0.04, 0.03).cyl(0.045, 0.045, 0.32, 0xf3ead2, -0.24, 0, 0, 0, 0, Math.PI / 2).ball(0.07, 0.06, 0.06, 0xf3ead2, -0.41, 0.03, 0).ball(0.07, 0.06, 0.06, 0xf3ead2, -0.41, -0.04, 0); },
  apple: (g) => { g.ball(0.2, 0.19, 0.2, 0xe63946, 0, 0, 0).ball(0.06, 0.05, 0.03, 0xff8a8a, -0.08, 0.08, 0.16).cyl(0.015, 0.02, 0.12, 0x5e3b1c, 0, 0.22, 0).box(0.12, 0.02, 0.06, 0x6a994e, 0.07, 0.24, 0, 0, 0, 0.4, 0.4); },
  banana: (g) => { for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; g.ball(0.075, 0.075, 0.075, 0xf4d35e, Math.sin(a) * 0.28, Math.cos(a) * 0.12 - 0.05, 0); } g.cyl(0.02, 0.025, 0.08, 0x6b5a2a, -0.25, 0.04, 0, 0, 0, 0.8).ball(0.025, 0.025, 0.025, 0x3a2a10, 0.28, 0.0, 0); },
  berry: (g) => { const p = [[0, 0], [0.11, 0.02], [-0.1, 0.03], [0.04, 0.1], [-0.04, -0.08], [0.09, -0.07]]; for (const [x, y] of p) g.ball(0.075, 0.075, 0.075, 0x5a4fcf, x, y, (x + y) * 0.2); g.box(0.16, 0.02, 0.08, 0x6a994e, 0, 0.16, 0, 0, 0, 0.3, 0.4); },
  mushroom: (g) => { g.cyl(0.07, 0.09, 0.2, 0xf3ead2, 0, -0.06, 0).ball(0.22, 0.13, 0.22, 0xd62828, 0, 0.07, 0); for (let i = 0; i < 5; i++) { const a = i * 1.3; g.ball(0.04, 0.02, 0.04, 0xffffff, Math.cos(a) * 0.12, 0.15, Math.sin(a) * 0.12); } },
  grass: (g) => { for (let i = 0; i < 7; i++) { const a = -0.6 + i * 0.2; g.cone(0.045, 0.38, i % 2 ? 0x6a994e : 0x8ac926, Math.sin(a) * 0.1, 0.05, (i % 3 - 1) * 0.04, 0, 0, a, 4); } g.torus(0.06, 0.02, 0xd8c08a, 0, -0.1, 0, Math.PI / 2, 0, 0); },
  fruit: (g) => { g.ball(0.21, 0.23, 0.21, 0xffb703, 0, 0, 0).ball(0.08, 0.06, 0.03, 0xfff3b0, -0.07, 0.09, 0.17); for (let i = 0; i < 3; i++) g.box(0.14, 0.02, 0.07, 0x2a9d8f, Math.cos(i * 2.1) * 0.06, 0.24, Math.sin(i * 2.1) * 0.06, 0, i * 2.1, 0.5, 0.4); },
};
const cache = new Map();
/** 음식 모델 (지오메트리는 종류마다 한 번만 만들어 재사용) */
export function foodModel(id) {
  if (!cache.has(id)) { const g = new Geo(); (BUILD[id] ?? BUILD.apple)(g); cache.set(id, g.build()); }
  const m = mesh(cache.get(id)); m.castShadow = true; m.receiveShadow = false;
  if (id === 'fruit') { const l = new THREE.PointLight(0xffc94d, 1.5, 3, 2); m.add(l); }
  return m;
}
