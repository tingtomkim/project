import * as T from 'three';
export interface View { scene: T.Scene; camera: T.PerspectiveCamera; overlay?: { scene: T.Scene; camera: T.PerspectiveCamera }; update(dt: number): void; resize?(w: number, h: number): void; dispose(): void }
/** 캔버스 하나에 화면(View)을 바꿔 끼운다 */
export class Stage {
  r: T.WebGLRenderer; view: View | null = null; private last = 0; canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.autoClear = false;
    this.r.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    addEventListener('resize', () => this.fit()); this.fit();
    this.r.setAnimationLoop(ms => {
      const dt = Math.min(.05, (ms - this.last) / 1000); this.last = ms; const v = this.view; if (!v) return;
      v.update(dt); this.r.clear(); this.r.render(v.scene, v.camera);
      if (v.overlay) { this.r.clearDepth(); this.r.render(v.overlay.scene, v.overlay.camera); }
    });
  }
  set(v: View | null) { if (this.view === v) return; this.view?.dispose(); this.view = v; this.fit(); }
  fit() {
    const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); const v = this.view; if (!v) return;
    for (const c of [v.camera, v.overlay?.camera]) if (c) { c.aspect = w / h; c.updateProjectionMatrix(); }
    v.resize?.(w, h);
  }
}
export function lights(scene: T.Scene, sky: number, span = 22) {
  scene.background = new T.Color(sky); scene.add(new T.HemisphereLight(0xffffff, 0xb8d8a8, 1.7));
  const d = new T.DirectionalLight(0xfff2d8, 2.1); d.castShadow = true; d.shadow.mapSize.set(1536, 1536);
  const c = d.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.far = 80; d.shadow.bias = -.0008; d.shadow.normalBias = .04; scene.add(d, d.target);
  const follow = (p: T.Vector3) => { d.target.position.copy(p); d.position.set(p.x + 10, p.y + 24, p.z + 10); }; follow(new T.Vector3()); return follow;
}
