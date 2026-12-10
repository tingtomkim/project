import { CanvasTexture, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { GeoBuilder } from '../assets/GeoBuilder';

/** 결승 아치 (한 판에 하나) */
export class FinishGate {
  readonly group = new Group();
  x = 0;
  private tex: CanvasTexture;
  private mats: MeshStandardMaterial[] = [];

  constructor() {
    const b = new GeoBuilder();
    for (const z of [-3.2, 3.2]) {
      b.add('cyl', '#7a5634', [0, 0, z], [0.35, 6.2, 0.35], [0, 0, 0], 0.15);
      for (let i = 0; i < 5; i++) b.add('ico', i % 2 ? '#43a047' : '#66bb6a', [0.1, 1 + i * 1.2, z + (i % 2 ? 0.3 : -0.3)], 0.45, [i, i, i], 0.3);
    }
    b.add('cyl', '#7a5634', [0, 6.1, -3.4], [0.3, 6.8, 0.3], [Math.PI / 2, 0, 0], 0.15);
    for (let i = 0; i < 9; i++) b.add('sphere', ['#ff5c8a', '#ffd23f', '#4dd0e1'][i % 3], [0.3, 6.1, -3.2 + i * 0.8], 0.22);
    const mat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
    const frame = new Mesh(b.build(), mat);
    frame.castShadow = true;

    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#ffde59'; c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#e53935';
    for (let i = 0; i < 16; i++) c.fillRect(i * 32, 0, 16, 14), c.fillRect(i * 32 + 16, 114, 16, 14);
    c.fillStyle = '#2e7d32'; c.font = 'bold 72px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('GOAL!', 256, 66);
    this.tex = new CanvasTexture(cv);
    this.tex.colorSpace = SRGBColorSpace;
    const bannerMat = new MeshStandardMaterial({ map: this.tex, side: DoubleSide, roughness: 0.7 });
    const banner = new Mesh(new PlaneGeometry(5.4, 1.35), bannerMat);
    banner.position.set(0.2, 5.1, 0.2);
    this.mats.push(mat, bannerMat);
    this.group.add(frame, banner);
    this.group.name = 'finish';
  }

  update(scroll: number): void { this.x -= scroll; this.group.position.x = this.x; }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse(o => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose(); });
    for (const m of this.mats) m.dispose();
    this.tex.dispose();
  }
}
