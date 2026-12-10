import type { PerspectiveCamera } from 'three';
import { CONFIG } from '../config/GameConfig';

/**
 * 옆에서 보는 2.5D 카메라. 화면 비율이 바뀌어도 보이는 가로 폭(viewWidth)을 유지하도록 거리를 조절한다.
 */
export class CameraRig {
  private shakeT = 0;
  private shakeAmp = 0;
  private dist = 18;
  private followY = 0;

  constructor(private readonly camera: PerspectiveCamera) {}

  resize(aspect: number): void {
    const c = CONFIG.camera;
    this.camera.aspect = aspect;
    const halfTan = Math.tan((this.camera.fov * Math.PI) / 360);
    this.dist = Math.min(c.maxDist, Math.max(c.minDist, c.viewWidth / 2 / (halfTan * aspect)));
    this.camera.updateProjectionMatrix();
  }

  shake(amount: number, time = 0.3): void {
    this.shakeAmp = Math.max(this.shakeAmp, amount);
    this.shakeT = Math.max(this.shakeT, time);
  }

  update(dt: number, playerX: number, playerY: number): void {
    const c = CONFIG.camera;
    this.followY += (playerY * 0.25 - this.followY) * Math.min(1, dt * 4);
    let sx = 0, sy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * Math.max(0, this.shakeT) * 3;
      sx = (Math.random() - 0.5) * a; sy = (Math.random() - 0.5) * a;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    const x = playerX + c.lookAhead;
    const h = c.height + (this.dist - 18) * 0.12;
    this.camera.position.set(x + sx, h + this.followY + sy, this.dist);
    this.camera.lookAt(x, c.lookY + this.followY, 0);
  }

  reset(): void { this.shakeT = 0; this.shakeAmp = 0; this.followY = 0; }
}
