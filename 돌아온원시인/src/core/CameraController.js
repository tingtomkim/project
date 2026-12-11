import * as THREE from 'three';
import { damp, clamp } from './util.js';

/**
 * 2.5D 측면 카메라: 플레이어 옆(+Z)에서 바라보며 부드럽게 따라간다.
 * 진행 방향을 조금 더 보여 주고(look-ahead), 흔들림·컷신 이동을 지원한다.
 */
export class CameraController {
  constructor(camera) {
    this.cam = camera; this.pos = new THREE.Vector3(0, 4, 17); this.look = new THREE.Vector3(0, 2, 0);
    this.ahead = 0; this.dist = 17; this.height = 3.6; this.shakeT = 0; this.shakeA = 0; this.minX = -1e9; this.maxX = 1e9;
    this.cine = null; // 컷신: { pos, look, k }
  }
  shake(a, t = 0.3) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); }
  snap(x, y) { this.pos.set(x, y + this.height, this.dist); this.look.set(x, y + 1.6, 0); }
  update(dt, target, face, vx, riding) {
    if (this.cine) {
      const c = this.cine, k = c.k ?? 2.2;
      this.pos.x = damp(this.pos.x, c.pos.x, k, dt); this.pos.y = damp(this.pos.y, c.pos.y, k, dt); this.pos.z = damp(this.pos.z, c.pos.z, k, dt);
      this.look.x = damp(this.look.x, c.look.x, k, dt); this.look.y = damp(this.look.y, c.look.y, k, dt); this.look.z = damp(this.look.z, c.look.z, k, dt);
    } else {
      // 진행 방향으로 화면을 살짝 앞당긴다 (플레이어는 중앙 근처에 머문다)
      this.ahead = damp(this.ahead, face * (2.2 + Math.min(Math.abs(vx), 8) * 0.25), 2.2, dt);
      const dist = this.dist + (riding ? 3 : 0);
      const x = clamp(target.x + this.ahead, this.minX, this.maxX), y = Math.max(target.y, -1) + this.height + (riding ? 0.8 : 0);
      this.pos.x = damp(this.pos.x, x, 5, dt); this.pos.y = damp(this.pos.y, y, 3.2, dt); this.pos.z = damp(this.pos.z, dist, 3, dt);
      this.look.set(this.pos.x, this.pos.y - this.height + 2.5, 0);
    }
    let sx = 0, sy = 0;
    if (this.shakeT > 0) { this.shakeT -= dt; const a = this.shakeA * Math.min(1, this.shakeT * 4); sx = (Math.random() - 0.5) * a; sy = (Math.random() - 0.5) * a; if (this.shakeT <= 0) this.shakeA = 0; }
    this.cam.position.set(this.pos.x + sx, this.pos.y + sy, this.pos.z);
    this.cam.lookAt(this.look.x + sx * 0.5, this.look.y + sy * 0.5, this.look.z);
  }
}
