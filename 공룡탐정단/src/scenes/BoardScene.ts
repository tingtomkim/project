import * as THREE from 'three';
import { DinosaurModel, newAnim, type AnimState } from '../characters/DinosaurModel';
import { Geo, sharedMat, toon } from '../core/geo';
import { TAU, clamp, damp, lerp, rand } from '../core/util';
import { REGIONS, TILES, isSpot, regionOf, regionPos, spotTile, tilePos } from '../data/board';
import { caseById } from '../data/cases';
import { HATS } from '../data/config';
import { BASE, dinoById, speciesOf } from '../data/dinos';
import { EffectSystem } from '../effects/EffectSystem';
import { sfx } from '../audio/AudioManager';
import type { Game, Status } from '../game/Game';
import { save } from '../save/SaveManager';
import { buildVillage, type Village } from './Village';

const wait = (s: number) => new Promise<void>(r => setTimeout(r, s * 1000));
const AZ = 0.62, EL = 0.72; // 아이소메트릭 카메라 각도 (약 41도 내려다봄)
const DIR = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));
export const STATUS_ICON: Record<Status, string> = { unknown: '❓', suspect: '🤔', not: '❌', final: '⭐' };
export const STATUS_NAME: Record<Status, string> = { unknown: '미확인', suspect: '의심 중', not: '범인 아님', final: '최종 후보' };

interface Actor { m: DinosaurModel; a: AnimState; x: number; z: number; yaw: number; tx: number; tz: number; label: HTMLElement; idle: number; shake: number; home: [number, number] }
/** 주사위 면: +x,-x,+y,-y,+z,-z 에 그린 숫자와, 그 숫자가 위로 오는 회전 */
const FACES = [3, 4, 1, 6, 2, 5];
const UP: Record<number, THREE.Euler> = { 1: new THREE.Euler(0, 0, 0), 6: new THREE.Euler(Math.PI, 0, 0), 2: new THREE.Euler(-Math.PI / 2, 0, 0), 5: new THREE.Euler(Math.PI / 2, 0, 0), 3: new THREE.Euler(0, 0, Math.PI / 2), 4: new THREE.Euler(0, 0, -Math.PI / 2) };

export class BoardScene {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400); fx: EffectSystem; g: Game | null = null;
  private v!: Village; private theme = ''; private sun = new THREE.DirectionalLight(0xfff1d6, 2.3); private hemi = new THREE.HemisphereLight(0xdff4ff, 0x8a7a5a, 1.5);
  private board = new THREE.Group(); private tiles: THREE.Mesh[] = []; private tileMat: THREE.MeshToonMaterial[] = []; private markers: THREE.Group[] = [];
  suspects: Actor[] = []; dets: Actor[] = []; private thief = new THREE.Group(); private trail: THREE.Mesh[] = []; private thiefT = 0; private thiefAt = 0;
  private die: THREE.Mesh; private dieT = -1; private dieQ = new THREE.Quaternion(); private dieAxis = new THREE.Vector3(); private dieFrom = new THREE.Vector3();
  private loupe: THREE.Group; private loupeT = -1; private loupeAt = new THREE.Vector3();
  private arrows: THREE.Mesh[] = []; private targets: number[] = []; private time = 0;
  target = new THREE.Vector3(); dist = 34; private tgt = new THREE.Vector3(); private tdist = 34; private aspect = 1; free = false; menu = true; overview = false;
  private lbl: HTMLElement; private signs: HTMLElement[] = []; balloonUp = 0;

  constructor(private canvas: HTMLCanvasElement, labels: HTMLElement, public onTap: (p: { tile?: number; suspect?: number }) => void) {
    this.lbl = labels; this.fx = new EffectSystem(this.scene);
    this.sun.position.set(18, 34, 14); this.sun.castShadow = true; const sc = this.sun.shadow.camera; sc.left = sc.bottom = -38; sc.right = sc.top = 38; sc.far = 100; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.board);
    // 주사위
    const tex = FACES.map(n => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 128, 128); x.fillStyle = n === 1 ? '#e8433a' : '#23202e';
      const P: Record<number, number[][]> = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] };
      for (const [a, b] of P[n]) { x.beginPath(); x.arc(a, b, n === 1 ? 20 : 13, 0, TAU); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshToonMaterial({ map: t }); });
    this.die = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), tex); this.die.castShadow = true; this.die.visible = false; this.scene.add(this.die);
    // 조사용 큰 돋보기
    this.loupe = new THREE.Group(); const lg = new Geo().add(new THREE.TorusGeometry(1, 0.16, 8, 28), 0xd9a520).cyl(0.13, 0.16, 1.6, 0x6b3f1f, 0, -1.8, 0);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    this.loupe.add(new THREE.Mesh(lg.build(), sharedMat), lens); this.loupe.visible = false; this.scene.add(this.loupe);
    this.setTheme(save.theme); this.bindInput(); this.menuScene();
  }
  setTheme(theme: string) {
    if (theme === this.theme) return; this.theme = theme; if (this.v) this.v.group.removeFromParent();
    this.v = buildVillage(theme); this.scene.add(this.v.group);
    const sunset = theme === 'sunset';
    this.scene.background = new THREE.Color(sunset ? 0xffb38a : 0x9fdcf5); this.scene.fog = new THREE.Fog(sunset ? 0xffb38a : 0x9fdcf5, 120, 320);
    this.sun.color.set(sunset ? 0xffc89a : 0xfff1d6); this.hemi.color.set(sunset ? 0xffd9c0 : 0xdff4ff);
    for (const s of this.signs) s.remove(); this.signs = REGIONS.map(r => { const e = document.createElement('div'); e.className = 'lb sign'; e.innerHTML = `${r.icon} ${r.name}`; this.lbl.append(e); return e; });
  }
  setShadows(on: boolean) { this.sun.castShadow = on; }

  // ── 보드 준비 ──
  private clearBoard() {
    this.board.clear(); this.tiles = []; this.tileMat.forEach(m => m.dispose()); this.tileMat = []; this.markers = []; this.arrows = []; this.trail = [];
    for (const a of [...this.suspects, ...this.dets]) { a.m.dispose(); a.label.remove(); } this.suspects = []; this.dets = [];
  }
  private actor(id: string, look: Parameters<DinosaurModel['dress']>[0], x: number, z: number, scale: number, label: string, cls: string): Actor {
    const m = new DinosaurModel(speciesOf(id), speciesOf(id).scale * scale).dress(look); m.root.position.set(x, 0, z); this.board.add(m.root);
    const e = document.createElement('div'); e.className = 'lb ' + cls; e.innerHTML = label; this.lbl.append(e);
    return { m, a: newAnim(), x, z, yaw: Math.atan2(-x, -z), tx: x, tz: z, label: e, idle: rand(0, 5), shake: 0, home: [x, z] };
  }
  private suspectSlot(i: number, n: number): [number, number] {
    const region = i % 8, two = n > 8 && i >= 8, pair = n > 8 && i < n - 8; const [cx, cz] = regionPos(region), l = Math.hypot(cx, cz), ix = -cx / l, iz = -cz / l;
    const side = pair ? (two ? 1 : -1) * 1.9 : 0; return [cx + ix * 3.3 - iz * side, cz + iz * 3.3 + ix * side];
  }
  /** 메뉴 화면: 공룡들이 마을에서 노는 모습 */
  menuScene() {
    this.clearBoard(); this.g = null; this.menu = true; this.buildTiles(null);
    BASE.forEach((d, i) => { const [x, z] = this.suspectSlot(i, 8); this.suspects.push(this.actor(d.id, { hat: i === 2, glasses: i === 5, scarf: i === 6, bag: i === 1 }, x, z, 0.8, '', 'hide')); });
    const det = this.actor(save.detective, { detective: HATS.find(h => h.id === save.hat)?.color ?? HATS[0].color }, 0, 15, 0.7, '', 'hide'); this.dets.push(det);
    this.thief.visible = false;
  }
  setup(g: Game) {
    this.clearBoard(); this.g = g; this.menu = false; this.setTheme(g.theme); this.buildTiles(g);
    g.c.suspects.forEach((s, i) => { const [x, z] = this.suspectSlot(i, g.c.suspects.length);
      this.suspects.push(this.actor(s.dino, { ...s.acc, mud: s.mud }, x, z, 0.72, `<b>${s.nick}</b><i></i>`, 'sus')); });
    const hat = HATS.find(h => h.id === save.hat)?.color ?? HATS[0].color;
    g.players.forEach((p, i) => { const [x, z] = this.detPos(i, p.tile); this.dets.push(this.actor(p.dino, { detective: i ? [0x2f7fd0, 0x3f9b48, 0x9a5ad0][i - 1] : hat }, x, z, 0.8, g.players.length > 1 ? `탐정 ${i + 1}` : '탐정', 'det p' + i)); });
    this.buildThief(g); this.refresh(); this.focusPlayer(true);
  }
  private buildTiles(g: Game | null) {
    for (let t = 0; t < TILES; t++) {
      const [x, z] = tilePos(t), spot = isSpot(t), r = REGIONS[regionOf(t)];
      const mat = toon({ emissive: 0xffe066, emissiveIntensity: 0 }); this.tileMat.push(mat);
      const geo = new Geo().box(2.3, 0.36, 2.3, spot ? 0xffd84a : t === 0 ? 0xffffff : t % 2 ? 0xfff2d6 : 0xf5e3bc, 0, 0.2, 0, 0, 0, 0, 0.3);
      if (spot) geo.add(new THREE.TorusGeometry(1.25, 0.12, 6, 24), r.color, 0, 0.32, 0, Math.PI / 2);
      if (t === 0) geo.cyl(0.06, 0.06, 1.6, 0x6b4a2a, 0.8, 1, -0.8).box(0.7, 0.45, 0.05, 0xff5a5a, 1.15, 1.55, -0.8, 0, 0, 0, 0);
      const m = new THREE.Mesh(geo.build(), mat); m.position.set(x, 0, z); m.rotation.y = Math.atan2(x, z); m.receiveShadow = true; m.userData.tile = t; this.board.add(m); this.tiles.push(m);
      if (spot) { const k = new THREE.Group(), lg = new Geo().add(new THREE.TorusGeometry(0.42, 0.09, 6, 18), 0xffc21a).cyl(0.06, 0.07, 0.6, 0x8a5a30, 0.42, -0.42, 0, 0, 0, 0.8);
        k.add(new THREE.Mesh(lg.build(), sharedMat)); k.position.set(x, 1.6, z); this.board.add(k); this.markers.push(k); }
      const ar = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 4), new THREE.MeshBasicMaterial({ color: 0xff7a2f })); ar.rotation.x = Math.PI; ar.position.set(x, 1.6, z); ar.visible = false; this.board.add(ar); this.arrows.push(ar);
    }
    if (!g) this.markers.forEach(k => k.visible = false);
  }
  /** 범인(정체를 숨긴 망토) 과 도망 발자국 */
  private buildThief(g: Game) {
    this.thief.clear(); const tg = new Geo().cone(0.9, 1.9, 0x6a4a9a, 0, 0.95, 0, 0, 0, 0, 10).ball(0.6, 0.58, 0.6, 0x7a5aaa, 0, 2, 0).ball(0.42, 0.36, 0.2, 0x2a1f3a, 0, 2, 0.42)
      .ball(0.11, 0.13, 0.06, 0xffffff, -0.15, 2.05, 0.58).ball(0.11, 0.13, 0.06, 0xffffff, 0.15, 2.05, 0.58).ball(0.45, 0.4, 0.45, 0xd9b98a, -0.75, 1.1, -0.2);
    this.thief.add(new THREE.Mesh(tg.build(), sharedMat)); this.thief.children[0].castShadow = true; this.thief.visible = true; this.board.add(this.thief);
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.emojiTex(caseById(g.c.type).icon), depthTest: false })); icon.position.set(-0.75, 1.9, -0.2); icon.scale.setScalar(0.9); this.thief.add(icon);
    this.thiefAt = g.turn; this.thiefT = g.turn; this.layTrail();
  }
  private thiefPath(u: number): [number, number] {
    const g = this.g!, [cx, cz] = regionPos(caseById(g.c.type).region), l = Math.hypot(cx, cz), sx = cx / l * 9.5, sz = cz / l * 8.5, ex = -1, ez = 0.2;
    const mx = (sx + ex) / 2 + sz * 0.25, mz = (sz + ez) / 2 - sx * 0.25, a = 1 - u; return [a * a * sx + 2 * a * u * mx + u * u * ex, a * a * sz + 2 * a * u * mz + u * u * ez];
  }
  private layTrail() {
    for (const m of this.trail) m.removeFromParent(); this.trail = []; const n = this.g!.turnsMax;
    for (let i = 0; i <= n; i++) { const [x, z] = this.thiefPath(i / n), m = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), new THREE.MeshBasicMaterial({ color: 0x6a4a9a, transparent: true, opacity: 0.5 }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, z); this.board.add(m); this.trail.push(m); }
  }
  private emojiTex(e: string) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.font = '100px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  private detPos(i: number, tile: number): [number, number] { const [x, z] = tilePos(tile), n = this.g?.players.length ?? 1, o = n > 1 ? (i - (n - 1) / 2) * 0.8 : 0; return [x + o, z + o * 0.4]; }

  /** 게임 상태를 화면에 반영 (상태 표시, 조사 지점, 범인 위치) */
  refresh() {
    const g = this.g; if (!g) return;
    this.suspects.forEach((s, i) => { const st = g.status[i]; s.label.className = 'lb sus ' + st; s.label.querySelector('i')!.textContent = STATUS_ICON[st]; s.m.setFade(st === 'not' ? 0.45 : 1); });
    this.markers.forEach((k, r) => k.visible = !g.done[r]);
    if (g.turnsMax + 1 !== this.trail.length) this.layTrail();
    this.trail.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.set(i <= g.turn ? 0x6a4a9a : 0xffffff));
    this.thiefAt = g.turn; this.dets.forEach((d, i) => d.label.classList.toggle('cur', i === g.cur && g.phase !== 'over'));
  }
  showTargets(tiles: number[]) { this.targets = tiles; this.arrows.forEach((a, i) => a.visible = tiles.includes(i)); }
  // ── 카메라 ──
  resize(w: number, h: number) { this.aspect = w / h; this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); }
  private fit() { return this.aspect < 1 ? clamp(0.95 / this.aspect, 1, 2.1) : 1; }
  look(x: number, z: number, d: number) { this.tgt.set(x, 0, z); this.tdist = d * (this.aspect < 0.8 ? 1.25 : 1); this.free = false; }
  focusPlayer(snap = false) {
    if (!this.g) return; const p = this.dets[this.g.cur]; if (!p) return;
    this.overview ? this.showAll() : this.look(p.x * 0.7, p.z * 0.7 + 1, 44);
    if (snap) { this.target.copy(this.tgt); this.dist = this.tdist; }
  }
  showAll() { this.tgt.set(0, 0, 1); this.tdist = 62 * this.fit(); this.free = false; }
  // ── 연출 ──
  async rollDice(v: number) {
    const p = this.dets[this.g!.cur]; sfx('dice');
    this.dieFrom.set(p.x + DIR.x * 2 + 2.2, 0, p.z + DIR.z * 2 - 1); this.dieQ.setFromEuler(UP[v]).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), AZ + rand(-0.3, 0.3)));
    this.dieAxis.set(rand(-1, 1), rand(-0.3, 0.3), rand(-1, 1)).normalize(); this.dieT = 0; this.die.visible = true;
    await wait(1.15); sfx('land'); this.fx.burst(this.die.position.x, 0.6, this.die.position.z, [0xffffff, 0xffe066], 10, 'star', 3, 0.15);
  }
  hideDie() { this.die.visible = false; this.dieT = -1; }
  async walk(i: number, path: number[]) {
    const d = this.dets[i]; this.hideDie(); this.showTargets([]);
    for (const t of path) {
      const [x, z] = this.detPos(i, t); d.tx = x; d.tz = z; this.look(x * 0.7, z * 0.7 + 1, 42);
      for (let k = 0; k < 40 && Math.hypot(d.x - x, d.z - z) > 0.15; k++) await wait(0.02);
      sfx('step'); this.fx.puff(x, 0.4, z, 0xe8d3a0, 2, 0.25, 0.6);
    }
  }
  async investigate(region: number) {
    const t = spotTile(region), [x, z] = tilePos(t), d = this.dets[this.g!.cur];
    this.look(x, z + 1, 20); d.a.eat = 1; this.loupeAt.set(x, 2.2, z); this.loupeT = 0; this.loupe.visible = true; sfx('loupe');
    await wait(1.5); this.loupe.visible = false; this.loupeT = -1; sfx('clue');
    this.fx.burst(x, 1.5, z, [0xffd23a, 0xffffff, 0xff9fc8], 28, 'star', 6, 0.25); this.fx.ring(x, z, 3, 0xffd23a, 0.6);
  }
  /** 범인 아님으로 뒤집힌 공룡들: 기뻐서 폴짝 */
  cheer(ids: number[]) { ids.forEach((i, k) => setTimeout(() => { const s = this.suspects[i]; if (!s) return; s.a.surp = 1; sfx('flip'); this.fx.burst(s.x, 2, s.z, [0x7ae07a, 0xffffff], 10, 'star', 3, 0.18); }, k * 160)); }
  async thiefStep() {
    if (!this.g) return; sfx('thief'); const [x, z] = this.thiefPath(Math.min(1, this.g.turn / this.g.turnsMax)); this.fx.puff(x, 0.5, z, 0xb9a0e0, 4, 0.3, 0.8); this.refresh();
  }
  async accuse(i: number, correct: boolean) {
    const s = this.suspects[i]; this.look(s.x, s.z + 1, 16); await wait(0.9);
    if (correct) {
      s.a.surp = 1; sfx('surprise'); await wait(0.5);
      this.fx.burst(s.x, 2.5, s.z, [0xffd23a, 0xff6b8a, 0x6fc0ff, 0x7ae07a], 60, 'star', 9, 0.3); this.fx.ring(s.x, s.z, 5, 0xffd23a, 0.8);
      const it = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.emojiTex(caseById(this.g!.c.type).icon), depthTest: false })); it.scale.setScalar(1.6); it.position.set(s.x, 2, s.z); this.board.add(it);
      for (let k = 0; k <= 30; k++) { it.position.y = 2 + Math.sin(k / 30 * Math.PI / 2) * 2.4; await wait(0.02); }
      this.thief.visible = false; for (const d of this.dets) d.a.victory = true; await wait(0.6);
    } else { s.shake = 1.2; await wait(1.3); }
  }
  async escape() {
    if (!this.g) return; this.thiefT = this.g.turn; const [x, z] = this.thiefPath(1); this.look(x, z + 2, 30); for (const d of this.dets) d.a.tired = true; await wait(1); this.balloonUp = 0.001; await wait(2.6);
  }
  // ── 입력: 끌어서 이동, 휠·두 손가락으로 확대, 짧게 누르면 선택 ──
  private bindInput() {
    const pts = new Map<number, { x: number; y: number }>(); let moved = 0, pinch = 0, sx = 0, sy = 0;
    const c = this.canvas;
    c.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; sx = e.clientX; sy = e.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p || this.menu) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.zoom(pinch / d); pinch = d; return; }
      if (moved < 8) return; const k = this.dist / innerHeight * 0.9, ca = Math.cos(AZ), sa = Math.sin(AZ);
      this.tgt.x -= (dx * ca + dy * sa / Math.sin(EL) * 0.6) * k; this.tgt.z -= (-dx * sa + dy * ca / Math.sin(EL) * 0.6) * k; this.tgt.x = clamp(this.tgt.x, -30, 30); this.tgt.z = clamp(this.tgt.z, -28, 28); this.free = true;
    });
    const up = (e: PointerEvent) => { const was = pts.size; pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (was === 1 && moved < 10 && Math.hypot(e.clientX - sx, e.clientY - sy) < 12) this.tap(e.clientX, e.clientY); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', e => pts.delete(e.pointerId));
    c.addEventListener('wheel', e => { if (!this.menu) this.zoom(e.deltaY > 0 ? 1.12 : 0.9); }, { passive: true });
  }
  private zoom(k: number) { this.tdist = clamp(this.tdist * k, 14, 75 * this.fit()); this.free = true; }
  private ray = new THREE.Raycaster();
  private tap(x: number, y: number) {
    if (!this.g) return;
    this.ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera);
    let best = -1, bd = 1e9; // 공룡: 화면에서 가까운 것
    this.suspects.forEach((s, i) => { const p = new THREE.Vector3(s.x, 1.2, s.z).project(this.camera), d = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y); if (d < bd) { bd = d; best = i; } });
    const hit = this.ray.intersectObjects(this.tiles, false)[0];
    if (hit && this.targets.includes(hit.object.userData.tile)) return this.onTap({ tile: hit.object.userData.tile });
    if (this.targets.length) { // 반짝이는 칸 근처를 누르면 그 칸으로
      let bt = -1, btd = 60; for (const t of this.targets) { const [tx, tz] = tilePos(t), p = new THREE.Vector3(tx, 0.3, tz).project(this.camera), d = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y); if (d < btd) { btd = d; bt = t; } }
      if (bt >= 0) return this.onTap({ tile: bt });
    }
    if (best >= 0 && bd < 70) this.onTap({ suspect: best });
  }

  update(dt: number) {
    this.time += dt; const T = this.time;
    // 카메라
    if (this.menu) { const a = T * 0.06; this.target.set(0, 0, 0); this.dist = 62 * this.fit(); this.camera.position.set(Math.sin(a + AZ) * Math.cos(0.75) * this.dist, Math.sin(0.75) * this.dist, Math.cos(a + AZ) * Math.cos(0.75) * this.dist); this.camera.lookAt(0, this.aspect < 1 ? -14 : -2, 0); }
    else {
      this.target.x = damp(this.target.x, this.tgt.x, 4, dt); this.target.z = damp(this.target.z, this.tgt.z, 4, dt); this.dist = damp(this.dist, this.tdist, 4, dt);
      const sh = this.fx.shakeV; this.camera.position.copy(this.target).addScaledVector(DIR, this.dist); this.camera.position.x += Math.sin(T * 60) * sh * 0.3; this.camera.lookAt(this.target);
    }
    // 공룡들
    const all = [...this.suspects, ...this.dets];
    for (const s of all) {
      const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz), sp = 7.5 * dt;
      if (d > 0.05) { s.x += dx / Math.max(d, sp) * Math.min(sp, d); s.z += dz / Math.max(d, sp) * Math.min(sp, d); s.yaw = Math.atan2(dx, dz); s.a.move = 1; s.a.run = false; }
      else { s.a.move = 0; if (this.dets.includes(s) || this.menu) s.yaw = lerp(s.yaw, AZ, 0); }
      if (this.suspects.includes(s) && d < 0.05) { // 제자리에서 두리번
        s.idle -= dt; if (s.idle < 0) { s.idle = rand(2, 6); const [hx, hz] = s.home; if (this.menu || (this.g && this.g.status[this.suspects.indexOf(s)] !== 'not')) { s.tx = hx + rand(-0.8, 0.8); s.tz = hz + rand(-0.8, 0.8); } }
        if (d < 0.05 && s.a.move === 0) s.yaw = damp(s.yaw, Math.atan2(this.camera.position.x - s.x, this.camera.position.z - s.z) * 0.6 + s.yaw * 0.4, 1.5, dt);
      }
      s.a.surp = Math.max(0, s.a.surp - dt * 1.6); s.a.eat = Math.max(0, s.a.eat - dt * 0.7);
      let yaw = s.yaw; if (s.shake > 0) { s.shake -= dt; yaw += Math.sin(s.shake * 22) * 0.5; }
      s.m.root.position.set(s.x, 0, s.z); s.m.root.rotation.y = yaw; s.m.animate(dt, s.a);
    }
    // 조사 지점 돋보기, 화살표, 칸 반짝임
    this.markers.forEach((k, i) => { k.position.y = 1.7 + Math.sin(T * 3 + i) * 0.2; k.rotation.y = T * 1.5; });
    this.arrows.forEach((a, i) => { if (a.visible) { a.position.y = 1.4 + Math.abs(Math.sin(T * 5)) * 0.5; a.rotation.y = T * 3; } });
    this.tileMat.forEach((m, i) => m.emissiveIntensity = this.targets.includes(i) ? 0.35 + Math.sin(T * 6) * 0.25 : 0);
    // 범인
    if (this.g && this.thief.visible) {
      this.thiefT = damp(this.thiefT, this.thiefAt, 2.5, dt); const u = Math.min(1, this.thiefT / this.g.turnsMax), [x, z] = this.thiefPath(u), [x2, z2] = this.thiefPath(Math.min(1, u + 0.02));
      this.thief.position.set(x, Math.abs(Math.sin(T * 6)) * 0.12 + this.balloonUp * 6, z); this.thief.rotation.y = Math.atan2(x2 - x, z2 - z);
    }
    if (this.balloonUp > 0) this.balloonUp = Math.min(3, this.balloonUp + dt * 0.5);
    this.v.balloon.position.y = Math.sin(T * 1.2) * 0.15 + this.balloonUp * 6;
    // 주사위
    if (this.dieT >= 0) {
      this.dieT += dt; const u = Math.min(1, this.dieT / 1.1), e = 1 - (1 - u) ** 3;
      const h = u < 0.55 ? Math.sin(u / 0.55 * Math.PI) * 3.2 : Math.abs(Math.sin((u - 0.55) / 0.45 * Math.PI * 2)) * 0.6 * (1 - u);
      this.die.position.set(this.dieFrom.x + (1 - e) * DIR.x * 2.5, 0.9 + h, this.dieFrom.z + (1 - e) * DIR.z * 2.5);
      this.die.quaternion.copy(this.dieQ).multiply(new THREE.Quaternion().setFromAxisAngle(this.dieAxis, (1 - e) * 4 * TAU));
    }
    if (this.loupeT >= 0) { this.loupeT += dt; const t = this.loupeT * 3; this.loupe.position.set(this.loupeAt.x + Math.sin(t) * 1.3, this.loupeAt.y + Math.sin(t * 2) * 0.25, this.loupeAt.z + Math.sin(t * 2) * 0.6); this.loupe.lookAt(this.camera.position); this.loupe.rotateZ(0.6); }
    // 풍경 움직임
    const lm = this.v.lava.material as THREE.MeshBasicMaterial; lm.color.setHSL(0.06, 1, 0.55 + Math.sin(T * 2) * 0.06);
    if (Math.random() < dt * 2) this.fx.puff(this.v.smoke[0] + rand(-0.5, 0.5), this.v.smoke[1], this.v.smoke[2], 0xdedad4, 1, 0.5, 1.4);
    if (Math.random() < dt * 3) this.fx.puff(this.v.fountain[0], 2.2, this.v.fountain[1], 0xbfeeff, 1, 0.18, 2);
    this.v.waters.forEach((w, i) => w.position.y = (i ? 0.14 : 0.62) + Math.sin(T * 2 + i) * 0.02);
    const f = this.v.fish, fu = (T % 5) / 1.2; f.position.y = fu < 1 ? Math.sin(fu * Math.PI) * 1.5 - 0.2 : -1; f.rotation.x = (fu - 0.5) * 2;
    this.fx.update(dt); this.labels();
  }
  private v3 = new THREE.Vector3();
  private place(e: HTMLElement, x: number, y: number, z: number) {
    const p = this.v3.set(x, y, z).project(this.camera), sx = (p.x + 1) / 2 * innerWidth, sy = (1 - p.y) / 2 * innerHeight, on = p.z < 1 && sx > -80 && sx < innerWidth + 80 && sy > -40 && sy < innerHeight + 40;
    e.style.display = on ? '' : 'none'; if (on) e.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`;
  }
  private labels() {
    const far = this.dist > 48;
    this.suspects.forEach(s => this.place(s.label, s.x, s.m.rig.height * s.m.root.scale.y + 0.4, s.z));
    this.dets.forEach(s => this.place(s.label, s.x, s.m.rig.height * s.m.root.scale.y + 0.6, s.z));
    this.signs.forEach((e, i) => { const [x, z] = regionPos(i); this.place(e, x, 5.5, z); e.classList.toggle('far', far); e.hidden = !this.g && !this.menu; });
  }
}
