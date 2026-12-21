// 인트로 영상(약 41초). 영상 파일 없이 카메라·조명·파티클로 연출합니다.
import * as THREE from 'three';
import { createSpecies } from '../creatures/factory.js';
import { part, merge, rough, rng } from '../world/props.js';
import { SHARED } from '../creatures/material.js';
import { P } from '../effects/Particles.js';
import { lerp, smooth } from '../creatures/Geo.js';

// [시작, 끝, 자막]
const CUTS = [
  [0, 5.5, '태평양. 햇살이 반짝이는 아름다운 바다'],
  [5.5, 11, '그 아래, 빛이 닿지 않는 깊은 곳으로…'],
  [11, 16, '마리아나 해구. 지구에서 가장 깊은 바다'],
  [16, 21, '어느 날, 강력한 지진이 일어났습니다'],
  [21, 26, '갈라진 바닥에서 푸른 빛이 새어 나오고…'],
  [26, 32, '고대의 해양 생물들이 긴 잠에서 깨어났습니다'],
  [32, 35.5, '그리고 오늘, 어느 열대 해변'],
  [35.5, 41, '작은 아기 어룡이 눈을 뜹니다'],
];
export const INTRO_LENGTH = 41;
const crackX = z => Math.sin(z * .17) * 2.2 + Math.sin(z * .51) * .7;

export class Intro {
  constructor(game, onEnd) {
    this.g = game; this.onEnd = onEnd; this.t = 0; this.cut = -1; this.cam = new THREE.PerspectiveCamera(48, 1, .1, 500); this.shake = 0; this.did = new Set();
    this.baby = createSpecies('ichthyosaurus', 0, 1.5); this.baby.group.position.set(-70, -7.2, 0); this.baby.group.rotation.set(0, -.5, 0); this.baby.holdBlink = true; this.baby.u.uBlink.value = 1; game.scene.add(this.baby.group);
    this.makeTrench();
  }
  makeTrench() {
    const s = this.deep = new THREE.Scene(), r = rng(41), list = []; s.fog = new THREE.Fog('#1a6390', 8, 62); s.background = new THREE.Color('#041a2b'); s.environment = this.g.scene.environment; s.environmentIntensity = .4;
    s.add(new THREE.HemisphereLight('#7cc8ee', '#0d2c44', 2.6)); const top = new THREE.DirectionalLight('#9adcff', 2.2); top.position.set(-4, 20, 6); s.add(top);
    const rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
    for (const side of [-1, 1]) { // 해구 절벽
      const w = new THREE.PlaneGeometry(130, 64, 70, 36), p = w.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), n = Math.sin(a * .35 + b * .2) * 1.6 + Math.sin(a * .9 - b * .6) * .8 + Math.sin(b * 1.4 + Math.sin(a * .5)) * .9; p.setXYZ(i, side * (11 + (b + 32) * .16 + n), b - 33.5, a - 42); } w.computeVertexNormals(); list.push(part(w, '#1d3344', [0, 0, 0], [0, 0, 0], 1, '#5f8497'));
    }
    const fl = new THREE.PlaneGeometry(50, 130, 60, 130).rotateX(-Math.PI / 2), fp = fl.attributes.position;
    for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i) - 42, d = Math.abs(x - crackX(z)); fp.setZ(i, z); fp.setY(i, -42 + Math.sin(x * .6 + z * .3) * .5 + Math.sin(z * .8) * .3 + Math.min(1.6, d * .25) + Math.max(0, Math.abs(x) - 8) * .6); } fl.computeVertexNormals(); list.push(part(fl, '#26404f', [0, 0, 0], [0, 0, 0], 1, '#54707c'));
    for (let i = 0; i < 46; i++) { const z = 10 - r() * 80, x = (r() < .5 ? -1 : 1) * (4 + r() * 8) + crackX(z), q = .6 + r() * 2.2; list.push(part(rough(new THREE.IcosahedronGeometry(1, 2), .2, 2.6, i), '#22384a', [x, -41 + r(), z], [r() * 3, r() * 3, 0], [q, q * .8, q], '#6b8896')); }
    const m = merge(list); const mat = rock; mat.side = THREE.DoubleSide; s.add(new THREE.Mesh(m, mat));
    // 균열: 가운데가 벌어지며 빛남
    const n = 120, pos = [], uv = [], idx = [], cpos = [], cuv = [];
    for (let i = 0; i <= n; i++) { const z = 12 - i * .75, x = crackX(z), y = -41.55 + Math.sin(z * .8) * .3 + Math.sin(x * .6 + z * .3) * .5; for (const k of [-1, 1]) { pos.push(x + k * 2.4, y + .28, z); uv.push(k, i / n); } cpos.push(x, y, z, x, y + 22, z); cuv.push(0, i / n, 1, i / n); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const mk = (p, u, frag) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); const mm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 }, uTime: SHARED.uTime }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float o,uTime;' + frag }); const me = new THREE.Mesh(g, mm); me.frustumCulled = false; s.add(me); return mm; };
    this.crack = mk(pos, uv, 'void main(){ float open=clamp(o*2.2-u.y*1.2,0.,1.); float jag=.12*sin(u.y*90.)+.07*sin(u.y*233.); float w=open*(.42+jag)+.0001; float c=smoothstep(w,w*.55,abs(u.x)); float glow=open*pow(max(0.,1.-abs(u.x)),2.5); gl_FragColor=vec4(vec3(.55,.95,1.)*c*1.5*step(.001,open)+vec3(.05,.45,1.)*glow*.9,1.); }');
    this.beam = mk(cpos, cuv, 'void main(){ float open=clamp(o*2.2-u.y*1.2,0.,1.); float r=.6+.25*sin(u.y*46.+uTime*1.3)+.15*sin(u.y*97.-uTime*2.); gl_FragColor=vec4(vec3(.12,.6,1.)*pow(1.-u.x,2.4)*open*r*.75,1.); }');
    this.glow = [0, -22, -46].map(z => { const l = new THREE.PointLight('#38b6ff', 0, 46, 1.3); l.position.set(crackX(z), -38, z); s.add(l); return l; });
    this.rocks = new THREE.InstancedMesh(part(rough(new THREE.IcosahedronGeometry(1, 1), .2, 3), '#35505f', [0, 0, 0], [0, 0, 0], 1, '#7893a0'), rock, 60); this.rd = Array.from({ length: 60 }, () => ({ x: (r() * 2 - 1) * 11, y: 8 + r() * 46, z: 8 - r() * 56, s: .2 + r() * .8, v: 7 + r() * 8, a: r() * 6 })); this.rocks.frustumCulled = false; s.add(this.rocks); this.o = new THREE.Object3D();
    // 깨어난 생물들의 실루엣: [종, 길이, 출발 시각, 가로 위치, 앞뒤 위치]
    this.giants = [['shonisaurus', 17, 26, -4, -34], ['elasmosaurus', 17, 26.6, 5, -26], ['mosasaurus', 15, 27.3, -5, -15], ['nothosaurus', 8, 27.8, 5.5, -10], ['tylosaurus', 14, 28.4, 2, -20], ['ichthyosaurus', 6, 28.6, -2.5, -4], ['nothosaurus', 7, 29, 6, -14]].map(([id, len, at, x, z], i) => { const c = createSpecies(id, 6, len); c.u.cDark.value = .09; c.group.rotation.order = 'YXZ'; c.group.visible = false; s.add(c.group); return { c, at, x, z, dir: x > 0 ? -1 : 1, i }; });
  }
  once(k, f) { if (!this.did.has(k)) { this.did.add(k); f(); } }

  update(dt) {
    const g = this.g, c = this.cam, t = this.t += dt, k = CUTS.findIndex(x => t < x[1]); if (t >= INTRO_LENGTH || k < 0) { this.end(); return; }
    const [a, b, text] = CUTS[k], q = (t - a) / (b - a), e = smooth(q); if (k !== this.cut) { this.cut = k; g.ui.caption(text); }
    // 화면이 바뀌는 순간은 어둡게 이어 줌
    let dark = 0; for (const x of [0, 11, 32, 35.5]) dark = Math.max(dark, 1 - Math.abs(t - x) / (x ? .7 : 1.2)); g.ui.fade(Math.max(0, dark));
    c.aspect = g.aspect; c.fov = g.aspect < 1 ? 62 : 48; this.shake = 0; let focus = 26;
    if (k === 0) { c.position.set(lerp(-34, -14, q), lerp(9, 4.2, e), 26); c.lookAt(lerp(-30, -8, q), 3.2, -60); g.sound.mood = 'calm'; }
    else if (k === 1) { this.once('dive', () => { g.sound.splash(); }); const y = lerp(4.2, -44, Math.pow(q, 1.35)); c.position.set(lerp(-14, 60, e), y, lerp(26, 22, q)); c.lookAt(c.position.x + 4, y - lerp(1, 7, e), -20); g.sound.mood = 'deep'; if (y < 0 && Math.random() < .7) g.particles.bubbles(c.position.x + (Math.random() - .5) * 14, y - 3, 2, .3, 4); }
    else if (k <= 5) {
      g.sound.mood = 'deep'; const op = t < 17.5 ? 0 : t < 21 ? smooth((t - 17.5) / 3.5) * .3 : .3 + .7 * smooth((t - 21) / 4); this.crack.uniforms.o.value = this.beam.uniforms.o.value = op; this.glow.forEach((l, i) => { l.intensity = op * (190 + 50 * Math.sin(t * 3 + i * 2)); });
      if (k === 2) { c.position.set(0, lerp(2, -27, e), lerp(26, 21, q)); c.lookAt(0, lerp(-24, -36, e), -22); }
      else if (k === 3) { this.once('quake', () => g.sound.quake()); this.shake = Math.sin(Math.min(1, q * 1.3) * 3.1) * .55; c.position.set(Math.sin(t * .6), -28, 20); c.lookAt(0, -39, -10); }
      else if (k === 4) { this.shake = .12 * (1 - q); c.position.set(lerp(1, -2.5, e), lerp(-28, -32, e), lerp(20, 13, e)); c.lookAt(0, -40, -14); }
      else { this.once('roar', () => g.sound.roar()); c.position.set(lerp(-2.5, 1.5, e), lerp(-32, -27, e), lerp(13, 20, e)); c.lookAt(0, lerp(-37, -22, e), -20); this.shake = .05; }
      for (const r of this.rd) { if (t > 16.4 && t < 23) { r.y -= r.v * dt; if (r.y < -42) r.y = t < 20.5 ? 14 : -60; r.a += dt * 2; } }
      this.rd.forEach((r, i) => { this.o.position.set(r.x, r.y, r.z); this.o.rotation.set(r.a, r.a * .7, 0); this.o.scale.setScalar(t < 16.4 ? .0001 : r.s); this.o.updateMatrix(); this.rocks.setMatrixAt(i, this.o.matrix); }); this.rocks.instanceMatrix.needsUpdate = true;
      for (const m of this.giants) { const u = t - m.at; if (u < 0) continue; const G = m.c.group; G.visible = true; G.position.set(m.x + m.dir * (u * u * .55 + Math.sin(u * 1.2 + m.i) * .8), -47 + u * 5.2 + u * u * .55, m.z + u * 1.4); G.rotation.set(0, m.dir > 0 ? -.45 : -Math.PI + .45, .95 - Math.min(.5, u * .12)); m.c.update(dt, { speed: .75 }); }
      focus = 14;
    }
    else if (k === 6) { g.sound.mood = 'calm'; c.position.set(lerp(-60, -68, q), lerp(5, 2.4, e), lerp(14, 20, q)); c.lookAt(lerp(-58, -69, q), 3, -60); }
    else { // 아기 어룡이 눈을 뜸
      const u = t - a, open = u < 1.6 ? 1 : u < 2.1 ? lerp(1, .35, (u - 1.6) / .5) : u < 2.5 ? lerp(.35, .9, (u - 2.1) / .4) : Math.max(0, lerp(.9, 0, (u - 2.5) / .5)); this.baby.u.uBlink.value = u > 3.6 && u < 3.75 ? 1 : open; this.baby.u.uLook.value.set(u > 3.1 ? .7 * Math.sin((u - 3.1) * 2) : 0, u > 3 ? .35 : 0);
      if (u > 2.5) this.once('wake', () => { g.sound.bubble(); g.particles.bubbles(-69.4, -7, 12, .14, .5); }); const z = lerp(2.3, 3.9, smooth((u - 2.6) / 2.6)); c.position.set(-69.75, -7, z); c.lookAt(-69.85, -7.12, 0); this.baby.group.position.y = -7.2 + Math.sin(t * 1.4) * .05; focus = z;
    }
    this.baby.update(dt, { speed: .15 });
    if (this.shake && g.save.data.settings.shake) { c.position.x += (Math.random() - .5) * this.shake; c.position.y += (Math.random() - .5) * this.shake; }
    c.updateProjectionMatrix(); this.scene = k >= 2 && k <= 5 ? this.deep : g.scene; if (this.scene === g.scene) g.world.update(dt, c, focus);
  }
  end() { if (this.done) return; this.done = true; this.g.ui.caption(''); this.g.ui.fade(0); this.dispose(); this.onEnd(); }
  dispose() { this.baby.dispose(); for (const m of this.giants) m.c.dispose(); this.deep.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.rocks.dispose(); }
}
