import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * GLB 모델 로더 + 캐시.
 * public/assets/manifest.json 에 등록된 모델만 불러온다. 등록되지 않았거나 불러오기에 실패하면
 * null 을 돌려주고, 호출한 쪽이 코드로 만든 대체 3D 모델을 쓴다 → 에셋이 없어도 게임은 멈추지 않는다.
 */
export class AssetManager {
  constructor() { this.cache = new Map(); this.errors = []; this.loader = new GLTFLoader(); this.list = {}; }
  async init(onProgress) {
    try {
      const r = await fetch('assets/manifest.json', { cache: 'no-cache' });
      if (r.ok) this.list = (await r.json()).models ?? {};
    } catch { this.list = {}; }
    const keys = Object.keys(this.list); let done = 0;
    await Promise.all(keys.map(async (k) => {
      try { this.cache.set(k, await this.loader.loadAsync('assets/' + this.list[k])); }
      catch (e) { this.errors.push(`${k}: ${e?.message ?? e}`); console.warn('[asset] 불러오기 실패, 대체 모델 사용:', k, e); }
      onProgress?.(++done / keys.length);
    }));
  }
  /** 복제본 { scene, animations } 또는 null */
  model(key) {
    const g = this.cache.get(key); if (!g) return null;
    return { scene: SkeletonUtils.clone(g.scene), animations: g.animations };
  }
}
export const assets = new AssetManager();
