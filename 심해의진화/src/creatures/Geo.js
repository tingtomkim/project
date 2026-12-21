// 생물 모델을 코드로 빚는 도구. 부위마다 "움직임 정보"를 정점에 함께 넣어
// 한 번의 그리기로 몸·지느러미·턱·눈이 모두 움직이게 합니다.
import * as THREE from 'three';

export const KIND = { SKIN: 0, FIN: 1, SHELL: 2, MOUTH: 3, HORN: 4, EYE: 5 };
const V = (a) => new THREE.Vector3(...a);

export class Geo {
  static q = 1; // 1보다 작으면 면 수를 줄인 가벼운 모델(작은 먹이용)
  constructor() { this.pos = []; this.idx = []; this.flap = []; this.misc = []; this.skin = []; this.eyeDir = []; }

  // o: { kind, u, v, jaw, glow, gloss, tent, pivot:[x,y,z], flap, eye:[x,y,z] }
  vert(p, o) {
    this.pos.push(p[0], p[1], p[2]);
    const pv = o.pivot || [0, 0, 0];
    this.flap.push(pv[0], pv[1], pv[2], o.flap || 0);
    this.misc.push(o.jaw || 0, o.glow || 0, o.gloss || 0, o.tent || 0);
    this.skin.push(o.u || 0, o.v || 0, o.kind || 0);
    const e = o.eye || [0, 0, 0]; this.eyeDir.push(e[0], e[1], e[2]);
    return this.pos.length / 3 - 1;
  }

  // rings: [{ c:중심, a:세로축, b:가로축, o:속성 }] 을 이어 관을 만듦. 양 끝은 막음
  loft(rings, seg = 14, vOf = (s, c) => s) {
    const start = this.idx.length, rows = [];
    for (const r of rings) {
      const row = [];
      for (let j = 0; j < seg; j++) {
        const th = (j / seg) * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
        row.push(this.vert([0, 1, 2].map(k => r.c[k] + r.a[k] * s + r.b[k] * c), { ...r.o, v: vOf(s, c) }));
      }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg, A = rows[i], B = rows[i + 1];
      this.idx.push(A[j], B[j], B[k], A[j], B[k], A[k]);
    }
    const cap = (r, row, flip) => {
      const m = this.vert(r.c, { ...r.o, v: 0 });
      for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; flip ? this.idx.push(m, row[k], row[j]) : this.idx.push(m, row[j], row[k]); }
    };
    cap(rings[0], rows[0], false); cap(rings.at(-1), rows.at(-1), true);
    this.orient(start);
    return this;
  }

  // 겉면이 바깥을 향하도록 뒤집힌 부위를 바로잡음
  orient(start) {
    let vol = 0; const p = this.pos, I = this.idx;
    const o = I[start] * 3, ox = p[o], oy = p[o + 1], oz = p[o + 2];
    for (let i = start; i < I.length; i += 3) {
      const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3];
      const ax = p[a] - ox, ay = p[a + 1] - oy, az = p[a + 2] - oz, bx = p[b] - ox, by = p[b + 1] - oy, bz = p[b + 2] - oz, cx = p[c] - ox, cy = p[c + 1] - oy, cz = p[c + 2] - oz;
      vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    if (vol < 0) for (let i = start; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  }

  // 가로로 누운 몸통. sections: [x, 높이중심, 세로반지름, 가로반지름] 을 꼬리→코 순서로
  body(sections, n = 34, seg = 18, o = {}) {
    n = Math.max(6, Math.round(n * Geo.q)); seg = Math.max(7, Math.round(seg * Geo.q));
    const rings = [], S = sections, x0 = S[0][0], x1 = S.at(-1)[0];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * (S.length - 1), k = Math.min(S.length - 2, Math.floor(t)), f = t - k;
      const g = j => catmull(S[Math.max(0, k - 1)][j], S[k][j], S[k + 1][j], S[Math.min(S.length - 1, k + 2)][j], f);
      const h = Math.max(.004, g(2)), w = Math.max(.004, g(3)), x = g(0);
      rings.push({ c: [x, g(1), 0], a: [0, h, 0], b: [0, 0, w], o: { kind: KIND.SKIN, u: (x - x0) / (x1 - x0), ...o } });
    }
    return this.loft(rings, seg);
  }

  // 지느러미·발. shape: 'moon' 날렵 / 'paddle' 둥근 노 / 'foot' 물갈퀴 / 'sail' 돛
  fin(root, dir, len, chord, { chordDir = [1, 0, 0], sweep = 0, shape = 'moon', thick = .16, kind = KIND.FIN, flap = 0, glow = 0, curl = 0 } = {}) {
    const d = V(dir).normalize(), cd = V(chordDir), td = new THREE.Vector3().crossVectors(d, cd).normalize(), rings = [], n = Math.round(9 * Geo.q);
    const prof = { moon: t => Math.pow(1 - t, .62) * (1 - .15 * t), paddle: t => .62 + .5 * Math.sin(Math.min(1, t * 1.15) * 2.4) - (t > .8 ? (t - .8) * 3.2 : 0), foot: t => .5 + .75 * t * t - (t > .88 ? (t - .88) * 5 : 0), sail: t => 1 - .35 * t * t - (t > .85 ? (t - .85) * 3 : 0) }[shape];
    for (let i = 0; i <= n; i++) {
      const t = i / n, c = Math.max(.03, prof(t)) * chord, back = -sweep * t * t * len;
      const p = [0, 1, 2].map(k => root[k] + d.getComponent(k) * len * t + cd.getComponent(k) * back + td.getComponent(k) * curl * t * t * len);
      const th = chord * thick * (1 - t * .75);
      rings.push({ c: p, a: cd.toArray().map(v => v * c * .5), b: td.toArray().map(v => v * th), o: { kind, u: t, glow: glow * t, pivot: root, flap: flap * (.55 + .45 * t) } });
    }
    return this.loft(rings, Math.max(6, Math.round(10 * Geo.q)), (s) => s);
  }

  ellipsoid(c, r, o = {}, n = 10, seg = 16) {
    const rings = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI, s = Math.max(.02, Math.sin(a));
      rings.push({ c: [c[0] - Math.cos(a) * r[0], c[1], c[2]], a: [0, r[1] * s, 0], b: [0, 0, r[2] * s], o: { u: i / n, ...o } });
    }
    return this.loft(rings, seg);
  }

  spike(base, dir, len, r, o = {}) {
    const d = V(dir).normalize(), a = Math.abs(d.x) > .8 ? V([0, 1, 0]) : V([1, 0, 0]), b = new THREE.Vector3().crossVectors(d, a).normalize(); a.crossVectors(b, d).normalize();
    const rings = [0, .45, 1].map((t, i) => { const q = r * [1, .62, .06][i]; return { c: base.map((v, k) => v + d.getComponent(k) * len * t), a: a.toArray().map(v => v * q), b: b.toArray().map(v => v * q), o: { kind: KIND.HORN, u: t, ...o } }; });
    return this.loft(rings, 7);
  }

  // 곡선을 따라가는 관(껍데기·촉수). pts: [[x,y,z], 세로반지름, 가로반지름, 속성]
  tube(pts, seg = 12, up = [0, 0, 1]) {
    const P = pts.map(p => V(p[0])), U = V(up);
    const rings = pts.map((p, i) => {
      const t = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
      const a = new THREE.Vector3().crossVectors(U, t); if (a.lengthSq() < 1e-4) a.set(0, 1, 0); a.normalize();
      const b = new THREE.Vector3().crossVectors(t, a).normalize();
      return { c: p[0], a: a.toArray().map(v => v * p[1]), b: b.toArray().map(v => v * p[2]), o: p[3] };
    });
    return this.loft(rings, seg);
  }

  // 눈알 하나. 홍채·눈동자·반짝임은 재질이 그림 → 어디를 보든 선명함
  eye(x, y, z, r, side, tilt = 0, o = {}) {
    const n = Math.round(12 * Math.sqrt(Geo.q)), seg = Math.round(18 * Math.sqrt(Geo.q)), rows = [], start = this.idx.length, ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI, row = [];
      for (let j = 0; j < seg; j++) {
        const b = (j / seg) * Math.PI * 2, out = Math.cos(a), fw = Math.sin(a) * Math.cos(b), up = Math.sin(a) * Math.sin(b);
        const wx = fw * ct + out * st, wo = out * ct - fw * st;
        row.push(this.vert([x + wx * r, y + up * r, z + wo * r * side * .82], { kind: KIND.EYE, gloss: 1, eye: [fw, up, out], ...o }));
      }
      rows.push(row);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; this.idx.push(rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][j], rows[i + 1][k], rows[i][k]); }
    this.orient(start);
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry(), at = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    at('position', this.pos, 3); at('aFlap', this.flap, 4); at('aMisc', this.misc, 4); at('aSkin', this.skin, 3); at('aEye', this.eyeDir, 3);
    g.setIndex(this.idx); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
export function catmull(a, b, c, d, t) {
  const t2 = t * t, t3 = t2 * t;
  return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
