import { CFG } from '../config/gameConfig';
import * as THREE from 'three';
import { DinosaurModel, newAnim, type Action } from '../characters/DinosaurModel';
import type { Species } from '../characters/DinosaurData';
import { angDiff, damp } from '../core/util';
import type { GameScene } from '../scenes/GameScene';

/** 플레이어와 적 공룡의 공통 부분: 위치·넉백·피격 반짝임·동작 재생 */
export abstract class Actor {
  model: DinosaurModel; anim = newAnim();
  pos = new THREE.Vector3(); kb = new THREE.Vector3(); vy = 0; yaw = 0; radius: number;
  hp = 1; maxHp = 1; dispHp = 1; flash = 0; stun = 0; kbMul = 1; flashColor = 0xffffff;
  action: Action | null = null; actT = 0; actDur = 1;
  moving = 0; // 이번 프레임 이동 정도 0~1
  scale: number;
  /** 발밑 지형 높이 (언덕 위에 서 있으면 높다) */
  gy = 0;
  constructor(public g: GameScene, public sp: Species, scale = sp.scale) {
    scale = this.scale = scale * CFG.body;
    this.model = new DinosaurModel(sp, scale); this.radius = (sp.plan === 'theropod' || sp.plan === 'ornitho' ? 0.75 : 0.95) * scale;
    g.scene.add(this.model.root);
  }
  get prog() { return this.action ? Math.min(1, this.actT / this.actDur) : 0; }
  start(a: Action, dur: number) { this.action = a; this.actT = 0; this.actDur = dur; }
  turn(to: number, k: number, dt: number) { this.yaw += angDiff(this.yaw, to) * (1 - Math.exp(-k * dt)); }
  /** 마인크래프트식 넉백: 뒤로 밀리며 살짝 튀어오른다 */
  knock(dx: number, dz: number, force: number) {
    const d = Math.hypot(dx, dz) || 1, f = force * this.kbMul;
    this.kb.set(dx / d * f, 0, dz / d * f); if (f > 1.5) this.vy = Math.min(7, 2 + f * 0.25);
  }
  physics(dt: number) {
    this.pos.x += this.kb.x * dt; this.pos.z += this.kb.z * dt; this.kb.multiplyScalar(Math.exp(-5 * dt));
    if (this.vy !== 0 || this.pos.y > 0) { this.vy -= 24 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0) { this.pos.y = 0; this.vy = 0; } }
    this.g.map.collide(this.pos, this.radius);
  }
  sync(dt: number) {
    const a = this.anim;
    this.flash = Math.max(0, this.flash - dt * 6); this.stun = Math.max(0, this.stun - dt); a.hit = Math.max(0, a.hit - dt * 4);
    a.move = damp(a.move, this.moving, 12, dt); a.action = this.action; a.t = this.prog; a.stun = this.stun;
    this.dispHp = damp(this.dispHp, this.hp, 7, dt);
    this.model.animate(dt, a); this.model.setFlash(this.flashColor, Math.min(1, this.flash));
    this.gy = this.g.map.hAt(this.pos.x, this.pos.z); this.model.root.position.set(this.pos.x, this.pos.y + this.gy, this.pos.z); this.model.root.rotation.y = this.yaw;
  }
  distTo(o: { pos: THREE.Vector3 }) { return Math.hypot(this.pos.x - o.pos.x, this.pos.z - o.pos.z); }
  yawTo(o: { pos: THREE.Vector3 }) { return Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z); }
}
