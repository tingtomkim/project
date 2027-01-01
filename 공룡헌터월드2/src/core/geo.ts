import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

/** 기본 도형을 모아 정점 색상을 가진 지오메트리 하나로 합친다 (드로우콜 절약). */
export class Geo {
  private list: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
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
  box(w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, round = 0.28) {
    const r = Math.min(w, h, d) * round;
    return this.add(round > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
  }
  ball(rx: number, ry: number, rz: number, c: number, x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0) {
    return this.add(new THREE.SphereGeometry(1, 12, 9), c, x, y, z, ax, ay, az, rx, ry, rz);
  }
  cyl(rt: number, rb: number, h: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 9) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz);
  }
  cone(r: number, h: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 8) {
    return this.cyl(0, r, h, c, x, y, z, rx, ry, rz, seg);
  }
  rock(r: number, c: number, x = 0, y = 0, z = 0, sy = 0.8) {
    return this.add(new THREE.DodecahedronGeometry(r, 0), c, x, y, z, x * 3, z * 5 + y, 0, 1, sy, 1);
  }
  build() {
    const g = mergeGeometries(this.list)!;
    for (const x of this.list) x.dispose();
    g.computeBoundingSphere();
    return g;
  }
}

let grad: THREE.DataTexture | null = null;
export function toonGradient() {
  if (!grad) {
    grad = new THREE.DataTexture(new Uint8Array([120, 185, 255]), 3, 1, THREE.RedFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter;
    grad.needsUpdate = true;
  }
  return grad;
}
export const toon = (o: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient(), ...o });
export const sharedMat = toon();
export function shade(c: number, k: number) {
  const x = new THREE.Color(c);
  return (k < 0 ? x.lerp(new THREE.Color(0), -k) : x.lerp(new THREE.Color(0xffffff), k)).getHex();
}
