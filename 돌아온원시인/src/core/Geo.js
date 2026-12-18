import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

/**
 * 기본 도형을 모아 정점 색상을 가진 지오메트리 하나로 합친다.
 * 외부 3D 모델(GLB)이 없을 때 쓰는 대체 모델은 모두 이 도구로 만든다 (드로우콜 절약).
 */
export class Geo {
  constructor() { this.list = []; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    n.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
    const c = new THREE.Color(color), cnt = n.attributes.position.count, arr = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) c.toArray(arr, i * 3);
    n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    n.clearGroups();
    this.list.push(n);
    return this;
  }
  box(w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, round = 0.25) {
    const r = Math.min(w, h, d) * round;
    return this.add(round > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
  }
  ball(rx, ry, rz, c, x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0, seg = 12) {
    return this.add(new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.75 | 0)), c, x, y, z, ax, ay, az, rx, ry, rz);
  }
  cyl(rt, rb, h, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 10) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz);
  }
  cone(r, h, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 8) { return this.cyl(0, r, h, c, x, y, z, rx, ry, rz, seg); }
  rock(r, c, x = 0, y = 0, z = 0, sy = 0.8, ry = 0) {
    return this.add(new THREE.DodecahedronGeometry(r, 0), c, x, y, z, x * 3 + 0.4, ry || z * 5 + y, 0, 1, sy, 1);
  }
  torus(r, t, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) {
    return this.add(new THREE.TorusGeometry(r, t, 6, 14, arc), c, x, y, z, rx, ry, rz);
  }
  get empty() { return this.list.length === 0; }
  build() {
    if (!this.list.length) return new THREE.BufferGeometry(); // 아무것도 없는 배경(예: 잎 없는 화산)
    const g = mergeGeometries(this.list);
    for (const x of this.list) x.dispose();
    this.list = [];
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** 카툰 렌더링: 3단계 명암 */
let grad = null;
export function toonGradient() {
  if (!grad) {
    grad = new THREE.DataTexture(new Uint8Array([110, 180, 255]), 3, 1, THREE.RedFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  }
  return grad;
}
export const toon = (o = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient(), ...o });
/** 대부분의 모델이 같이 쓰는 재질 (재질 재사용) */
export const sharedMat = toon();
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

/** Geo 하나를 메시로 */
export function mesh(geo, mat = sharedMat, shadow = true) {
  const m = new THREE.Mesh(geo instanceof Geo ? geo.build() : geo, mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}
export function shade(c, k) {
  const x = new THREE.Color(c);
  return (k < 0 ? x.lerp(new THREE.Color(0), -k) : x.lerp(new THREE.Color(0xffffff), k)).getHex();
}
