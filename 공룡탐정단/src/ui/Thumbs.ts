import * as THREE from 'three';
import type { Look } from '../characters/Accessories';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import { speciesOf } from '../data/dinos';

/** 카드에 쓰는 공룡 그림: 실제 3D 모델을 작은 캔버스에 한 번 그려 저장해 둔다 */
let r: THREE.WebGLRenderer | null = null; const cache = new Map<string, string>();
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60), box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3();
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.7)); const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(3, 6, 5); scene.add(sun);
export function thumb(id: string, look: Look = {}, size = 180): string {
  const key = id + JSON.stringify(look) + size; let u = cache.get(key); if (u) return u;
  try {
    if (!r) { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0); }
    r.setSize(size, size, false);
    const m = new DinosaurModel(speciesOf(id), 1).dress(look), a = newAnim(); for (let i = 0; i < 12; i++) m.animate(0.05, a);
    m.root.rotation.y = 0.6; scene.add(m.root); m.root.updateMatrixWorld(true); box.setFromObject(m.root); box.getCenter(c); box.getSize(s);
    const d = Math.max(s.x, s.y, s.z) * 1.05; cam.position.set(c.x + d * 0.3, c.y + d * 0.35, c.z + d * 1.9); cam.lookAt(c);
    r.render(scene, cam); u = r.domElement.toDataURL('image/png'); scene.remove(m.root); m.dispose();
  } catch { u = ''; }
  cache.set(key, u); return u;
}
