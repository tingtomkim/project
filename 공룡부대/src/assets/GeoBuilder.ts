import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Euler, Float32BufferAttribute,
  IcosahedronGeometry, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3, type ColorRepresentation,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Shape = 'sphere' | 'ico' | 'ico0' | 'dodec' | 'cone' | 'cyl' | 'taper' | 'box' | 'torus';
export type V3 = readonly [number, number, number];

let units: Record<Shape, BufferGeometry> | null = null;

/** 기본 도형 (크기 1). 바닥이 y=0 인 원뿔/원기둥이라 위로 쌓기 쉽다. */
function unit(shape: Shape): BufferGeometry {
  units ??= {
    sphere: new SphereGeometry(1, 14, 10),
    ico: new IcosahedronGeometry(1, 1),
    ico0: new IcosahedronGeometry(1, 0),
    dodec: new DodecahedronGeometry(1, 0),
    cone: new ConeGeometry(1, 1, 10).translate(0, 0.5, 0),
    cyl: new CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0),
    taper: new CylinderGeometry(0.62, 1, 1, 9).translate(0, 0.5, 0),
    box: new BoxGeometry(1, 1, 1),
    torus: new TorusGeometry(1, 0.28, 6, 14),
  };
  return units[shape];
}

export function disposeUnitGeometries(): void {
  if (!units) return;
  for (const g of Object.values(units)) g.dispose();
  units = null;
}

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3(), _c = new Color();

/**
 * 여러 도형을 정점 색으로 칠해 하나의 지오메트리로 합친다.
 * 나무 한 그루, 바위 한 덩이, 공룡 관절 하나가 메시 1개(드로우콜 1번)가 된다.
 */
export class GeoBuilder {
  private parts: BufferGeometry[] = [];

  get empty(): boolean { return this.parts.length === 0; }

  add(shape: Shape, color: ColorRepresentation, pos: V3, scale: number | V3, rot: V3 = [0, 0, 0], jitter = 0): this {
    const s = typeof scale === 'number' ? [scale, scale, scale] as const : scale;
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(s[0], s[1], s[2]));
    return this.addGeometry(unit(shape), color, _m, jitter);
  }

  addGeometry(src: BufferGeometry, color: ColorRepresentation, matrix: Matrix4, jitter = 0): this {
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(matrix);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _c.set(color);
    for (let i = 0; i < n; i += 3) {
      // 삼각형 단위로 살짝 밝기를 흔들어 손으로 칠한 느낌을 준다
      const k = jitter ? 1 + (Math.random() - 0.5) * jitter : 1;
      for (let j = 0; j < 3 && i + j < n; j++) {
        col[(i + j) * 3] = _c.r * k; col[(i + j) * 3 + 1] = _c.g * k; col[(i + j) * 3 + 2] = _c.b * k;
      }
    }
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  build(): BufferGeometry {
    const merged = this.parts.length === 1 ? this.parts[0] : mergeGeometries(this.parts, false);
    if (!merged) throw new Error('GeoBuilder: merge failed');
    if (this.parts.length > 1) for (const p of this.parts) p.dispose();
    this.parts = [];
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    return merged;
  }
}

/** 0~1 사이 고정 난수 (같은 seed → 같은 값). 배경 변형을 매번 똑같이 만들 때 사용 */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
