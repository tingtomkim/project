import * as THREE from 'three';
import { SPECIES } from '../characters/DinosaurData';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import { sharedMat } from '../core/geo';
import { FOODS } from '../items/FoodData';
import { foodGeo } from '../items/FoodModel';

const dino = new Map<string, string>(), food = new Map<string, string>();
export const dinoThumb = (id: string) => dino.get(id) ?? '';
const skin: string[] = [];
export const skinThumb = (tier: number) => skin[tier] ?? '';
export const foodThumb = (id: string) => food.get(id) ?? '';

/** 시작할 때 실제 3D 모델을 한 번씩 그려 카드 그림으로 쓴다. 화면이 멈추지 않게 조금씩 나눠 그린다 */
export async function buildThumbs(r: THREE.WebGLRenderer, step: (done: number) => void) {
  let t0 = performance.now(), n = 0; const rest = async () => { n++; if (performance.now() - t0 < 40) return; step(n / (SPECIES.length + FOODS.length + 6)); await new Promise(f => setTimeout(f)); t0 = performance.now(); };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), sun = new THREE.DirectionalLight(0xfff1d6, 2.2), box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3();
  sun.position.set(3, 6, 5); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6)); r.setPixelRatio(1); r.setClearColor(0, 0);
  const shot = (o: THREE.Object3D, pad: number) => {
    scene.add(o); o.updateMatrixWorld(true); box.setFromObject(o); box.getCenter(c); box.getSize(s); const d = Math.max(s.x, s.y, s.z) * pad;
    cam.position.set(c.x + d * 0.25, c.y + d * 0.35, c.z + d * 1.75); cam.lookAt(c); r.render(scene, cam); const u = r.domElement.toDataURL('image/webp', 0.9); scene.remove(o); return u;
  };
  r.setSize(220, 220, false);
  for (const sp of SPECIES) { const m = new DinosaurModel(sp, 1), a = newAnim(); m.setSkin(2, false); for (let i = 0; i < 20; i++) m.animate(0.05, a); m.root.rotation.y = 0.65; dino.set(sp.id, shot(m.root, 1.02)); m.dispose(); await rest(); }
  for (let t = 0; t <= 5; t++) { const m = new DinosaurModel(SPECIES[0], 1), a = newAnim(); m.setSkin(t); for (let i = 0; i < 20; i++) m.animate(0.05, a); m.root.rotation.y = 0.65; skin[t] = shot(m.root, 1.02); m.dispose(); await rest(); }
  r.setSize(110, 110, false);
  for (const f of FOODS) { const m = new THREE.Mesh(foodGeo(f.id), sharedMat); m.rotation.y = 0.3; food.set(f.id, shot(m, 1.15)); await rest(); }
}
