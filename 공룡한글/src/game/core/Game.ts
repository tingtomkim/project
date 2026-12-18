import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { World, type Obj } from '../world/World';
import { Environment } from '../world/Environment';
import { Player } from '../character/Player';
import { MonsterModel } from '../character/MonsterModel';
import { FollowCamera } from '../camera/FollowCamera';
import { Effects, FloatText } from '../destruction/Effects';
import { AbilityManager } from '../abilities/AbilityManager';
import { EnemyManager } from '../enemies/EnemyManager';
import { AudioManager } from '../audio/AudioManager';
import { Speech } from '../audio/Speech';
import { MissionManager } from '../mission/MissionManager';
import { Rainbow } from '../mission/Rainbow';
import { Input } from '../input/Input';
import { Progress } from '../experience/Progress';
import { saves } from '../save/SaveManager';
import { charById } from '../../data/characters';
import { MAPS, mapById, type MapDef } from '../../data/maps';
import { CFG, STAGES, xpNeed } from '../../data/config';
import { setUI, getUI, type UIState } from '../../store';

export type Mode = 'menu' | 'play' | 'evolve' | 'dead';

/** 모든 시스템을 묶는 게임 본체 */
export class Game {
  scene = new T.Scene(); renderer: T.WebGLRenderer;
  mode: Mode = 'menu'; paused = false;
  map!: MapDef; world!: World; env!: Environment; player!: Player; prog!: Progress;
  fx = new Effects(); text: FloatText; cam: FollowCamera; input: Input; audio = new AudioManager(); speech = new Speech(); mission: MissionManager; rainbow: Rainbow; abilities: AbilityManager; enemies: EnemyManager;
  private session = 0; combo = 0; minimap: HTMLCanvasElement | null = null;
  private comboT = 0; private stopT = 0; private saveT = 0; private hudT = 0; private mapT = 0; private evoT = 0; private evoSwapped = false; private deadT = 0; private dim = 0; private t = 0; private msgId = 0;
  private preview: MonsterModel | null = null; private previewClose = false; private last = 0;
  private composer: EffectComposer | null = null; private bloom!: UnrealBloomPass; private ratio = 1; private fpsAcc = 0; private fpsN = 0;
  private coarse = matchMedia('(pointer: coarse)').matches;
  /** 친구와 함께하기: 매 프레임 내 위치를 보내고 친구 괴수를 움직인다 */
  coopTick: ((dt: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = T.NeutralToneMapping; this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.PCFShadowMap;
    this.text = new FloatText(overlay); this.input = new Input(canvas); this.cam = new FollowCamera(this); this.abilities = new AbilityManager(this); this.enemies = new EnemyManager(this);
    this.mission = new MissionManager(this); this.rainbow = new Rainbow(this); this.input.onRepeat = () => this.mission.speak();
    this.scene.add(this.fx.group, this.enemies.group, this.mission.group, this.rainbow.group);
    this.input.onAbility = () => this.useAbility(); this.input.onPause = () => this.setPaused(!this.paused);
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => this.audio.unlock());
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); if (this.mode === 'play') this.setPaused(true); } });
    addEventListener('pagehide', () => this.save());
    this.applySettings(); this.loadMap('hangul'); this.setChar(saves.data.char || 'trex'); this.player.model.root.removeFromParent();
    this.resize();
    this.renderer.setAnimationLoop(t => this.frame(t));
  }
  get settings() { return saves.data.settings; }
  get focus() { return this.mode === 'menu' ? { x: 0, z: 0 } : this.player; }
  get focusHeight() { return this.mode === 'menu' ? 2 : this.player.H; }
  get viewFar() { return (this.lowQ ? 120 : 190) + this.focusHeight * (this.lowQ ? 10 : 16); }
  private get lowQ() { const q = this.settings.quality; return q === 'low' || (q === 'auto' && this.coarse); }
  ui(p: Partial<UIState>) { setUI(p); }

  // ---------------------------------------------------------- 화면 설정
  applySettings() {
    const s = this.settings; this.audio.volumes(s.sfx, s.bgm); this.speech.on = s.voice;
    this.ratio = Math.min(devicePixelRatio, this.lowQ ? 1.25 : 1.75);
    const sz = this.lowQ ? 1024 : 2048; if (this.env && this.env.sun.shadow.mapSize.x !== sz) { this.env.sun.shadow.mapSize.set(sz, sz); this.env.sun.shadow.map?.dispose(); this.env.sun.shadow.map = null as any; }
    this.composer?.dispose(); this.composer = null;
    if (!this.lowQ) {
      const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, rt); this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), .4, .5, 1);
      this.composer.addPass(new RenderPass(this.scene, this.cam.cam)); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
      if (this.map) this.bloom.strength = this.map.id === 'space' ? .55 : .22;
    }
    this.resize();
  }
  private resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h);
    if (this.composer) { this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h); }
    this.cam.cam.aspect = w / h; this.cam.cam.updateProjectionMatrix(); this.fx.setPixelHeight(h * this.ratio); this.viewShift();
  }
  /** 캐릭터 선택 화면에서는 패널을 피해 모델 위치를 옮긴다 */
  private viewShift() { const w = innerWidth, h = innerHeight, c = this.cam.cam; if (this.mode === 'menu' && this.previewClose) { if (w > 820) c.setViewOffset(w, h, w * -.055, 0, w, h); else c.setViewOffset(w, h, 0, h * .24, w, h); } else c.clearViewOffset(); }

  // ---------------------------------------------------------- 맵 / 캐릭터
  private loadMap(id: string) {
    if (this.map?.id === id) return;
    this.world?.dispose(); this.env?.dispose(); this.map = mapById(id);
    this.prog ??= new Progress(saves.char('trex'));
    this.scene.fog = new T.Fog(this.map.fog, 60, 260);
    this.env = new Environment(this.map, this.lowQ ? 1024 : 2048); this.scene.add(this.env.group);
    const oldMode = this.mode; this.mode = 'menu'; this.world = new World(this, this.map); this.mode = oldMode; this.scene.add(this.world.group);
    if (this.bloom) this.bloom.strength = id === 'space' ? .55 : .22;
    this.audio.music(this.map);
  }
  private setChar(id: string) {
    this.player?.model.dispose(); this.prog = new Progress(saves.char(id)); this.player = new Player(this, id, this.prog.level);
    this.player.model.onStep = () => this.onStep(); this.scene.add(this.player.model.root);
  }
  private onStep() { const p = this.player; if (p.H > 2) { this.fx.puff(p.x, .05, p.z, 1, p.H * .13); this.audio.play('step', Math.min(1, p.H / 14)); if (p.H > 6) this.fx.addShake(.04 + p.H * .006); } }

  start(charId: string, mapId: string) {
    this.preview?.dispose(); this.preview = null;
    saves.data.char = charId; saves.data.map = mapId; saves.char(charId);
    this.enemies.clear(); this.enemies.gauge = 0; this.abilities.reset(); this.text.clear();
    this.loadMap(mapId); this.setChar(charId); this.mode = 'play'; this.paused = false; this.dim = 0; this.combo = 0; this.cam.snap(); this.viewShift();
    this.player.respawn(); this.player.invul = 0; this.rainbow.clear(); this.mission.begin(); this.input.reset(); this.input.enabled = true;
    setUI({ screen: 'play', paused: false, evolving: false, dead: false, banner: null, toast: null, bossName: '' });
    this.banner(this.map.name, `${this.map.era}`, 'map'); this.save(); this.hud();
  }
  toMenu() {
    this.save(); this.mission.clear(); this.rainbow.clear(); this.mode = 'menu'; this.paused = false; this.input.enabled = false; this.input.reset(); this.enemies.clear(); this.abilities.reset(); this.text.clear(); this.player.model.root.removeFromParent(); this.dim = 0;
    setUI({ screen: 'title', paused: false, evolving: false, dead: false, banner: null, toast: null, bossName: '', rev: getUI().rev + 1 }); this.showPreview(this.player.def.id, this.prog.stage, false);
  }
  showPreview(id: string, stage: number, close: boolean) {
    this.preview?.dispose(); this.preview = new MonsterModel(charById(id), stage); this.preview.root.scale.setScalar(close ? [1.35, 1.65, 2, 2.15, 2.3][stage] : 2.2); this.scene.add(this.preview.root);
    this.previewClose = close; this.viewShift(); this.fx.puff(0, .1, 0, 8, .4, 0xffffff);
  }
  setPaused(v: boolean) { if (this.mode === 'menu') return; this.paused = v; this.input.reset(); setUI({ paused: v, settingsOpen: false }); if (v) { this.speech.stop(); this.save(); } }
  useAbility() { if (!this.paused) this.abilities.use(); }
  vibrate(ms: number) { if (this.settings.vibrate && this.coarse) navigator.vibrate?.(ms); }
  hitStop(s: number) { this.stopT = Math.max(this.stopT, s); }
  banner(title: string, sub: string, kind: string) { setUI({ banner: { id: ++this.msgId, title, sub, kind } }); }
  toast(text: string) { setUI({ toast: { id: ++this.msgId, text } }); }

  // ---------------------------------------------------------- 게임 이벤트
  onDestroyed(o: Obj) {
    this.prog.s.destroyed++; this.combo++; this.comboT = CFG.comboWindow; if (this.combo > 2) this.audio.play('combo', Math.floor(this.combo / 2));
    if (o.d.decor) this.fx.sparks(o.x, .5, o.z, 4, .3, o.d.debris[0], 3, 1.4);
    if (!o.d.decor) this.enemies.addGauge(1);
    if (this.map.enemies) this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * (o.d.decor ? .001 : this.map.id === 'city' ? .012 : .006));
    this.mission.onObject(o); if (this.mode !== 'play') return;
    this.gainXp(Math.max(1, o.d.xp * .35), o.x, Math.min(o.d.h + .4, this.player.H * 1.6 + 1), o.z, !!o.d.decor);
  }
  onEnemyKilled(xp: number, x: number, h: number, z: number) { this.combo++; this.comboT = CFG.comboWindow; this.enemies.addGauge(3); this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * .04); this.gainXp(xp, x, h + .5, z, false); }
  onBossDefeated(name: string, x: number, h: number, z: number) { this.prog.s.bosses++; this.player.hp = this.player.maxHp; this.banner('🏆 보스 격파!', `${name}을(를) 물리쳤다!`, 'win'); this.audio.play('level'); this.gainXp(Math.round(xpNeed(this.prog.level) * .9 / this.map.xpMul), x, h, z, false); }
  onDeath() {
    this.mode = 'dead'; this.deadT = 2.6; this.audio.play('faint'); const loss = Math.floor(this.prog.xp * (this.map.enemies?.xpLoss ?? 0)); this.prog.s.xp -= loss;
    this.combo = 0; setUI({ dead: true }); this.banner('💫 기절했어요!', loss ? `경험치 ${loss.toLocaleString()} 을 잃었다…` : '금방 다시 일어나요!', 'dead');
  }
  gainXp(base: number, x: number, y: number, z: number, small: boolean) {
    const n = Math.round(base * this.map.xpMul * (1 + Math.min(CFG.comboBonusMax, this.combo * CFG.comboBonusPer)));
    if (!this.prog.max) this.text.add(x, y, z, `+${n}`, small ? 'xp s' : n >= 300 ? 'xp l' : 'xp');
    const ups = this.prog.add(n); if (ups.length) this.levelUp(ups);
  }
  /** 미션 보상: 콤보 보너스 없이 정확히 지급 */
  grant(n: number, x: number, y: number, z: number) { if (!this.prog.max) this.text.add(x, y, z, `+${n} EXP`, 'xp l'); const ups = this.prog.add(n); if (ups.length) this.levelUp(ups); }
  private levelUp(ups: number[]) {
    const p = this.player, lv = this.prog.level, d = saves.data; d.maxLevel = Math.max(d.maxLevel, lv);
    for (const m of MAPS) if (lv >= m.unlock && !d.unlockedMaps.includes(m.id)) { d.unlockedMaps.push(m.id); this.toast(`🗺️ 새로운 맵 열림: ${m.name} (${m.difficulty})`); }
    const evo = lv % 10 === 0 && lv < 50;
    if (evo) { this.mode = 'evolve'; this.evoT = 0; this.evoSwapped = false; this.input.reset(); this.audio.play('evolve'); setUI({ evolving: true, banner: null }); this.text.clear(); }
    else {
      p.refreshStats(lv, true); this.audio.play('level'); this.fx.ring(p.x, p.z, p.H * 2.4, 0xffe25a, .7); this.fx.sparks(p.x, p.H * .4, p.z, 26, .2 + p.H * .09, 0xffe25a, 3 + p.H, 2);
      if (lv === 50) this.banner('👑 LV.50 달성!', '세계 최강의 신이 되었다!', 'win'); else this.banner(`LEVEL ${lv}`, '더 크고 강해졌다!', 'level');
      const un = ups.flatMap(l => this.world.unlockedAt(l)); if (un.length) this.toast(`💥 이제 부술 수 있어요: ${[...new Set(un)].join(', ')}`);
    }
    this.save();
  }
  private evolve(dt: number) {
    const p = this.player, m = p.model, c = p.def.ability.color, st = this.prog.stage; this.evoT += dt; const t = this.evoT, T1 = 2.1;
    this.dim += ((t < T1 ? 1 : 0) - this.dim) * Math.min(1, dt * 4);
    p.vx = p.vz = 0; p.y = Math.max(0, t < T1 ? p.y + dt * p.H * .12 : p.y - dt * p.H * 2); m.root.position.y = p.y;
    if (t < T1) { this.fx.gather(p.x, p.y + p.H * .4, p.z, 5, p.H * 2.6, .12 + p.H * .07, Math.random() < .5 ? c : 0xffffff); m.setWhite((.5 + .5 * Math.sin(t * t * 9)) * Math.min(1, t)); m.root.scale.setScalar(p.H * (1 + Math.sin(t * t * 14) * .06 * t)); this.fx.addShake(t * .15); }
    else if (!this.evoSwapped) {
      this.evoSwapped = true; p.refreshStats(this.prog.level, true); p.setStage(st); p.roar = 2; setUI({ whiteFlash: performance.now() });
      for (let i = 0; i < 3; i++) this.fx.ring(p.x, p.z, p.H * (2 + i * 1.6), i % 2 ? 0xffffff : c, .7 + i * .25); this.fx.sparks(p.x, p.H * .5, p.z, 120, .2 + p.H * .12, c, 4 + p.H * 2, 1.4); this.fx.puff(p.x, .2, p.z, 16, p.H * .4); this.fx.addShake(1.2); this.audio.play('roar', st / 4); this.vibrate(250);
      this.banner(`${STAGES[st].name} 진화!`, `${p.def.species} · ${p.def.name}`, 'evolve');
      const un = this.world.unlockedAt(this.prog.level); if (un.length) this.toast(`💥 이제 부술 수 있어요: ${un.join(', ')}`);
    } else if (t > T1 + .1) p.model.root.scale.setScalar(p.H * (1 + Math.max(0, .25 - (t - T1) * .3)));
    p.roar = Math.max(0, p.roar - dt * .9); m.update(dt, { ...p.anim(), speed: 0, air: t < T1 }); this.cam.cinematic(dt, Math.min(1, t / 4));
    if (t > 4.2) { this.mode = 'play'; p.y = 0; p.vy = 0; p.invul = 2; this.dim = 0; p.roar = 0; this.cam.yaw = p.heading; setUI({ evolving: false }); const more = this.prog.add(0); if (more.length) this.levelUp(more); }
  }

  // ---------------------------------------------------------- 메인 루프
  private frame(ms: number) {
    const dt = Math.min(.05, (ms - this.last) / 1000 || .016); this.adapt(ms - this.last); this.last = ms;
    this.update(dt); this.render();
  }
  /** 프레임이 낮으면 해상도를 자동으로 낮춘다 */
  private adapt(ms: number) { if (ms > 250 || this.settings.quality === 'high') return; this.fpsAcc += ms; if (++this.fpsN < 90) return; const avg = this.fpsAcc / this.fpsN; this.fpsAcc = this.fpsN = 0; if (avg > 25 && this.ratio > .75) { this.ratio = Math.max(.75, this.ratio - .25); this.resize(); } }

  update(dt: number) {
    if (this.paused) return;
    this.t += dt; const P = this.player;
    if (this.mode === 'menu') {
      this.preview?.update(dt, { speed: this.previewClose ? 0 : 1.2, run: false, air: false, vy: 0, bash: 0, roar: Math.max(0, Math.sin(this.t * .9) - .85) * 6, spin: 0, breath: false });
      this.cam.menu(this.t, this.previewClose); this.world.update(dt); this.fx.update(dt); this.env.update(dt, this.cam.cam.position, 0, 0, 1.5, 0); return;
    }
    let sdt = dt; if (this.stopT > 0) { this.stopT -= dt; sdt = dt * .12; }
    if (this.mode === 'evolve') this.evolve(dt);
    else if (this.mode === 'dead') { this.deadT -= dt; P.model.root.rotation.z += (1.4 - P.model.root.rotation.z) * Math.min(1, dt * 4); P.y = 0; P.model.root.position.y = 0; this.cam.update(dt); this.world.update(dt); if (Math.random() < .3) this.fx.sparks(P.x, P.H, P.z, 1, .3 + P.H * .08, 0xffe25a, P.H * .5); if (this.deadT <= 0) { if (this.enemies.boss) this.enemies.gauge = this.map.enemies!.bossEvery * .5; this.enemies.clear(); this.abilities.reset(); P.model.root.rotation.z = 0; P.respawn(); this.cam.snap(); this.mode = 'play'; setUI({ dead: false }); } }
    else {
      P.update(sdt); if ((this.mode as Mode) === 'play') this.abilities.update(sdt); if ((this.mode as Mode) === 'play') this.enemies.update(sdt); if ((this.mode as Mode) === 'play') this.mission.update(sdt); this.rainbow.update(sdt);
      this.world.update(sdt); this.cam.update(dt);
      this.comboT -= sdt; if (this.comboT <= 0) this.combo = 0;
      const m0 = Math.floor(this.session / 1200); this.session += dt; if (Math.floor(this.session / 1200) > m0) { this.banner('👀 눈 쉬는 시간', '먼 곳을 보며 잠깐 쉬어요', 'map'); this.speech.ko('눈을 잠깐 쉬어요', false); }
      this.prog.s.playTime += dt; this.saveT += dt; if (this.saveT > CFG.autosaveSec) { this.saveT = 0; this.save(); }
    }
    this.coopTick?.(dt);
    this.fx.update(sdt); this.cam.cam.updateMatrixWorld(); this.text.update(dt, this.cam.cam);
    const fog = this.scene.fog as T.Fog, far = this.viewFar; fog.far += (far - fog.far) * Math.min(1, dt); fog.near = fog.far * .35;
    this.env.update(dt, this.cam.cam.position, P.x, P.z, P.H, this.dim);
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = .08; this.hud(); }
    this.mapT -= dt; if (this.mapT <= 0) { this.mapT = .15; this.drawMinimap(); }
  }
  render() { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.cam.cam); }
  private hud() {
    const p = this.player, s = this.prog, e = this.enemies;
    setUI({ rainbow: Math.ceil(this.rainbow.ratio * 50) / 50, level: s.level, stage: s.stage, xp: s.xp, need: s.max ? 0 : s.need, hp: Math.ceil(p.hp), maxHp: p.maxHp, cd: Math.ceil(this.abilities.ratio * 40) / 40, combo: this.combo, destroyed: s.s.destroyed, bossName: e.boss?.d.name ?? '', bossHp: e.boss ? Math.ceil(e.boss.hp / e.boss.max * 100) : 0, gauge: this.map.enemies ? Math.floor(e.gauge / this.map.enemies.bossEvery * 100) : -1 });
  }
  private drawMinimap() {
    const cv = this.minimap; if (!cv) return; const c = cv.getContext('2d')!, N = cv.width, p = this.player, R = 26 + p.H * 7, k = N / 2 / R, lv = this.prog.level, yaw = this.cam.yaw, sn = Math.sin(yaw), cs = Math.cos(yaw);
    c.clearRect(0, 0, N, N); c.save(); c.beginPath(); c.arc(N / 2, N / 2, N / 2, 0, 7); c.fillStyle = 'rgba(10,24,32,.62)'; c.fill(); c.clip();
    const dot = (x: number, z: number, r: number, col: string) => { const dx = x - p.x, dz = z - p.z; c.fillStyle = col; c.beginPath(); c.arc(N / 2 + (-dx * cs + dz * sn) * k, N / 2 - (dx * sn + dz * cs) * k, r, 0, 7); c.fill(); };
    this.world.near(p.x, p.z, R, o => { if (o.d.decor) return; const can = o.d.minLevel <= lv; dot(o.x, o.z, Math.max(1.6, Math.min(7, (o.hx || o.d.r) * k)), o.d.animal ? '#ffe9a0' : can ? '#7dff8a' : 'rgba(255,255,255,.22)'); });
    for (const t of this.mission.tiles) if (t.item) dot(t.x, t.z, 4, '#ffffff');
    const h = this.mission.hint; if (h) dot(h.x, h.z, 8, '#ffd23f');
    for (const e of this.enemies.list) dot(e.x, e.z, e.d.ai === 'boss' ? 8 : 4, '#ff4a4a');
    c.restore(); c.save(); c.translate(N / 2, N / 2); c.rotate(yaw - p.heading + 0); c.fillStyle = '#fff'; c.strokeStyle = '#123'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 7); c.lineTo(0, 3.5); c.lineTo(-6.5, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  save() { saves.save(); }
}
