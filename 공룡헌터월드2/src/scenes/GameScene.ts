import * as THREE from 'three';
import { CFG, MOB_GRADES, bossKillsFor, bossTime, mobCount, rollMobGrade, LV_OVER, xpBoss, xpKill, xpNeed } from '../config/gameConfig';
import { speciesById } from '../characters/DinosaurData';
import { Player, type SkillSlot } from '../characters/Player';
import { addDinoXp, dinoLv, huntDinoXp } from '../skills/SkillManager';
import { SPLASH_LV, UNLOCK } from '../skills/SkillData';
import { CombatSystem } from '../combat/CombatSystem';
import { EffectSystem } from '../combat/EffectSystem';
import { Input } from '../core/input';
import { damp, layoutSeed, pick, rand } from '../core/util';
import { DropSystem, rollGear, rollGrade, rollWeapon } from '../items/DropSystem';
import { addGear, addMat, addWeapon } from '../items/Inventory';
import type { MatId } from '../items/Item';
import { DesertMap } from '../maps/DesertMap';
import type { GameMap } from '../maps/GameMap';
import { GrasslandMap } from '../maps/GrasslandMap';
import { VolcanoMap } from '../maps/VolcanoMap';
import { CityMap } from '../maps/CityMap';
import { GlacierMap } from '../maps/GlacierMap';
import { UnitMonster } from '../monsters/UnitMonster';
import { BossMonster } from '../monsters/BossMonster';
import { Critter } from '../monsters/Critter';
import { Monster } from '../monsters/Monster';
import { persist, save, type MapId } from '../save/SaveManager';
import { bgm, sfx } from '../audio/AudioManager';
import { GameHUD } from '../ui/GameHUD';
import type { Coop } from '../net/Coop';
import { Link } from '../net/Link';
import type { HuntPlan } from '../meta/Meta';
import { foeMul } from '../meta/Themes';
import { Pet } from '../pets/Pet';
import { petById } from '../pets/PetData';
import { activePets } from '../meta/Meta';

const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3();
export interface HuntResult { map: MapId; boss: string; xp: number; score: number; best: boolean; combo: number; time: number; mats: Partial<Record<MatId, number>>; weapons: { id: string; grade: number }[]; gear: { id: string; grade: number }[]; hunted: Record<string, number>; levels: number; downs: number; plan: HuntPlan; kills: number; specials: number; dinoXp: number; dinoLv: number; opened: number[] }

/** 사냥 한 판을 진행하는 장면 */
const BOSS_MATS: MatId[] = ['meat', 'bone', 'stone', 'branch', 'leaf', 'hide', 'fish', 'wool', 'petal', 'fruit', 'pumpkin', 'corn', 'cactus', 'mushroom', 'metal'];
export class GameScene {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(38, 1, 0.1, 140);
  input: Input; fx!: EffectSystem; hud!: GameHUD; map!: GameMap; drops!: DropSystem; combat!: CombatSystem; player!: Player;
  monsters: Monster[] = []; critters: Critter[] = []; boss: BossMonster | null = null;
  pets: Pet[] = []; cutT = 0; state: 'play' | 'won' | 'done' = 'play'; paused = false; specials = 0; chests = 0; mapId: MapId; foe = { hp: 1, atk: 1 }; hitStop = 0; lastHurt = 0; score = 0; kills = 0; time = 0; mlv!: number;
  /** 사냥 중에 이미 준 공룡 경험치 · 새로 열린 스킬 칸 (공룡 Lv.5 특수 · Lv.10 스플래시·궁극기) */
  private dinoGiven = 0; private opened: number[] = [];
  weaponsGot: { id: string; grade: number }[] = []; gearGot: { id: string; grade: number }[] = []; private mats: Partial<Record<MatId, number>> = {}; private hunted: Record<string, number> = {}; private xpGot = 0; private levels = 0;
  private spawnT = 0; spawned = 0; total = mobCount(); bossKills = 0; bossAt = bossTime(); introT = 0; private wonT = 0; private zoom = 1.14; private focus = new THREE.Vector3(); private fy = 0; private ray = new THREE.Raycaster(); private w = 1; private h = 1;

  net: Link | null = null; menuOpen = false;
  /** 같이하기에서 내가 방장이 아닌 친구인가 (적은 방장 화면이 움직인다) */
  get guest() { return !!this.net && !this.net.host; }
  constructor(dinoId: string, public plan: HuntPlan, canvas: HTMLElement, private onEnd: (r: HuntResult) => void, onMenu: (what: 'pause' | 'bag' | 'chat') => void, coop?: { c: Coop; seed: number }) {
    this.mapId = plan.map; this.input = new Input(canvas); this.input.swap = !!save.set.skSwap;
    layoutSeed(coop?.seed ?? 0); try { this.init(dinoId, onMenu, coop?.c); } finally { layoutSeed(0); }
  }
  private init(dinoId: string, onMenu: (what: 'pause' | 'bag' | 'chat') => void, coop?: Coop) {
    const mapId = this.mapId;
    this.fx = new EffectSystem(this.scene);
    this.map = new ({ grass: GrasslandMap, desert: DesertMap, volcano: VolcanoMap, city: CityMap, ice: GlacierMap }[mapId])(this);
    this.mlv = Math.max(1, this.plan.lv); this.foe = foeMul(this.plan.region, this.plan.theme);
    this.drops = new DropSystem(this); this.combat = new CombatSystem(this);
    this.map.build();
    this.player = new Player(this, speciesById(dinoId)); this.player.pos.set(0, 0, 6); this.focus.copy(this.player.pos);
    this.pets = activePets(save).map((id, i) => new Pet(this, petById(id)!, save.pets[id], i));
    if (coop) this.net = new Link(this, coop);
    this.hud = new GameHUD(this, onMenu);
    for (const k of this.map.critters) this.critters.push(new Critter(this, k));
    this.bossKills = bossKillsFor(this.total);
    if (!this.guest) for (let i = 0; i < this.population; i++) this.spawn(i < 3 ? 12 : 16);
    if (coop) { this.player.pos.x += (coop.d?.seats.findIndex(s => s.id === coop.me) ?? 0) * 2 - 3; }
    if (mapId === 'city') this.introT = 4.2;
    bgm(mapId); this.hud.banner(this.plan.name, this.plan.regionBoss ? '정체를 알 수 없는 보스가 기다려요!' : `${Math.floor(this.bossAt / 60)}분 ${this.bossAt % 60 ? `${this.bossAt % 60}초 ` : ''}뒤 보스 등장! ${mapId === 'city' ? '적' : '공룡'}을 모두 잡으면 바로 나와요`);
  }
  private spawn(minDist: number) {
    if (this.spawned >= this.total) return; this.spawned++;
    const sp = speciesById(pick(this.plan.species)), m = new (sp.unit ? UnitMonster : Monster)(this, sp, Math.max(1, this.mlv + (Math.random() < 0.25 ? 1 : 0)));
    for (let i = 0; i < 25; i++) { const a = rand(0, 6.28), r = rand(minDist, minDist + 16), P = this.player.pos; m.pos.set(P.x + Math.sin(a) * r, 0, P.z + Math.cos(a) * r); const l = Math.hypot(m.pos.x, m.pos.z), R = CFG.worldR - 4; if (l > R) m.pos.multiplyScalar(R / l); if (m.distTo(this.player) > minDist && !this.map.blocked(m.pos.x, m.pos.z, m.radius)) break; }
    this.buff(m); this.elite(m); m.yaw = rand(0, 6.28); if (!sp.unit && Math.random() < 0.6) m.giveWeapon(rollWeapon(sp.diet)); this.monsters.push(m);
  }
  /** 테마·지역 난이도만큼 적을 강하게 */
  /** 동시에 나와 있는 적 수 (가벼운 그래픽이면 조금 적게) */
  get population() { return save.set.quality === 'low' ? 14 : 20; }
  /** 일반 몹도 등급이 붙으면 더 크고 세진다 */
  elite(m: Monster) {
    const g = this.plan.regionBoss ? 0 : rollMobGrade(this.plan.region, this.plan.theme); if (!g) return;
    const G = MOB_GRADES[g]; m.grade = g; m.maxHp = m.hp = m.dispHp = Math.round(m.maxHp * G.hp); m.atk *= G.atk; m.scale *= G.size; m.radius *= G.size; m.model.root.scale.multiplyScalar(G.size);
  }
  buff(m: Monster) { m.maxHp = m.hp = m.dispHp = Math.round(m.maxHp * this.foe.hp); m.atk *= this.foe.atk; }
  spawnBoss() {
    const info = this.plan, b = new BossMonster(this, speciesById(info.boss), this.mlv + (info.regionBoss ? 2 : 1));
    this.buff(b);
    if (info.regionBoss) { b.maxHp = b.hp = b.dispHp = Math.round(b.maxHp * 1.6); b.atk *= 1.15; b.model.root.scale.multiplyScalar(1.15); b.radius *= 1.15; }
    const a = Math.atan2(-this.player.pos.x, -this.player.pos.z); b.pos.set(this.player.pos.x + Math.sin(a) * 13, 0, this.player.pos.z + Math.cos(a) * 13); this.map.collide(b.pos, b.radius); if (!b.sp.unit) { b.giveWeapon(rollWeapon(b.sp.diet)); b.model.weapon!.scale.multiplyScalar(1.1); }
    b.yaw = b.yawTo(this.player); b.start('roar', 1.6); b.cool = 2.4; this.boss = b; this.monsters.push(b);
    sfx('boss'); bgm('boss'); this.fx.shake(0.8); this.fx.ring(b.pos.x, b.pos.z, 8, 0xff5a1f, 0.8); this.hud.banner(info.bossName + ' 등장!', '빨간 바닥을 피하면서 싸워요', 'boss');
  }
  addScore(n: number) { this.score += n; }
  /** 궁극기 컷인: 화면이 어두워지고 공룡 얼굴 · 스킬 이름 · 줌 · 슬로 모션 (설정에서 끌 수 있다) */
  cutin(S: SkillSlot) {
    if (save.set.vib) navigator.vibrate?.([30, 40, 80]);
    this.fx.shake(0.5); this.hud.flash(S.d.element);
    if (save.set.ult === false) return;
    this.cutT = 1.15; this.hud.cutin(this.player.sp, S);
  }
  /** 적이 노릴 수 있는 사람들 (같이하기면 친구들도) */
  targets() { return this.net ? this.net.targets() : [this.player]; }
  /** 적의 포탄 · 경고 표시 (같이하기면 친구 화면에도) */
  enemyMeteor(x: number, z: number, r: number, delay: number, dmg: number) { this.map.meteor(x, z, r, delay, dmg); this.net?.meteor(x, z, r, delay, dmg); }
  warnC(x: number, z: number, r: number, dur: number) { this.fx.warnCircle(x, z, r, dur); this.net?.warn('c', [x, z, r, dur]); }
  warnL(x: number, z: number, yaw: number, len: number, w: number, dur: number) { this.fx.warnLine(x, z, yaw, len, w, dur); this.net?.warn('l', [x, z, yaw, len, w, dur]); }
  /** 방장을 이어받음: 이제 내가 적을 만든다 */
  netPromoted() { this.spawnT = 3; (this.map as { hostNow?(): void }).hostNow?.(); }
  gain(m: MatId) { this.mats[m] = (this.mats[m] ?? 0) + 1; }
  private addXp(n: number) {
    const cap = save.map.lv + LV_OVER; if (save.level >= cap) { save.xp = 0; return; }
    save.xp += n; this.xpGot += n; let up = false;
    while (save.xp >= xpNeed(save.level) && save.level < cap) { save.xp -= xpNeed(save.level); save.level++; save.points++; this.levels++; up = true; }
    if (save.level >= cap) save.xp = 0;
    if (up) { const p = this.player; p.refreshStats(); if (p.hp > 0) p.hp = p.maxHp; sfx('level'); this.fx.ring(p.pos.x, p.pos.z, 5, 0xffc42e, 0.8); this.fx.burst(p.pos.x, 1.5, p.pos.z, [0xffc42e, 0xffffff], 26, 'star', 8, 0.22); this.hud.banner(`헌터 레벨 ${save.level}!`, '능력치 포인트 +1! 사냥이 끝나면 찍어요', 'gold'); }
    persist(); this.hud.refresh();
  }
  /** 공룡 사냥 성공 */
  onHunt(m: Monster) {
    if (this.state !== 'play') return;
    const { x, z } = m.pos, id = m.sp.id, G = MOB_GRADES[m.grade], xp = (m.boss ? xpBoss(this.mlv) : xpKill(m.lv)) * G.xp;
    this.hunted[id] = (this.hunted[id] ?? 0) + 1; save.hunted[id] = (save.hunted[id] ?? 0) + 1; this.addScore(m.boss ? 5000 : 200 + m.lv * 30);
    this.fx.burst(x, 1.5, z, [0xffc42e, 0xffffff, 0xff8fc0], m.boss ? 40 : 16, 'star', m.boss ? 10 : 6); this.addXp(xp);
    for (let i = m.boss ? 5 : 1; i > 0; i--) this.drops.mat('scale', x, z);
    if (m.sp.unit) { this.drops.mat('metal', x, z); if (Math.random() < 0.5) this.drops.mat('metal', x, z); if (Math.random() < 0.08) this.drops.mat('gold', x, z); }
    else if (m.sp.diet === 'carn') { this.drops.mat('bone', x, z); if (Math.random() < 0.6) this.drops.mat('meat', x, z); } else this.drops.mat(pick(['leaf', 'branch', 'petal', 'fruit'] as const), x, z);
    if (Math.random() < 0.35) this.drops.heart(x, z);
    this.net?.killed(m);
    if (m.boss) { this.win(m); return; }
    this.kills++; this.dinoGain();
    // 완성된 무기·장비는 떨어지지 않는다: 재료를 모아 직접 만든다
    if (Math.random() < 0.3) this.drops.mat('scale', x, z);
    // 스킬 강화석: 일반 몹은 가끔, 등급 몹은 더 좋은 돌을 확실히
    const g = m.grade;
    if (Math.random() < 0.16 + g * 0.3) this.drops.mat('sk1', x, z);
    if (g >= 1 && Math.random() < 0.25 + g * 0.15) this.drops.mat('sk2', x, z);
    if (g >= 2 && Math.random() < 0.2 * g) this.drops.mat('sk3', x, z);
    if (g >= 3 && Math.random() < 0.25 * (g - 2)) this.drops.mat('sk4', x, z);
    if (g >= 4 && Math.random() < 0.25) this.drops.mat('evo', x, z);
    for (let i = g; i > 0; i--) this.drops.mat('scale', x, z);
    if (g >= 3 && Math.random() < 0.3) this.drops.mat('gold', x, z);
    this.hud.toast(`<b>${g ? `<span style="color:${G.css}">[${G.name}]</span> ` : ''}${m.sp.name} ${m.sp.unit ? '물리치기' : '사냥'} 성공!</b><br>경험치 +${xp}`, '', id); this.hud.refresh();
    if (this.kills >= this.bossKills && !this.boss && !this.guest) this.spawnBoss();
  }
  private win(b: Monster) {
    this.state = 'won'; this.wonT = 5; this.fx.clearWarns();
    // 보스 보상: 완성된 무기·장비 대신 제작 재료 꾸러미 (비늘 + 무작위 재료 2종)
    { const bag: [MatId, number][] = [['scale', 6 + Math.floor(this.mlv / 10)], [pick(BOSS_MATS), 4], [pick(BOSS_MATS), 4]]; for (const [k, n] of bag) { addMat(k, n); this.mats[k] = (this.mats[k] ?? 0) + n; } }
    // 황금 장비 재료: 보스마다 금화 (도시 보스는 더 많이)
    const gold = this.plan.regionBoss ? 12 : this.mapId === 'city' ? 3 : 2; addMat('gold', gold); this.mats.gold = (this.mats.gold ?? 0) + gold;
    // 스킬 강화석 · 진화석
    { const rb = this.plan.regionBoss, st: [MatId, number][] = [['sk1', rb ? 10 : 4], ['sk2', rb ? 4 : 1 + +(Math.random() < 0.5)], ['sk3', rb ? 2 : +(Math.random() < 0.3)], ['sk4', rb ? 1 : +(Math.random() < 0.06)], ['evo', rb ? 1 : +(Math.random() < 0.03)]];
      for (const [k, n] of st) if (n) { addMat(k, n); this.mats[k] = (this.mats[k] ?? 0) + n; } }
    save.bosses[b.sp.id] = (save.bosses[b.sp.id] ?? 0) + 1; save.clears[this.mapId]++; persist(true);
    sfx('win'); this.fx.shake(0.8); this.hitStop = 0.25; this.hud.banner('사냥 성공!', `${this.plan.bossName}를 이겼어요!`, 'gold');
    for (const m of this.monsters) if (m !== b && m.hp > 0) { m.hp = 0; m.state = 'down'; m.anim.down = 0.01; m.action = null; }
  }
  /** 공룡 경험치를 잡을 때마다 바로 준다: 공룡 레벨이 오르면 그 자리에서 스킬이 열린다 */
  private dinoGain() {
    const want = Math.round(this.kills * 0.8), n = want - this.dinoGiven; if (n <= 0) return; this.dinoGiven = want;
    const id = this.player.sp.id, lv0 = dinoLv(save, id), op = addDinoXp(save, id, n), lv = dinoLv(save, id); this.opened.push(...op);
    if (lv > lv0) {
      const p = this.player, names: string[] = [];
      for (const s of op) names.push(p.slots[s - 1].d.skillName);
      if (lv0 < SPLASH_LV && lv >= SPLASH_LV) names.unshift(p.slots[0].d.skillName);
      p.refreshSkills(); this.hud.rebuildSkills(); sfx('level'); this.fx.ring(p.pos.x, p.pos.z, 4, 0x6cc04a, 0.7);
      const next = [UNLOCK[1], SPLASH_LV].find(l => l > lv);
      this.hud.banner(`공룡 Lv.${lv}!`, names.length ? `🔓 ${names.join(' · ')} 해금! 바로 쓸 수 있어요` : next ? `공룡 Lv.${next}에 새 스킬이 열려요` : '더 강해졌어요', 'gold');
    }
    this.hud.refresh();
  }
  private finish() {
    if (this.state === 'done') return; this.state = 'done';
    const best = this.score > save.best; if (best) save.best = this.score;
    // 공룡 경험치: 그 공룡의 스킬이 열린다 (Lv.5 특수 · Lv.10 궁극기)
    const id = this.player.sp.id, dinoXp = huntDinoXp(this.kills, true), opened = [...this.opened, ...addDinoXp(save, id, Math.max(0, dinoXp - this.dinoGiven))];
    this.player.refreshWeapon(); persist(true);
    this.onEnd({ plan: this.plan, kills: this.kills, specials: this.specials, map: this.mapId, boss: this.plan.boss, xp: this.xpGot, score: this.score, best, combo: this.combat.maxCombo, time: this.time, mats: this.mats, weapons: this.weaponsGot, gear: this.gearGot, hunted: this.hunted, levels: this.levels, downs: this.player.downs, dinoXp, dinoLv: dinoLv(save, id), opened });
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
    if (this.cutT > 0) { this.cutT -= real; dt *= 0.05; } // 궁극기 컷인: 거의 멈춘 듯한 슬로 모션
    else if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.08; } // 타격 순간 잠깐 멈춤
    else if (this.state === 'won' && this.wonT > 3.8) dt *= 0.35;
    this.time += dt; const p = this.player;
    if (this.menuOpen) this.input.clear();
    p.update(dt); this.net?.update(dt); for (const q of this.pets) q.update(dt);
    for (const m of this.monsters) m.update(dt);
    // 넓은 맵: 너무 멀리 떨어진 적은 플레이어 근처로 다시 데려온다
    if (!this.guest) for (const m of this.monsters) if (!m.boss && m.hp > 0 && m.state !== 'chase' && m.distTo(p) > 50) { const a = rand(0, 6.28), r = rand(22, 30); m.pos.set(p.pos.x + Math.sin(a) * r, 0, p.pos.z + Math.cos(a) * r); const l = Math.hypot(m.pos.x, m.pos.z), R = CFG.worldR - 4; if (l > R) m.pos.multiplyScalar(R / l); m.state = 'idle'; }
    this.separate();
    for (let i = this.monsters.length - 1; i >= 0; i--) if (this.monsters[i].gone) { this.monsters[i].remove(); this.monsters.splice(i, 1); }
    for (const c of this.critters) c.update(dt);
    if (this.state === 'play' && !this.guest && !this.boss && this.monsters.length < this.population && (this.spawnT -= dt) <= 0) { this.spawnT = 1.2; this.spawn(20); }
    // 보스 카운트: 시간이 다 되면 보스 등장
    if (this.state === 'play' && !this.guest && !this.boss && this.time >= this.bossAt) { this.spawnBoss(); this.hud.refresh(); }
    this.drops.update(dt); this.combat.update(dt); this.map.update(dt); this.fx.update(dt);
    this.updateCamera(real); this.hud.update(real);
    if (this.state === 'won' && (this.wonT -= real) <= 0) this.finish();
  }
  private separate() {
    const all = [this.player, ...this.monsters];
    for (let i = 0; i < all.length; i++) { const a = all[i]; if (a.hp <= 0) continue; for (let k = i + 1; k < all.length; k++) { const b = all[k]; if (b.hp <= 0 || a.pos.y > 1.5 || b.pos.y > 1.5) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = (a.radius + b.radius) * 0.85; if (d < m && d > 0.01) { const boss = k > 0 && (b as Monster).boss, u = (m - d) / d, ka = boss ? 1 : 0.4, kb = boss ? 0 : 0.6; a.pos.x -= dx * u * ka; a.pos.z -= dz * u * ka; b.pos.x += dx * u * kb; b.pos.z += dz * u * kb; } } }
  }
  private updateCamera(dt: number) {
    const p = this.player, near = this.monsters.some(m => m.hp > 0 && m.state !== 'idle' && m.state !== 'wander' && m.distTo(p) < 7), tall = this.camera.aspect < 1;
    let z = this.cutT > 0 ? 0.62 : this.state === 'won' ? 0.75 : this.boss && this.boss.hp > 0 ? 1.28 : near ? 1.02 : 1.14; if (tall) z *= 1.3;
    this.zoom = damp(this.zoom, z, 2.2, dt);
    // 보스전에서는 보스와 플레이어를 함께 비춘다
    let tx = p.pos.x, tz = p.pos.z; if (this.boss && this.boss.hp > 0) { const dx = this.boss.pos.x - tx, dz = this.boss.pos.z - tz, k = Math.min(0.3, 4 / (Math.hypot(dx, dz) + 0.01)); tx += dx * k; tz += dz * k; }
    this.focus.x = damp(this.focus.x, tx, 6, dt); this.focus.z = damp(this.focus.z, tz, 6, dt);
    const s = this.fx.shakeV, sx = rand(-s, s) * 0.6, sy = rand(-s, s) * 0.6;
    this.fy = damp(this.fy, p.gy, 4, dt); this.camera.position.set(this.focus.x + sx, this.fy + 14.5 * this.zoom + sy, this.focus.z + 14 * this.zoom); this.camera.lookAt(this.focus.x + sx, this.fy + 1.1 + sy, this.focus.z - 0.6);
    // 도시: 시작할 때 하늘 쪽 63빌딩·자유의 여신상을 잠깐 올려다본다
    if (this.introT > 0) { this.introT -= dt; const k = Math.min(1, this.introT / 1.2), e = k * k * (3 - 2 * k); this.camera.position.lerp(T1.set(0, 4, 2), e); this.camera.lookAt(T2.set(this.focus.x, 1.1, this.focus.z - 0.6).lerp(T3.set(0, 20, -50), e)); }
  }
  dispose() {
    this.net?.dispose(); this.input.dispose(); this.hud.dispose();
    this.player.model.dispose(); for (const q of this.pets) q.dispose(); for (const m of this.monsters) m.remove();
    // 공유 지오메트리도 GPU 버퍼만 풀리고, 다시 쓰일 때 자동으로 올라간다
    this.scene.traverse(o => { const m = o as THREE.InstancedMesh; m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); });
    this.map.sun.shadow.map?.dispose(); this.scene.clear();
  }
}
