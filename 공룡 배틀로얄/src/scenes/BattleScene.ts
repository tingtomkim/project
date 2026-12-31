import type { Up } from '../game/Regions';
import * as THREE from 'three';
import { bgm, eatSound, sfx } from '../audio/AudioManager';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import { SKINS, skinTier } from '../characters/Skins';
import { Input } from '../core/input';
import { sharedMat } from '../core/geo';
import { TAU, angDiff, clamp, damp, pick, rand } from '../core/util';
import { speciesById } from '../characters/DinosaurData';
import { nameTag } from '../net/nametag';
import { EffectSystem } from '../effects/EffectSystem';
import { bodyR, growth, type Difficulty, type MapId } from '../game/GameConfig';
import type { Dino, Ev, Food } from '../game/GameState';
import { World } from '../game/World';
import { FOODS } from '../items/FoodData';
import { foodGeo } from '../items/FoodModel';
import { edible } from '../items/FoodSystem';
import { HazardView } from '../maps/HazardView';
import { MapView } from '../maps/MapView';
import { GameHUD } from '../ui/GameHUD';
import { SkillView } from '../skills/SkillView';
import { has } from '../skills/SkillSystem';
import { ITEMS } from '../items/PowerItems';
import { TINTS } from '../meta/RewardSystem';
import { UNLOCK } from '../game/Balance';
import type { BossDef } from '../boss/BossData';

const STEP = 1 / 60, STAR = [0xffd23a, 0xfff2a8, 0xff9f4a], O = new THREE.Object3D(), C = new THREE.Color(), W1 = new THREE.Color(0xffffff), V = new THREE.Vector3();
let glowTex: THREE.Texture | null = null;
function glow() {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(0.7, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c); }
  return glowTex;
}
/** 공룡 한 마리의 화면 표현 */
class DinoView {
  alpha = 1; model: DinosaurModel; anim = newAnim(); size: number; pop = 0; deadT = 0; grow = 0;
  private aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  constructor(public d: Dino, private s: BattleScene) { this.model = new DinosaurModel(d.sp); if (s.opt.boss && d !== s.world.player) this.model.aura = d.sp.colors[2]; this.size = growth(d.level); if (d === s.world.player) this.model.setTint(TINTS[s.opt.tint ?? 'none']?.color ?? 0xffffff); s.scene.add(this.model.root, this.aura); }
  get height() { return this.model.rig.height * this.model.sp.scale * this.size; }
  update(dt: number) {
    this.model.setSkin(skinTier(this.d.level));
    const d = this.d, a = this.anim, r = this.model.root, won = this.s.world.winner === d;
    if (!d.alive) { // 튕겨 나가 빙글빙글 돌며 쓰러진 뒤 사라진다
      this.deadT += dt; if (this.deadT > 1.8) { r.visible = this.aura.visible = false; return; }
      d.x += d.kx * dt; d.z += d.kz * dt; d.kx *= Math.exp(-3 * dt); d.kz *= Math.exp(-3 * dt);
    }
    this.pop = Math.max(0, this.pop - dt * 2.2); this.grow = Math.max(0, this.grow - dt * 2.5); this.size = damp(this.size, growth(d.level), 5, dt);
    a.move = d.alive && !won ? d.moving : 0; a.run = d.running; a.dash = d.dashT > 0; a.air = d.y > 0; a.eat = Math.max(0, a.eat - dt * 3); a.hit = Math.max(0, a.hit - dt * 4); a.roar = Math.max(0, a.roar - dt * 1.3); a.stun = d.stunT > 0; if (has(d, 'curl')) a.hit = 0.6; a.slip = d.slipT > 0; a.tired = d.tired; a.down = this.deadT; a.victory = won;
    this.model.animate(dt, a);
    const y = this.s.world.map.height(d.x, d.z) + d.y, vanish = this.deadT > 1.2 ? Math.max(0, 1 - (this.deadT - 1.2) / 0.5) : 1;
    r.position.set(d.x, y, d.z); r.rotation.y = d.yaw; r.scale.setScalar(this.model.sp.scale * this.size * (1 + Math.sin(this.grow * Math.PI) * 0.16) * vanish);
    // 위험지역 붉은 깜빡임 / 레벨업 반짝임
    const T = this.s.time; if (d.alive && d.outside) this.model.setFlash(0xff2010, 0.35 + Math.sin(T * 12) * 0.25); else if (has(d, 'guard')) this.model.setFlash(0x8fe8ff, 0.4 + Math.sin(T * 18) * 0.2); else this.model.setFlash(0xfff0a0, this.grow * 0.5);
    const p = this.s.world.player, away = d !== p && p.alive && this.s.world.skills.hidden(d, p), sneaky = has(d, 'stealth') || has(d, 'burrow') || (has(d, 'bush') && d.moving < 0.25); this.alpha = damp(this.alpha, !d.alive ? 1 : away ? 0.06 : sneaky ? 0.4 : 1, 10, dt); this.model.setAlpha(this.alpha); if (has(d, 'burrow')) { r.position.y -= this.height * 0.55; if (Math.random() < dt * 30) this.s.fx.puff(d.x, 0.2, d.z, 0xb08a5a, 1, 0.4, 1); }
    r.visible = d.safeT <= 0 || !d.alive || Math.sin(T * 25) > -0.3;
    // 레벨 오라: 5·10·15·20
    if (d.stage >= 5 && d.alive && Math.random() < dt * 9 && this.s.near(d, 30)) this.s.fx.burst(d.x, y + this.height * rand(0.3, 1), d.z, [0xffe98a, 0xffffff, 0xffb81a], 1, 'star', 1.6, 0.2);
    const L = d.level, tier = away || sneaky ? 0 : L >= 20 ? 4 : L >= 15 ? 3 : L >= 10 ? 2 : L >= 5 ? 1 : 0, m = this.aura.material as THREE.SpriteMaterial;
    this.aura.visible = d.alive && tier > 0;
    if (tier && d.alive) {
      m.color.setHex([0, 0x9fe8ff, 0x7fb8ff, 0xc78fff, 0xffc93a][tier]); m.opacity = [0, 0.28, 0.4, 0.55, 0.7][tier] + Math.sin(T * 4 + d.id) * 0.06;
      const h = this.height; this.aura.position.set(d.x, y + h * 0.42, d.z); this.aura.scale.setScalar(h * (1.3 + tier * 0.1));
      if (tier >= 2 && Math.random() < dt * tier * 2.2 && this.s.near(d, 30)) this.s.fx.puff(d.x, y + rand(0.2, h * 0.7), d.z, tier === 4 ? 0xffd23a : tier === 3 ? 0xd9a8ff : 0xbfe6ff, 1, 0.16 * this.size, 1.6);
    }
    if ((d.running || d.dashT > 0) && d.alive && Math.random() < dt * 14 && this.s.near(d, 30)) this.s.fx.puff(d.x, 0.15 + y, d.z, 0xe8dcb0, 1, 0.3 * this.size, 0.8);
  }
  dispose() { this.model.dispose(); this.aura.material.dispose(); this.aura.removeFromParent(); }
}

/** 경기 장면: 규칙(World)을 돌리고 3D 로 보여 준다 */
export class BattleScene {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(42, 1, 1, 260); world: World; fx: EffectSystem; hud: GameHUD; input: Input;
  time = 0; paused = false; ready = 3.6; focus: Dino; ended = false;
  private sv: SkillView; private views: DinoView[]; private map: MapView; private hz: HazardView; private foods = new Map<string, THREE.InstancedMesh>(); private discs: THREE.InstancedMesh; private rims: THREE.InstancedMesh; private ring: THREE.Mesh;
  private ghosts: { m: THREE.Mesh; d: Dino; t: number; x: number; y: number; z: number }[] = []; private acc = 0; private zoom = 1; private cx = 0; private cz = 0; private lastCount = 4; private endT = 0; private bolts: { m: THREE.Mesh; t: number }[] = []; private warnT = 0;
  private w = 1; private h = 1; private ctx: CanvasRenderingContext2D; private portrait = false;

  constructor(private ov: HTMLCanvasElement, ui: HTMLElement, public opt: { map: MapId; dino: string; diff: Difficulty; star?: number; level?: number; tint?: string; boss?: BossDef; song?: string; up?: Up; skill?: string }, private cb: { over(w: World): void; pause(): void }) {
    const w = this.world = new World(opt.map, opt.dino, opt.diff, { star: opt.star, level: opt.level, boss: opt.boss, up: opt.up, skill: opt.skill }); this.focus = w.player; this.ctx = ov.getContext('2d')!;
    this.fx = new EffectSystem(this.scene); this.map = new MapView(this.scene, w.map); this.hz = new HazardView(this.scene, w, this.fx);
    this.sv = new SkillView(this.scene, w, this.fx, q => this.view(q.owner).model.root.scale.x);
    this.views = w.dinos.map(d => new DinoView(d, this));
    for (const f of FOODS) { const m = new THREE.InstancedMesh(foodGeo(f.id), sharedMat, 90); m.frustumCulled = false; m.castShadow = true; m.count = 0; this.scene.add(m); this.foods.set(f.id, m); }
    const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2); this.discs = new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ map: glow(), transparent: true, depthWrite: false }), 260); this.discs.frustumCulled = false; this.scene.add(this.discs);
    const rm = new THREE.RingGeometry(0.74, 1, 36); rm.rotateX(-Math.PI / 2); this.rims = new THREE.InstancedMesh(rm, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, fog: false }), 260); this.rims.frustumCulled = false; this.rims.renderOrder = 3; this.scene.add(this.rims);
    const rg = new THREE.RingGeometry(0.86, 1, 40); rg.rotateX(-Math.PI / 2); this.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.85, depthWrite: false })); this.scene.add(this.ring);
    this.input = new Input(c => { if ((c === 'Escape' || c === 'KeyP') && !this.ended) this.cb.pause(); });
    this.hud = new GameHUD(ui, this, this.input, () => this.cb.pause());
    this.cx = w.player.x; this.cz = w.player.z; bgm(opt.boss ? 'final' : opt.song ?? opt.map); if (opt.boss) this.ready = 5.2;
  }
  get look() { return this.map.look; }
  view(d: Dino) { return this.views[d.id]; }
  near(d: { x: number; z: number }, r: number) { return Math.abs(d.x - this.cx) < r && Math.abs(d.z - this.cz) < r; }
  resize(w: number, h: number, pr: number) { this.w = w; this.h = h; this.portrait = h > w; this.ov.width = w * pr; this.ov.height = h * pr; this.ctx.setTransform(pr, 0, 0, pr, 0, 0); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  update(dt: number) {
    if (this.paused) return;
    this.time += dt; const w = this.world, p = w.player;
    if (this.ready > 0) { // 3, 2, 1, 시작!
      this.ready -= dt; const n = Math.ceil(this.ready - 0.6);
      if (n !== this.lastCount) { this.lastCount = n; if (n > 0) { this.hud.banner(String(n), 'count', 900); sfx('tick'); } else { this.hud.banner('START!', 'go', 1100); sfx('go'); sfx('roar'); } }
    } else if (!w.over) {
      const m = this.input.move(); p.inX = m.x; p.inZ = m.y; p.run = this.input.run();
      if (this.input.take('Space')) { if (p.level < UNLOCK.skill1) this.hud.toast(`순간 가속은 LV.${UNLOCK.skill1}부터!`); else p.wantDash = true; }
      if (this.input.take('KeyQ')) { if (p.level < UNLOCK.skill2) this.hud.toast(`고유 스킬은 LV.${UNLOCK.skill2}부터!`); else p.wantSkill = true; }
      if (this.input.take('KeyF')) p.wantItem = true;
      if (p.grabCd <= 0) p.wantGrab = true; // 주변 먹이는 자동으로 줍는다
      this.acc = Math.min(this.acc + dt, STEP * 4);
      while (this.acc >= STEP) { this.acc -= STEP; w.step(STEP); }
      if (!p.alive) { p.wantDash = p.wantGrab = false; }
    }
    for (const e of w.drain()) this.handle(e);
    for (const v of this.views) v.update(dt);
    this.updatePals(dt);
    this.updateFoods(dt); this.hz.update(dt); this.sv.update(dt); this.updateBolts(dt); this.fx.update(dt);
    if (w.over) this.celebrate(dt);
    this.updateCamera(dt); this.map.update(dt, w.zone, this.cx, this.cz, this.zoom);
    if (this.ready <= 0 && this.edge < 2.2) { if ((this.warnT -= dt) <= 0) { this.warnT = 0.9; sfx('warn'); } } else this.warnT = 0;
    this.ring.visible = p.alive; if (p.alive) { const s = bodyR(p.level) * 1.25 + Math.sin(this.time * 4) * 0.06; this.ring.position.set(p.x, w.map.height(p.x, p.z) + 0.12, p.z); this.ring.scale.set(s, 1, s); }
    this.hud.update(dt); this.overlay();
  }
  private handle(e: Ev) {
    const w = this.world, p = w.player, fx = this.fx;
    switch (e.t) {
      case 'eat': {
        const { d, f } = e, v = this.view(d); v.anim.eat = 1; v.pop = 1; v.grow = 1; if (!this.near(d, 34)) return;
        const tier = skinTier(d.level), changed = tier > skinTier(d.level - e.gain); if (changed) { const c = new THREE.Color(SKINS[tier].css).getHex(); fx.burst(d.x, 1.5, d.z, [c, 0xffffff], 40, 'star', 11, 0.4); fx.ring(d.x, d.z, 7, c, 0.8); if (tier >= 5) { fx.ring(d.x, d.z, 11, 0xffffff, 1.1); fx.burst(d.x, 3, d.z, [0xffd23a, 0xfff2a8, 0xffffff], 60, 'star', 15, 0.5); fx.impact(d.x, 2.5, d.z, 0xfff2a8, 12); } }
        const y = w.map.height(d.x, d.z), gold = e.gain > 1, mine = d === p, n = (mine ? 10 : 4) + Math.min(d.combo, 8) * (mine ? 2 : 0);
        const m = new THREE.Mesh(foodGeo(f.kind.id), sharedMat); this.scene.add(m); this.ghosts.push({ m, d, t: 0, x: f.x, y: w.map.height(f.x, f.z) + 0.3, z: f.z });
        fx.burst(d.x, y + v.height * 0.6, d.z, gold ? [0xffd23a, 0xffffff] : STAR, gold ? n * 2 : n, 'star', 5 + v.size * 2, 0.22 + v.size * 0.08);
        if (mine) {
          fx.text(d.x, y + v.height + 0.5, d.z, gold ? 'LEVEL UP! +2' : 'LEVEL UP!', '#ffe14a', 28, true); fx.ring(d.x, d.z, bodyR(d.level) * 2.4, 0xffe14a); eatSound(d.combo); if (gold) sfx('rare');
          if (d.combo >= 2) this.hud.combo(d.combo);
          if (changed) { sfx('level'); sfx('roar'); v.anim.roar = 1; fx.shake(0.4); this.hud.banner(`${SKINS[tier].name} 공룡으로 진화!`, 'event', 2400); const up = ['', '타고난 능력이 깨어났어요!', '능력이 최대로 자랐어요!', '스킬 1번 순간 가속 사용 가능!', '스킬 2번 고유 스킬 사용 가능!', '궁극 생존 능력이 깨어났어요!'][tier]; setTimeout(() => { if (!this.gone) this.hud.toast(up); }, 900); }
          else if ([5, 15].some(q => d.level >= q && d.level - e.gain < q)) { sfx('level'); this.hud.toast('오라가 강해졌어요!'); v.anim.roar = 1; }
        } else if (this.near(d, 16)) eatSound(0, 0.25);
        break;
      }
      case 'bump': if (this.near(e.a, 26)) { this.view(e.a).anim.hit = this.view(e.b).anim.hit = 1; const x = (e.a.x + e.b.x) / 2, z = (e.a.z + e.b.z) / 2; fx.impact(x, 1.4, z, 0xffffff, 3); fx.burst(x, 1.2, z, [0xffffff, 0xffe9a0], 8, 'chip', 5); sfx('bump'); if (e.a === p || e.b === p) { fx.shake(0.3); fx.text(x, 3, z, '레벨이 같아요!', '#ffffff', 22); } } break;
      case 'kill': {
        const { a, b } = e, vb = this.view(b); vb.anim.hit = 1; this.hud.feed(a, b);
        if (this.near(b, 34)) {
          const y = w.map.height(b.x, b.z) + 1.4; fx.impact(b.x, y, b.z, 0xffe14a, 4 + vb.size); fx.burst(b.x, y, b.z, STAR, 22, 'star', 9, 0.35); fx.burst(b.x, y, b.z, [b.sp.colors[0], b.sp.colors[1]], 10, 'chip', 7, 0.3); fx.ring(b.x, b.z, 5, 0xffffff); sfx('kill'); if (this.near(b, 18)) fx.shake(a === p || b === p ? 0.7 : 0.35);
        }
        if (a) { this.view(a).anim.roar = 1; }
        if (a === p) { this.hud.kill(p.streak); fx.burst(p.x, 2, p.z, [0xff5a5a, 0xffd23a, 0xffffff], 8 + p.streak * 6, 'star', 10, 0.35); if (p.streak > 1) sfx('streak'); sfx('roar'); }
        if (b === p) { sfx('down'); this.focus = a ?? w.ranking()[0]; this.hud.dead(); if (!w.over) { this.endT = 0; setTimeout(() => { if (!this.gone) this.cb.over(w); }, 1900); } }
        if (b === this.focus && b !== p) this.focus = a ?? w.ranking()[0];
        break;
      }
      case 'dash': if (this.near(e.d, 22)) { sfx('dash'); fx.puff(e.d.x, 0.4, e.d.z, 0xffffff, 6, 0.4); } break;
      case 'skill': if (this.near(e.d, 26)) { const v = this.view(e.d); v.anim.roar = 1; sfx(e.d === p ? 'rare' : 'pop'); fx.ring(e.d.x, e.d.z, 5, e.d.sp.colors[2], 0.6); fx.burst(e.d.x, 1.2, e.d.z, [e.d.sp.colors[2], 0xffffff], 14, 'star', 6, 0.24); fx.text(e.d.x, w.map.height(e.d.x, e.d.z) + v.height + 0.8, e.d.z, e.name + '!', e.d === p ? '#ffe14a' : '#ffffff', 22); } break;
      case 'guard': if (this.near(e.d, 28)) { sfx('bump'); fx.impact((e.d.x + e.by.x) / 2, 1.6, (e.d.z + e.by.z) / 2, 0x8fe8ff, 5); fx.ring(e.d.x, e.d.z, 4, 0x8fe8ff); fx.text(e.d.x, 3.4, e.d.z, '막았다!', '#8fe8ff', 26, true); this.view(e.by).anim.hit = 1; if (e.d === p || e.by === p) fx.shake(0.5); } break;
      case 'blink': if (this.near(e, 26)) { fx.puff(e.x, 1, e.z, 0xcfeeff, 14, 0.5, 2); sfx('dash'); } break;
      case 'gust': if (this.near(e, 28)) { sfx('dash'); fx.ring(e.x, e.z, e.r, 0xffffff, 0.5); fx.ring(e.x, e.z, e.r * 0.6, 0xd9f4ff, 0.4); } break;
      case 'item': if (e.d === p || (e.use && this.near(e.d, 20))) { sfx(e.use ? 'event' : 'pop'); fx.text(e.d.x, 3.2, e.d.z, `${ITEMS[e.id].icon} ${ITEMS[e.id].name}`, '#ffffff', 21); if (e.use) fx.ring(e.d.x, e.d.z, 4, ITEMS[e.id].color); } break;
      case 'bossAim': fx.warnLine(e.x, e.z, e.dir, e.len, 4, e.dur); sfx('warn'); break;
      case 'launch': if (this.near(e.d, 26)) { sfx('jump'); fx.ring(e.d.x, e.d.z, 3, e.kind === 'pad' ? 0x35d6ff : 0xc78fff); fx.burst(e.d.x, 0.5, e.d.z, [0xffffff, 0x35d6ff], 10, 'star', 6); } break;
      case 'slip': if (this.near(e.d, 22)) { sfx('slip'); fx.burst(e.d.x, 0.4, e.d.z, [0xffe14a], 8); if (e.d === p) fx.text(p.x, 3, p.z, '미끌미끌!', '#ffe14a', 26); } break;
      case 'log': if (this.near(e.d, 22)) { sfx('bump'); this.view(e.d).anim.hit = 1; fx.impact(e.d.x, 1.2, e.d.z, 0xffffff, 2.5); if (e.d === p) fx.shake(0.4); } break;
      case 'boom': if (this.near(e, 34)) { sfx('boom'); fx.ring(e.x, e.z, e.r, 0xffa02a, 0.6); fx.ring(e.x, e.z, e.r * 0.7, 0xffffff); fx.burst(e.x, 1, e.z, [0xff7a1a, 0xffc35a, 0x5fae3a], 30, 'chip', 12, 0.4); fx.impact(e.x, 1.5, e.z, 0xffd23a, 8); if (this.near(e, 14)) fx.shake(0.8); } break;
      case 'boltWarn': fx.warnCircle(e.x, e.z, e.r, e.dur); break;
      case 'bolt': if (this.near(e, 34)) { sfx('bolt'); const m = new THREE.Mesh(boltGeo(), new THREE.MeshBasicMaterial({ color: 0xfff6a8, transparent: true })); m.position.set(e.x, w.map.height(e.x, e.z), e.z); m.rotation.y = rand(0, TAU); this.scene.add(m); this.bolts.push({ m, t: 0.35 }); fx.ring(e.x, e.z, e.r, 0xfff6a8); fx.burst(e.x, 0.5, e.z, [0xfff6a8, 0xffffff], 14, 'chip', 9, 0.2); if (this.near(e, 14)) fx.shake(0.5); } break;
      case 'box': if (this.near(e, 26)) { sfx('pop'); fx.burst(e.x, 1, e.z, [0xff5a5a, 0xc98a45, 0xffd23a], 18, 'chip', 8, 0.3); } break;
      case 'event': this.hud.banner(e.name, 'event', 2600); sfx('event'); break;
      case 'heart': if (e.d === p) { sfx('down'); fx.shake(0.6); this.view(p).anim.hit = 1; fx.burst(p.x, 2, p.z, [0xff5a7a, 0xffffff], 20, 'star', 8, 0.3); this.hud.banner(`괜찮아! 하트 ${p.hearts}개 남았어`, 'shrink', 2000); } break;
      case 'shrink': this.hud.banner('빨간 선이 좁혀 와요!', 'shrink', 2200); sfx('warn'); break;
      case 'final': if (!w.over) { this.hud.banner('FINAL BATTLE', 'final', 3200); this.hud.final(); sfx('final'); bgm('final'); } break;
      case 'win': this.focus = e.d; this.endT = 0; this.hud.banner(e.d === p ? 'SURVIVOR WINNER!' : `${e.d.sp.name} 우승!`, 'win', 4000); sfx('win'); sfx('roar'); bgm('menu'); break;
    }
  }
  /** 내 공룡에서 빨간 선까지 남은 거리 */
  get edge() { const w = this.world, p = w.player; return !p.alive || w.over ? 1e9 : w.zone.r - Math.hypot(p.x, p.z); }
  private gone = false; private fw = 0;
  /** 우승 세리머니: 폭죽과 별 */
  private celebrate(dt: number) {
    const d = this.world.winner!; d.yaw = damp(d.yaw, Math.round(d.yaw / TAU) * TAU, 4, dt); d.moving = 0; d.y = damp(d.y, 0, 8, dt); d.outside = false;
    if ((this.fw -= dt) <= 0) { this.fw = 0.22; const x = d.x + rand(-9, 9), z = d.z + rand(-8, 5); this.fx.burst(x, rand(4, 8), z, [pick([0xff5a7a, 0x35d6ff, 0xffd23a, 0x8aff6a, 0xc78fff]), 0xffffff], 18, 'star', 8, 0.32); sfx('pop'); }
    this.endT += dt; if (this.endT > 4 && !this.ended) { this.ended = true; this.cb.over(this.world); }
  }
  private updateBolts(dt: number) { for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.t -= dt; (b.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.t / 0.35); if (b.t <= 0) { b.m.removeFromParent(); (b.m.material as THREE.Material).dispose(); this.bolts.splice(i, 1); } } }
  private foodPos(f: Food, out: THREE.Vector3) {
    const u = f.fly ? Math.min(1, f.flyT / f.fly) : 1, gy = this.world.map.height(f.x, f.z); if (f.fall) return out.set(f.x, gy + (1 - u * u) * 16, f.z);
    const hop = u < 0.65 ? Math.sin(u / 0.65 * Math.PI) * 2.6 : Math.sin((u - 0.65) / 0.35 * Math.PI) * 0.7;
    return out.set(f.fx + (f.x - f.fx) * u, gy + (f.fly ? hop : 0), f.fz + (f.z - f.fz) * u);
  }
  private updateFoods(dt: number) {
    const w = this.world, p = w.player, T = this.time; let n = 0, r = 0; for (const m of this.foods.values()) m.count = 0;
    for (const f of w.food.list) {
      const m = this.foods.get(f.kind.id)!; if (m.count >= 90) continue;
      this.foodPos(f, V); const mine = !p.alive || edible(f, p), gold = f.kind.diet === 'gold', k = f.kind.size * (mine ? 1.25 : 0.85);
      O.position.set(V.x, V.y + 0.12 + (mine ? Math.abs(Math.sin(T * 2.5 + f.x)) * 0.25 : 0), V.z); O.rotation.set(0, mine ? T * (gold ? 2.5 : 1) + f.x : f.x, 0); O.scale.setScalar(k); O.updateMatrix(); m.setMatrixAt(m.count++, O.matrix);
      if (r < 260) { // 초식 = 초록, 육식 = 빨강 반짝이 테두리 (내가 먹을 수 있는 쪽은 더 크고 밝게)
        const herb = f.kind.diet === 'herb', tw = 0.5 + 0.5 * Math.sin(T * 6 + f.x * 3 + f.z), s = (gold ? 1.7 : mine ? 1.35 : 1.05) * f.kind.size * (1 + tw * 0.12), gy = w.map.height(f.x, f.z) + 0.13;
        O.position.set(V.x, f.fly ? V.y + 0.13 : gy, V.z); O.rotation.set(0, 0, 0); O.scale.set(s, 1, s); O.updateMatrix(); this.rims.setMatrixAt(r, O.matrix);
        C.setHex(gold ? 0xffd23a : herb ? 0x18e040 : 0xff1630).lerp(W1, tw * (mine ? 0.55 : 0.25)); if (!mine) C.multiplyScalar(0.8); this.rims.setColorAt(r++, C); // 반짝: 흰빛이 들어왔다 빠진다
        if (mine && !gold && Math.random() < dt * 0.5 && this.project(f.x, 0.5, f.z).on) this.fx.burst(f.x, gy + 0.6, f.z, herb ? [0x6bff7a, 0xd8ffd0] : [0xff4a5a, 0xffd0d0], 1, 'star', 1.5, 0.12);
      }
      if (mine && n < 260) { const s = (gold ? 4 : 2.6) + Math.sin(T * 4 + f.z) * 0.3; O.position.set(f.x, w.map.height(f.x, f.z) + 0.1, f.z); O.rotation.set(0, 0, 0); O.scale.set(s, 1, s); O.updateMatrix(); this.discs.setMatrixAt(n, O.matrix); this.discs.setColorAt(n, C.setHex(gold ? 0xffc21a : f.kind.diet === 'herb' ? 0x9dff9a : 0xff8a8a)); n++; if (f.drop && Math.random() < dt * 1.2) this.fx.burst(f.x, 0.8, f.z, STAR, 1, 'star', 2, 0.16); }
    }
    for (const m of this.foods.values()) m.instanceMatrix.needsUpdate = true;
    this.rims.count = r; this.rims.instanceMatrix.needsUpdate = true; if (this.rims.instanceColor) this.rims.instanceColor.needsUpdate = true;
    this.discs.count = n; this.discs.instanceMatrix.needsUpdate = true; if (this.discs.instanceColor) this.discs.instanceColor.needsUpdate = true;
    // 입으로 날아가는 먹이
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i], v = this.view(g.d), s = v.size * v.model.sp.scale; g.t += dt / 0.24; const u = Math.min(1, g.t), y = w.map.height(g.d.x, g.d.z) + g.d.y + s * 1.3;
      g.m.position.set(g.x + (g.d.x + Math.sin(g.d.yaw) * s * 1.2 - g.x) * u, g.y + (y - g.y) * u + Math.sin(u * Math.PI) * 0.8, g.z + (g.d.z + Math.cos(g.d.yaw) * s * 1.2 - g.z) * u); g.m.scale.setScalar(1.25 * (1 - u * 0.75)); g.m.rotation.y += dt * 14;
      if (u >= 1) { g.m.removeFromParent(); this.ghosts.splice(i, 1); }
    }
  }
  private updateCamera(dt: number) {
    const w = this.world, f = this.focus, v = this.view(f), win = w.over;
    const z = (this.portrait ? 1.5 : 1.25) * (win ? 0.75 : 1) * (1 + (v.size - 0.7) * 0.3); this.zoom = damp(this.zoom, z, 2, dt);
    const lx = f.alive && !win ? f.vx * 0.25 : 0, lz = f.alive && !win ? f.vz * 0.25 : 0; this.cx = damp(this.cx, f.x + lx, 6, dt); this.cz = damp(this.cz, f.z + lz, 6, dt);
    const q = this.fx.shakeV, sx = rand(-1, 1) * q * 0.6, sy = rand(-1, 1) * q * 0.6;
    this.camera.position.set(this.cx + sx, 17.5 * this.zoom + sy, this.cz + 14.5 * this.zoom); this.camera.lookAt(this.cx + sx, win ? v.height * 0.4 : 0.6, this.cz - 0.8);
  }
  /** 월드 좌표 → 화면 좌표 */
  project(x: number, y: number, z: number) { V.set(x, y, z).project(this.camera); return { x: (V.x + 1) / 2 * this.w, y: (1 - V.y) / 2 * this.h, on: V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05 }; }
  private text(s: string, x: number, y: number, size: number, color: string, stroke = '#10262b') { const c = this.ctx; c.font = `${size}px Jua, sans-serif`; c.lineWidth = Math.max(3, size * 0.2); c.strokeStyle = stroke; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y); }
  /** 머리 위 레벨, 떠오르는 글자, 화면 밖 화살표 */
  private overlay() {
    const c = this.ctx, w = this.world, p = w.player; c.clearRect(0, 0, this.w, this.h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const k = this.w < 700 ? 0.82 : 1, dist = (d: Dino) => Math.hypot(d.x - p.x, d.z - p.z), sense = w.alive.some(d => w.sees(p, d)), threats = w.alive.filter(d => d.level > p.level && (sense || (dist(d) < 32 && !w.skills.hidden(d, p)))).sort((a, b) => dist(a) - dist(b)).slice(0, sense ? 8 : 3); // 가까운 강적 셋만 화살표로 (위험 감지 중에는 모두)
    for (const v of [...this.views].sort((a, b) => a.d.z - b.d.z)) {
      const d = v.d; if (!d.alive || (d !== p && p.alive && w.skills.hidden(d, p))) continue; const q = this.project(d.x, w.map.height(d.x, d.z) + d.y + v.height + 0.35, d.z);
      if (!q.on) { if (p.alive && this.ready <= 0 && threats.includes(d)) this.arrow(d.x, d.z, '#ff3b4e', `LV.${d.level}`); continue; }
      const me = d === p, col = me ? '#ffe14a' : !p.alive || d.level === p.level ? '#ffffff' : d.level > p.level ? '#ff6b6b' : '#8dff7a', size = (18 + Math.min(d.level, 25) * 0.5 + (me ? 4 : 0)) * k * (1 + Math.sin(v.pop * Math.PI) * 0.7), y = Math.max(30, q.y);
      this.text(`LV.${d.level}`, q.x, y, size, col); if (me || this.w >= 700) this.text(d.big > 1 ? d.sp.name : `${SKINS[v.model.tier].name} ${d.sp.name}`, q.x, y - size * 0.5 - 9 * k, 13 * k, SKINS[v.model.tier].css || '#fff8e6');
    }
    if (p.alive && this.ready <= 0 && !w.over) { // 가까운 먹이가 화면에 없으면 방향 안내
      let best: Food | null = null, bl = 1e9, seen = false;
      for (const f of w.food.list) if (edible(f, p) && w.zone.inside(f.x, f.z)) { const l = Math.hypot(f.x - p.x, f.z - p.z); if (l < bl) { bl = l; best = f; } if (l < 24 && this.project(f.x, 0.5, f.z).on) seen = true; }
      if (best && !seen) this.arrow(best.x, best.z, '#ffe14a', '먹이', 0.7);
      if (p.outside) this.arrow(0, 0, '#35d6ff', '안쪽으로!', 0.7);
    }
    for (const t of this.fx.texts) { const q = this.project(t.x, t.y, t.z); c.globalAlpha = clamp((0.95 - t.t) * 3, 0, 1); this.text(t.s, q.x, q.y - t.t * 50 - 26, t.size * k * (1 + Math.max(0, 0.25 - t.t) * 2), t.color); c.globalAlpha = 1; }
  }
  private arrow(x: number, z: number, color: string, label: string, far = 1) {
    const c = this.ctx, p = this.focus, a = Math.atan2(z - p.z, x - p.x), cx = this.w / 2, cy = this.h / 2, r = Math.min(this.w, this.h) * 0.36 * far, px = cx + Math.cos(a) * r * (this.portrait ? 0.95 : 1.25), py = cy + Math.sin(a) * r * 0.9;
    c.save(); c.translate(px, py); c.rotate(a); c.beginPath(); c.moveTo(15, 0); c.lineTo(-9, -11); c.lineTo(-4, 0); c.lineTo(-9, 11); c.closePath(); c.lineWidth = 5; c.strokeStyle = '#10262b'; c.stroke(); c.fillStyle = color; c.fill(); c.restore();
    this.text(label, px - Math.cos(a) * 26, py - Math.sin(a) * 22, 14, color);
  }
  // ── 친구와 함께하기: 친구 공룡 (각자 자기 섬에서 싸우고, 여기서는 이름표를 단 모습만 보인다) ──
  private pals = new Map<string, { m: DinosaurModel; a: ReturnType<typeof newAnim>; x: number; z: number; yaw: number; size: number; to: any; tag: THREE.Sprite }>();
  setFriend(id: string, st: any | null, label = '') {
    let f = this.pals.get(id);
    if (!st || st.al === 0) { if (f) { f.m.dispose(); f.tag.removeFromParent(); this.pals.delete(id); } return; }
    if (!f || f.m.sp.id !== st.sp) {
      if (f) { f.m.dispose(); f.tag.removeFromParent(); }
      const m = new DinosaurModel(speciesById(String(st.sp))), tag = nameTag(label); this.scene.add(m.root, tag);
      f = { m, a: newAnim(), x: st.x, z: st.z, yaw: st.y, size: growth(st.l || 1), to: st, tag }; this.pals.set(id, f);
    }
    f.to = st;
  }
  private updatePals(dt: number) {
    for (const f of this.pals.values()) {
      const t = f.to, k = Math.min(1, dt * 8); f.x += (t.x - f.x) * k; f.z += (t.z - f.z) * k; f.yaw += angDiff(f.yaw, t.y) * k; f.size = damp(f.size, growth(t.l || 1), 5, dt);
      f.m.setSkin(skinTier(t.l || 1)); f.a.move = t.m || 0; f.a.run = (t.m || 0) > 0.8; f.m.animate(dt, f.a);
      const y = this.world.map.height(f.x, f.z), s = f.m.sp.scale * f.size; f.m.root.position.set(f.x, y, f.z); f.m.root.rotation.y = f.yaw; f.m.root.scale.setScalar(s);
      f.tag.position.set(f.x, y + f.m.rig.height * s + 1.4, f.z);
    }
  }
  dispose() {
    for (const id of [...this.pals.keys()]) this.setFriend(id, null);
    this.gone = true; this.input.dispose(); this.hud.dispose(); this.map.dispose(); this.hz.dispose(); this.sv.dispose(); for (const v of this.views) v.dispose(); for (const m of this.foods.values()) m.dispose(); this.discs.dispose(); this.rims.dispose(); this.ctx.clearRect(0, 0, this.w, this.h);
  }
}
let bg: THREE.BufferGeometry | null = null;
function boltGeo() {
  if (!bg) { const s = new THREE.Shape(); ([[0, 0], [1.1, 5], [0.3, 5], [1.5, 11], [0.4, 10.6], [1.4, 18], [-0.6, 18], [-0.6, 9.6], [0, 9.8], [-0.9, 4.2], [-0.1, 4.3]] as const).forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); bg = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false }); }
  return bg;
}
