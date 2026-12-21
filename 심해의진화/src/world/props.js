// 산호·해초·바위·야자수 같은 장식 모델. 색은 정점에 칠해 한 번에 그립니다.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// 정점 색칠 + 위치 이동을 한 번에
export function part(geo, c1, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1, c2 = c1) {
  let g = geo.index ? geo.toNonIndexed() : geo; g = g.clone(); g.deleteAttribute('uv');
  g.computeBoundingBox(); const b = g.boundingBox, a = new THREE.Color(c1), d = new THREE.Color(c2), p = g.attributes.position, col = new Float32Array(p.count * 3), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { t.lerpColors(a, d, (p.getY(i) - b.min.y) / Math.max(.001, b.max.y - b.min.y)); col.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const s = typeof scl === 'number' ? [scl, scl, scl] : scl;
  g.applyMatrix4(M.compose(new THREE.Vector3(...pos), Q.setFromEuler(E.set(...rot)), new THREE.Vector3(...s)));
  return g;
}
export const merge = list => mergeGeometries(list);
const cyl = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n).translate(0, h / 2, 0);
const ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
export function rough(geo, amt, freq, seed = 1) {
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal'); geo = mergeVertices(geo, 1e-3); // 점을 합쳐 매끈하게
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + amt * (Math.sin(x * freq + seed) * Math.cos(y * freq * 1.3 + seed * 2) + .5 * Math.sin(z * freq * 2.1 + x * freq)); p.setXYZ(i, x * n, y * n, z * n); }
  geo.computeVertexNormals(); return geo;
}

export const PROPS = {
  branchCoral() { // 가지 산호
    const r = rng(7), out = [];
    const grow = (p, dir, len, rad, d) => {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), e = new THREE.Euler().setFromQuaternion(q);
      out.push(part(cyl(rad * .72, rad, len, 6), '#cfcfcf', p.toArray(), [e.x, e.y, e.z], 1, '#ffffff')); const n = p.clone().addScaledVector(dir, len); if (d < 2) out.push(part(ball(rad * .85, d ? 0 : 1), '#ffffff', n.toArray()));
      if (d > 0) for (let i = 0; i < 3 - (d < 2 ? 1 : 0); i++) grow(n, dir.clone().add(new THREE.Vector3(r() * 1.7 - .85, .35, r() * 1.4 - .7)).normalize(), len * .78, rad * .7, d - 1);
    };
    grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), .7, .16, 3); return merge(out);
  },
  tubeCoral() { // 관 산호
    const r = rng(11), out = [];
    for (let i = 0; i < 11; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * .55, h = .6 + r() * 1.3 * (1 - d * .6), w = .13 + r() * .07, p = [Math.cos(a) * d, 0, Math.sin(a) * d], t = [Math.sin(a) * d * .5, 0, -Math.cos(a) * d * .5]; out.push(part(cyl(w * 1.25, w * .8, h, 9), '#9a9a9a', p, t, 1, '#ffffff')); out.push(part(new THREE.TorusGeometry(w * 1.12, w * .3, 5, 10).rotateX(Math.PI / 2).translate(0, h, 0), '#ffffff', p, t)); out.push(part(new THREE.CircleGeometry(w * 1.1, 9).rotateX(-Math.PI / 2).translate(0, h + .01, 0), '#3a2340', p, t)); }
    return merge(out);
  },
  brainCoral() { return merge([part(rough(new THREE.IcosahedronGeometry(1, 4), .05, 13).scale(1, .72, 1), '#a8a8a8', [0, .25, 0], [0, 0, 0], 1, '#ffffff')]); },
  tableCoral() {
    const out = [part(cyl(.2, .34, .7, 8), '#9c9c9c')]; const r = rng(5);
    for (const [x, y, z, s] of [[0, .7, 0, 1.25], [.5, 1.05, .2, .8], [-.45, 1.25, -.1, .65]]) { const g = rough(new THREE.CylinderGeometry(s, s * .55, .16, 18, 1), .05, 6, r() * 9); out.push(part(g, '#b5b5b5', [x, y, z], [r() * .15, 0, r() * .15], 1, '#ffffff')); }
    return merge(out);
  },
  fanCoral() { // 부채 산호
    const out = [];
    for (let i = 0; i < 17; i++) { const a = -1.25 + i * .156, l = 1.35 + .35 * Math.cos(a * 1.4), g = cyl(.018, .05, l, 4); out.push(part(g, '#b8b8b8', [0, .1, 0], [0, 0, a], 1, '#ffffff')); }
    for (let k = 1; k < 8; k++) { const R = .22 * k; out.push(part(new THREE.TorusGeometry(R, .018, 4, 22, 2.5).rotateZ(Math.PI / 2 - 1.25), '#e2e2e2', [0, .1, 0])); }
    return merge(out);
  },
  anemone() {
    const out = [part(cyl(.42, .5, .5, 12), '#8c8c8c', [0, 0, 0], [0, 0, 0], 1, '#d0d0d0')], r = rng(3);
    for (let i = 0; i < 34; i++) { const a = i * 2.4, d = Math.sqrt(i / 34) * .42; out.push(part(cyl(.035, .055, .65 + r() * .25, 5), '#cccccc', [Math.cos(a) * d, .42, Math.sin(a) * d], [Math.sin(a) * d * 1.3, 0, -Math.cos(a) * d * 1.3], 1, '#ffffff')); }
    return merge(out);
  },
  seaweed() { // 해초 다발 (y가 높을수록 흔들림)
    const out = [], r = rng(9);
    for (let i = 0; i < 7; i++) {
      const h = 2 + r() * 2.2, w = .16 + r() * .08, g = new THREE.PlaneGeometry(w, h, 1, 10).translate(0, h / 2, 0), p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { const t = p.getY(j) / h; p.setX(j, p.getX(j) * (1 - t * t * .85) * (1 + .35 * Math.sin(t * 22)) + Math.sin(t * 5 + i) * .12); p.setZ(j, Math.cos(t * 4 + i) * .1); }
      g.computeVertexNormals(); out.push(part(g, '#1f7a52', [r() * .9 - .45, 0, r() * .6 - .3], [0, r() * 3, r() * .3 - .15], 1, '#8fe07a'));
    }
    return merge(out);
  },
  grass() {
    const out = [], r = rng(21);
    for (let i = 0; i < 16; i++) { const h = .5 + r() * .7, g = new THREE.PlaneGeometry(.06, h, 1, 4).translate(0, h / 2, 0), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) / h; p.setX(j, p.getX(j) * (1 - t)); } out.push(part(g, '#2f9a5a', [r() * 1.2 - .6, 0, r() * .7 - .35], [r() * .4 - .2, r() * 3, r() * .5 - .25], 1, '#b7ee8a')); }
    return merge(out);
  },
  rock() { const g = rough(new THREE.IcosahedronGeometry(1, 3), .16, 2.6, 4).scale(1.2, .85, 1); return merge([part(g, '#6e7a80', [0, .3, 0], [0, 0, 0], 1, '#c4c9bd')]); },
  shellStar() { // 불가사리와 조개
    const out = []; for (let i = 0; i < 5; i++) out.push(part(new THREE.ConeGeometry(.12, .42, 6).translate(0, .2, 0).scale(1, 1, .5), '#ffffff', [0, .06, 0], [-Math.PI / 2, 0, i * 1.2566])); return merge(out);
  },
  palm() {
    const out = [], n = 9; let x = 0, y = 0;
    for (let i = 0; i < n; i++) { const t = i / n; out.push(part(cyl(.17 - t * .05, .22 - t * .05, .72, 8), '#a67847', [x, y, 0], [0, 0, -.07 - t * .13], 1, '#d1a56b')); y += .66; x += .06 + t * .12; }
    for (let k = 0; k < 9; k++) {
      const g = new THREE.PlaneGeometry(.75, 3, 4, 9).translate(0, 1.5, 0), p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { const t = p.getY(j) / 3, px = p.getX(j); p.setXYZ(j, px * Math.sin(Math.min(1, t * 1.05 + .1) * 2.95) * (1 + .1 * ((j % 2) * 2 - 1)), Math.sin(t * 2.5) * .75 - t * t * 1.25 - Math.abs(px) * .55, t * 2.5); }
      g.computeVertexNormals(); out.push(part(g, '#2f9c4a', [x, y, 0], [0, k * .698, 0], 1, '#7fd65a'));
    }
    for (let k = 0; k < 4; k++) out.push(part(ball(.17, 1), '#7a4b28', [x + Math.cos(k * 1.6) * .22, y - .12, Math.sin(k * 1.6) * .22]));
    return merge(out);
  },
  parasol(c) {
    const out = [part(cyl(.04, .04, 2.2, 6), '#ffffff')];
    for (let i = 0; i < 8; i++) out.push(part(new THREE.ConeGeometry(1.35, .62, 3, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? '#ffffff' : c, [0, 2.2, 0]));
    out.push(part(new THREE.BoxGeometry(.6, .12, 1.7), c, [.9, .22, .1], [.08, .3, 0])); return merge(out);
  },
  person(c, skin = '#f0b98d') { return merge([part(new THREE.CapsuleGeometry(.2, .5, 4, 10), c, [0, .85, 0]), part(ball(.2, 2), skin, [0, 1.48, 0]), part(new THREE.SphereGeometry(.215, 12, 8, 0, 6.3, 0, 1.6), '#4a2f20', [0, 1.5, -.01]), part(cyl(.07, .07, .5, 6), skin, [-.1, 0, 0]), part(cyl(.07, .07, .5, 6), skin, [.1, 0, 0]), part(cyl(.05, .05, .5, 6), skin, [.2, 1.05, 0], [0, 0, -2.5]), part(cyl(.05, .05, .5, 6), skin, [-.2, 1.1, 0], [0, 0, .6])]); },
  hut() { const out = [part(new THREE.BoxGeometry(3, 1.8, 2.2), '#c98f52', [0, 1.5, 0], [0, 0, 0], 1, '#e8b877'), part(new THREE.ConeGeometry(2.7, 1.5, 8), '#b9863c', [0, 3.1, 0], [0, .4, 0], 1, '#efd07a'), part(new THREE.BoxGeometry(1.5, .75, .1), '#3c2a1c', [0, 1.75, 1.1]), part(new THREE.BoxGeometry(1.9, .12, .6), '#8a5a2c', [0, 1.35, 1.25])]; for (const x of [-1.2, 1.2]) for (const z of [-.8, .8]) out.push(part(cyl(.09, .09, .7, 6), '#8a5a2c', [x, 0, z])); return merge(out); },
  boat(c) { const s = new THREE.Shape(); s.moveTo(0, .4); s.lineTo(0, 4.2); s.quadraticCurveTo(1.6, 1.8, 1.9, .5); s.lineTo(0, .4); const g = new THREE.SphereGeometry(1, 18, 10, 0, 6.3, Math.PI / 2, Math.PI / 2).scale(2.1, .75, .75); return merge([part(g, '#b04a2a', [0, .4, 0], [0, 0, 0], 1, '#ffffff'), part(new THREE.CylinderGeometry(1, 1, .06, 20).scale(2.05, 1, .73), '#e9c48c', [0, .42, 0]), part(cyl(.05, .06, 4.4, 6), '#8a5a2c', [0, .4, 0]), part(new THREE.ShapeGeometry(s, 8), c, [.08, .4, 0], [0, .2, 0], 1, '#ffffff'), part(new THREE.ShapeGeometry(s, 8), '#ffffff', [-.08, .5, 0], [0, 3.0, 0], [.7, .85, 1])]); },
};
