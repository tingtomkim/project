import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Opt { r?: [number, number, number]; s?: [number, number, number]; glow?: boolean; smooth?: boolean }
const tmp = new T.Color();

/** 기본 도형들을 색칠해 하나의 지오메트리로 합친다. 그룹 0 = 조명 재질, 그룹 1 = 발광 재질 */
export class GeoBuilder {
  private lit: T.BufferGeometry[] = [];
  private glow: T.BufferGeometry[] = [];
  constructor(private smooth = false) {}
  get empty() { return !this.lit.length && !this.glow.length; }
  add(g0: T.BufferGeometry, color: number, x = 0, y = 0, z = 0, o: Opt = {}) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.deleteAttribute('uv');
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...(o.r ?? [0, 0, 0]))), new T.Vector3(...(o.s ?? [1, 1, 1]))));
    if (!(o.smooth ?? this.smooth)) g.computeVertexNormals();
    tmp.set(color);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    (o.glow ? this.glow : this.lit).push(g);
    return this;
  }
  box(w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, o?: Opt) { return this.add(new T.BoxGeometry(w, h, d), c, x, y, z, { smooth: false, ...o }); }
  sph(r: number, c: number, x = 0, y = 0, z = 0, o?: Opt, seg = 12) { return this.add(new T.SphereGeometry(r, seg, Math.max(5, Math.round(seg * .7))), c, x, y, z, o); }
  /** 타원체 */
  ell(rx: number, ry: number, rz: number, c: number, x = 0, y = 0, z = 0, o: Opt = {}, seg = 16) { return this.sph(1, c, x, y, z, { ...o, s: [rx, ry, rz] }, seg); }
  ico(r: number, c: number, x = 0, y = 0, z = 0, o?: Opt, det = 0) { return this.add(new T.IcosahedronGeometry(r, det), c, x, y, z, o); }
  cyl(rt: number, rb: number, h: number, c: number, x = 0, y = 0, z = 0, o?: Opt, seg = 8) { return this.add(new T.CylinderGeometry(rt, rb, h, seg), c, x, y, z, o); }
  cone(r: number, h: number, c: number, x = 0, y = 0, z = 0, o?: Opt, seg = 6) { return this.add(new T.ConeGeometry(r, h, seg), c, x, y, z, o); }
  tor(R: number, r: number, c: number, x = 0, y = 0, z = 0, o?: Opt, seg = 24) { return this.add(new T.TorusGeometry(R, r, 6, seg), c, x, y, z, o); }
  tri(pts: number[], c: number, o?: Opt) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); return this.add(g, c, 0, 0, 0, o); }
  litGeo() { return this.lit.length ? mergeGeometries(this.lit.map(g => g.clone()))! : null; }
  build() {
    const all = [...this.lit, ...this.glow];
    const g = mergeGeometries(all)!;
    const n = this.lit.reduce((s, x) => s + x.attributes.position.count, 0), m = g.attributes.position.count;
    g.clearGroups();
    if (n) g.addGroup(0, n, 0);
    if (m > n) g.addGroup(n, m - n, 1);
    g.computeBoundingSphere();
    return g;
  }
}
