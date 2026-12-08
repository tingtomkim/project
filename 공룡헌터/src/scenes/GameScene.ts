import * as THREE from 'three';
import { CFG, xpNeed } from '../config/gameConfig';
import { speciesById } from '../characters/DinosaurData';
import { Player } from '../characters/Player';
import { CombatSystem } from '../combat/CombatSystem';
import { EffectSystem } from '../combat/EffectSystem';
import { Input } from '../core/input';
import { damp, pick, rand } from '../core/util';
import { DropSystem, rollGrade, rollWeapon } from '../items/DropSystem';
import { addWeapon } from '../items/Inventory';
import type { MatId } from '../items/Item';
import { DesertMap } from '../maps/DesertMap';
import type { GameMap } from '../maps/GameMap';
import { GrasslandMap } from '../maps/GrasslandMap';
import { VolcanoMap } from '../maps/VolcanoMap';
import { BossMonster } from '../monsters/BossMonster';
import { Critter } from '../monsters/Critter';
import { Monster } from '../monsters/Monster';
import { persist, save, type MapId } from '../save/SaveManager';
import { bgm, sfx } from '../audio/AudioManager';
import { GameHUD } from '../ui/GameHUD';

export interface HuntResult { map: MapId; boss: string; xp: number; score: number; best: boolean; combo: number; time: number; mats: Partial<Record<MatId, number>>; weapons: { id: string; grade: number }[]; hunted: Record<string, number>; levels: number; downs: number }

/** 사냥 한 판을 진행하는 장면 */
export class GameScene {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(38, 1, 0.1, 140);
  input: Input; fx: EffectSystem; hud: GameHUD; map: GameMap; drops: DropSystem; combat: CombatSystem; player: Player;
  monsters: Monster[] = []; critters: Critter[] = []; boss: BossMonster | null = null;
  state: 'play' | 'won' | 'done' = 'play'; paused = false; hitStop = 0; lastHurt = 0; score = 0; kills = 0; time = 0; mlv: number;
  weaponsGot: { id: string; grade: number }[] = []; private mats: Partial<Record<MatId, number>> = {}; private hunted: Record<string, number> = {}; private xpGot = 0; private levels = 0;
  private spawnT = 0; private wonT = 0; private zoom = 1.14; private focus = new THREE.Vector3(); private ray = new THREE.Raycaster(); private w = 1; private h = 1;

  constructor(dinoId: string, public mapId: MapId, canvas: HTMLElement, private onEnd: (r: HuntResult) => void, onMenu: (what: 'pause' | 'bag') => void) {
    this.input = new Input(canvas);
    this.fx = new EffectSystem(this.scene);
    this.map = new ({ grass: GrasslandMap, desert: DesertMap, volcano: VolcanoMap }[mapId])(this);
    this.mlv = this.map.info.lv + save.clears[mapId];
    this.drops = new DropSystem(this); this.combat = new CombatSystem(this);
    this.map.build();
    this.player = new Player(this, speciesById(dinoId)); this.player.pos.set(0, 0, 6); this.focus.copy(this.player.pos);
    this.hud = new GameHUD(this, onMenu);
    for (const k of this.map.critters) this.critters.push(new Critter(this, k));
    for (let i = 0; i < CFG.population; i++) this.spawn(i < 3 ? 12 : 16);
    bgm(mapId); this.hud.banner(this.map.info.name, `공룡 ${CFG.huntGoal}마리를 사냥하면 보스가 나타나요!`);
  }
  private spawn(minDist: number) {
    const sp = speciesById(pick(this.map.info.species)), m = new Monster(this, sp, Math.max(1, this.mlv + (Math.random() < 0.25 ? 1 : 0)));
    for (let i = 0; i < 25; i++) { const a = rand(0, 6.28), r = rand(6, CFG.worldR - 4); m.pos.set(Math.sin(a) * r, 0, Math.cos(a) * r); if (m.distTo(this.player) > minDist && !this.map.blocked(m.pos.x, m.pos.z, m.radius)) break; }
    m.yaw = rand(0, 6.28); if (Math.random() < 0.6) m.giveWeapon(rollWeapon(sp.diet)); this.monsters.push(m);
  }
  spawnBoss() {
    const info = this.map.info, b = new BossMonster(this, speciesById(info.boss), this.mlv + 1);
    const a = Math.atan2(-this.player.pos.x, -this.player.pos.z); b.pos.set(this.player.pos.x + Math.sin(a) * 13, 0, this.player.pos.z + Math.cos(a) * 13); this.map.collide(b.pos, b.radius); b.giveWeapon(rollWeapon(b.sp.diet)); b.model.weapon!.scale.multiplyScalar(1.1);
    b.yaw = b.yawTo(this.player); b.start('roar', 1.6); b.cool = 2.4; this.boss = b; this.monsters.push(b);
    sfx('boss'); bgm('boss'); this.fx.shake(0.8); this.fx.ring(b.pos.x, b.pos.z, 8, 0xff5a1f, 0.8); this.hud.banner(info.bossName + ' 등장!', '빨간 바닥을 피하면서 싸워요', 'boss');
  }
  addScore(n: number) { this.score += n; }
  gain(m: MatId) { this.mats[m] = (this.mats[m] ?? 0) + 1; }
  private addXp(n: number) {
    save.xp += n; this.xpGot += n; let up = false;
    while (save.xp >= xpNeed(save.level)) { save.xp -= xpNeed(save.level); save.level++; save.points++; this.levels++; up = true; }
    if (up) { const p = this.player; p.refreshStats(); if (p.hp > 0) p.hp = p.maxHp; sfx('level'); this.fx.ring(p.pos.x, p.pos.z, 5, 0xffc42e, 0.8); this.fx.burst(p.pos.x, 1.5, p.pos.z, [0xffc42e, 0xffffff], 26, 'star', 8, 0.22); this.hud.banner(`레벨 ${save.level}!`, '가방에서 능력치를 올릴 수 있어요', 'gold'); }
    persist(); this.hud.refresh();
  }
  /** 공룡 사냥 성공 */
  onHunt(m: Monster) {
    if (this.state !== 'play') return;
    const { x, z } = m.pos, id = m.sp.id, xp = m.boss ? 150 + this.mlv * 25 : 18 + m.lv * 6;
    this.hunted[id] = (this.hunted[id] ?? 0) + 1; save.hunted[id] = (save.hunted[id] ?? 0) + 1; this.addScore(m.boss ? 5000 : 200 + m.lv * 30);
    this.fx.burst(x, 1.5, z, [0xffc42e, 0xffffff, 0xff8fc0], m.boss ? 40 : 16, 'star', m.boss ? 10 : 6); this.addXp(xp);
    for (let i = m.boss ? 5 : 1; i > 0; i--) this.drops.mat('scale', x, z);
    if (m.sp.diet === 'carn') { this.drops.mat('bone', x, z); if (Math.random() < 0.6) this.drops.mat('meat', x, z); } else this.drops.mat(pick(['leaf', 'branch', 'petal', 'fruit'] as const), x, z);
    if (Math.random() < 0.35) this.drops.heart(x, z);
    if (m.boss) { this.win(m); return; }
    this.kills++;
    const diet = this.player.sp.diet;
    if (Math.random() < 0.22) this.drops.weapon(m.weaponId && m.sp.diet === diet && Math.random() < 0.6 ? m.weaponId : rollWeapon(diet), rollGrade(Math.min(3, this.mlv * 0.2)), x, z);
    this.hud.toast(`<b>${m.sp.name} 사냥 성공!</b><br>경험치 +${xp}`, '', id); this.hud.refresh();
    if (this.kills >= CFG.huntGoal && !this.boss) this.spawnBoss();
  }
  private win(b: Monster) {
    this.state = 'won'; this.wonT = 5; this.fx.clearWarns();
    // 보스 보상: 희귀 이상 무기 2개 (바로 지급)
    for (let i = 0; i < 2; i++) { const id = rollWeapon(this.player.sp.diet), grade = rollGrade(1.5 + this.mlv * 0.2, 2); addWeapon(id, grade); this.weaponsGot.push({ id, grade }); }
    save.bosses[b.sp.id] = (save.bosses[b.sp.id] ?? 0) + 1; save.clears[this.mapId]++; persist(true);
    sfx('win'); this.fx.shake(0.8); this.hitStop = 0.25; this.hud.banner('사냥 성공!', `${this.map.info.bossName}를 이겼어요!`, 'gold');
    for (const m of this.monsters) if (m !== b && m.hp > 0) { m.hp = 0; m.state = 'down'; m.anim.down = 0.01; m.action = null; }
  }
  private finish() {
    if (this.state === 'done') return; this.state = 'done';
    const best = this.score > save.best; if (best) save.best = this.score;
    this.player.refreshWeapon(); persist(true);
    this.onEnd({ map: this.mapId, boss: this.map.info.boss, xp: this.xpGot, score: this.score, best, combo: this.combat.maxCombo, time: this.time, mats: this.mats, weapons: this.weaponsGot, hunted: this.hunted, levels: this.levels, downs: this.player.downs });
  }
  /** 공격 방향: 마우스가 있으면 커서 쪽, 터치/키보드만이면 가까운 적을 자동 조준 */
  aimYaw(fallback: number) {
    const p = this.player.pos;
    if (!this.input.touch && this.input.mx + this.input.my > 0) {
      this.ray.setFromCamera(new THREE.Vector2(this.input.mx / this.w * 2 - 1, 1 - this.input.my / this.h * 2), this.camera);
      const o = this.ray.ray.origin, d = this.ray.ray.direction, t = (0.8 - o.y) / d.y, x = o.x + d.x * t - p.x, z = o.z + d.z * t - p.z;
      return Math.hypot(x, z) > 0.4 ? Math.atan2(x, z) : fallback;
    }
    let best = 9, yaw = fallback;
    const look = (x: number, z: number, max: number) => { const d = Math.hypot(x - p.x, z - p.z); if (d < Math.min(best, max)) { best = d; yaw = Math.atan2(x - p.x, z - p.z); } };
    for (const m of this.monsters) if (m.hp > 0) look(m.pos.x, m.pos.z, 9 + m.radius);
    if (best === 9) { for (const c of this.critters) if (c.alive) look(c.pos.x, c.pos.z, 4.5); for (const q of this.map.props) if (q.alive) look(q.x, q.z, 3.8); }
    return yaw;
  }
  resize(w: number, h: number) { this.w = w; this.h = h; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.hud.resize(w, h); }

  update(real: number) {
    if (this.paused) return;
    let dt = Math.min(real, 0.05);
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.08; } // 타격 순간 잠깐 멈춤
    else if (this.state === 'won' && this.wonT > 3.8) dt *= 0.35;
    this.time += dt; const p = this.player;
    p.update(dt);
    for (const m of this.monsters) m.update(dt);
    this.separate();
    for (let i = this.monsters.length - 1; i >= 0; i--) if (this.monsters[i].gone) { this.monsters[i].remove(); this.monsters.splice(i, 1); }
    for (const c of this.critters) c.update(dt);
    if (this.state === 'play' && !this.boss && this.monsters.length < CFG.population && (this.spawnT -= dt) <= 0) { this.spawnT = 3; this.spawn(20); }
    // E: 주변 아이템 끌어오기 + 가까운 작은 식물 채집
    const grab = this.input.take('grab');
    if (grab && p.hp > 0) { this.fx.ring(p.pos.x, p.pos.z, 5, 0xfff4d6, 0.3); const q = this.map.props.find(q => q.alive && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 3 && ['grass', 'flower', 'carrot', 'mushroom', 'fishPool', 'corn'].includes(q.kind)); if (q) this.map.hitProp(q, 9); }
    this.drops.update(dt, grab); this.combat.update(dt); this.map.update(dt); this.fx.update(dt);
    this.updateCamera(real); this.hud.update(real);
    if (this.state === 'won' && (this.wonT -= real) <= 0) this.finish();
  }
  private separate() {
    const all = [this.player, ...this.monsters];
    for (let i = 0; i < all.length; i++) { const a = all[i]; if (a.hp <= 0) continue; for (let k = i + 1; k < all.length; k++) { const b = all[k]; if (b.hp <= 0 || a.pos.y > 1.5 || b.pos.y > 1.5) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = (a.radius + b.radius) * 0.85; if (d < m && d > 0.01) { const boss = k > 0 && (b as Monster).boss, u = (m - d) / d, ka = boss ? 1 : 0.4, kb = boss ? 0 : 0.6; a.pos.x -= dx * u * ka; a.pos.z -= dz * u * ka; b.pos.x += dx * u * kb; b.pos.z += dz * u * kb; } } }
  }
  private updateCamera(dt: number) {
    const p = this.player, near = this.monsters.some(m => m.hp > 0 && m.state !== 'idle' && m.state !== 'wander' && m.distTo(p) < 7), tall = this.camera.aspect < 1;
    let z = this.state === 'won' ? 0.75 : this.boss && this.boss.hp > 0 ? 1.28 : near ? 1.02 : 1.14; if (tall) z *= 1.3;
    this.zoom = damp(this.zoom, z, 2.2, dt);
    // 보스전에서는 보스와 플레이어를 함께 비춘다
    let tx = p.pos.x, tz = p.pos.z; if (this.boss && this.boss.hp > 0) { const dx = this.boss.pos.x - tx, dz = this.boss.pos.z - tz, k = Math.min(0.3, 4 / (Math.hypot(dx, dz) + 0.01)); tx += dx * k; tz += dz * k; }
    this.focus.x = damp(this.focus.x, tx, 6, dt); this.focus.z = damp(this.focus.z, tz, 6, dt);
    const s = this.fx.shakeV, sx = rand(-s, s) * 0.6, sy = rand(-s, s) * 0.6;
    this.camera.position.set(this.focus.x + sx, 14.5 * this.zoom + sy, this.focus.z + 14 * this.zoom); this.camera.lookAt(this.focus.x + sx, 1.1 + sy, this.focus.z - 0.6);
  }
  dispose() {
    this.input.dispose(); this.hud.dispose();
    this.player.model.dispose(); for (const m of this.monsters) m.remove();
    // 공유 지오메트리도 GPU 버퍼만 풀리고, 다시 쓰일 때 자동으로 올라간다
    this.scene.traverse(o => { const m = o as THREE.InstancedMesh; m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); });
    this.map.sun.shadow.map?.dispose(); this.scene.clear();
  }
}
