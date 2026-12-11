import * as THREE from 'three';

/** 타격 순간의 섬광 고리 + 화면에 뜨는 글자(피해·획득 수량) */
export class HitEffect {
  constructor(scene, ui) {
    this.rings = []; this.ui = ui; this.texts = [];
    const geo = new THREE.RingGeometry(0.55, 0.8, 24);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; scene.add(m); this.rings.push({ m, t: 1, dur: 0.25, size: 1 });
    }
    this.layer = document.createElement('div'); this.layer.className = 'popups'; ui.append(this.layer);
  }
  ring(x, y, z, color = 0xffffff, size = 1.4, dur = 0.25) {
    const r = this.rings.find((q) => q.t >= 1) ?? this.rings[0];
    r.m.material.color.set(color); r.m.position.set(x, y, z + 0.3); r.t = 0; r.dur = dur; r.size = size; r.m.visible = true;
  }
  /** 월드 좌표 위에 떠오르는 글자 */
  text(x, y, z, html, cls = '') {
    const el = document.createElement('div'); el.className = 'pop ' + cls; el.innerHTML = html; this.layer.append(el);
    this.texts.push({ el, p: new THREE.Vector3(x, y, z), t: 0 });
    if (this.texts.length > 24) this.texts.shift().el.remove();
  }
  update(dt, camera) {
    for (const r of this.rings) {
      if (r.t >= 1) continue; r.t = Math.min(1, r.t + dt / r.dur);
      r.m.scale.setScalar(r.size * (0.4 + r.t)); r.m.material.opacity = 1 - r.t; r.m.lookAt(camera.position);
      if (r.t >= 1) r.m.visible = false;
    }
    const v = new THREE.Vector3(), w = innerWidth, h = innerHeight;
    this.texts = this.texts.filter((q) => {
      q.t += dt; if (q.t > 1.1) { q.el.remove(); return false; }
      v.copy(q.p); v.y += q.t * 1.2; v.project(camera);
      q.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%,-50%) scale(${q.t < 0.12 ? 0.6 + q.t * 3.3 : 1})`;
      q.el.style.opacity = String(q.t > 0.8 ? (1.1 - q.t) / 0.3 : 1);
      return true;
    });
  }
  clear() { for (const q of this.texts) q.el.remove(); this.texts = []; }
}
