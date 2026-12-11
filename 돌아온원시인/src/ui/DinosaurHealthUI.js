import * as THREE from 'three';

/**
 * 공룡 하트 에너지 표시.
 *  HeartBar: 공룡 머리 위에 뜨는 하트 줄 (캔버스 텍스처 스프라이트)  ♥ ♥ ♥ ♡ ♡
 *  DinosaurHealthUI: 전투 중인 공룡의 이름·성장 등급·하트·기절 표시 (화면 위쪽 패널)
 */
function heartPath(x, cx, cy, s) {
  x.beginPath(); x.moveTo(cx, cy + s * 0.35);
  x.bezierCurveTo(cx - s * 1.1, cy - s * 0.4, cx - s * 0.45, cy - s * 1.05, cx, cy - s * 0.45);
  x.bezierCurveTo(cx + s * 0.45, cy - s * 1.05, cx + s * 1.1, cy - s * 0.4, cx, cy + s * 0.35); x.closePath();
}
/** 하트 n칸을 캔버스에 그린다 (반 칸 지원) */
export function drawHearts(x, hp, max, w, h) {
  x.clearRect(0, 0, w, h);
  const per = Math.min(max, 6), rows = Math.ceil(max / per), s = Math.min(w / per / 2.3, h / rows / 2.2);
  for (let i = 0; i < max; i++) {
    const r = Math.floor(i / per), c = i % per, n = Math.min(per, max - r * per);
    const cx = w / 2 + (c - (n - 1) / 2) * s * 2.25, cy = h / 2 + (r - (rows - 1) / 2) * s * 2.1 + s * 0.2;
    heartPath(x, cx, cy, s); x.fillStyle = '#3b1f1f'; x.lineWidth = s * 0.35; x.strokeStyle = '#2a1414'; x.stroke(); x.fill();
    const fill = Math.max(0, Math.min(1, hp - i));
    if (fill > 0) {
      x.save(); heartPath(x, cx, cy, s * 0.82); x.clip();
      x.fillStyle = '#ff4d6d'; x.fillRect(cx - s * 1.2, cy - s * 1.2, s * 2.4 * fill, s * 2.4);
      x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.ellipse(cx - s * 0.35, cy - s * 0.45, s * 0.2, s * 0.14, -0.6, 0, 7); x.fill();
      x.restore();
    }
  }
}
export class HeartBar {
  constructor(scene) {
    this.c = document.createElement('canvas'); this.c.width = 256; this.c.height = 96; this.x = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, transparent: true }));
    this.s.renderOrder = 20; this.s.scale.set(2.4, 0.9, 1); scene.add(this.s); this.scene = scene; this.popT = 0; this.hp = -1;
  }
  set(hp, max) { if (hp === this.hp && max === this.max) return; this.hp = hp; this.max = max; drawHearts(this.x, hp, max, 256, 96); this.tex.needsUpdate = true; this.s.scale.set(Math.min(6, max) * 0.42, Math.ceil(max / 6) * 0.42 + 0.06, 1); this.base = this.s.scale.clone(); }
  pop() { this.popT = 0.25; }
  visible(v) { this.s.visible = v; }
  update(x, y, dt) {
    this.s.position.set(x, y, 0.5);
    if (this.popT > 0) { this.popT -= dt; const k = 1 + Math.sin(this.popT * 25) * 0.15; this.s.scale.set(this.base.x * k, this.base.y * k, 1); }
  }
  dispose() { this.scene.remove(this.s); this.tex.dispose(); this.s.material.dispose(); }
}

/** 화면 위쪽: 싸우고 있는 공룡 정보 */
export class DinosaurHealthUI {
  constructor(root) {
    this.el = document.createElement('div'); this.el.className = 'dinopanel'; this.el.hidden = true;
    this.el.innerHTML = '<div class="dp-name"><b></b><span class="grade"></span><span class="stun">💫 기절</span></div><canvas width="360" height="60"></canvas>';
    root.append(this.el); this.cv = this.el.querySelector('canvas'); this.x = this.cv.getContext('2d'); this.d = null; this.t = 0; this.key = '';
  }
  focus(d) { this.d = d; this.t = 6; }
  update(dt) {
    const d = this.d;
    if (d && (!d.alive || d.state === 'mounted' || d.friendly)) this.t = 0;
    if (d && !d.boss) this.t -= dt;
    const show = !!d && (d.boss ? d.alive && !d.friendly && d.state !== 'mounted' : this.t > 0);
    this.el.hidden = !show; if (!show) return;
    const key = `${d.hp}/${d.maxHp}/${d.stunned}`;
    if (key !== this.key) {
      this.key = key; this.el.querySelector('b').textContent = d.sp.name;
      const g = this.el.querySelector('.grade'); g.textContent = d.st.grade.name; g.dataset.g = d.gradeIdx;
      this.el.querySelector('.stun').hidden = !d.stunned; this.el.classList.toggle('boss', d.boss);
      drawHearts(this.x, d.hp, d.maxHp, 360, 60);
    }
  }
}
