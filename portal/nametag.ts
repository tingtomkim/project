/** 친구 머리 위 이름표 (three.js 스프라이트) */
import * as THREE from 'three';
export function nameTag(text: string, color = '#ffce3a', scale = 1): THREE.Sprite {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, font = '600 44px Jua, "Malgun Gothic", sans-serif';
  x.font = font; const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = 72;
  x.font = font; x.fillStyle = 'rgba(18,48,58,.85)'; x.beginPath(); x.roundRect(0, 0, w, 72, 30); x.fill();
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 38);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(0.5 * scale * w / 72, 0.5 * scale, 1); s.renderOrder = 999; return s;
}
