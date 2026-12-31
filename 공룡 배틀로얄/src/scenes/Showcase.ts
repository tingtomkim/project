import * as THREE from 'three';
import { speciesById } from '../characters/DinosaurData';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import { Geo, sharedMat, toon } from '../core/geo';
import { damp, pick, rand } from '../core/util';
import { EffectSystem } from '../effects/EffectSystem';
import type { BossDef } from '../boss/BossData';
import { propMesh } from '../maps/MapView';

/** 메뉴·선택·결과 화면 뒤에 보이는 3D 무대 */
export class Showcase {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80); shift = { x: 0.2, y: 0 }; mode: 'idle' | 'win' | 'lose' = 'idle'; far = 1; // far: 화면에 가려지지 않게 더 물러나는 정도
  private fx = new EffectSystem(this.scene); private model: DinosaurModel | null = null; private anim = newAnim(); private yaw = 0.4; private pop = 0; private id = ''; private w = 1; private h = 1; private fw = 0; private t = 0; private next = 3;
  constructor() {
    const s = this.scene; s.background = new THREE.Color(0x8fd0e0); s.fog = new THREE.Fog(0x8fd0e0, 16, 40);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.3); sun.position.set(4, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; sun.shadow.normalBias = 0.04; s.add(sun, new THREE.HemisphereLight(0xffffff, 0x8a9a66, 1.5));
    const ground = new THREE.Mesh(new Geo().cyl(40, 40, 0.2, 0x79c052, 0, -0.35, 0, 0, 0, 0, 40).cyl(2.9, 3.1, 0.4, 0x10596b, 0, -0.1, 0, 0, 0, 0, 40).cyl(2.8, 2.8, 0.1, 0x35d6ff, 0, 0.08, 0, 0, 0, 0, 40).cyl(2.55, 2.55, 0.1, 0x9ad86a, 0, 0.11, 0, 0, 0, 0, 40).build(), toon()); ground.receiveShadow = true; ground.position.y = -0.11; s.add(ground);
    for (let i = 0; i < 26; i++) { const m = propMesh((['tree', 'pine', 'rock', 'flower', 'tree', 'grass'] as const)[i % 6], i % 2), x = rand(-17, 17), z = rand(-17, -4.5); m.position.set(x, -0.3, z); m.scale.setScalar(rand(1, 1.6)); s.add(m); }
    for (let i = 0; i < 14; i++) { const m = propMesh(i % 2 ? 'grass' : 'flower', i % 3 ? 1 : 0); m.position.set(rand(-9, 9), -0.3, rand(-4, 2.5)); if (Math.abs(m.position.x) < 3.6) m.position.x += 5; s.add(m); }
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new Geo().cone(rand(5, 8), rand(5, 9), [0x5f9f72, 0x6fae80][i % 2], 0, 2, 0, 0, 0, 0, 6).build(), sharedMat); m.position.set(-20 + i * 10, -0.5, -25); s.add(m); }
  }
  set(id: string, mode: 'idle' | 'win' | 'lose' = 'idle', tier = 0, tint = 0xffffff) {
    this.mode = mode; if (id === this.id) { this.model?.setSkin(tier); this.model?.setTint(tint); return; } this.id = id; this.model?.dispose();
    this.model = new DinosaurModel(speciesById(id)); this.model.setSkin(tier); this.model.setTint(tint); this.scene.add(this.model.root); this.anim = newAnim(); this.pop = 1; this.next = 1;
  }
  /** 보스 등장 화면 */
  boss(b: BossDef) { this.id = 'boss-' + b.id; this.mode = 'idle'; this.model?.dispose(); this.model = new DinosaurModel(b.sp, 1.6); this.far = 1; this.model.aura = b.sp.colors[2]; this.model.setSkin(4); this.scene.add(this.model.root); this.anim = newAnim(); this.anim.roar = 1; this.pop = 1; this.next = 2; this.shift = { x: innerHeight > innerWidth ? 0 : 0.2, y: innerHeight > innerWidth ? 0.2 : 0 }; this.apply(); }
  resize(w: number, h: number) { this.w = w; this.h = h; this.camera.aspect = w / h; this.apply(); }
  apply() { this.camera.setViewOffset(this.w, this.h, -this.w * this.shift.x, this.h * this.shift.y, this.w, this.h); this.camera.updateProjectionMatrix(); }
  update(dt: number) {
    const m = this.model; if (!m) return; const a = this.anim; this.t += dt; this.pop = Math.max(0, this.pop - dt * 3);
    a.victory = this.mode === 'win'; a.stun = this.mode === 'lose'; a.roar = Math.max(0, a.roar - dt * 1.1); a.eat = Math.max(0, a.eat - dt * 2);
    if (this.mode === 'idle' && (this.next -= dt) <= 0) { this.next = rand(3, 5); if (Math.random() < 0.6) a.roar = 1; else a.eat = 1; } // 걷기·포효·먹기 시범
    a.move = damp(a.move, this.mode === 'idle' && Math.sin(this.t * 0.8) > 0 ? 1 : 0, 4, dt);
    if (this.mode === 'win' && (this.fw -= dt) <= 0) { this.fw = 0.25; this.fx.burst(rand(-4, 4), rand(2.5, 5), rand(-2, 1), [pick([0xff5a7a, 0x35d6ff, 0xffd23a, 0x8aff6a, 0xc78fff]), 0xffffff], 14, 'star', 5, 0.16); }
    this.fx.update(dt); this.yaw = damp(this.yaw, 0.45 + Math.sin(this.t * 0.55) * 0.4, 3, dt);
    m.animate(dt, a); m.root.rotation.y = this.yaw; m.root.scale.setScalar(m.sp.scale * (1 + Math.sin(this.pop * Math.PI) * 0.12)); m.root.position.y = this.pop * this.pop * 1.2;
    const h = m.rig.height * m.sp.scale, d = Math.max((this.camera.aspect < 1 ? 15 : 10.5) * (0.85 + h * 0.07), (h * 1.2 + 1.8) / (this.camera.aspect < 1 ? 0.3 : 0.47)) * (this.mode === 'win' ? 1.3 : 1) * this.far; const f = this.scene.fog as THREE.Fog; f.near = d + 5; f.far = d + 30; this.camera.position.set(0, 2.9, d); this.camera.lookAt(0, Math.max(1.25, h * 0.44), 0);
  }
}
