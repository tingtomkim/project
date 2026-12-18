import * as THREE from 'three';
import { SceneManager } from './SceneManager.js';
import { CameraController } from './CameraController.js';
import { InputManager } from './InputManager.js';
import { assets } from './AssetManager.js';
import { save, persist, newRun, holdSave, releaseSave } from './SaveManager.js';
import { openTogether } from '../net/together.ts';
import { nameTag } from '../net/nametag.ts';
import { CavemanModel } from '../player/CavemanModel.js';
import { playMusic, suspendAudio, unlockAudio, audio, applyVolume } from './AudioManager.js';
import { ParticleManager } from '../effects/ParticleManager.js';
import { HitEffect } from '../effects/HitEffect.js';
import { WorldManager } from '../world/WorldManager.js';
import { STAGES, stageOf } from '../world/stages.js';
import { FamilyCave } from '../world/FamilyCave.js';
import { ItemManager } from '../items/ItemManager.js';
import { FoodDropSystem } from '../items/FoodDropSystem.js';
import { WeaponManager } from '../weapons/WeaponManager.js';
import { DinosaurManager } from '../dinosaurs/DinosaurManager.js';
import { DinosaurMount } from '../dinosaurs/DinosaurMount.js';
import { clearHazards } from '../dinosaurs/DinosaurCombat.js';
import { Player } from '../player/Player.js';
import { HUD } from '../ui/HUD.js';
import { GameMenu } from '../ui/GameMenu.js';
import { sfx } from '../audio/SoundManager.js';

/** 아주 작은 이벤트 버스 */
class Events { constructor() { this.m = new Map(); } on(k, f) { (this.m.get(k) ?? this.m.set(k, []).get(k)).push(f); } emit(k, ...a) { for (const f of this.m.get(k) ?? []) f(...a); } }

const STEP = 1 / 60;
/**
 * 게임 전체: 고정 시간 간격(60Hz)으로 게임을 갱신하고 매 프레임 그린다.
 * 상태: title → play ⇄ paused / dead → ending
 */
export class Game {
  constructor(canvas, ui) {
    this.ui = ui; this.save = save;
    this.sm = new SceneManager(canvas); this.scene = this.sm.scene;
    this.cam = new CameraController(this.sm.camera); this.input = new InputManager();
    this.events = new Events(); this.menu = new GameMenu(this, ui);
    this.state = 'title'; this.cutscene = false; this.acc = 0; this.stop = 0; this.playTime = 0; this.timeScale = 1;
    audio.vol.sfx = save.settings.sfx; audio.vol.bgm = save.settings.bgm;
    if (save.settings.quality !== 'auto') this.sm.setQuality(save.settings.quality);
    this.events.on('dinoStunned', (d) => this.onStunned(d));
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(true); suspendAudio(document.hidden); });
    addEventListener('pointerdown', () => { unlockAudio(); applyVolume(); }, { passive: true });
    addEventListener('keydown', () => { unlockAudio(); applyVolume(); });
  }
  async init(onProgress) {
    await assets.init(onProgress);
    if (assets.errors.length) setTimeout(() => this.hud?.toast(`⚠️ 3D 모델 ${assets.errors.length}개를 불러오지 못해 대체 모델을 써요`), 1500);
    this.build();
    this.menu.title(); this.titleCam(); this.hud.el.hidden = true;
    let last = performance.now();
    this.sm.renderer.setAnimationLoop((now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; this.frame(dt); });
  }

  /** 월드·플레이어·공룡 … 을 (다시) 만든다. 저장된 진행 상황을 반영한다 */
  build() {
    const keep = new Set([this.sm.hemi, this.sm.sun, this.sm.sun.target, this.sm.ambient]);
    for (const o of [...this.scene.children]) if (!keep.has(o)) this.scene.remove(o);
    this.hud?.dispose(); this.hitfx?.clear(); this.hitfx?.layer.remove();
    this.fx = new ParticleManager(this.scene); this.hitfx = new HitEffect(this.scene, this.ui);
    if (this.sm.quality === 'low') this.fx.budget = 0.5;
    const S = this.stage = stageOf(save.stage);
    this.world = new WorldManager(this, S); this.world.build();
    this.items = new ItemManager(this); this.items.taken = new Set(save.taken ?? []); this.items.build(S);
    this.drops = new FoodDropSystem(this); this.weapons = new WeaponManager(this);
    this.dinos = new DinosaurManager(this); this.mount = new DinosaurMount(this);
    this.player = new Player(this);
    this.dinos.build(S);
    this.family = new FamilyCave(this, S.family); this.family.build();
    // 저장된 진행: 부순 바위, 보스, 체크포인트
    for (const s of this.world.solids) if (s.kind === 'boulder' && (save.boulders ?? []).includes(s.x0)) { s.alive = false; this.scene.remove(s.mesh); }
    if (save.bossDown) this.openBossGate(true);
    const cp = this.world.checkpoints[Math.min(save.checkpoint, this.world.checkpoints.length - 1)];
    this.world.checkpoints.forEach((c) => { if (c.index <= save.checkpoint) c.activate(); });
    this.player.place(cp.x + 1, cp.y + 0.1);
    this.weapons.equip(save.weapons.includes(save.weapon) ? save.weapon : 'axe');
    this.hud = new HUD(this, this.ui);
    this.cam.cine = null; this.cam.snap(this.player.x, this.player.y);
    this.bossIntro = null; this.cutscene = false; this.secMusic = null;
  }
  /** 타이틀 화면 뒤: 정글을 천천히 비춘다 */
  titleCam() { this.cam.cine = { pos: new THREE.Vector3(this.player.x + 6, 3.5, 15), look: new THREE.Vector3(this.player.x + 8, 2.4, 0), k: 0.8 }; this.player.forceState = 'idle'; }

  start(fresh) {
    unlockAudio(); applyVolume();
    if (fresh || this.dirty) this.build();
    this.dirty = true; save.started = true; save.finished = false; persist();
    this.player.forceState = null; this.menu.close(); this.hud.el.hidden = false; this.state = 'play'; this.cam.cine = null; this.input.reset();
    const n = STAGES.indexOf(this.stage) + 1;
    this.hud.banner(save.checkpoint === 0 ? `${this.stage.icon} 스테이지 ${n} · ${this.stage.name}` : `📍 ${this.world.section(this.player.x).name}`, save.checkpoint === 0 ? '가족이 기다리는 동굴까지 돌아가요!' : `스테이지 ${n} 이어서 모험해요`);
    this.hud.secShown = this.world.section(this.player.x).name;
    if (save.checkpoint === 0) this.hud.hint('start', '음식을 모으며 오른쪽 끝의 가족 동굴까지 가요');
  }
  // ── 친구와 함께하기: 같은 정글에서 함께 출발해 가족 동굴까지 누가 음식을 많이 가져가나 ──
  friends() {
    unlockAudio(); this.menu.close();
    openTogether({
      game: 'caveman', title: '돌아온 원시인', startText: '🦴 함께 모험 시작!', scoreName: '점',
      options: { label: '스테이지', list: STAGES.map((s, i) => ({ id: String(i), name: `${s.icon} ${i + 1}. ${s.name}` })) },
      onStart: (t, info) => this.startCoop(t, info), onExit: () => { this.endCoop(); this.menu.title(); },
    });
  }
  startCoop(t, info) {
    this.endCoop(); this.coop = t; this.ghosts = new Map();
    holdSave(); newRun(+(info?.opt ?? 0) || 0); this.start(true);
    this.hud.banner('👫 친구와 함께!', '음식을 많이 모아 가족 동굴로 가요', 3);
    t.onFriend = (f, id) => {
      let g = this.ghosts.get(id);
      if (!f || !f.st) { if (g) { this.scene.remove(g.m.root); this.ghosts.delete(id); } return; }
      if (!g) {
        const m = new CavemanModel('man'), tag = nameTag(`${f.face} ${f.name}`); tag.position.y = 2.6; m.root.add(tag);
        m.root.position.set(f.st.x, f.st.y, -1.3); this.scene.add(m.root);
        g = { m, x: f.st.x, y: f.st.y, yaw: Math.PI / 2, t: 0, st: '' }; this.ghosts.set(id, g);
      }
      g.to = f.st;
    };
    t.onBackToLobby = () => this.endCoop(true);
  }
  /** 친구 판 끝: 맡겨 둔 혼자 하기 기록으로 돌아간다 */
  endCoop(silent) {
    if (!this.coop) return;
    this.coop = null;
    for (const g of this.ghosts?.values() ?? []) this.scene.remove(g.m.root); this.ghosts = null;
    releaseSave(); this.state = 'title'; this.dirty = true; this.build(); this.titleCam(); this.hud.el.hidden = true;
    if (silent) this.menu.close();
  }
  coopFrame(dt) {
    const t = this.coop, p = this.player; if (!t) return;
    if (this.state === 'play' || this.state === 'dead' || this.state === 'paused') t.pl({ x: p.riding ? p.riding.x : p.x, y: p.riding ? p.riding.y : p.y, f: p.face, a: p.state, s: p.inventory.familyScore });
    for (const g of this.ghosts.values()) {
      const to = g.to; if (!to) continue;
      const k = Math.min(1, dt * 10); g.x += (to.x - g.x) * k; g.y += (to.y - g.y) * k;
      g.yaw += ((to.f > 0 ? Math.PI / 2 : -Math.PI / 2) - g.yaw) * Math.min(1, dt * 12);
      if (to.a !== g.st) { g.st = to.a; g.t = 0; } else g.t += dt;
      g.m.root.position.set(g.x, g.y, -1.3); g.m.root.rotation.y = g.yaw;
      g.m.update(dt, { state: g.st === 'ride' ? 'run' : (g.st || 'idle'), t: g.t, speed: 1, vy: 0, attack: null });
    }
  }
  toTitle() { if (this.coop) { this.coop.leave(); this.endCoop(); this.menu.title(); return; } this.save.hp = this.player.health.hp; persist(); this.state = 'title'; this.dirty = true; this.build(); this.menu.title(); this.titleCam(); this.hud.el.hidden = true; }
  pause(v) {
    if (v && this.state === 'play') { this.state = 'paused'; this.menu.pause(); sfx('ui'); }
    else if (!v && this.state === 'paused') { this.state = 'play'; this.menu.close(); this.input.reset(); }
  }

  /** 맞았을 때: 공룡을 타고 있으면 공룡이 대신 맞는다 */
  hurtPlayer(dmg, fromX, src) {
    const p = this.player; if (p.dead || this.cutscene) return;
    if (p.riding) { if (p.riding.invT > 0 || p.invincibleT > 0) return; p.riding.invT = 1.0; this.mount.hurtMount(dmg, fromX); return; }
    if (p.invincibleT > 0 && src) { src.damage?.(1, Math.sign(src.x - p.x) || 1, { effect: 'knockback' }); return; } // 무적일 때 부딪히면 공룡이 튕겨 나간다
    p.health.hurt(dmg, fromX);
  }
  /** 타격감: 아주 잠깐 멈춘다 */
  hitstop(t) { this.stop = Math.max(this.stop, t); }

  respawn() {
    const p = this.player, cp = this.world.checkpoints[save.checkpoint];
    if (p.riding) this.mount.dismount();
    this.weapons.clear(); clearHazards(this); this.menu.close();
    p.respawn(cp); this.cam.snap(p.x, p.y); this.state = 'play';
    // 보스전 도중이면 보스를 처음 자리로
    const b = this.dinos.boss;
    if (b && b.alive && !b.stunned && !b.friendly) { b.x = b.home.x; b.y = this.world.groundBelow(b.x, 30, false); b.hp = b.maxHp; b.hearts.set(b.hp, b.maxHp); b.set('idle'); b.seen = false; }
  }

  onStunned(d) {
    if (d.boss) {
      this.openBossGate(false); save.bossDown = true; persist();
      this.hud.banner('👑 보스를 기절시켰어요!', '왕 트리케라톱스를 타고 가족에게 가요!', 3.5); sfx('clear'); playMusic('jungle');
    }
  }
  openBossGate(silent) {
    const gate = this.world.solids.find((s) => s.kind === 'bossgate'); if (!gate || !gate.alive) return;
    gate.alive = false;
    if (silent) { this.scene.remove(gate.mesh); return; }
    // 무너지는 연출
    gate.shake = 1.2; this.cam.shake(0.7, 1.2); sfx('boulder');
    setTimeout(() => { this.scene.remove(gate.mesh); this.fx.chips(gate.cx, 3, 0.5, 0x6f665e, 40, 9); this.fx.dust(gate.cx, 0.5, 0, 24, 0xb5aa9e); sfx('boulder'); }, 900);
  }

  frame(dt) {
    this.sm.measure(dt, save.settings.quality === 'auto');
    if (this.sm.quality === 'low') this.fx.budget = 0.5;
    if (this.state === 'play' || this.state === 'dead' || this.state === 'title') {
      if (this.stop > 0) { this.stop -= dt; dt = 0; }
      this.acc += dt * this.timeScale;
      let n = 0;
      while (this.acc >= STEP && n < 5) { this.step(STEP); this.acc -= STEP; n++; }
      if (n === 5) this.acc = 0;
    }
    const p = this.player;
    this.cam.update(dt, p.riding ? { x: p.riding.x, y: p.riding.y } : p, p.face, p.riding ? p.riding.vx : p.vx, !!p.riding);
    this.sm.follow(this.cam.pos.x, Math.max(0, this.cam.pos.y - 3));
    if (this.coop) this.coopFrame(dt);
    this.hitfx.update(dt, this.sm.camera);
    this.sm.render();
  }

  /** 고정 간격 게임 갱신 */
  step(dt) {
    const inp = this.input, p = this.player;
    if (this.state === 'play' && inp.pressed('pause') && !this.cutscene) { inp.consume(); this.pause(true); return; }
    this.world.update(dt);
    if (this.state !== 'title') {
      this.playTime += dt;
      p.update(dt); this.weapons.update(dt); this.dinos.update(dt); this.items.update(dt); this.drops.update(dt);
      this.checkpoints(); this.boss(dt);
      const sec = this.world.section(p.x); let mus = sec.music;
      if (mus === 'boss' && (!this.dinos.boss || this.dinos.boss.stunned || this.dinos.boss.friendly)) mus = 'jungle';
      if (mus !== this.secMusic && !this.family.scene) { this.secMusic = mus; playMusic(mus); }
      if (p.dead && p.deadT > 1.6 && this.state === 'play') { this.state = 'dead'; this.menu.dead(); }
    } else { p.animate(dt); }
    this.family.update(dt);
    for (const c of this.world.checkpoints) c.update(dt, this.fx);
    this.fx.update(dt);
    this.hud.update(dt);
    inp.consume();
  }
  checkpoints() {
    const p = this.player; if (p.dead) return;
    for (const c of this.world.checkpoints) {
      if (c.index > save.checkpoint && p.x > c.x - 0.3 && Math.abs(p.y - c.y) < 4) {
        save.checkpoint = c.index; c.activate(); sfx('checkpoint'); this.fx.sparkle(c.x, c.y + 2.2, -1.4, 0xffd166, 18, 0.6);
        this.hud.toast('🔥 체크포인트! 여기서 다시 시작해요');
        save.hp = p.health.hp; save.taken = [...this.items.taken]; persist();
      }
    }
  }
  /** 보스 등장 컷신 */
  boss(dt) {
    const p = this.player, B = this.stage.boss;
    if (!this.dinos.boss && !save.bossDown && p.x > B.trigger && !p.dead) {
      const b = this.dinos.spawnBoss(); this.bossIntro = 0; this.cutscene = true;
      this.cam.cine = { pos: new THREE.Vector3(b.x - 3, 4.5, 15), look: new THREE.Vector3(b.x, 2.5, 0), k: 2.4 };
      this.hud.banner('👑 보스 등장!', `${b.name} — 하트를 모두 없애 기절시켜요`, 3.2);
      b.set('roar'); b.t = 0; b.hitDone = true; sfx('roarBig'); this.cam.shake(0.6, 1.4); b.seen = true; this.hud.focusDino(b);
    }
    if (this.bossIntro != null) {
      this.bossIntro += dt; const b = this.dinos.boss;
      if (b && b.state !== 'roar') { b.vx = 0; }
      if (this.bossIntro > 2.6) { this.bossIntro = null; this.cutscene = false; this.cam.cine = null; if (b) { b.set('chase'); b.cool = 1; } }
    }
  }
}
