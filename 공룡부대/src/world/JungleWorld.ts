import {
  AdditiveBlending, BufferGeometry, CanvasTexture, CircleGeometry, ClampToEdgeWrapping, Color, DirectionalLight, DoubleSide, Fog, Group,
  HemisphereLight, Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Scene,
  Sprite, SpriteMaterial, type Texture,
} from 'three';
import { seeded } from '../assets/GeoBuilder';
import type { Quality } from '../config/GameConfig';
import { ParallaxLayer } from './ParallaxLayer';
import * as V from './Vegetation';

const GROUND_TILE = 16;      // 땅 텍스처 한 장이 덮는 가로 길이 (m)
const GROUND_NEAR = 10, GROUND_FAR = -60;
export const FOG_COLOR = '#a9d8b8';

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  draw(ctx);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** 가로로 이어 붙여도 끊기지 않는 주기적 잡음 */
function periodic(x: number, w: number, seed: number): number {
  const t = (x / w) * Math.PI * 2;
  return Math.sin(t * 3 + seed) * 0.5 + Math.sin(t * 7 + seed * 2.1) * 0.3 + Math.sin(t * 13 + seed * 0.7) * 0.2;
}

function drawGround(c: CanvasRenderingContext2D): void {
  const W = c.canvas.width, H = c.canvas.height;
  const zRow = (z: number) => ((z - GROUND_FAR) / (GROUND_NEAR - GROUND_FAR)) * H;
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2f6331'); g.addColorStop(0.7, '#4c8f3d'); g.addColorStop(1, '#5aa347');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const r = seeded(7);
  const greens = ['#3f8a3a', '#5fae4a', '#2f7130', '#6dbb52', '#4a9a3f'];
  const wrap = (x: number, f: (xx: number) => void) => { f(x); if (x < 12) f(x + W); if (x > W - 12) f(x - W); };
  for (let i = 0; i < 9000; i++) {
    const x = r() * W, y = r() * H;
    c.fillStyle = greens[Math.floor(r() * greens.length)];
    wrap(x, xx => c.fillRect(xx, y, 2 + r() * 3, 1 + r() * 2));
  }
  // 흙길 (z = -2.4 ~ 2.4)
  const top = zRow(-2.5), bot = zRow(2.5);
  for (let x = 0; x < W; x += 2) {
    const e1 = periodic(x, W, 1) * 5, e2 = periodic(x, W, 4) * 5;
    const grad = c.createLinearGradient(0, top + e1, 0, bot + e2);
    grad.addColorStop(0, '#8f6440'); grad.addColorStop(0.5, '#b07b4f'); grad.addColorStop(1, '#9c6c45');
    c.fillStyle = grad;
    c.fillRect(x, top + e1, 2, bot + e2 - top - e1);
  }
  for (let i = 0; i < 700; i++) {
    const x = r() * W, y = top + 4 + r() * (bot - top - 8);
    c.fillStyle = r() > 0.5 ? 'rgba(80,50,30,0.45)' : 'rgba(220,190,150,0.45)';
    wrap(x, xx => { c.beginPath(); c.ellipse(xx, y, 1.5 + r() * 3, 1 + r() * 1.5, 0, 0, Math.PI * 2); c.fill(); });
  }
  for (const z of [-1.1, 1.1]) {
    c.strokeStyle = 'rgba(90,60,35,0.35)'; c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x <= W; x += 8) c.lineTo(x, zRow(z) + periodic(x, W, z * 3) * 2);
    c.stroke();
  }
  // 길 가장자리 풀
  for (let i = 0; i < 1600; i++) {
    const x = r() * W, edge = r() > 0.5 ? top + periodic(x, W, 1) * 5 : bot + periodic(x, W, 4) * 5;
    c.fillStyle = greens[Math.floor(r() * greens.length)];
    wrap(x, xx => c.fillRect(xx, edge + (r() - 0.5) * 10, 2, 3 + r() * 4));
  }
}

/**
 * 정글 월드: 하늘·안개·조명·그림자·땅, 그리고 원경~근경 시차 레이어.
 * 플레이 중에는 update(scroll) 로 땅과 배경이 왼쪽으로 흐른다 (플레이어는 제자리).
 */
export class JungleWorld {
  readonly group = new Group();
  readonly sun: DirectionalLight;
  readonly hemi: HemisphereLight;
  private layers: ParallaxLayer[] = [];
  private groundTex: CanvasTexture;
  private waterTex: CanvasTexture;
  private textures: Texture[] = [];
  private time = 0;

  constructor(private readonly scene: Scene, quality: Quality, maxAnisotropy: number) {
    this.group.name = 'jungle';
    const sky = canvasTex(4, 256, c => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#3f9fd0'); g.addColorStop(0.45, '#8fd0ea'); g.addColorStop(0.8, '#d4efd8'); g.addColorStop(1, FOG_COLOR);
      c.fillStyle = g; c.fillRect(0, 0, 4, 256);
    });
    scene.background = sky;
    scene.fog = new Fog(FOG_COLOR, 38, 175);

    this.hemi = new HemisphereLight('#e2f6ff', '#47622f', 1.35);
    this.sun = new DirectionalLight('#fff0cc', 2.5);
    this.sun.position.set(-6, 24, 16);
    this.sun.target.position.set(3, 0, 0);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -20; sc.right = 22; sc.top = 14; sc.bottom = -12; sc.near = 1; sc.far = 80;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.group.add(this.hemi, this.sun, this.sun.target);
    this.setQuality(quality);

    // 땅
    this.groundTex = canvasTex(512, 1024, drawGround);
    this.groundTex.wrapS = RepeatWrapping; this.groundTex.wrapT = ClampToEdgeWrapping;
    this.groundTex.anisotropy = Math.min(8, maxAnisotropy);
    const gw = 280;
    this.groundTex.repeat.set(gw / GROUND_TILE, 1);
    const ground = new Mesh(new PlaneGeometry(gw, GROUND_NEAR - GROUND_FAR), new MeshStandardMaterial({ map: this.groundTex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, (GROUND_NEAR + GROUND_FAR) / 2);
    ground.receiveShadow = true;
    ground.name = 'ground';
    const farGround = new Mesh(new PlaneGeometry(900, 400), new MeshStandardMaterial({ color: '#2f6331', roughness: 1 }));
    farGround.rotation.x = -Math.PI / 2;
    farGround.position.set(0, -0.05, GROUND_FAR - 199);
    this.group.add(ground, farGround);

    // 태양
    const sunTex = canvasTex(128, 128, c => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.25, 'rgba(255,245,200,0.9)'); g.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    });
    const sunSprite = new Sprite(new SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true }));
    sunSprite.scale.setScalar(60);
    sunSprite.position.set(-70, 75, -240);
    this.group.add(sunSprite);

    this.waterTex = canvasTex(64, 256, c => {
      c.fillStyle = '#7fd3f0'; c.fillRect(0, 0, 64, 256);
      const r = seeded(3);
      for (let i = 0; i < 90; i++) {
        c.fillStyle = r() > 0.4 ? 'rgba(255,255,255,0.75)' : 'rgba(40,140,200,0.5)';
        c.fillRect(r() * 64, r() * 256, 1 + r() * 3, 20 + r() * 60);
      }
    });
    this.waterTex.wrapS = this.waterTex.wrapT = RepeatWrapping;
    this.waterTex.repeat.set(1, 2);
    this.textures.push(sky, this.groundTex, sunTex, this.waterTex);

    this.buildLayers();
    scene.add(this.group);
  }

  private buildLayers(): void {
    const r = seeded(2024);
    const veg = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
    const vegFar = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    const cloudMat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, emissive: new Color('#9fb8c0'), fog: false });
    const variants = (n: number, f: (rr: () => number) => BufferGeometry) => Array.from({ length: n }, () => f(r));
    const cycle = (geos: BufferGeometry[], mat: Material, shadow = false) => {
      let k = 0;
      return () => { const m = new Mesh(geos[k++ % geos.length], mat); m.castShadow = shadow; m.matrixAutoUpdate = true; return m; };
    };

    const trees = variants(6, rr => V.jungleTree(rr));
    const darkTrees = variants(4, rr => V.jungleTree(rr, true));
    const palms = variants(3, rr => V.palmTree(rr));
    const ferns = variants(4, rr => V.fern(rr));
    const bushes = variants(4, rr => V.bush(rr));
    const rocks = variants(3, rr => V.rockCluster(rr));
    const mushrooms = variants(2, rr => V.mushroomPatch(rr));
    const mountains = variants(4, rr => V.mountain(rr));
    const clouds = variants(4, rr => V.cloud(rr));
    const grass = variants(3, rr => V.grassChunk(rr, 20, -6.5, -2.7, 70));
    const grassFront = variants(2, rr => V.grassChunk(rr, 20, 2.7, 6.5, 55));

    const add = (layer: ParallaxLayer) => { this.layers.push(layer); this.group.add(layer.group); };
    add(new ParallaxLayer('clouds', { factor: 0.04, left: -280, right: 300, gapMin: 45, gapMax: 80, zMin: -190, zMax: -160, y: 42, yJitter: 16, scaleMin: 1.4, scaleMax: 2.4, rand: r }, [cycle(clouds, cloudMat)]));
    add(new ParallaxLayer('mountains', { factor: 0.12, left: -230, right: 240, gapMin: 28, gapMax: 46, zMin: -135, zMax: -110, scaleMin: 0.9, scaleMax: 1.4, spinY: true, rand: r }, [cycle(mountains, vegFar)]));
    add(new ParallaxLayer('mid-forest', { factor: 0.45, left: -95, right: 105, gapMin: 3.5, gapMax: 7, zMin: -50, zMax: -34, scaleMin: 1.3, scaleMax: 1.9, spinY: true, rand: r }, [cycle(darkTrees, vegFar), cycle(palms, vegFar)]));
    add(new ParallaxLayer('waterfall', { factor: 0.45, left: -95, right: 120, gapMin: 150, gapMax: 190, zMin: -31, zMax: -29, rand: r }, [() => this.makeWaterfall(r, veg)]));
    add(new ParallaxLayer('light-shafts', { factor: 0.8, left: -45, right: 55, gapMin: 14, gapMax: 26, zMin: -14, zMax: -10, y: 9, rand: r }, [() => this.makeLightShaft()]));
    add(new ParallaxLayer('jungle', { factor: 1, left: -42, right: 52, gapMin: 2.6, gapMax: 5.5, zMin: -17, zMax: -7.5, scaleMin: 0.85, scaleMax: 1.25, spinY: true, rand: r },
      [cycle(trees, veg), cycle(ferns, veg), cycle(palms, veg), cycle(trees, veg), cycle(bushes, veg)]));
    add(new ParallaxLayer('trackside', { factor: 1, left: -32, right: 42, gapMin: 1.4, gapMax: 3.2, zMin: -6.2, zMax: -3.4, scaleMin: 0.55, scaleMax: 0.95, spinY: true, rand: r },
      [cycle(ferns, veg), cycle(bushes, veg), cycle(rocks, veg), cycle(mushrooms, veg)]));
    add(new ParallaxLayer('grass-back', { factor: 1, left: -30, right: 52, gapMin: 20, gapMax: 20, zMin: 0, zMax: 0, rand: r }, [cycle(grass, veg)]));
    add(new ParallaxLayer('grass-front', { factor: 1, left: -30, right: 52, gapMin: 20, gapMax: 20, zMin: 0, zMax: 0, rand: r }, [cycle(grassFront, veg)]));
    add(new ParallaxLayer('foreground', { factor: 1, left: -26, right: 34, gapMin: 5, gapMax: 10, zMin: 5.6, zMax: 7.6, scaleMin: 0.4, scaleMax: 0.65, spinY: true, rand: r },
      [cycle(ferns, veg), cycle(bushes, veg), cycle(rocks, veg)]));
  }

  private makeWaterfall(r: () => number, veg: Material): Object3D {
    const g = new Group();
    g.name = 'waterfall';
    g.add(new Mesh(V.cliffWithWaterfallRocks(r), veg));
    const water = new Mesh(new PlaneGeometry(3.4, 15.5), new MeshBasicMaterial({ map: this.waterTex, transparent: true, opacity: 0.9 }));
    water.position.set(0, 7.6, 0.6);
    const pool = new Mesh(new CircleGeometry(1, 24), new MeshStandardMaterial({ color: '#4fb6d8', roughness: 0.15, metalness: 0.1 }));
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(3.4, 1.5, 1);
    pool.position.set(0, 0.06, 2.2);
    const foamMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 });
    for (let i = 0; i < 6; i++) {
      const foam = new Mesh(new CircleGeometry(0.5 + r() * 0.4, 10), foamMat);
      foam.rotation.x = -Math.PI / 2;
      foam.position.set((r() - 0.5) * 3, 0.1, 1.2 + r() * 0.6);
      g.add(foam);
    }
    g.add(water, pool);
    return g;
  }

  private shaftMat: MeshBasicMaterial | null = null;
  private makeLightShaft(): Object3D {
    if (!this.shaftMat) {
      const tex = canvasTex(32, 128, c => {
        const g = c.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, 'rgba(255,250,210,0.9)'); g.addColorStop(1, 'rgba(255,250,210,0)');
        c.fillStyle = g; c.fillRect(0, 0, 32, 128);
        const h = c.createLinearGradient(0, 0, 32, 0);
        h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
        c.globalCompositeOperation = 'destination-out'; c.fillStyle = h; c.fillRect(0, 0, 32, 128);
      });
      this.textures.push(tex);
      this.shaftMat = new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
    }
    const m = new Mesh(new PlaneGeometry(3.5, 24), this.shaftMat);
    m.rotation.z = 0.38;
    return m;
  }

  setQuality(q: Quality): void {
    const size = q === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  update(dt: number, scroll: number): void {
    this.time += dt;
    for (const l of this.layers) l.update(scroll);
    this.groundTex.offset.x = (this.groundTex.offset.x + scroll / GROUND_TILE) % 1;
    this.waterTex.offset.y = (this.waterTex.offset.y + dt * 1.4) % 1;
    if (this.shaftMat) this.shaftMat.opacity = 0.17 + Math.sin(this.time * 0.7) * 0.05;
  }

  /** 레이어별 오브젝트 수 (디버그/테스트용) */
  stats(): Record<string, number> {
    return Object.fromEntries(this.layers.map(l => [l.name, l.count]));
  }

  dispose(): void {
    const geos = new Set<BufferGeometry>(), mats = new Set<Material>();
    this.group.traverse(o => {
      const m = o as Mesh;
      if (m.isMesh || (o as Sprite).isSprite) {
        if (m.isMesh) geos.add(m.geometry); // Sprite 지오메트리는 three 내부 공용이라 해제하지 않는다
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mats.add(mat);
      }
    });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of this.textures) t.dispose();
    this.sun.shadow.dispose();
    for (const l of this.layers) l.dispose();
    this.layers.length = 0;
    this.group.removeFromParent();
    this.scene.background = null;
    this.scene.fog = null;
  }
}
