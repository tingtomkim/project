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

// ───────── 재질: 정점 색상 + 절차적 질감 (비늘 · 흙 · 바위 결) ─────────
/** 그래픽 품질 0 낮음 · 1 보통 · 2 높음 · 3 매우 높음 (SaveManager 를 import 하지 않으려고 여기서 들고 있다) */
export const GFX = { q: 2 };
/** 바람 시간 (풀·나무 흔들림). 맵이 매 프레임 올린다 */
export const WIND = { value: 0 };
const NOISE = `
float dhH(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float dhN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(dhH(i),dhH(i+vec3(1,0,0)),f.x),mix(dhH(i+vec3(0,1,0)),dhH(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(dhH(i+vec3(0,0,1)),dhH(i+vec3(1,0,1)),f.x),mix(dhH(i+vec3(0,1,1)),dhH(i+vec3(1,1,1)),f.x),f.y),f.z); }
float dhF(vec3 p){ return dhN(p)*.55+dhN(p*2.03)*.28+dhN(p*4.1)*.17; }
float dhC(vec3 p){ vec3 i=floor(p), f=fract(p); float d=8.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 o=vec3(x,y,z); vec3 r=o+vec3(dhH(i+o),dhH(i+o+7.1),dhH(i+o+3.7))-f; d=min(d,dot(r,r)); }
  return sqrt(d); }
`;
export type Surface = 'skin' | 'ground' | 'prop';
const SURF: Record<Surface, { sc: number; cell: number; bump: number; tint: number; world: boolean }> = {
  skin: { sc: 3.2, cell: 1, bump: 0.5, tint: 0.2, world: false },   // 공룡: 비늘 + 얼룩 + 배 쪽 밝게
  ground: { sc: 0.45, cell: 0, bump: 0.35, tint: 0.42, world: true }, // 지형: 흙·풀 얼룩 + 잔결
  prop: { sc: 1.1, cell: 0, bump: 0.35, tint: 0.18, world: true },     // 나무·바위: 결
};
const rich: THREE.Material[] = [];
/** 그래픽 품질을 바꾸면 모든 재질을 다시 컴파일한다 */
export function setGfx(q: number) { GFX.q = q; for (const m of rich) m.needsUpdate = true; }
/** 물리 기반 재질 + 절차적 표면 질감. 낮음 품질에서는 질감 계산을 건너뛴다 */
export function richMat(kind: Surface, o: THREE.MeshStandardMaterialParameters = {}, ex: { sway?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'skin' ? 0.62 : 0.88, metalness: 0, ...o }), S = SURF[kind];
  m.onBeforeCompile = sh => {
    const q = GFX.q; if (q <= 0 && !ex.sway) return;
    sh.vertexShader = 'varying vec3 vDh;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vec4 dhp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  dhp = instanceMatrix * dhp;
  #endif
  vDh = ${S.world ? '(modelMatrix * dhp).xyz' : 'transformed'};
  ${ex.sway ? `{ float sw = sin(uWind * 1.6 + dhp.x * .35 + dhp.z * .27); transformed.x += sw * ${ex.sway.toFixed(3)} * position.y * position.y * .35; transformed.z += cos(uWind * 1.3 + dhp.z * .3) * ${(ex.sway * 0.6).toFixed(3)} * position.y * position.y * .35; }` : ''}`);
    if (ex.sway) { sh.uniforms.uWind = WIND; sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader; }
    const cell = S.cell && q >= 2;
    sh.fragmentShader = 'varying vec3 vDh;\n' + NOISE + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 dp = vDh * ${S.sc.toFixed(2)};
  // 멀리 있어 한 픽셀에 무늬가 여러 개 들어가면 무늬를 흐리게 (계단 현상 방지)
  float daa = clamp(1.6 - length(fwidth(dp)) * 2.2, 0., 1.);
  float dn = dhF(dp * .35);
  float dfine = mix(.5, dhN(dp * 2.0), daa);
  ${cell ? 'float dc = dhC(dp); float dsc = mix(.75, smoothstep(.08,.62,dc), daa);' : 'float dsc = dfine;'}
  float dh = ${cell ? 'dsc * .75 + dn * .25' : 'dn * .65 + dfine * .35'};
  diffuseColor.rgb *= mix(1.0 - ${S.tint.toFixed(2)}, 1.0 + ${(S.tint * 0.5).toFixed(2)}, dn) * mix(.88, 1.04, dsc);
  ${kind === 'skin' ? 'diffuseColor.rgb *= mix(1.12, .88, smoothstep(-.6, .9, vDh.y));' : ''}
  ${kind === 'ground' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08,.98,.78), smoothstep(.55,.8,dhF(dp*.12)));' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  ${q >= 1 ? `{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(dh), hy = dFdy(dh);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    vec3 gr = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - gr * ${S.bump.toFixed(2)} * daa); }` : ''}`);
  };
  m.customProgramCacheKey = () => `${kind}${GFX.q}${ex.sway ?? 0}`;
  rich.push(m); return m;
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
/** 예전 툰 재질 자리: 이제 물리 기반 + 질감 재질 (공룡은 skin, 나머지는 prop) */
export const toon = (o: THREE.MeshStandardMaterialParameters = {}, kind: Surface = 'prop') => richMat(kind, o);
export const sharedMat = toon();
export function shade(c: number, k: number) {
  const x = new THREE.Color(c);
  return (k < 0 ? x.lerp(new THREE.Color(0), -k) : x.lerp(new THREE.Color(0xffffff), k)).getHex();
}
