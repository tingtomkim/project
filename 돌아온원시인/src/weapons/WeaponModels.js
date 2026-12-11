import * as THREE from 'three';
import { Geo, mesh, glowMat } from '../core/Geo.js';

/** 무기 3D 모델: 손잡이(원점)에서 +Y 방향으로 뻗는다. 손 소켓에 붙이면 앞쪽을 향한다. */
const WOOD = 0x8d5a2b, WOOD_D = 0x5e3b1c, STONE = 0x8e9aa3, STONE_D = 0x67737c, ROPE = 0xd8c08a;
const BUILD = {
  stone: (g) => g.rock(0.13, STONE, 0, 0.02, 0, 0.85),
  axe: (g) => {
    g.cyl(0.035, 0.04, 0.8, WOOD, 0, 0.22, 0);
    g.box(0.12, 0.26, 0.3, STONE, 0, 0.56, 0.12, 0, 0, 0, 0.35).box(0.11, 0.2, 0.08, STONE_D, 0, 0.56, 0.28, 0, 0, 0, 0.3);
    g.torus(0.05, 0.018, ROPE, 0, 0.5, 0.01, Math.PI / 2, 0, 0).torus(0.05, 0.018, ROPE, 0, 0.6, 0.01, Math.PI / 2, 0, 0);
  },
  club: (g) => {
    g.cyl(0.13, 0.04, 0.95, WOOD, 0, 0.32, 0, 0, 0, 0, 9).ball(0.13, 0.1, 0.13, WOOD, 0, 0.8, 0);
    for (let i = 0; i < 5; i++) g.ball(0.04, 0.04, 0.04, WOOD_D, Math.sin(i * 2.4) * 0.1, 0.45 + i * 0.08, Math.cos(i * 2.4) * 0.1);
    g.cyl(0.05, 0.05, 0.18, ROPE, 0, -0.05, 0);
  },
  woodSpear: (g) => { g.cyl(0.03, 0.035, 1.6, WOOD, 0, 0.35, 0).cone(0.04, 0.22, 0xcaa472, 0, 1.25, 0); },
  stoneSpear: (g) => {
    g.cyl(0.03, 0.035, 1.6, WOOD_D, 0, 0.35, 0);
    g.add(new THREE.OctahedronGeometry(0.1, 0), STONE, 0, 1.25, 0, 0, 0, 0, 0.7, 1.8, 0.35);
    g.cyl(0.045, 0.045, 0.1, ROPE, 0, 1.08, 0);
  },
  fireSpear: (g) => {
    g.cyl(0.032, 0.036, 1.6, 0x3e2723, 0, 0.35, 0);
    g.add(new THREE.OctahedronGeometry(0.11, 0), 0x4e342e, 0, 1.25, 0, 0, 0, 0, 0.7, 1.8, 0.35);
    g.cyl(0.05, 0.05, 0.1, 0xb71c1c, 0, 1.08, 0).cyl(0.05, 0.05, 0.05, ROPE, 0, 0.98, 0);
  },
};
/** 손에 드는 무기 / 던지는 투사체 모두 같은 모델을 쓴다 */
export function weaponModel(id) {
  const g = new Geo(); (BUILD[id] ?? BUILD.axe)(g);
  const grp = new THREE.Group(); grp.add(mesh(g)); grp.name = 'weapon:' + id;
  if (id === 'fireSpear') {
    const f = new Geo(); f.cone(0.1, 0.34, 0xff8f00, 0, 1.4, 0).cone(0.06, 0.24, 0xffe082, 0, 1.38, 0.01);
    const flame = mesh(f, glowMat, false); flame.name = 'flame'; grp.add(flame);
    const light = new THREE.PointLight(0xff8a00, 1.2, 4, 2); light.position.y = 1.4; grp.add(light);
  }
  grp.userData.tip = new THREE.Vector3(0, id === 'stone' ? 0 : id.includes('Spear') ? 1.3 : 0.6, 0);
  return grp;
}
