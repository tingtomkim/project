// 공기방울·반짝이·물보라. 정해진 개수를 돌려 쓰므로 메모리가 늘지 않습니다.
import * as THREE from 'three';
import { SHARED } from '../creatures/material.js';

export const P = { BUBBLE: 0, SPARK: 1, GLOW: 2, DROP: 3 };
export class Particles {
  constructor(scene, max = 700) {
    this.max = max; this.i = 0; this.live = new Float32Array(max); this.data = Array.from({ length: max }, () => ({ vx: 0, vy: 0, vz: 0, life: 0, full: 1, size: 1, g: 0, drag: 1, to: null }));
    const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.inf = new Float32Array(max * 3);
    for (const [n, a] of [['position', this.pos], ['aCol', this.col], ['aInf', this.inf]]) g.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uScale: { value: 600 } },
      vertexShader: 'attribute vec3 aCol,aInf; uniform float uScale; varying vec3 c; varying vec3 f; void main(){ c=aCol; f=aInf; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(160.,aInf.x*uScale/-m.z)*step(.001,aInf.y); }',
      fragmentShader: `varying vec3 c; varying vec3 f; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p),a=min(1.,f.y*2.5); int k=int(f.z+.5); vec3 o; float al;
 if(k==0){ float ring=smoothstep(1.,.88,r)*(.22+.78*smoothstep(.55,.95,r)); float hi=smoothstep(.3,.12,length(p-vec2(-.35,-.38))); al=(ring*.75+hi)*a; o=mix(c,vec3(1.),hi)*al; }
 else if(k==1){ float s=max(0.,1.-abs(p.x)*abs(p.y)*26.-r)+smoothstep(.35,0.,r); al=0.; o=c*s*a*1.2; }
 else if(k==2){ al=0.; o=c*pow(max(0.,1.-r),2.)*a; }
 else { al=smoothstep(1.,.75,r)*a*.9; o=mix(c,vec3(1.),smoothstep(.5,0.,length(p+.3)))*al; }
 gl_FragColor=vec4(o,al); }` });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 6; scene.add(this.points); this.c = new THREE.Color();
    this.makeMotes(scene); this.makeRings(scene);
  }
  makeMotes(scene) { // 물속에 떠다니는 작은 입자: 카메라 주변에서 끝없이 이어짐
    const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 60; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.motes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: SHARED.uTime, uC: { value: new THREE.Vector3() }, uScale: this.mat.uniforms.uScale },
      vertexShader: 'uniform float uTime,uScale; uniform vec3 uC; varying float a; void main(){ vec3 p=position+vec3(sin(uTime*.3+position.y)*.6,uTime*.16,0.); p=mod(p-uC,60.)-30.+uC; p.z=mod(position.z,24.)-18.; a=smoothstep(-.2,-1.5,p.y)*(.25+.3*fract(position.x*7.3)); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=uScale*(.05+.06*fract(position.y*3.7))/-m.z; }',
      fragmentShader: 'varying float a; void main(){ float r=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(vec3(.75,1.,.97)*a*smoothstep(1.,.1,r),1.); }' })); this.motes.frustumCulled = false; scene.add(this.motes);
  }
  makeRings(scene) {
    this.rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 1 }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t; uniform vec3 c; void main(){ float r=length(u); float w=.22*(1.-t)+.02; float a=smoothstep(w,0.,abs(r-t*.92))*(1.-t); gl_FragColor=vec4(c*a*1.3,1.); }' })); m.visible = false; m.renderOrder = 7; scene.add(m); return { m, t: 1, len: 1 }; }); this.ri = 0;
  }
  ring(x, y, size, color, len = .7) { const r = this.rings[this.ri++ % this.rings.length]; r.t = 0; r.len = len; r.m.visible = true; r.m.position.set(x, y, .5); r.m.scale.setScalar(size); r.m.material.uniforms.c.value.set(color); }
  spawn(type, x, y, z, o = {}) {
    const i = this.i++ % this.max, d = this.data[i]; d.vx = o.vx || 0; d.vy = o.vy || 0; d.vz = o.vz || 0; d.life = d.full = o.life || 1; d.size = o.size || .2; d.g = o.g || 0; d.drag = o.drag ?? 1.2; d.wob = type === P.BUBBLE ? Math.random() * 6 : 0; d.to = o.to || null; d.type = type;
    this.pos.set([x, y, z], i * 3); this.c.set(o.color || '#dff8ff'); this.col.set([this.c.r, this.c.g, this.c.b], i * 3); this.live[i] = 1;
  }
  burst(type, x, y, n, { speed = 3, size = .2, life = .8, color, spread = .3, g = 0, colors } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = speed * (.3 + Math.random() * .9); this.spawn(type, x + (Math.random() - .5) * spread, y + (Math.random() - .5) * spread, (Math.random() - .2) * .8, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: (Math.random() - .5) * s * .5, size: size * (.5 + Math.random()), life: life * (.6 + Math.random() * .7), color: colors ? colors[i % colors.length] : color, g }); } }
  bubbles(x, y, n, size = .14, spread = .4) { for (let i = 0; i < n; i++) this.spawn(P.BUBBLE, x + (Math.random() - .5) * spread, y + (Math.random() - .5) * spread, (Math.random() - .5), { vx: (Math.random() - .5) * .8, vy: .8 + Math.random() * 1.4, size: size * (.4 + Math.random()), life: 1.4 + Math.random() * 1.6, g: 1.2, drag: .8 }); }
  splash(x, power, n = 26) { for (let i = 0; i < n; i++) { const s = (Math.random() - .5) * 2; this.spawn(P.DROP, x + s * power * .25, .05, (Math.random() - .3) * 1.4, { vx: s * power * .5, vy: power * (.45 + Math.random() * .75), size: .1 + Math.random() * .035 * power, life: 1.1, g: -13, drag: .2, color: '#d9f7ff' }); } }
  update(dt, cam, h) {
    this.mat.uniforms.uScale.value = h / Math.tan(cam.fov * Math.PI / 360) * .5; this.motes.material.uniforms.uC.value.copy(cam.position);
    for (let i = 0; i < this.max; i++) {
      if (!this.live[i]) continue; const d = this.data[i], k = i * 3; d.life -= dt; if (d.life <= 0) { this.live[i] = 0; this.inf[k] = this.inf[k + 1] = 0; continue; }
      const q = Math.exp(-d.drag * dt); d.vx *= q; d.vz *= q; d.vy = d.vy * q + d.g * dt;
      if (d.to) { const f = 1 - Math.exp(-dt * 3.5 / Math.max(.15, d.life)); this.pos[k] += (d.to.x - this.pos[k]) * f; this.pos[k + 1] += (d.to.y - this.pos[k + 1]) * f; }
      this.pos[k] += d.vx * dt + (d.wob ? Math.sin(d.life * 5 + d.wob) * dt * .3 : 0); this.pos[k + 1] += d.vy * dt; this.pos[k + 2] += d.vz * dt;
      if (d.type === P.BUBBLE && this.pos[k + 1] > -.05 || d.type === P.DROP && this.pos[k + 1] < -.1) d.life = 0;
      const t = d.life / d.full; this.inf[k] = d.size * (d.type === P.BUBBLE ? 1 : .35 + .65 * t); this.inf[k + 1] = t; this.inf[k + 2] = d.type;
    }
    for (const n of ['position', 'aCol', 'aInf']) this.geo.attributes[n].needsUpdate = true;
    for (const r of this.rings) if (r.t < 1) { r.t = Math.min(1, r.t + dt / r.len); r.m.material.uniforms.t.value = r.t; if (r.t >= 1) r.m.visible = false; }
  }
}
