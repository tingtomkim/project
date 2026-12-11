import * as THREE from 'three';

/** 기절한 공룡 머리 위를 도는 별 */
let starGeo = null;
function geo() {
  if (starGeo) return starGeo;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.42 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  starGeo = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1 });
  starGeo.center(); return starGeo;
}
const MAT = new THREE.MeshToonMaterial({ color: 0xffd23f, emissive: 0x7a5a00 });
export class StarEffect {
  constructor(n = 3, r = 0.7) {
    this.group = new THREE.Group(); this.r = r; this.stars = [];
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo(), MAT); m.scale.setScalar(0.18); this.group.add(m); this.stars.push(m); }
    this.group.visible = false; this.t = 0;
  }
  update(dt, on) {
    this.group.visible = on; if (!on) return;
    this.t += dt;
    this.stars.forEach((m, i) => {
      const a = this.t * 3.2 + (i / this.stars.length) * Math.PI * 2;
      m.position.set(Math.cos(a) * this.r, Math.sin(this.t * 6 + i) * 0.08, Math.sin(a) * this.r);
      m.rotation.set(0, this.t * 4, Math.sin(this.t * 3 + i) * 0.4);
    });
  }
}
