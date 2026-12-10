import { Box3, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector2, Vector3, type WebGLRenderer } from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { DinoActor } from '../characters/DinoActor';
import type { SpeciesDef, SpeciesId } from '../characters/SpeciesData';

/** 도감용 공룡 그림을 실제 3D 모델로 한 번 그려 이미지(dataURL)로 만든다 */
export function renderThumbnails(renderer: WebGLRenderer, assets: AssetManager, defs: readonly SpeciesDef[], size = 160): Map<SpeciesId, string> {
  const out = new Map<SpeciesId, string>();
  const scene = new Scene();
  scene.add(new HemisphereLight('#ffffff', '#5b7a45', 1.6));
  const key = new DirectionalLight('#fff3d6', 2.2);
  key.position.set(4, 6, 8);
  scene.add(key);
  const cam = new PerspectiveCamera(28, 1, 0.1, 100);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return out;

  const prevSize = renderer.getSize(new Vector2()), prevPr = renderer.getPixelRatio();
  const prevShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor('#d6efc7', 1);
  const box = new Box3(), c = new Vector3(), s = new Vector3();
  for (const def of defs) {
    const a = new DinoActor(def, assets);
    a.update(0);
    scene.add(a.root);
    box.setFromObject(a.root).getCenter(c);
    box.getSize(s);
    const d = Math.max(s.x, s.y * 1.3) * 2.3;
    cam.position.set(c.x + d * 0.45, c.y + d * 0.22, c.z + d * 0.85);
    cam.lookAt(c);
    renderer.render(scene, cam);
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(renderer.domElement, 0, 0, size, size);
    out.set(def.id, cv.toDataURL('image/png'));
    a.dispose();
  }
  renderer.setPixelRatio(prevPr);
  renderer.setSize(prevSize.x, prevSize.y, false);
  renderer.shadowMap.enabled = prevShadow;
  return out;
}
