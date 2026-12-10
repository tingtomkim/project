import { AnimationClip, CanvasTexture, Material, Mesh, Object3D, SRGBColorSpace, Texture, type BufferGeometry } from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export interface ModelEntry {
  id: string;
  url: string;
  /** 모델 크기 보정 (게임 단위: 티라노 키 약 3m) */
  scale?: number;
  /** 모델이 +X(오른쪽)를 보도록 돌리는 각도 */
  rotationY?: number;
}

/**
 * 외부 GLB 모델 목록. public/models 에 파일을 넣고 여기에 한 줄 추가하면 바로 교체된다.
 * 예) { id: 'trex', url: 'models/trex.glb', scale: 1, rotationY: Math.PI / 2 }
 * 목록에 없는 공룡은 직접 만든 절차적 모델(ProceduralDino)을 쓴다.
 */
export const MODEL_MANIFEST: ModelEntry[] = [];

export interface ModelInstance { object: Object3D; clips: AnimationClip[] }

/** GLB 로딩·캐시, 공유 텍스처 캐시, 해제(dispose)를 담당한다. */
export class AssetManager {
  private loader = new GLTFLoader();
  private models = new Map<string, { gltf: GLTF; entry: ModelEntry }>();
  private textures = new Map<string, Texture>();
  private materials = new Map<string, Material>();
  private geometries = new Map<string, BufferGeometry>();

  async loadAll(manifest: readonly ModelEntry[] = MODEL_MANIFEST, onProgress?: (p: number) => void): Promise<void> {
    let done = 0;
    await Promise.all(manifest.map(async entry => {
      try {
        const gltf = await this.loader.loadAsync(entry.url);
        gltf.scene.traverse(o => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.models.set(entry.id, { gltf, entry });
      } catch (e) {
        console.warn(`[assets] ${entry.url} 를 불러오지 못해 기본 모델을 사용합니다.`, e);
      } finally {
        onProgress?.(++done / manifest.length);
      }
    }));
  }

  hasModel(id: string | undefined): boolean { return !!id && this.models.has(id); }

  /** 같은 GLB 를 여러 번 쓸 때 지오메트리/재질은 공유하고 뼈대만 복제한다 */
  instantiateModel(id: string): ModelInstance | null {
    const m = this.models.get(id);
    if (!m) return null;
    const inner = cloneSkinned(m.gltf.scene);
    inner.scale.setScalar(m.entry.scale ?? 1);
    inner.rotation.y = m.entry.rotationY ?? 0;
    const object = new Object3D();
    object.add(inner);
    return { object, clips: m.gltf.animations };
  }

  texture(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): CanvasTexture {
    const hit = this.textures.get(key);
    if (hit) return hit as CanvasTexture;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    draw(ctx, w, h);
    const tex = new CanvasTexture(canvas);
    if (srgb) tex.colorSpace = SRGBColorSpace;
    this.textures.set(key, tex);
    return tex;
  }

  material<T extends Material>(key: string, make: () => T): T {
    let m = this.materials.get(key);
    if (!m) this.materials.set(key, (m = make()));
    return m as T;
  }

  geometry<T extends BufferGeometry>(key: string, make: () => T): T {
    let g = this.geometries.get(key);
    if (!g) this.geometries.set(key, (g = make()));
    return g as T;
  }

  dispose(): void {
    for (const { gltf } of this.models.values()) {
      gltf.scene.traverse(o => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
      });
    }
    this.models.clear();
    for (const t of this.textures.values()) t.dispose();
    for (const m of this.materials.values()) m.dispose();
    for (const g of this.geometries.values()) g.dispose();
    this.textures.clear(); this.materials.clear(); this.geometries.clear();
  }
}
