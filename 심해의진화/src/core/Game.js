// 게임 진행 관리: 화면 상태 전환, 매 프레임 갱신, 먹기·레벨업·진화·게임 오버 처리
import * as THREE from 'three';
import { CONFIG } from '../data/config.js';
import { MAPS } from '../data/maps.js';
import { stageStartLevel, stageOf } from '../data/levels.js';
import { Ocean } from '../world/Ocean.js';
import { Fauna } from '../entities/Fauna.js';
import { Player } from '../entities/Player.js';
import { Particles, P } from '../effects/Particles.js';
import { Studio, makeEnv } from '../creatures/Studio.js';
import { SHARED } from '../creatures/material.js';
import { Intro } from '../intro/Intro.js';
import { Input } from './Input.js';
import { Save } from './Save.js';
import { Sound } from './Sound.js';
import { UI } from '../ui/UI.js';
import { AD_PLACES, rewarded } from '../services/ads.js';

const GOLD = ['#ffe27a', '#fff6c9', '#7fe9ff'];
// 상태: gate(첫 터치) intro title board1 board2 select play evolve pause over
export class Game {
  constructor(canvas, root) {
    this.mobile = matchMedia('(pointer: coarse)').matches; this.save = new Save(); this.sound = new Sound(this.save.data.settings); this.input = new Input();
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); r.autoClear = true; r.setClearColor('#0a3c5c', 1);
    this.scene = new THREE.Scene(); this.scene.environment = makeEnv(r); this.scene.environmentIntensity = .5; this.cam = new THREE.PerspectiveCamera(40, 1, .5, 420); this.cam.position.set(-70, -5, 22); this.dist = 22;
    this.world = new Ocean(this.scene, MAPS.find(m => m.ready), { mobile: this.mobile }); this.particles = new Particles(this.scene, this.mobile ? 420 : 700); this.studio = new Studio(r, this.scene.environment);
    this.fauna = new Fauna(this.scene, this.world, { ate: (d, x, y) => this.ate(d, x, y), tooBig: (d, x, y) => { if (d.eat <= 10) this.ui.float(`아직 너무 커요! Lv.${(d.eat - 1) * 10}`, x, y, 'no'); }, hitEnemy: (e, dmg) => this.hitEnemy(e, dmg), killed: e => this.killed(e), attack: () => {} }, this.mobile);
    this.player = new Player(this.scene, {
      splash: (x, p) => { this.sound.splash(); this.particles.splash(x, p, 14 + Math.round(p * 2)); this.particles.bubbles(x, -.8, 8, .2, 1.4); }, breathe: () => { this.sound.breath(); this.particles.burst(P.DROP, ...this.mouthXY(), 8, { speed: 2.4, size: .1, life: .6, g: -6, color: '#eafcff' }); },
      hurt: d => { if (d) { this.sound.hurt(); this.shake = .35 + this.player.len * .05; this.ui.float(`-${Math.round(d)}`, this.player.pos.x, this.player.pos.y, 'hurt'); } this.ui.flashHurt(); }, die: () => this.die(),
      levelUp: lv => this.levelUp(lv), evolve: (st, lv) => this.evolve(st, lv), dash: () => { this.sound.dash(); this.particles.bubbles(this.player.pos.x - this.player.face * this.player.len * .4, this.player.pos.y, 14, .1 + this.player.len * .03, this.player.len * .4); },
      bite: () => { this.sound.bite(); this.fauna.bite(this.player); }, warn: () => { this.sound.warn(); this.ui.toast('산소가 부족해요! 수면으로 올라가요', 'warn'); },
    });
    this.ui = new UI(root, this); this.state = 'gate'; this.shake = 0; this.run = null; this.combo = 0; this.comboT = 0; this.bonusCd = 0; this.saveT = 0; this.time = 0; this.demo = 0; this.v = new THREE.Vector3(); this.pr = Math.min(devicePixelRatio || 1, this.mobile ? 1.6 : 2); this.slow = 0; this.zoom = 1;
    this.input.onKey = e => this.ui.key(e);
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'play') this.pause(); this.persist(); this.sound.pause(true); } else { this.last = performance.now(); this.sound.pause(false); } });
    addEventListener('pagehide', () => this.persist());
    this.fauna.fill(0, this.view()); this.ui.show('gate'); this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false); this.aspect = w / h; this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix(); }
  view() { const hh = Math.tan(this.cam.fov * Math.PI / 360) * this.dist; return { x: this.cam.position.x, y: this.cam.position.y, hh, hw: hh * this.aspect }; }
  mouthXY() { const m = this.player.mouth(); return [m.x, m.y]; }

  // ── 화면 흐름
  go(state) { this.state = state; this.input.clear(); this.ui.show(state); }
  enter() { this.sound.unlock(); this.save.data.seenIntro ? this.title() : this.playIntro(); }
  playIntro() { this.sound.unlock(); this.hidePlayer(); this.intro = new Intro(this, () => { this.intro = null; this.save.data.seenIntro = true; this.save.write(); this.title(); }); this.go('intro'); }
  skipIntro() { this.intro?.end(); }
  title() { this.hidePlayer(); this.run = null; this.fauna.clear(); this.cam.position.set(-70, -5.2, 20); this.dist = 20; this.fauna.fill(0, this.view()); this.sound.mood = 'calm'; this.go('title'); this.makeDemo(); }
  hidePlayer() { if (this.player.creature) { this.player.creature.dispose(); this.player.creature = null; } }
  makeDemo() { // 시작 화면 뒤에서 헤엄치는 생물
    const run = this.save.data.run, sp = run?.species || this.save.data.species; this.player.start({ species: sp, level: run?.level || 1, food: 0 }, -72, -5); this.demo = 0;
  }
  newGame(species) { const run = { species, level: 1, food: 0, eaten: 0, time: 0, revives: 0 }; this.save.data.species = species; this.begin(run); }
  resume() { const r = this.save.data.run; if (r) this.begin(r.over ? this.restartRun(r) : r); }
  restartRun(r, fromStart = false) { const level = fromStart || CONFIG.restartFrom === 'start' ? 1 : stageStartLevel(stageOf(r.level)); return { species: r.species, level, food: 0, eaten: 0, time: 0, revives: 0 }; }
  retry(fromStart) { this.begin(this.restartRun(this.run, fromStart)); }
  begin(run) {
    run = { level: 1, food: 0, eaten: 0, time: 0, revives: 0, ...run }; this.run = { ...run }; const [sx, sy] = this.world.map.start; this.fauna.clear(); this.player.start(run, sx, sy); this.save.sawStage(run.species, this.player.stage); this.combo = 0; this.comboT = 0; this.bonusCd = 0; this.zoom = 1;
    this.dist = this.wantDist(); this.cam.position.set(sx, sy, this.dist); this.fauna.fill(this.player.stage, this.view()); this.sound.mood = 'calm'; this.go('play'); this.persist(); if (run.level === 1 && !run.eaten) this.ui.tutorial();
  }
  pause() { if (this.state === 'play') { this.persist(); this.go('pause'); } }
  unpause() { if (this.state === 'pause') this.go('play'); }

  persist() {
    if (!this.run || !['play', 'pause', 'evolve', 'over'].includes(this.state)) return; const p = this.player;
    Object.assign(this.run, { level: p.level, food: Math.floor(p.food), hp: p.hp, o2: p.o2 }); this.save.data.run = { ...this.run, over: p.dead, hp: Math.max(1, p.hp) }; this.save.record(this.run); this.save.write();
  }

  // ── 먹기와 성장
  ate(def, x, y) {
    this.comboT = CONFIG.combo.window; this.combo++; const k = Math.min(CONFIG.combo.max, 1 + Math.floor(this.combo / CONFIG.combo.step) * CONFIG.combo.bonus), v = Math.max(1, Math.round(def.food * k));
    this.run.eaten++; this.save.ate(def.id); this.sound.eat(this.combo); this.ui.float(`+${v}`, x, y, def.food > 3 ? 'big' : ''); this.particles.burst(P.SPARK, x, y, def.len > 1 ? 8 : 4, { speed: 2.5, size: .22 + def.len * .12, life: .5, colors: GOLD }); this.particles.bubbles(x, y, 2, .1 + def.len * .05);
    if (this.combo && this.combo % CONFIG.combo.step === 0) this.ui.combo(this.combo, k); this.player.addFood(v);
  }
  hitEnemy(e, dmg) { this.sound.hit(); this.shake = Math.max(this.shake, .16); this.ui.float(`${Math.round(dmg)}`, e.x, e.y + e.def.len * .2, 'hit'); this.particles.burst(P.SPARK, (e.x + this.player.pos.x) / 2, (e.y + this.player.pos.y) / 2, 9, { speed: 4, size: .4, life: .4, colors: ['#ffffff', '#ffb45c'] }); }
  killed(e) { this.particles.ring(e.x, e.y, e.def.len * .9, '#ffd27a', .6); this.particles.burst(P.SPARK, e.x, e.y, 22, { speed: 5, size: .5, life: .9, colors: GOLD }); this.particles.bubbles(e.x, e.y, 16, .25, e.def.len * .6); this.ate(e.def, e.x, e.y); }
  levelUp(lv) { const p = this.player; p.flash = 1; this.sound.levelUp(); this.particles.ring(p.pos.x, p.pos.y, p.len * 1.5, '#ffe27a', .8); this.particles.ring(p.pos.x, p.pos.y, p.len * 1, '#7fe9ff', .55); this.particles.burst(P.SPARK, p.pos.x, p.pos.y, 26, { speed: 3 + p.len * .8, size: .3 + p.len * .06, life: 1, colors: GOLD, spread: p.len * .5 }); this.ui.levelUp(lv); this.persist(); }
  evolve(stage, level) { this.evo = { stage, level, t: 0, swapped: false, from: this.player.stage }; this.player.vel.set(0, 0, 0); this.player.inv = 3; this.player.creature.mesh.visible = true; this.go('evolve'); this.sound.evolveCharge(); }
  updateEvolve(dt) {
    const e = this.evo, p = this.player, o = p.pos; e.t += dt; this.zoom += ((e.t < 4 ? .62 : .8) - this.zoom) * Math.min(1, dt * 3); p.pitch *= .9; p.face = 1; p.yaw += ((e.swapped ? -.5 : -.28) - p.yaw) * Math.min(1, dt * 4);
    if (!e.swapped) {
      p.flash = Math.min(1.4, e.t * .9); if (Math.random() < .9) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = p.len * (1.4 + Math.random()); this.particles.spawn(i ? P.SPARK : P.GLOW, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, .5, { life: .8, size: .4 + p.len * .1, color: GOLD[i], to: o }); }
      if (e.t > 1.6) { e.swapped = true; if (e.stage !== p.stage) p.setModel(e.stage); p.hp = p.maxHp; p.o2 = p.maxO2; p.flash = 1.6; this.shake = .6; this.sound.evolve(); for (const [s, c, l] of [[2.6, '#ffe27a', 1.1], [1.8, '#7fe9ff', .8], [1.1, '#ffffff', .6]]) this.particles.ring(o.x, o.y, p.len * s, c, l); this.particles.burst(P.SPARK, o.x, o.y, 70, { speed: 5 + p.len, size: .5 + p.len * .08, life: 1.5, colors: GOLD, spread: p.len * .6 }); this.particles.bubbles(o.x, o.y, 40, .35, p.len * 1.2); this.save.sawStage(p.species.id, e.stage); this.ui.evolved(e.stage, e.level); this.persist(); }
    } else { p.flash = Math.max(0, p.flash - dt * 1.4); if (Math.random() < .3) this.particles.burst(P.SPARK, o.x, o.y, 1, { speed: 1.5, size: .5, life: 1.2, colors: GOLD, spread: p.len * 1.2 }); }
    p.creature.update(dt, { speed: .5 }); p.creature.u.uFlash.value = p.flash; p.place();
  }
  endEvolve() { if (this.state === 'evolve' && this.evo.swapped) { this.player.inv = 2; this.go('play'); } }

  die() { this.sound.gameOver(); this.particles.bubbles(this.player.pos.x, this.player.pos.y, 30, .3, this.player.len); this.overT = 1.5; }
  async revive() { // 보상형 광고 자리
    if (this.run.revives >= CONFIG.revivePerRun || !(await rewarded(AD_PLACES.REVIVE))) return; if (this.state !== 'over') return;
    const p = this.player; this.run.revives++; p.dead = false; p.hp = p.maxHp; p.o2 = p.maxO2; p.inv = 3; p.flash = 1; p.pitch = 0; this.particles.ring(p.pos.x, p.pos.y, p.len * 2, '#7fe9ff', .9); this.sound.levelUp(); this.go('play'); this.persist();
  }
  async bonusFeed() { // 보상형 광고 자리
    if (this.bonusCd > 0 || !(await rewarded(AD_PLACES.BONUS_FEED))) return; this.bonusCd = CONFIG.bonusFeedCooldown; this.fauna.frenzy = 14; this.fauna.spawnT = 0; this.unpause(); this.ui.toast('먹이 떼가 몰려와요!', 'good');
  }

  wantDist() { const k = this.aspect < 1.25 ? Math.pow(1.25 / this.aspect, .62) : 1; return (9.2 + this.player.len * 3.5) * k; }
  updateCamera(dt) {
    const p = this.player, want = this.wantDist() * this.zoom; this.dist += (want - this.dist) * (1 - Math.exp(-dt * 2.4)); const hh = Math.tan(this.cam.fov * Math.PI / 360) * this.dist, hw = hh * this.aspect, H = this.world.map.half;
    const tx = Math.min(H + 6 - hw * .6, Math.max(-H - 6 + hw * .6, p.pos.x + p.vel.x * .28 + p.face * p.len * .25)), low = this.world.floorY(p.pos.x) + hh * .72, ty = Math.max(low, Math.min(1.1 + hh * .12, p.pos.y + p.vel.y * .12)), q = 1 - Math.exp(-dt * 4.5), c = this.cam.position;
    c.x += (tx - c.x) * q; c.y += (ty - c.y) * q; c.z = this.dist; this.shake = Math.max(0, this.shake - dt * 1.3);
  }

  step(dt) {
    SHARED.uTime.value += dt; const s = this.state, p = this.player; this.time += dt;
    if (s === 'intro') this.intro?.update(dt);
    else if (s === 'play') {
      p.update(dt, this.input, this.world); this.fauna.showTags = this.save.data.settings.tags; const v = this.view(); this.fauna.updatePrey(dt, p, v); if (this.state === 'play') { this.fauna.updateEnemies(dt, p, v); this.fauna.updateAir(dt, p, v, a => { p.o2 = Math.min(p.maxO2, p.o2 + CONFIG.oxygen.bubble); this.sound.bubble(); this.particles.bubbles(a.x, a.y, 8, .16); this.ui.float('산소 +', a.x, a.y, 'air'); }); }
      if (!p.dead) this.run.time += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; this.bonusCd -= dt; this.sound.mood = p.pos.y < -30 ? 'deep' : 'calm';
      if (this.state === 'play') { const bl = Math.random(); if (bl < dt * .8 && p.wet) { const [x, y] = this.mouthXY(); this.particles.bubbles(x, y, 2, .12 + p.len * .02); } if (p.stage >= 8 && Math.random() < dt * (p.stage === 9 ? 26 : 12)) this.particles.spawn(P.SPARK, p.pos.x - p.face * p.len * (Math.random() * .6 - .1), p.pos.y + (Math.random() - .5) * p.len * .4, .4, { vx: -p.vel.x * .1, vy: .4, life: 1, size: .5, color: '#' + p.creature.u.cGlow.value.getHexString() }); }
      if (p.dead) { this.overT -= dt; if (this.overT <= 0 && this.state === 'play') { this.persist(); this.go('over'); } }
      this.saveT += dt; if (this.saveT > 5) { this.saveT = 0; if (!p.dead) this.persist(); }
      this.zoom += (1 - this.zoom) * Math.min(1, dt * 2); this.updateCamera(dt); this.ui.hud();
    } else if (s === 'evolve') { this.updateEvolve(dt); this.updateCamera(dt); }
    else if (s === 'title' || s === 'gate') {
      if (p.creature) { this.demo += dt; const d = this.demo; p.yaw = -.35; p.pitch = Math.sin(d * .9) * .12; p.pos.set(this.cam.position.x + (this.aspect > 1 ? 2.8 : 0), this.cam.position.y + (this.aspect > 1 ? -.2 : -.6) + Math.sin(d * .9) * .35, 0); p.creature.update(dt, { speed: .45 }); p.creature.u.uFlash.value = 0; p.creature.mesh.visible = true; p.place(); p.hungry = 0; if (Math.random() < dt * 1.4) this.particles.bubbles(p.pos.x + p.len * .5, p.pos.y, 2, .12); }
      const want = p.creature ? this.wantDist() * .78 : 20; this.dist += (want - this.dist) * Math.min(1, dt * 2); this.cam.position.x += dt * .9; if (this.cam.position.x > 40) this.cam.position.x = -70; this.cam.position.y = -5.2; this.cam.position.z = this.dist;
      if (p.creature) { const dead = p.dead; p.dead = true; this.fauna.updatePrey(dt, p, this.view()); p.dead = dead; }
    }
    if (s !== 'pause') this.particles.update(dt, this.state === 'intro' && this.intro ? this.intro.cam : this.cam, this.renderer.domElement.height);
  }
  loop(now) {
    requestAnimationFrame(this.loop); const real = (now - this.last) / 1000; this.last = now; const dt = Math.min(.05, Math.max(0, real)); this.tune(real, dt); this.frame(dt);
  }
  frame(dt) {
    this.step(dt); this.ui.frame(dt); // 메뉴 속 생물 그림을 먼저 그리고 마지막에 게임 화면을 그림
    if (this.state === 'intro' && this.intro?.scene) this.renderer.render(this.intro.scene, this.intro.cam);
    else if (this.ui.opaque) return;
    else {
      const c = this.cam, sh = this.save.data.settings.shake ? this.shake : 0, ox = (Math.random() - .5) * sh, oy = (Math.random() - .5) * sh; c.position.x += ox; c.position.y += oy; this.world.update(dt, c, this.dist); this.renderer.render(this.scene, c); c.position.x -= ox; c.position.y -= oy;
    }
  }
  tune(real, dt) { // 느린 기기: 해상도를 조금씩 낮춰 프레임을 지킴
    if (this.state !== 'play' || real > .25) return; this.slow = this.slow * .985 + (real > .026 ? .015 : 0); if (this.slow > .6 && this.pr > .8) { this.pr = Math.max(.8, this.pr * .85); this.slow = 0; this.resize(); }
  }
  toScreen(x, y) { this.v.set(x, y, 0).project(this.cam); return [(this.v.x + 1) / 2 * innerWidth, (1 - this.v.y) / 2 * innerHeight]; }
}
