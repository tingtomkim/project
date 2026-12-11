import * as THREE from 'three';
import { Geo, mesh, glowMat } from '../core/Geo.js';

/** 체크포인트: 토템 기둥. 지나가면 불이 켜지고 그 자리에서 다시 시작한다 */
export class Checkpoint {
  constructor(index, x, y) { this.index = index; this.x = x; this.y = y; this.active = false; this.t = 0; }
  build(scene) {
    const g = new Geo(), x = this.x, y = this.y, z = -1.4;
    g.cyl(0.32, 0.38, 0.6, 0x7a4f2a, x, y + 0.3, z).cyl(0.3, 0.32, 0.7, 0x8d5a2b, x, y + 0.95, z).cyl(0.28, 0.3, 0.6, 0x7a4f2a, x, y + 1.6, z);
    // 새긴 얼굴
    for (const [h, c] of [[0.35, 0xe9c46a], [1.0, 0x2a9d8f], [1.62, 0xe76f51]]) {
      g.box(0.12, 0.08, 0.05, 0x2b1a0e, x - 0.11, y + h + 0.08, z + 0.33).box(0.12, 0.08, 0.05, 0x2b1a0e, x + 0.11, y + h + 0.08, z + 0.33);
      g.box(0.26, 0.06, 0.05, c, x, y + h - 0.12, z + 0.33);
    }
    g.box(1.1, 0.12, 0.2, 0x8d5a2b, x, y + 1.25, z, 0, 0, 0, 0.3).cone(0.12, 0.3, 0xe9c46a, x - 0.6, y + 1.25, z, 0, 0, Math.PI / 2).cone(0.12, 0.3, 0xe9c46a, x + 0.6, y + 1.25, z, 0, 0, -Math.PI / 2);
    g.cyl(0.42, 0.22, 0.3, 0x5d524c, x, y + 2.05, z);
    this.mesh = mesh(g); scene.add(this.mesh);
    const f = new Geo(); f.cone(0.3, 0.75, 0xff9f1c, 0, 0.35, 0).cone(0.18, 0.5, 0xffe066, 0, 0.3, 0.05);
    this.flame = mesh(f, glowMat, false); this.flame.position.set(x, y + 2.2, z); this.flame.visible = false; scene.add(this.flame);
  }
  activate() { this.active = true; this.flame.visible = true; this.t = 0; }
  update(dt, fx) {
    if (!this.active) return;
    this.t += dt; const s = 1 + Math.sin(this.t * 17) * 0.08 + Math.sin(this.t * 7) * 0.06;
    this.flame.scale.set(s, s * (1 + Math.sin(this.t * 11) * 0.1), s);
    if (Math.random() < 0.35) fx.fire(this.x, this.y + 2.35, -1.4, 1, 0.8);
  }
}
