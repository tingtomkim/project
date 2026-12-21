// 게임 맵: 하늘·해변·수면·햇살·해저 지형·산호. 실제 거리가 다른 여러 층이라 카메라가 움직이면 저절로 패럴랙스가 됩니다.
import * as THREE from 'three';
import { installWaterFog, underwater, WATER_GLSL, WAVE_GLSL } from './water.js';
import { PROPS, part, merge, rng, rough } from './props.js';
import { floorAt } from '../data/maps.js';
import { SHARED } from '../creatures/material.js';

export class Ocean {
  constructor(scene, map, { mobile = false } = {}) {
    installWaterFog(); this.scene = scene; this.map = map; this.mobile = mobile; this.group = new THREE.Group(); scene.add(this.group);
    scene.fog = new THREE.Fog(map.water, 20, 90);
    this.sun = new THREE.DirectionalLight('#fff3d6', 2.5); this.sun.position.set(6, 22, 14);
    this.hemi = new THREE.HemisphereLight('#d8f6ff', '#3b8296', 1.25); const rim = new THREE.DirectionalLight('#58c9ff', .9); rim.position.set(-10, 2, -6);
    const front = new THREE.DirectionalLight('#e6fbff', 1.1); front.position.set(3, 1, 12);
    this.group.add(this.sun, this.hemi, rim, front);
    this.makeBackdrop(); this.makeFloor(); this.makeSurface(); this.makeRays(); this.makeReef(); this.makeBeach(); this.makeCave(); this.makeVents();
  }
  floorY(x, z = 0) { return floorAt(this.map, x) + (z < 0 ? Math.min(9, z * z * .006) + Math.sin(z * .33 + x * .12) * .7 : -z * .28); }
  add(geo, mat, order) { const m = new THREE.Mesh(geo, mat); if (order !== undefined) m.renderOrder = order; this.group.add(m); return m; }

  makeBackdrop() { // 하늘과 먼 물빛
    this.back = this.add(new THREE.PlaneGeometry(760, 420), new THREE.ShaderMaterial({
      depthWrite: false, uniforms: { uTime: SHARED.uTime, uBase: { value: new THREE.Color(this.map.water).convertLinearToSRGB() } },
      vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `uniform float uTime; uniform vec3 uBase; varying vec3 w; ${WATER_GLSL}
float h(vec2 p){ p=fract(p*vec2(.1031,.1197)+.5); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x*7.3); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.14+n(p*8.7)*.08; }
void main(){ vec3 c;
 if(w.y>0.){ float y=w.y/120.; c=mix(vec3(.80,.95,1.),vec3(.20,.58,.94),pow(clamp(y,0.,1.),.6)); vec2 q=vec2(w.x*.012+uTime*.004,w.y*.026); float cl=smoothstep(.5,.78,fb(q+vec2(0.,.3)))*smoothstep(.02,.2,y); c=mix(c,mix(vec3(.86,.93,1.),vec3(1.),fb(q*1.4+.2)*1.3),cl*.95); }
 else c=abyssWater(uBase,w.y);
 gl_FragColor=vec4(c,1.); }`,
    }), -10); this.back.frustumCulled = false;
  }

  makeFloor() {
    const { map } = this, W = map.half * 2 + 130, nx = this.mobile ? 170 : 260, nz = 34, g = new THREE.PlaneGeometry(W, 96, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(map.sand), b = new THREE.Color('#c89a68'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 34; p.setZ(i, z); const bump = Math.sin(x * .9 + Math.sin(z * .6) * 2) * .07; p.setY(i, this.floorY(x, z) + bump); c.lerpColors(a, b, .3 + .3 * Math.sin(x * .13 + z * .21) + .2 * Math.sin(x * .9 + Math.sin(z * .6) * 2)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    this.add(g, underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { caustic: .9 }));
  }

  makeSurface() {
    const g = new THREE.PlaneGeometry(440, 176, this.mobile ? 150 : 240, 44).rotateX(-Math.PI / 2).translate(0, 0, -86.4);
    this.surface = this.add(g, new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uTime: SHARED.uTime, uCam: { value: 0 } },
      vertexShader: `uniform float uTime; varying vec3 w; ${WAVE_GLSL} void main(){ vec4 p=modelMatrix*vec4(position,1.); p.y=waveH(p.xz,uTime); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `uniform float uTime; varying vec3 w; void main(){
 vec2 q=w.xz*.5; float c=0.; for(int i=0;i<3;i++){ q+=vec2(sin(q.y*1.4+uTime*.9+float(i)),cos(q.x*1.2-uTime*.8+float(i)*1.7)); c+=abs(sin(q.x*.9+q.y)); } c=pow(max(0.,1.-c/2.3),1.8);
 float d=length(w-cameraPosition), far=smoothstep(20.,130.,d); vec3 col; float a;
 if(cameraPosition.y>w.y){ col=mix(vec3(.13,.72,.82),vec3(.25,.66,.9),far); col+=vec3(.9,1.,1.)*c*(.55-.35*far); a=mix(.72,.97,far); }
 else { col=mix(vec3(.45,.9,.97),vec3(.3,.78,.92),far)+c*.75; a=mix(.5,.95,far); }
 gl_FragColor=vec4(col,a); }`,
    }), 3); this.surface.frustumCulled = false;
    // 물의 앞 단면: 하얀 물마루 선
    const e = new THREE.PlaneGeometry(440, 1, 400, 1);
    this.edge = this.add(e, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: SHARED.uTime },
      vertexShader: `uniform float uTime; varying float v; ${WAVE_GLSL} void main(){ vec4 p=modelMatrix*vec4(position,1.); v=uv.y; p.z=1.6; p.y=waveH(p.xz,uTime)+(uv.y-1.)*.9+.07; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: 'varying float v; void main(){ float l=smoothstep(.86,.92,v)*.85; gl_FragColor=vec4(mix(vec3(.6,.95,1.),vec3(1.),l),max(l,.34*v*v)); }' }), 4); this.edge.frustumCulled = false;
  }

  makeRays() { // 물속으로 내려오는 햇살
    this.rays = this.add(new THREE.PlaneGeometry(170, 46).translate(0, -23, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: SHARED.uTime },
      vertexShader: 'varying vec3 w; varying vec2 u; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; u=uv; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `uniform float uTime; varying vec3 w; varying vec2 u; void main(){ float x=w.x-w.y*.38; float r=sin(x*.21+uTime*.13)*.5+sin(x*.47-uTime*.21)*.3+sin(x*1.1+uTime*.17)*.2; r=smoothstep(.12,.95,r); float f=pow(u.y,1.7)*smoothstep(0.,.02,-w.y+.4)*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x); gl_FragColor=vec4(vec3(.75,1.,.95)*r*f*.42,1.); }` }), 2);
    this.rays.position.z = -7; this.rays.frustumCulled = false;
  }

  scatter(geo, count, seed, place, mat) { // 같은 모델 여러 개를 한 번에 그림
    // 가로 50칸 구역마다 묶어, 화면 밖 구역은 통째로 건너뜀
    const r = rng(seed), o = new THREE.Object3D(), c = new THREE.Color(), zones = new Map();
    for (let i = 0; i < count; i++) { const q = place(r, i); if (!q) continue; o.position.set(q.x, q.y ?? this.floorY(q.x, q.z) - .08, q.z); o.rotation.set(q.rx || 0, q.ry ?? r() * 6.28, q.rz || 0); typeof q.s === 'number' ? o.scale.setScalar(q.s) : o.scale.set(...q.s); o.updateMatrix(); const k = Math.floor(q.x / 50); if (!zones.has(k)) zones.set(k, []); zones.get(k).push([o.matrix.clone(), q.c || '#ffffff']); }
    for (const list of zones.values()) { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, q], i) => { m.setMatrixAt(i, x); m.setColorAt(i, c.set(q)); }); m.computeBoundingSphere(); this.group.add(m); }
  }

  makeReef() {
    const H = this.map.half, k = this.mobile ? .6 : 1, coral = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), { caustic: .45 }), soft = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), { caustic: .3, sway: .05 });
    const pal = ['#ff6f8b', '#ff9a52', '#ffd257', '#c56cf0', '#5fd8c4', '#ff8fd0', '#7fa8ff', '#f2574f'], pick = r => pal[Math.floor(r() * pal.length)];
    // 산호는 무리 지어 자람. 깊은 곳으로 갈수록 드물어짐
    const spot = (r, zmin = -22, zmax = -1.6) => { const cl = Math.floor(r() * 26), cx = -H - 10 + cl * (2 * H + 20) / 26 + Math.sin(cl * 12.9) * 4, x = cx + (r() + r() - 1) * 9; if (x > 60 && r() < .45) return null; return { x, z: zmin + (zmax - zmin) * Math.pow(r(), .75) }; };
    const put = (g, n, seed, s0, s1, m = coral, c = pick) => this.scatter(g, Math.round(n * k), seed, r => { const p = spot(r); return p && { ...p, s: s0 + r() * (s1 - s0), c: c(r), rz: r() * .2 - .1 }; }, m);
    put(PROPS.branchCoral(), 70, 31, .8, 1.9); put(PROPS.tubeCoral(), 60, 47, .8, 1.7); put(PROPS.brainCoral(), 46, 59, .5, 1.5); put(PROPS.tableCoral(), 42, 61, .9, 2); put(PROPS.fanCoral(), 46, 73, .9, 2); put(PROPS.anemone(), 46, 83, .7, 1.4, soft);
    this.scatter(PROPS.seaweed(), Math.round(120 * k), 97, r => ({ x: (r() * 2 - 1) * (H + 12), z: -1 - r() * 20, s: .8 + r() * 1.3 }), soft);
    this.scatter(PROPS.grass(), Math.round(150 * k), 103, r => ({ x: (r() * 2 - 1) * (H + 12), z: 1.5 - r() * 12, s: .7 + r() * .9 }), soft);
    const stone = underwater(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { caustic: .55 }); this.stone = stone;
    const rk = PROPS.rock();
    this.scatter(rk, Math.round(90 * k), 107, r => ({ x: (r() * 2 - 1) * (H + 12), z: -2 - r() * 18, s: [.5 + r() * 1.6, .4 + r() * 1.5, .5 + r() * 1.2], c: r() < .5 ? '#ffffff' : '#d8c9b4' }), stone);
    this.scatter(rk, 46, 109, r => { const s = 4 + r() * 8, x = (r() * 2 - 1) * (H + 60), z = -44 - r() * 30, sy = s * (.6 + r() * 1.3); return { x, z, y: this.floorY(x, z) - sy * .4, s: [s * 1.2, sy, s * .6], c: '#9fb4ba' }; }, stone); // 먼 바위산
    this.scatter(PROPS.shellStar(), 60, 113, r => ({ x: (r() * 2 - 1) * H, z: 1 - r() * 5, s: .6 + r() * .7, c: pick(r) }), coral);
  }

  makeBeach() { // 물 위: 뒤편 모래사장, 야자수, 사람, 배
    const r = rng(77), out = [], z = -72;
    const sand = new THREE.PlaneGeometry(430, 34, 120, 10).rotateX(-Math.PI / 2), p = sand.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), q = (17 - p.getZ(i)) / 34; p.setY(i, -2.2 + 5 * Math.sin(Math.min(1, q * 1.5) * 1.57) + Math.sin(x * .05) * .8 + Math.sin(x * .17 + q * 4) * .25); } sand.computeVertexNormals();
    out.push(part(sand, '#f2d796', [0, 0, z], [0, 0, 0], 1, '#fff0c4'));
    const y = x => 1.7 + Math.sin(x * .05) * .8, palm = PROPS.palm(), hut = PROPS.hut(), bare = g => g;
    const set = (g, x, dz, s, ry = 0) => out.push(bare(g).clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y(x) + (dz < 0 ? .7 : -.3), z + dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))));
    for (let x = -200; x < 200; x += 5 + r() * 9) set(palm, x, -4 - r() * 8, 1.1 + r() * .8, r() * 6);
    for (const x of [-92, -38, 34, 96]) set(hut, x, -4, 1.5, .2);
    const cs = ['#ff5a5f', '#2fa4ff', '#ffb52e', '#26c281', '#b96bff'];
    for (let i = 0; i < 26; i++) { const x = -190 + i * 15 + r() * 7; set(PROPS.parasol(cs[i % 5]), x, 1 + r() * 4, 1.25, r() * 6); for (let j = 0; j < 2; j++) set(PROPS.person(cs[Math.floor(r() * 5)], ['#f0b98d', '#c98a5c', '#8a5a3c'][Math.floor(r() * 3)]), x + 2 + r() * 5, 2 + r() * 5, 1.15, r() * 6); }
    for (let i = 0; i < 16; i++) { const s = 18 + r() * 26; out.push(part(rough(new THREE.IcosahedronGeometry(1, 3), .1, 3, i), '#3f9d5d', [-230 + i * 31, -2, z - 34 - r() * 14], [0, r() * 3, 0], [s, s * .42, 9], '#8fd66e')); }
    const beach = merge(out), bp = beach.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getY(i) < -.5) bp.setY(i, -.5); // 물속으로 비치지 않게 밑을 잘라 냄
    this.beach = this.add(beach, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }));
    this.boats = [[-96, -26, '#ff6b5a'], [-20, -34, '#36a7ff'], [58, -24, '#ffc23a'], [118, -38, '#ff6b5a']].map(([x, bz, c]) => { const m = this.add(PROPS.boat(c), this.beach.material); m.position.set(x, 0, bz); m.scale.setScalar(1.5); return m; });
  }

  makeCave() { // 수중 동굴: 바위 아치 + 안쪽 어둠과 빛나는 수정
    const cx = this.map.cave, fy = this.floorY(cx, -6), out = [], r = rng(19);
    for (let i = 0; i <= 22; i++) { const a = Math.PI * i / 22, R = 11 + Math.sin(i * 1.7) * .8, s = 3.1 + r() * 1.5; out.push(part(rough(new THREE.IcosahedronGeometry(1, 2), .16, 2.4, i), '#4d5a62', [cx + Math.cos(a) * R * 1.35, fy + Math.sin(a) * R, -7 - r() * 2], [r() * 3, r() * 3, 0], [s * 1.2, s, s], '#93a19c')); }
    this.add(merge(out), this.stone);
    const hole = this.add(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: '#04131f', transparent: true, opacity: .93 })); hole.position.set(cx, fy + 1, -9.5); hole.scale.set(14, 10.5, 1);
    const cr = []; for (let i = 0; i < 20; i++) { const x = (r() * 2 - 1) * 10, h = 1 + r() * 2.6; cr.push(part(new THREE.ConeGeometry(.28 + r() * .25, h, 5).translate(0, h / 2, 0), '#2fd8ff', [cx + x, this.floorY(cx + x, -8) - .2, -8.6 + r() * 1.8], [r() * .6 - .3, 0, r() * .8 - .4], 1, '#c9fbff')); }
    this.add(merge(cr), new THREE.MeshBasicMaterial({ vertexColors: true }));
  }

  makeVents() { // 산소를 주는 공기방울 구멍
    this.vents = []; const g = merge([part(rough(new THREE.ConeGeometry(.9, 1, 12, 3, true).translate(0, .4, 0), .08, 5), '#7c6a5a', [0, 0, 0], [0, 0, 0], 1, '#e0cba6'), part(new THREE.CircleGeometry(.32, 12).rotateX(-Math.PI / 2), '#1c3a44', [0, .78, 0])]);
    for (let x = -this.map.half + 14; x < this.map.half; x += 31) { const m = this.add(g, this.stone); m.position.set(x, this.floorY(x, 0) - .05, 0); this.vents.push({ x, y: m.position.y + .8, t: Math.random() * 4 }); }
  }

  update(dt, cam, focusDist) {
    this.back.position.set(cam.position.x, 0, -170); this.rays.position.x = cam.position.x; this.surface.position.x = this.edge.position.x = Math.round(cam.position.x / 8) * 8;
    this.scene.fog.near = focusDist * 1.02; this.scene.fog.far = 50 + focusDist * .9;
    const t = SHARED.uTime.value; this.boats.forEach((b, i) => { b.position.y = -.15 + Math.sin(t * 1.1 + i) * .22; b.rotation.z = Math.sin(t * .9 + i * 2) * .05; });
  }
}
