import * as THREE from 'three';

/** 렌더러·장면·조명·그래픽 품질 */
export class SceneManager {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.3, 400);
    this.sky = { top: new THREE.Color(0x5fb3e8), bottom: new THREE.Color(0xd8f0d0) };
    this.scene.fog = new THREE.Fog(0xbfe3cf, 40, 150);
    this.hemi = new THREE.HemisphereLight(0xe8f6ff, 0x4d6b2f, 1.25); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera; c.left = -30; c.right = 30; c.top = 18; c.bottom = -14; c.near = 1; c.far = 90;
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.25); this.scene.add(this.ambient);
    this.quality = 'high'; this.pixelRatio = Math.min(devicePixelRatio, 2);
    this.fps = { t: 0, n: 0, checked: false, value: 60 };
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // 세로 화면이나 좁은 화면에서도 가로 진행 방향이 충분히 보이도록 시야를 넓힌다
    this.camera.fov = w / h < 1.4 ? 50 : 38; this.camera.updateProjectionMatrix();
  }
  /** 그림자 범위를 카메라 주변으로 옮긴다 */
  follow(x, y) {
    this.sun.position.set(x + 14, y + 30, 22); this.sun.target.position.set(x, y, 0);
  }
  /** 'high' | 'medium' | 'low' */
  setQuality(q) {
    this.quality = q;
    this.pixelRatio = q === 'high' ? Math.min(devicePixelRatio, 2) : q === 'medium' ? Math.min(devicePixelRatio, 1.25) : 0.85;
    this.renderer.shadowMap.enabled = q !== 'low'; this.sun.castShadow = q !== 'low';
    this.sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }
  /** 처음 몇 초 동안 FPS 를 재서 느린 기기는 자동으로 품질을 낮춘다 */
  measure(dt, auto) {
    const f = this.fps; f.t += dt; f.n++;
    if (f.t < 2.5) return;
    f.value = f.n / f.t; f.t = 0; f.n = 0;
    if (!auto) return;
    if (f.value < 32 && this.quality !== 'low') this.setQuality(this.quality === 'high' ? 'medium' : 'low');
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
