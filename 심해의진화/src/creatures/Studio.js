// 메뉴 화면용 생물 그림. 게임 렌더러로 한 장 그린 뒤 2D 캔버스에 옮겨 담습니다.
import * as THREE from 'three';

export class Studio {
  constructor(renderer, env) {
    this.renderer = renderer; this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = .55;
    this.cam = new THREE.PerspectiveCamera(26, 1, .1, 100);
    const k = new THREE.DirectionalLight('#fff4dc', 2.6); k.position.set(2, 5, 6); const f = new THREE.DirectionalLight('#5cc8ff', 1.2); f.position.set(-5, -2, 2);
    this.scene.add(k, f, new THREE.HemisphereLight('#e2f7ff', '#2c6d8d', 1.1));
  }
  // bg: 배경색(null이면 투명) / yaw: 돌려 보기 각도 / dark: 실루엣
  draw(creature, canvas, { bg = null, yaw = -.45, zoom = 1, dark = false } = {}) {
    const W = canvas.width, H = canvas.height, r = this.renderer, gl = r.domElement; if (!W || !H) return;
    const pr = r.getPixelRatio(), k = Math.min(1, gl.width / W, gl.height / H), vw = W * k / pr, vh = H * k / pr;
    const sz = creature.size, sc = creature.scale, g = creature.group, keep = [g.position.clone(), g.rotation.clone(), g.parent];
    g.position.set(0, 0, 0); g.rotation.set(0, yaw, 0); this.scene.add(g);
    const m = creature.mesh, oy = m.position.y; m.position.y = -creature.center.y * sc;
    const asp = vw / vh, t = Math.tan(this.cam.fov * Math.PI / 360), w = (sz.x * Math.abs(Math.cos(yaw)) + sz.z * Math.abs(Math.sin(yaw)) * .6) * sc, h = sz.y * sc;
    this.cam.aspect = asp; this.cam.position.set(0, 0, Math.max(w / 2 / t / asp, h / 2 / t) * 1.16 / zoom + sz.z * sc * .4); this.cam.updateProjectionMatrix();
    creature.u.cDark.value = dark ? 0.02 : 1;
    const oldClear = r.getClearColor(new THREE.Color()), oldA = r.getClearAlpha();
    r.setScissorTest(true); r.setScissor(0, 0, vw, vh); r.setViewport(0, 0, vw, vh); r.setClearColor(bg || '#000000', bg ? 1 : 0); r.clear();
    r.render(this.scene, this.cam);
    r.setScissorTest(false); r.setClearColor(oldClear, oldA); const s = r.getSize(new THREE.Vector2()); r.setViewport(0, 0, s.x, s.y);
    const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, W, H); const pw = Math.floor(vw * pr), ph = Math.floor(vh * pr);
    ctx.drawImage(gl, 0, gl.height - ph, pw, ph, 0, 0, W, H);
    creature.u.cDark.value = 1; m.position.y = oy; g.position.copy(keep[0]); g.rotation.copy(keep[1]); if (keep[2]) keep[2].add(g); else this.scene.remove(g);
  }
}
export function makeEnv(renderer) {
  const s = new THREE.Scene(), p = new THREE.PMREMGenerator(renderer);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d; void main(){ vec3 c=mix(vec3(.05,.2,.32),vec3(.35,.75,1.),smoothstep(-.6,.5,d.y)); c+=vec3(3.,2.9,2.5)*smoothstep(.86,.95,dot(d,normalize(vec3(.3,.9,.4)))); c+=vec3(.9,1.,1.1)*smoothstep(.9,.96,dot(d,normalize(vec3(-.8,.3,.6)))); gl_FragColor=vec4(c,1.);}' })));
  const t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
