import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Timer, WebGLRenderer } from 'three';
import { AssetManager } from '../assets/AssetManager';
import { disposeUnitGeometries } from '../assets/GeoBuilder';
import { AudioManager } from '../audio/AudioManager';
import { DinoActor } from '../characters/DinoActor';
import { disposeDinoTemplates } from '../characters/ProceduralDino';
import { ALLY_SPECIES, SPECIES, speciesById, type SpeciesId } from '../characters/SpeciesData';
import { CONFIG } from '../config/GameConfig';
import { CameraRig } from '../fx/CameraRig';
import { FloatingText } from '../fx/FloatingText';
import { Particles } from '../fx/Particles';
import { SaveManager, type Settings } from '../save/SaveManager';
import { renderThumbnails } from '../ui/Thumbnails';
import { UIManager } from '../ui/UIManager';
import { JungleWorld } from '../world/JungleWorld';
import { GameState } from './GameState';
import { Input } from './Input';
import { Run, type RunDeps } from './Run';
import type { SpawnEvent } from '../world/LevelDirector';
import { openTogether, type Together } from '../net/together';
import { nameTag } from '../net/nametag';
import type { Sprite } from 'three';

const MENU_SPEED = 5;

/**
 * 게임 전체를 묶는 최상위 클래스: 렌더러·씬·루프, 상태 전환(메뉴/플레이/일시정지/결과), 저장, UI 연결.
 */
export class Game {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(CONFIG.camera.fov, 16 / 9, 0.5, 600);
  readonly rig = new CameraRig(this.camera);
  readonly state = new GameState();
  readonly save = new SaveManager();
  readonly assets = new AssetManager();
  readonly audio = new AudioManager();
  readonly input: Input;
  readonly ui: UIManager;
  readonly particles = new Particles(700);
  readonly text: FloatingText;
  world: JungleWorld | null = null;
  run: Run | null = null;
  private menuCast: DinoActor[] = [];
  private readonly timer = new Timer();
  private readonly stage: HTMLElement;
  private readonly abort = new AbortController();
  private needsRender = true;
  private size = { w: 1, h: 1 };
  private fpsFrames = 0;
  private fpsTime = 0;
  private disposed = false;
  private resetArmedAt = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.stage = canvas.parentElement!;
    const q = this.save.data.settings.quality;
    this.renderer = new WebGLRenderer({ canvas, antialias: q === 'high', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.add(this.particles.points);
    this.input = new Input(canvas);
    const uiRoot = document.getElementById('ui')!;
    this.text = new FloatingText(uiRoot.querySelector('#floats')!, this.camera);
    this.audio.enabled = this.save.data.settings.sound;
    this.ui = new UIManager(uiRoot, {
      start: () => this.startRun(),
      friends: () => this.friends(),
      pause: () => this.pause(),
      resume: () => this.resume(),
      restart: () => this.startRun(),
      menu: () => this.toMenu(),
      attack: () => this.input.pressAttack(),
      openScreen: id => this.openScreen(id),
      toggleSetting: k => this.toggleSetting(k),
      buyUpgrade: id => {
        if (this.save.buyUpgrade(id)) { this.audio.play('coin'); this.ui.toast('강화 완료!', 'good'); }
        this.ui.renderUpgrades(this.save.data, i => this.save.upgradeCost(i));
      },
      resetSave: () => {
        // 실수 방지: 3초 안에 한 번 더 눌러야 지운다 (브라우저 확인창은 게임을 멈추게 해서 쓰지 않음)
        const now = performance.now();
        if (now - this.resetArmedAt > 3000) { this.resetArmedAt = now; this.ui.toast('한 번 더 누르면 모든 기록이 지워져요!', 'bad'); return; }
        this.resetArmedAt = 0;
        this.save.reset();
        this.ui.renderSettings(this.save.data.settings);
        this.ui.toast('저장 데이터를 초기화했어요.', 'info');
      },
      click: () => { this.audio.unlock(); this.audio.play('click'); },
    });
  }

  async boot(): Promise<void> {
    const o = { signal: this.abort.signal };
    window.addEventListener('resize', () => this.resize(), o);
    window.visualViewport?.addEventListener('resize', () => this.resize(), o);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state.phase === 'playing') this.pause(); }, o);
    window.addEventListener('pointerdown', () => this.audio.unlock(), o);
    window.addEventListener('keydown', e => {
      this.audio.unlock();
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.state.phase === 'paused') this.resume();
    }, o);
    this.input.attach();
    this.resize();

    this.ui.setLoading(0.1);
    await this.assets.loadAll(undefined, p => this.ui.setLoading(0.1 + p * 0.4));
    await new Promise(r => setTimeout(r, 0));
    this.world = new JungleWorld(this.scene, this.save.data.settings.quality, this.renderer.capabilities.getMaxAnisotropy());
    this.ui.setLoading(0.75);
    this.ui.setThumbnails(renderThumbnails(this.renderer, this.assets, SPECIES));
    this.resize();
    // 셰이더를 미리 컴파일해 첫 프레임 끊김을 줄인다
    this.buildMenuCast();
    await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
    this.ui.setLoading(1);
    this.toMenu();
    this.renderer.setAnimationLoop(this.frame);
  }

  // ───────── 상태 전환 ─────────
  startRun(events?: SpawnEvent[]): void {
    this.disposeRun();
    this.clearMenuCast();
    this.particles.clear();
    this.text.clear();
    this.rig.reset();
    const deps: RunDeps = {
      scene: this.scene, assets: this.assets, input: this.input, save: this.save.data, events,
      fx: { particles: this.particles, text: this.text },
      hooks: {
        toast: (t, k) => this.ui.toast(t, k),
        sfx: n => this.audio.play(n),
        shake: a => this.rig.shake(a),
        hurtFlash: () => this.ui.hurtFlash(),
      },
    };
    this.run = new Run(deps);
    this.input.clear();
    this.input.enabled = true;
    this.ui.show('none');
    this.ui.setHud(true);
    this.state.run = this.run.stats;
    this.state.setPhase('playing');
    this.timer.update(); // 멈춰 있던 시간 버리기
  }

  // ───────── 친구와 함께하기: 같은 정글을 함께 달리고, 친구 티라노가 옆 줄에서 달린다. 점수로 순위 ─────────
  private coop: Together | null = null;
  private pals = new Map<string, { a: DinoActor; tag: Sprite; x: number; y: number; d: number; to: { d: number; y: number }; lane: number }>();
  private friends(): void {
    this.leaveCoop();
    this.coop = openTogether({
      game: 'dino-squad', title: '공룡 부대', startText: '🦖 함께 달리기!', scoreName: '점',
      onStart: t => {
        this.coop = t; document.body.classList.add('coop'); this.startRun();
        t.onFriend = (f, id) => this.setPal(id, f ? f.st : null, f ? `${f.face} ${f.name}` : '');
        t.onBackToLobby = () => { this.clearPals(); this.toMenu(true); };
      },
      onExit: () => { this.coop = null; document.body.classList.remove('coop'); this.toMenu(); },
    });
  }
  private leaveCoop(): void { this.coop?.leave(); this.coop = null; document.body.classList.remove('coop'); this.clearPals(); }
  private setPal(id: string, st: { d: number; y: number } | null, label: string): void {
    let p = this.pals.get(id);
    if (!st) { if (p) { p.a.dispose(); p.tag.removeFromParent(); this.pals.delete(id); } return; }
    if (!p) {
      const a = new DinoActor(speciesById('trex'), this.assets, { scale: CONFIG.player.scale * 0.9 }), tag = nameTag(label, '#ffce3a', 1.6);
      a.play('Run', 0); this.scene.add(a.root, tag);
      p = { a, tag, x: 0, y: st.y, d: st.d, to: st, lane: [-3.2, 3.2, -6][this.pals.size % 3] }; this.pals.set(id, p);
    }
    p.to = st;
  }
  private clearPals(): void { for (const id of [...this.pals.keys()]) this.setPal(id, null, ''); }
  private stepPals(dt: number): void {
    const run = this.run; if (!run || !this.coop) return;
    const me = run.stats.distance;
    this.coop.pl({ d: me, y: run.player.y, s: this.state.score() });
    for (const p of this.pals.values()) {
      const k = Math.min(1, dt * 6); p.d += (p.to.d - p.d) * k; p.y += (p.to.y - p.y) * k;
      const x = run.player.x + Math.max(-14, Math.min(34, p.d - me));
      p.a.root.position.set(x, p.y, p.lane); p.a.update(dt);
      p.tag.position.set(x, p.y + 5.2, p.lane);
    }
  }

  pause(): void {
    if (this.state.phase !== 'playing') return;
    this.state.setPhase('paused');
    this.input.enabled = false;
    this.ui.show('pause');
  }

  resume(): void {
    if (this.state.phase !== 'paused') return;
    this.ui.show('none');
    this.input.clear();
    this.input.enabled = true;
    this.state.setPhase('playing');
    this.timer.update(); // 멈춰 있던 시간은 버린다
  }

  toMenu(keepCoop = false): void {
    if (!keepCoop) this.leaveCoop();
    this.disposeRun();
    this.particles.clear();
    this.text.clear();
    this.input.enabled = false;
    this.ui.setHud(false);
    this.ui.refreshMenu(this.save.data);
    this.ui.show('menu');
    if (!this.menuCast.length) this.buildMenuCast();
    this.state.setPhase('menu');
    this.needsRender = true;
  }

  private openScreen(id: 'dex' | 'upgrade' | 'settings'): void {
    if (id === 'dex') this.ui.renderDex(this.save.data);
    if (id === 'upgrade') this.ui.renderUpgrades(this.save.data, i => this.save.upgradeCost(i));
    if (id === 'settings') this.ui.renderSettings(this.save.data.settings);
    this.ui.show(id);
  }

  private toggleSetting(k: keyof Settings): void {
    const s = this.save.data.settings;
    if (k === 'quality') {
      s.quality = s.quality === 'high' ? 'low' : 'high';
      this.world?.setQuality(s.quality);
      this.resize();
    } else if (k === 'sound') {
      s.sound = !s.sound;
      this.audio.enabled = s.sound;
    } else s.showFps = !s.showFps;
    this.save.save();
    this.ui.renderSettings(s);
    if (!s.showFps) this.ui.setFps(null);
  }

  private finishRun(): void {
    const run = this.run!;
    const st = run.stats, data = this.save.data;
    data.gold += st.gold;
    data.gems += st.gems;
    for (const id of st.rescued) data.rescued[id] = (data.rescued[id] ?? 0) + 1;
    const score = this.state.score();
    const newBest = st.distance > data.best.distance || score > data.best.score;
    data.best.distance = Math.max(data.best.distance, Math.floor(st.distance));
    data.best.score = Math.max(data.best.score, score);
    data.best.runs++;
    if (st.cleared) data.best.clears++;
    this.save.save();
    this.input.enabled = false;
    this.ui.setHud(false);
    this.ui.showResult({ cleared: st.cleared, stats: st, score, newBest, totalGold: data.gold });
    this.state.setPhase('result');
    this.coop?.finish(score, st.cleared ? '🎉 클리어!' : `${Math.floor(st.distance)}m`);
    this.needsRender = true;
  }

  // ───────── 메뉴 배경 (주인공 + 구출한 친구들이 달리는 모습) ─────────
  private buildMenuCast(): void {
    this.clearMenuCast();
    const rescued = ALLY_SPECIES.filter(id => (this.save.data.rescued[id] ?? 0) > 0);
    const friends: SpeciesId[] = (rescued.length ? rescued : ALLY_SPECIES.slice(0, 2)).slice(0, 3);
    const hero = new DinoActor(speciesById('trex'), this.assets, { scale: CONFIG.player.scale });
    hero.root.position.set(4, 0, 0);
    this.menuCast.push(hero);
    friends.forEach((id, i) => {
      const a = new DinoActor(speciesById(id), this.assets, { scale: CONFIG.squad.babyScale });
      a.root.position.set(1 - i * 1.7, 0, [1.4, -1.2, 0.3][i]);
      this.menuCast.push(a);
    });
    for (const a of this.menuCast) {
      a.root.traverse(o => { o.castShadow = true; });
      a.play('Run', 0);
      a.setSpeed(0.6);
      this.scene.add(a.root);
    }
  }

  private clearMenuCast(): void {
    for (const a of this.menuCast) a.dispose();
    this.menuCast.length = 0;
  }

  private disposeRun(): void {
    this.run?.dispose();
    this.run = null;
  }

  // ───────── 루프 ─────────
  readonly frame = (time: number): void => {
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    const phase = this.state.phase;
    if (phase === 'playing') {
      if (this.input.takePause()) { this.pause(); this.render(); return; }
      this.step(dt);
    } else if (phase === 'menu') {
      const scroll = MENU_SPEED * dt;
      this.world?.update(dt, scroll);
      for (const a of this.menuCast) a.update(dt);
      this.rig.update(dt, -4, 0);
      this.needsRender = true;
    }
    // 일시정지/결과 화면은 화면이 바뀔 때만 다시 그린다
    if (this.needsRender) this.render();
    this.countFps(dt);
  };

  /** 게임 한 프레임 진행 (테스트에서 직접 호출할 수 있다) */
  step(dt: number): void {
    const run = this.run;
    if (!run) return;
    const scroll = run.update(dt);
    this.world?.update(dt, scroll);
    this.particles.update(dt, scroll);
    this.rig.update(dt, run.player.x, run.player.y);
    this.text.update(dt, scroll, this.size.w, this.size.h);
    this.ui.updateHud(run.stats, run.length);
    this.stepPals(dt);
    this.needsRender = true;
    if (run.done && this.state.phase === 'playing') this.finishRun();
  }

  private render(): void {
    this.renderer.render(this.scene, this.camera);
    this.needsRender = false;
  }

  private countFps(dt: number): void {
    if (!this.save.data.settings.showFps) return;
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.ui.setFps(Math.round(this.fpsFrames / this.fpsTime));
      this.fpsFrames = 0; this.fpsTime = 0;
    }
  }

  /** PC: 16:9 고정(레터박스) / 모바일: 화면 전체 */
  resize(): void {
    if (this.disposed) return;
    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const mobile = matchMedia('(pointer: coarse)').matches || vw < 820;
    let w = vw, h = vh;
    if (!mobile) { w = Math.min(vw, (vh * 16) / 9); h = (w * 9) / 16; }
    w = Math.floor(w); h = Math.floor(h);
    this.size = { w, h };
    this.stage.style.width = `${w}px`;
    this.stage.style.height = `${h}px`;
    const u = Math.max(3.2, Math.min(9, Math.min(h, w * 0.62) / 100));
    this.stage.style.setProperty('--u', `${u.toFixed(2)}px`);
    const q = this.save.data.settings.quality;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(q === 'high' ? Math.min(dpr, 2) : Math.min(dpr, mobile ? 1 : 1.25));
    this.renderer.setSize(w, h, false);
    this.rig.resize(w / h);
    this.needsRender = true;
    if (this.state.phase !== 'playing') this.render();
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.abort.abort();
    this.input.detach();
    this.ui.dispose();
    this.disposeRun();
    this.clearMenuCast();
    this.world?.dispose();
    this.world = null;
    this.particles.dispose();
    this.text.dispose();
    this.audio.dispose();
    this.assets.dispose();
    disposeDinoTemplates();
    disposeUnitGeometries();
    this.timer.dispose();
    this.renderer.dispose();
  }
}
