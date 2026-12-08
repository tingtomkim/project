import * as THREE from 'three';
import { SPECIES } from '../characters/DinosaurData';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import { WEAPONS } from '../weapons/WeaponData';
import { makeWeapon } from '../weapons/WeaponModel';

const dino = new Map<string, string>(), weap = new Map<string, string>();
export const dinoThumb = (id: string) => dino.get(id) ?? '';
export const weaponThumb = (id: string) => weap.get(id) ?? '';

/** 시작할 때 실제 3D 모델을 한 번씩 렌더링해 카드 그림으로 쓴다 */
export function buildThumbs(r: THREE.WebGLRenderer) {
  const S = 200, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), sun = new THREE.DirectionalLight(0xfff1d6, 2.2), box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3();
  sun.position.set(3, 6, 5); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6));
  const pr = r.getPixelRatio(), size = r.getSize(new THREE.Vector2()); r.setPixelRatio(1); r.setSize(S, S, false); r.setClearColor(0, 0);
  const shot = (o: THREE.Object3D, pad: number) => {
    scene.add(o); o.updateMatrixWorld(true); box.setFromObject(o); box.getCenter(c); box.getSize(s); const d = Math.max(s.x, s.y, s.z) * pad;
    cam.position.set(c.x + d * 0.25, c.y + d * 0.35, c.z + d * 1.75); cam.lookAt(c); r.render(scene, cam); const u = r.domElement.toDataURL('image/webp', 0.9); scene.remove(o); return u;
  };
  for (const sp of SPECIES) { const m = new DinosaurModel(sp, 1), a = newAnim(); for (let i = 0; i < 20; i++) m.animate(0.05, a); m.root.rotation.y = 0.65; dino.set(sp.id, shot(m.root, 1.02)); m.dispose(); }
  for (const w of WEAPONS) { const o = new THREE.Group(), m = makeWeapon(w.id); m.rotation.z = -0.7; o.add(m); weap.set(w.id, shot(o, 1.0)); }
  r.setPixelRatio(pr); r.setSize(size.x, size.y, false);
}
