import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { GRADES } from '../weapons/WeaponData';
import { haloTex } from '../weapons/WeaponModel';
import { gearById } from './GearData';

const cache = new Map<string, THREE.BufferGeometry>();
function geo(id: string) { let g = cache.get(id); if (!g) { const b = new Geo(); gearById(id)!.build(b); cache.set(id, g = b.build()); } return g; }
const halo = new Map<number, THREE.SpriteMaterial>();
const haloMat = (c: number, o: number) => { const k = c * 10 + Math.round(o * 10); let m = halo.get(k); if (!m) halo.set(k, m = new THREE.SpriteMaterial({ map: haloTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending })); return m; };

/** 투구·갑옷 3D 모델. 등급이 높거나 황금이면 은은하게 빛난다 */
export function makeGear(id: string, grade = 0) {
  const d = gearById(id); if (!d) return null;
  const g = new THREE.Group(), m = new THREE.Mesh(geo(id), sharedMat); m.castShadow = true; g.add(m);
  if (d.gold || grade >= 3) { const sp = new THREE.Sprite(haloMat(d.gold ? 0xffd23a : GRADES[grade].color, d.gold ? 0.55 : 0.3)); sp.scale.setScalar(d.slot === 'helmet' ? 1.6 : 2); sp.position.y = 0.2; g.add(sp); }
  return g;
}
