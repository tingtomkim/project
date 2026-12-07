import * as T from 'three';
import { GeoBuilder } from './GeoBuilder';
import type { MapDef } from '../../data/maps';
import { CFG } from '../../data/config';

const SIZE = 640, BLOCK = 28;

/** 하늘, 조명, 바닥, 먼 배경. 맵마다 완전히 다른 분위기를 만든다. */
export class Environment {
  group = new T.Group();
  sun: T.DirectionalLight; hemi: T.HemisphereLight;
  private sky: T.Mesh; private spin: T.Object3D[] = []; private clouds: T.Object3D[] = [];
  private base: [number, number];
  constructor(public map: MapDef, shadowSize: number) {
    const G = this.group;
    this.sky = new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new T.Color(map.sky[0]) }, b: { value: new T.Color(map.sky[1]) }, c: { value: new T.Color(map.sky[2]) }, st: { value: map.id === 'space' ? 1 : 0 } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 a,b,c;uniform float st;varying vec3 p;float h(vec3 q){return fract(sin(dot(q,vec3(12.98,78.23,45.16)))*43758.5);}
      void main(){float y=p.y;vec3 k=mix(c,b,smoothstep(-.02,.2,y));k=mix(k,a,smoothstep(.15,.75,y));
      if(st>.5){vec3 q=floor(p*260.);float s=step(.998,h(q));k+=s*vec3(.8,.85,1.)*h(q+3.)*smoothstep(0.,.2,y);float n=sin(p.x*4.+sin(p.z*3.)*2.)*sin(p.y*5.+p.x*2.);k+=vec3(.25,.05,.3)*max(0.,n)*.35;}
      gl_FragColor=vec4(k,1.);
      #include <colorspace_fragment>
      }`,
    }));
    this.sky.renderOrder = -1; G.add(this.sky);
    this.base = map.light;
    this.hemi = new T.HemisphereLight(map.hemi[0], map.hemi[1], map.light[1]);
    this.sun = new T.DirectionalLight(map.sun, map.light[0]);
    this.sun.castShadow = shadowSize > 0; this.sun.shadow.mapSize.set(shadowSize || 512, shadowSize || 512); this.sun.shadow.bias = -.0008; this.sun.shadow.normalBias = .06;
    G.add(this.hemi, this.sun, this.sun.target, this.ground());
    this.scenery();
  }

  private ground() {
    const N = 2048, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const c = cv.getContext('2d')!, g = this.map.ground, px = N / SIZE, X = (v: number) => (v + SIZE / 2) * px;
    c.fillStyle = g.base; c.fillRect(0, 0, N, N);
    let seed = 3; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { c.globalAlpha = .16 + r() * .22; c.fillStyle = g.patch[Math.floor(r() * g.patch.length)]; c.beginPath(); c.ellipse(r() * N, r() * N, 14 + r() * 60, 12 + r() * 44, r() * 3, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    if (this.map.layout === 'city') {
      // 도심 바닥
      c.save(); c.globalAlpha = .75; c.fillStyle = g.sand; c.beginPath(); c.arc(N / 2, N / 2, 256 * px, 0, 7); c.arc(N / 2, N / 2, 128 * px, 0, 7, true); c.fill(); c.restore();
      c.save(); c.beginPath(); c.arc(N / 2, N / 2, 254 * px, 0, 7); c.arc(N / 2, N / 2, 66 * px, 0, 7, true); c.clip('evenodd');
      for (let k = -10; k < 10; k++) { const v = X(k * BLOCK + BLOCK / 2); c.fillStyle = g.road; c.fillRect(v - 4 * px, 0, 8 * px, N); c.fillRect(0, v - 4 * px, N, 8 * px); }
      c.strokeStyle = g.line; c.lineWidth = Math.max(1, .28 * px); c.setLineDash([3 * px, 3 * px]);
      for (let k = -10; k < 10; k++) { const v = X(k * BLOCK + BLOCK / 2); c.beginPath(); c.moveTo(v, 0); c.lineTo(v, N); c.moveTo(0, v); c.lineTo(N, v); c.stroke(); }
      c.restore();
      c.strokeStyle = g.road; c.lineWidth = 7 * px; c.beginPath(); c.arc(N / 2, N / 2, 66 * px, 0, 7); c.stroke();
    } else {
      // 구불구불한 흙길과 연못 느낌의 모래밭
      c.lineCap = 'round'; c.strokeStyle = g.road;
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; c.globalAlpha = .85; c.lineWidth = 6 * px; c.beginPath(); for (let d = 0; d <= 250; d += 5) { const b = a + Math.sin(d * .025 + k) * .22; c.lineTo(X(Math.cos(b) * d), X(Math.sin(b) * d)); } c.stroke(); }
      c.globalAlpha = .7; c.fillStyle = g.sand; for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 60 + r() * 190; c.beginPath(); c.ellipse(X(Math.cos(a) * d), X(Math.sin(a) * d), (6 + r() * 12) * px, (4 + r() * 8) * px, r() * 3, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    }
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const mat = new T.MeshLambertMaterial({ map: tx });
    mat.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vW;float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat n_=gn(vW*1.7)*.5+gn(vW*5.3)*.3+gn(vW*.31)*.5;diffuseColor.rgb*=.82+.28*n_;');
    };
    const geo = new T.PlaneGeometry(SIZE, SIZE); geo.rotateX(-Math.PI / 2);
    const m = new T.Mesh(geo, mat); m.receiveShadow = true;
    const og = new T.CircleGeometry(900, 48); og.rotateX(-Math.PI / 2);
    const outer = new T.Mesh(og, new T.MeshLambertMaterial({ color: new T.Color(g.base) })); outer.position.y = -.3;
    const grp = new T.Group(); grp.add(m, outer); return grp;
  }

  private scenery() {
    const id = this.map.id, b = new GeoBuilder(), R = CFG.worldRadius;
    // 세계의 끝을 두르는 산
    for (let i = 0; i < 64; i++) {
      const a = i / 64 * 6.283, d = R + 26 + (i * 37 % 23), h = 18 + (i * 53 % 38), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const c = id === 'hangul' ? [0x5f9a4a, 0x6fa957, 0x7d8f5e][i % 3] : id === 'abc' ? [0x6f9f78, 0x86b08a, 0x789c86][i % 3] : [0xffc2dd, 0xc2e4ff, 0xfff0b8][i % 3];
      b.cone(26 + (i * 29 % 22), h, c, x, h / 2 - 1, z, { r: [0, i, 0] }, 5);
      if (id === 'abc' && h > 42) b.cone(5.5, h * .3, 0xf4f8ff, x, h * .86, z, { r: [0, i, 0] }, 5);
      if (id === 'space' && i % 4 === 0) b.cone(3, h * .8, 0x7a5cff, x * .95, h * .3, z * .95, { r: [.2, i, .25], glow: true }, 5);
    }
    if (id === 'volcano') { // 큰 화산 2개
      for (const [x, z, s] of [[180, -380, 1], [-400, 150, .7]]) { b.cyl(26 * s, 130 * s, 150 * s, 0x6a5148, x, 72 * s, z, {}, 10).cyl(24 * s, 26 * s, 3, 0xff6a1f, x, 148 * s, z, { glow: true }, 10); for (let i = 0; i < 5; i++) b.box(5 * s, 70 * s, 3, 0xff7a2a, x + Math.cos(i * 1.3) * 47 * s, 110 * s, z + Math.sin(i * 1.3) * 47 * s, { r: [Math.sin(i * 1.3) * -.55, 0, Math.cos(i * 1.3) * .55], glow: true }); for (let k = 0; k < 4; k++) b.ico((18 + k * 8) * s, 0x8a8088, x + k * 14, (170 + k * 30) * s, z, {}, 1); }
    }
    if (id === 'space') { // 행성
      const mk = (r: number, c1: number, x: number, y: number, z: number, ring?: number) => { const p = new T.Group(), q = new GeoBuilder(true); q.sph(r, c1, 0, 0, 0, {}, 32); for (let i = 0; i < 5; i++) { const u = -.6 + i * .3; q.tor(r * Math.sqrt(1 - u * u) * .985, r * .05, new T.Color(c1).multiplyScalar(i % 2 ? .75 : 1.25).getHex(), 0, u * r, 0, { r: [Math.PI / 2, 0, 0] }, 40); } const mm = new T.Mesh(q.build(), [new T.MeshLambertMaterial({ vertexColors: true, fog: false }), new T.MeshBasicMaterial()]); p.add(mm); if (ring) { const rg = new T.Mesh(new T.RingGeometry(r * 1.35, r * 2, 64), new T.MeshBasicMaterial({ color: ring, side: T.DoubleSide, transparent: true, opacity: .55, fog: false })); rg.rotation.x = 1.25; p.add(rg); } p.position.set(x, y, z); p.rotation.z = .3; this.spin.push(mm); this.group.add(p); };
      mk(95, 0xe0905a, -380, 260, -520, 0xffd9a8); mk(38, 0x5ac8e0, 420, 300, -380); mk(26, 0xd86ae0, 160, 380, 560);
    } else { // 구름
      for (let i = 0; i < 16; i++) { const q = new GeoBuilder(); for (let k = 0; k < 4; k++) q.ico(9 + k % 3 * 4, 0xffffff, k * 11 - 16, (k % 2) * 4, (k % 3) * 5, { s: [1.2, .6, 1] }, 1); const m = new T.Mesh(q.build(), [new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x889099, fog: false }), new T.MeshBasicMaterial()]); const a = i * 2.4; m.position.set(Math.cos(a) * (120 + i * 26), 105 + (i % 5) * 16, Math.sin(a) * (120 + i * 26)); this.clouds.push(m); this.group.add(m); }
    }
    const m = new T.Mesh(b.build(), [new T.MeshLambertMaterial({ vertexColors: true }), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })]);
    this.group.add(m);
  }

  /** dim: 0 평소, 1 진화 연출로 어두워짐 */
  update(dt: number, cam: T.Vector3, fx: number, fz: number, H: number, dim: number) {
    this.sky.position.copy(cam);
    for (const s of this.spin) s.rotation.y += dt * .04;
    for (const c of this.clouds) { c.position.x += dt * 1.6; if (c.position.x > 520) c.position.x = -520; }
    const s = 14 + H * 7, sh = this.sun.shadow.camera, snap = s / 64;
    const x = Math.round(fx / snap) * snap, z = Math.round(fz / snap) * snap;
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x + s * .9, s * 1.8 + 20, z + s * .7);
    if (Math.abs(sh.right - s) > .5) { sh.left = -s; sh.right = s; sh.top = s; sh.bottom = -s; sh.near = 1; sh.far = s * 5 + 80; sh.updateProjectionMatrix(); }
    this.sun.intensity = this.base[0] * (1 - dim * .8); this.hemi.intensity = this.base[1] * (1 - dim * .65);
  }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o instanceof T.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as any[]) { m.map?.dispose(); m.dispose(); } } }); this.sun.dispose(); }
}
