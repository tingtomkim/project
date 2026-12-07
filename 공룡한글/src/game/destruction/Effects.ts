import * as T from 'three';

/** GPU 점 파티클. 최대 개수가 고정되어 있어 성능이 일정하다. */
class Particles {
  points: T.Points; private i = 0;
  private pos: Float32Array; private col: Float32Array; private siz: Float32Array;
  private vel: Float32Array; private life: Float32Array; private max: Float32Array; private s0: Float32Array; private grow: Float32Array; private grav: Float32Array; private a0: Float32Array;
  constructor(private n: number, private additive: boolean) {
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.siz = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.s0 = new Float32Array(n); this.grow = new Float32Array(n); this.grav = new Float32Array(n); this.a0 = new Float32Array(n);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('aCol', new T.BufferAttribute(this.col, 4)); g.setAttribute('aSize', new T.BufferAttribute(this.siz, 1));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: { uH: { value: 800 } },
      vertexShader: 'attribute vec4 aCol;attribute float aSize;uniform float uH;varying vec4 vC;void main(){vC=aCol;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(220.,aSize*uH/max(.1,-m.z));}',
      fragmentShader: `varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=${additive ? 'pow(max(0.,1.-d),1.6)' : '1.-smoothstep(.15,1.,d)'};if(vC.a*a<.01)discard;gl_FragColor=vec4(vC.rgb,vC.a*a);
      #include <colorspace_fragment>
      }`,
    });
    this.points = new T.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = additive ? 3 : 2;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: T.Color, size: number, life: number, grow = 0, grav = 0, alpha = 1) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.col.set([c.r, c.g, c.b, alpha], i * 4);
    this.life[i] = this.max[i] = life; this.s0[i] = size; this.grow[i] = grow; this.grav[i] = grav; this.a0[i] = alpha;
  }
  update(dt: number) {
    const drag = Math.exp(-dt * 1.6);
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.siz[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      for (let j = 0; j < 3; j++) { this.vel[i * 3 + j] *= drag; this.pos[i * 3 + j] += this.vel[i * 3 + j] * dt; }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      if (this.pos[i * 3 + 1] < .05) this.pos[i * 3 + 1] = .05;
      this.siz[i] = this.s0[i] * (1 + this.grow[i] * (1 - k)); this.col[i * 4 + 3] = this.a0[i] * (this.additive ? k : Math.min(1, k * 1.5));
    }
    for (const a of ['position', 'aCol', 'aSize']) this.points.geometry.attributes[a].needsUpdate = true;
  }
}

const _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
const R = (a = 1) => (Math.random() - .5) * 2 * a;

export class Effects {
  group = new T.Group();
  shake = 0;
  private dust = new Particles(360, false);
  private spark = new Particles(520, true);
  private debris: T.InstancedMesh; private dd: { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; s: number; t: number }[] = [];
  private di = 0;
  private rings: { m: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; t: number; dur: number; r: number }[] = [];
  private bolts: { l: T.Line; t: number }[] = [];
  private N = 240;
  constructor() {
    this.debris = new T.InstancedMesh(new T.BoxGeometry(1, .7, .8), new T.MeshLambertMaterial({ flatShading: true }), this.N);
    this.debris.frustumCulled = false; this.debris.castShadow = true;
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < this.N; i++) { this.dd.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, s: 0, t: 0 }); this.debris.setMatrixAt(i, _m); this.debris.setColorAt(i, _c.set(0xffffff)); }
    this.group.add(this.debris, this.dust.points, this.spark.points);
    const rg = new T.RingGeometry(.82, 1, 48); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) { const m = new T.Mesh(rg, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); m.visible = false; m.renderOrder = 2; this.group.add(m); this.rings.push({ m, t: 1, dur: 1, r: 1 }); }
    for (let i = 0; i < 10; i++) { const l = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(27), 3)), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false })); l.visible = false; l.frustumCulled = false; this.group.add(l); this.bolts.push({ l, t: 0 }); }
  }
  setPixelHeight(h: number) { for (const p of [this.dust, this.spark]) (p.points.material as T.ShaderMaterial).uniforms.uH.value = h * .9; }

  chunks(x: number, y: number, z: number, colors: number[], n: number, size: number, power: number, dx = 0, dz = 0) {
    for (let k = 0; k < n; k++) {
      const i = this.di; this.di = (i + 1) % this.N; const d = this.dd[i];
      Object.assign(d, { x: x + R(size * 1.5), y: y + Math.random() * size * 2, z: z + R(size * 1.5), vx: dx * power + R(power * .7), vy: power * (.5 + Math.random() * .8), vz: dz * power + R(power * .7), rx: R(9), rz: R(9), s: size * (.4 + Math.random() * .8), t: 1.3 + Math.random() * .5 });
      this.debris.setColorAt(i, _c.set(colors[k % colors.length]).multiplyScalar(.85 + Math.random() * .3));
    }
    if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;
  }
  puff(x: number, y: number, z: number, n: number, size: number, color = 0xe8dcc4, spread = 1) {
    _c.set(color);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = size * (1 + Math.random() * 2) * spread; this.dust.emit(x + Math.cos(a) * size * .4, y + Math.random() * size * .5, z + Math.sin(a) * size * .4, Math.cos(a) * v, size * (.6 + Math.random() * 1.4), Math.sin(a) * v, _c, size * (.6 + Math.random() * .7), .5 + Math.random() * .6, 1.1, 0, .6); }
  }
  sparks(x: number, y: number, z: number, n: number, size: number, color: number, power: number, up = 1, grav = 6) {
    _c.set(color);
    for (let i = 0; i < n; i++) this.spark.emit(x, y, z, R(power), Math.random() * power * up, R(power), _c, size * (.5 + Math.random()), .35 + Math.random() * .5, 0, grav);
  }
  /** 한 점으로 모이는 에너지 (진화 연출) */
  gather(x: number, y: number, z: number, n: number, r: number, size: number, color: number) {
    _c.set(color);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = R(1), q = Math.sqrt(1 - b * b), px = Math.cos(a) * q * r, py = Math.abs(b) * r, pz = Math.sin(a) * q * r; this.spark.emit(x + px, y + py, z + pz, -px * 2.2, -py * 2.2, -pz * 2.2, _c, size, .75); }
  }
  /** 원뿔 모양 브레스 */
  cone(x: number, y: number, z: number, dx: number, dz: number, len: number, color: number, size: number) {
    for (let i = 0; i < 9; i++) { _c.set(color).lerp(new T.Color(0xffffff), Math.random() * .45); const v = len * 2.4 * (.6 + Math.random() * .5); this.spark.emit(x, y, z, dx * v + R(v * .2), R(v * .1) - y * .5, dz * v + R(v * .2), _c, size * (.6 + Math.random() * .8), .4 + Math.random() * .25, 2.2); }
  }
  ring(x: number, z: number, r: number, color: number, dur = .55, y = .15) {
    const g = this.rings.find(v => v.t >= v.dur) ?? this.rings[0];
    g.t = 0; g.dur = dur; g.r = r; g.m.visible = true; g.m.position.set(x, y, z); g.m.material.color.set(color); g.m.scale.setScalar(.1);
  }
  bolt(x: number, z: number, h: number, color: number) {
    const b = this.bolts.find(v => v.t <= 0) ?? this.bolts[0]; b.t = .28; b.l.visible = true;
    const p = b.l.geometry.attributes.position as T.BufferAttribute;
    for (let i = 0; i < 9; i++) { const k = i / 8, j = i && i < 8 ? h * .07 : 0; p.setXYZ(i, x + R(j), h * (1 - k), z + R(j)); this.spark.emit(x + R(j), h * (1 - k), z + R(j), 0, 0, 0, _c.set(color), h * .14, .3); }
    p.needsUpdate = true; (b.l.material as T.LineBasicMaterial).color.set(color);
  }
  addShake(v: number) { this.shake = Math.min(1.2, Math.max(this.shake, v)); }

  update(dt: number) {
    this.dust.update(dt); this.spark.update(dt);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    for (let i = 0; i < this.N; i++) {
      const d = this.dd[i]; if (d.t <= 0) continue;
      d.t -= dt; d.vy -= 24 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < d.s * .35) { d.y = d.s * .35; if (d.vy < 0) { d.vy *= -.38; d.vx *= .6; d.vz *= .6; d.rx *= .5; d.rz *= .5; } }
      const s = d.t <= 0 ? 0 : d.s * Math.min(1, d.t * 3);
      _m.compose(_v.set(d.x, d.y, d.z), _q.setFromEuler(_e.set(d.rx * d.t, 0, d.rz * d.t)), _s.setScalar(s)); this.debris.setMatrixAt(i, _m);
    }
    this.debris.instanceMatrix.needsUpdate = true;
    for (const g of this.rings) if (g.t < g.dur) { g.t += dt; const k = Math.min(1, g.t / g.dur), e = 1 - (1 - k) ** 3; g.m.scale.set(g.r * e + .01, 1, g.r * e + .01); g.m.material.opacity = (1 - k) * .9; if (k >= 1) g.m.visible = false; }
    for (const b of this.bolts) if (b.t > 0) { b.t -= dt; (b.l.material as T.LineBasicMaterial).opacity = b.t * 4; if (b.t <= 0) b.l.visible = false; }
  }
}

/** 화면에 떠오르는 글자(EXP 등). DOM 풀을 재사용한다. */
export class FloatText {
  private pool: { el: HTMLDivElement; t: number; p: T.Vector3 }[] = []; private v = new T.Vector3();
  constructor(private host: HTMLElement) { for (let i = 0; i < 22; i++) { const el = document.createElement('div'); el.className = 'ft'; host.appendChild(el); this.pool.push({ el, t: 0, p: new T.Vector3() }); } }
  add(x: number, y: number, z: number, text: string, cls = '') {
    let f = this.pool[0]; for (const q of this.pool) if (q.t < f.t) f = q;
    f.t = 1; f.p.set(x, y, z); f.el.textContent = text; f.el.className = 'ft ' + cls;
  }
  update(dt: number, cam: T.Camera) {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    for (const f of this.pool) {
      if (f.t <= 0) continue;
      f.t -= dt * 1.05;
      const k = 1 - f.t; this.v.copy(f.p).project(cam);
      if (f.t <= 0 || this.v.z > 1) { f.el.style.opacity = '0'; continue; }
      const s = k < .12 ? .5 + k * 6 : 1.2 - Math.min(.2, (k - .12) * 1.5);
      f.el.style.opacity = String(Math.min(1, f.t * 2.5));
      f.el.style.transform = `translate(${((this.v.x * .5 + .5) * w).toFixed(1)}px,${((-this.v.y * .5 + .5) * h - k * 70).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`;
    }
  }
  clear() { for (const f of this.pool) { f.t = 0; f.el.style.opacity = '0'; } }
}
