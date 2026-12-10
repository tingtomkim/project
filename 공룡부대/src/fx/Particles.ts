import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Points, PointsMaterial, type ColorRepresentation } from 'three';

export interface EmitOptions {
  color: ColorRepresentation | readonly ColorRepresentation[];
  count?: number;
  speed?: number;
  up?: number;
  spread?: number;
  gravity?: number;
  life?: number;
  /** true 면 땅에 붙어 함께 흘러간다 (먼지 등) */
  world?: boolean;
}

const _c = new Color();

/**
 * 파티클 전체를 Points 하나(드로우콜 1번)로 그린다.
 * 살아 있는 파티클을 배열 앞쪽에 모아 두고 drawRange 로 그만큼만 그린다 (풀링).
 */
export class Particles {
  readonly points: Points;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly base: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly grav: Float32Array;
  private readonly world: Uint8Array;
  private count = 0;
  private readonly geo = new BufferGeometry();
  private readonly mat: PointsMaterial;
  private readonly tex: CanvasTexture;

  constructor(private readonly max = 700) {
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.base = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.world = new Uint8Array(max);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 3));
    this.geo.setDrawRange(0, 0);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    this.tex = new CanvasTexture(cv);
    this.mat = new PointsMaterial({ size: 0.42, map: this.tex, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true });
    this.points = new Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.points.name = 'particles';
  }

  emit(x: number, y: number, z: number, o: EmitOptions): void {
    const n = o.count ?? 12, speed = o.speed ?? 4, up = o.up ?? 3, spread = o.spread ?? 0.3, life = o.life ?? 0.8;
    const colors = Array.isArray(o.color) ? o.color : [o.color as ColorRepresentation];
    for (let k = 0; k < n && this.count < this.max; k++) {
      const i = this.count++, i3 = i * 3;
      this.pos[i3] = x + (Math.random() - 0.5) * spread;
      this.pos[i3 + 1] = y + (Math.random() - 0.5) * spread;
      this.pos[i3 + 2] = z + (Math.random() - 0.5) * spread;
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI;
      this.vel[i3] = Math.cos(a) * Math.sin(b) * speed;
      this.vel[i3 + 1] = Math.abs(Math.cos(b)) * speed * 0.5 + up * (0.5 + Math.random() * 0.5);
      this.vel[i3 + 2] = Math.sin(a) * Math.sin(b) * speed;
      _c.set(colors[k % colors.length]);
      this.base[i3] = _c.r; this.base[i3 + 1] = _c.g; this.base[i3 + 2] = _c.b;
      this.life[i] = this.maxLife[i] = life * (0.6 + Math.random() * 0.6);
      this.grav[i] = o.gravity ?? -9;
      this.world[i] = o.world ? 1 : 0;
    }
  }

  private copy(from: number, to: number): void {
    for (let j = 0; j < 3; j++) {
      this.pos[to * 3 + j] = this.pos[from * 3 + j];
      this.vel[to * 3 + j] = this.vel[from * 3 + j];
      this.base[to * 3 + j] = this.base[from * 3 + j];
    }
    this.life[to] = this.life[from]; this.maxLife[to] = this.maxLife[from];
    this.grav[to] = this.grav[from]; this.world[to] = this.world[from];
  }

  update(dt: number, scroll: number): void {
    for (let i = 0; i < this.count; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.copy(--this.count, i); i--; continue; }
      const i3 = i * 3;
      this.vel[i3 + 1] += this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt - (this.world[i] ? scroll : 0);
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const k = Math.min(1, (this.life[i] / this.maxLife[i]) * 1.6);
      this.col[i3] = this.base[i3] * k; this.col[i3 + 1] = this.base[i3 + 1] * k; this.col[i3 + 2] = this.base[i3 + 2] * k;
    }
    this.geo.setDrawRange(0, this.count);
    (this.geo.attributes.position as BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as BufferAttribute).needsUpdate = true;
  }

  get alive(): number { return this.count; }

  clear(): void { this.count = 0; this.geo.setDrawRange(0, 0); }

  dispose(): void {
    this.points.removeFromParent();
    this.geo.dispose(); this.mat.dispose(); this.tex.dispose();
  }
}
