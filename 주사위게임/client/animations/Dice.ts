import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
/** 화면 앞에서 구르는 3D 주사위 */
const VALS = [3, 4, 1, 6, 2, 5]; // 재질 순서: +x -x +y -y +z -z
const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new T.Vector3(a[0], a[1], a[2]));
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
function face(v: number) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!; c.fillStyle = '#fffdf5'; c.fillRect(0, 0, 128, 128); c.fillStyle = v === 1 ? '#e8352e' : '#2b2233';
  for (const [x, y] of PIPS[v]) { c.beginPath(); c.arc(64 + x * 32, 64 + y * 32, v === 1 ? 20 : 13, 0, 7); c.fill(); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial({ map: t, roughness: .4 });
}
export class Dice {
  scene = new T.Scene(); camera = new T.PerspectiveCamera(35, 1, .1, 50); private dice: { o: T.Mesh; q0: T.Quaternion; axis: T.Vector3 }[] = []; private t = -1; private dur = 1.15; private lose = -1;
  constructor() {
    this.camera.position.z = 11; this.scene.add(new T.HemisphereLight(0xffffff, 0x998877, 1.6)); const d = new T.DirectionalLight(0xffffff, 2); d.position.set(2, 5, 6); this.scene.add(d);
    const g = new RoundedBoxGeometry(1.7, 1.7, 1.7, 5, .28), m = VALS.map(face);
    for (let i = 0; i < 2; i++) { const o = new T.Mesh(g, m); o.visible = false; this.scene.add(o); this.dice.push({ o, q0: new T.Quaternion(), axis: new T.Vector3() }); }
  }
  roll(vals: number[]) {
    this.t = 0; this.lose = vals.length > 1 && vals[0] !== vals[1] ? (vals[0] < vals[1] ? 0 : 1) : -1;
    this.dice.forEach((d, i) => {
      d.o.visible = i < vals.length; if (!d.o.visible) return;
      d.q0.setFromEuler(new T.Euler(.24, -.28, 0)).multiply(new T.Quaternion().setFromUnitVectors(NORMALS[VALS.indexOf(vals[i])], NORMALS[4]));
      d.axis.set(1 + Math.random(), Math.random() - .5, Math.random() - .5).normalize(); d.o.userData.x = vals.length > 1 ? (i ? 1.4 : -1.4) : 0;
    });
  }
  update(dt: number) {
    if (this.t < 0) return; this.t += dt;
    const k = Math.min(1, this.t / this.dur), e = 1 - (1 - k) ** 3;
    this.dice.forEach((d, i) => {
      if (!d.o.visible) return;
      d.o.quaternion.setFromAxisAngle(d.axis, (1 - e) * 22).multiply(d.q0);
      const out = Math.max(0, (this.t - this.dur - .45) / .25);
      d.o.position.set(d.o.userData.x + (1 - e) * 2.5, -3.5 + e * 3.7 + Math.abs(Math.sin(k * 9.4)) * (1 - k) * 2.2, 0);
      d.o.scale.setScalar(Math.max(.001, (1 - out) * (i === this.lose && k >= 1 ? .65 : 1)));
      if (out >= 1) d.o.visible = false;
    });
    if (this.t > this.dur + .8) this.t = -1;
  }
}
