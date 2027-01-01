import * as THREE from 'three';
import { speciesById } from '../characters/DinosaurData';
import { DinosaurModel, newAnim, type Action } from '../characters/DinosaurModel';
import { Geo, sharedMat, toon } from '../core/geo';
import { damp, rand } from '../core/util';
import { equipped, worn } from '../items/Inventory';
import { makeGear } from '../gear/GearModel';
import { propMesh } from '../maps/Props';
import { makeWeapon } from '../weapons/WeaponModel';
import { withSkill } from '../meta/Meta';
import { save } from '../save/SaveManager';

/** 메뉴·선택 화면 뒤에 보이는 3D 무대 */
export class Showcase {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  private model: DinosaurModel | null = null; private anim = newAnim(); private t = 0; private dur = 1; private queue: Action[] = []; private yaw = 0.4; private pop = 0; private id = ''; private w = 1; private h = 1;
  shift = { x: 0.2, y: 0 }; dist = 1; victory = false;
  constructor() {
    const s = this.scene; s.background = new THREE.Color(0x8fd0e0); s.fog = new THREE.Fog(0x8fd0e0, 16, 40);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.set(4, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; sun.shadow.normalBias = 0.04; s.add(sun, new THREE.HemisphereLight(0xffffff, 0x8a9a66, 1.5));
    const ground = new THREE.Mesh(new Geo().cyl(40, 40, 0.2, 0x79c052, 0, -0.35, 0, 0, 0, 0, 40).cyl(2.7, 3, 0.4, 0x7a5233, 0, -0.1, 0, 0, 0, 0, 24).cyl(2.6, 2.6, 0.1, 0xe9cf98, 0, 0.06, 0, 0, 0, 0, 24).build(), toon()); ground.receiveShadow = true; ground.position.y = -0.11; s.add(ground);
    const th = { rock: 0x9a9a94, leaf: 0x4fa03c, leaf2: 0x74c24f };
    for (let i = 0; i < 26; i++) { const m = propMesh((['tree', 'tree', 'rock', 'flower', 'fruitTree', 'grass'] as const)[i % 6], th, i % 2), x = rand(-17, 17), z = rand(-17, -4.5); m.position.set(x, -0.3, z); m.scale.setScalar(rand(1, 1.6)); s.add(m); }
    for (let i = 0; i < 14; i++) { const m = propMesh(i % 2 ? 'grass' : 'flower', th, i % 3 ? 1 : 0); m.position.set(rand(-9, 9), -0.3, rand(-4, 2.5)); if (Math.abs(m.position.x) < 3.6) m.position.x += 5; s.add(m); }
    for (let i = 0; i < 5; i++) { const g = new Geo().cone(rand(5, 8), rand(5, 9), [0x5f9f72, 0x6fae80][i % 2], 0, 2, 0, 0, 0, 0, 6).build(), m = new THREE.Mesh(g, sharedMat); m.position.set(-20 + i * 10, -0.5, -25); s.add(m); }
  }
  set(id: string, force = false) {
    if (id === this.id && !force) return; this.id = id; this.model?.dispose();
    const sp = save.owned[id] ? withSkill(save, id) : speciesById(id), { def, own } = equipped(sp.diet); this.model = new DinosaurModel(sp); this.model.setWeapon(makeWeapon(def.id, own.grade)); for (const s of ['helmet', 'armor'] as const) { const w = worn(s); this.model.setGear(s, w ? makeGear(w.def.id, w.own.grade) : null); } this.scene.add(this.model.root); this.anim = newAnim(); this.pop = 1; this.queue = [];
  }
  /** 일반 → 강한 → 회전 → 특수 순서로 동작 시범 */
  demo() { if (!this.model || this.anim.action) return; this.queue = ['slash', 'slash', 'smash', 'spin', this.model.sp.special.anim]; }
  resize(w: number, h: number) { this.w = w; this.h = h; this.camera.aspect = w / h; this.apply(); }
  apply() { this.camera.setViewOffset(this.w, this.h, -this.w * this.shift.x, this.h * this.shift.y, this.w, this.h); this.camera.updateProjectionMatrix(); }
  update(dt: number) {
    const m = this.model; if (!m) return; const a = this.anim; this.pop = Math.max(0, this.pop - dt * 3);
    a.victory = this.victory && !a.action;
    if (a.action) { this.t += dt; a.t = this.t / this.dur; if (a.t >= 1) a.action = null; }
    else if (this.queue.length) { a.action = this.queue.shift()!; this.t = 0; a.t = 0; a.alt = a.alt ? 0 : 1; this.dur = a.action === 'slash' ? 0.45 : a.action === 'smash' ? 0.9 : a.action === 'spin' ? 0.8 : m.sp.special.dur; }
    this.yaw = damp(this.yaw, 0.45 + Math.sin(performance.now() / 1800) * 0.35, 3, dt);
    m.animate(dt, a); m.root.rotation.y = this.yaw; m.root.scale.setScalar(m.sp.scale * (1 + Math.sin(this.pop * Math.PI) * 0.12)); m.root.position.y = this.pop * this.pop * 1.2;
    const tall = this.camera.aspect < 1, d = (tall ? 15 : 10.5) * this.dist * (0.85 + m.height * 0.07); this.camera.position.set(0, 2.9, d); this.camera.lookAt(0, Math.max(1.25, m.height * 0.44), 0);
  }
}
