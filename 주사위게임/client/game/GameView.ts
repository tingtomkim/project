/** 게임 화면: 규칙 엔진이 준 사건(GameEvent)을 순서대로 연출한다 */
import * as T from 'three';
import { BALANCE } from '../../shared/balance.ts';
import { sharkLevel } from '../../shared/engine.ts';
import type { GameEvent, GameState, MoveHow } from '../../shared/types.ts';
import { Dice } from '../animations/Dice';
import { Fx } from '../animations/Fx';
import { audio, type Sfx } from '../audio/Audio';
import { Actor } from '../characters/Actor';
import { charById } from '../characters/characters';
import { Board } from '../maps/Board';
import { boat, dolphin, horse, log, mesh, croc } from '../obstacles/props';
import { GeoBuilder } from '../characters/GeoBuilder';
import { lights, type View } from './Stage';

const ease = (k: number) => k * k * (3 - 2 * k), clamp = T.MathUtils.clamp;
const DUST = [0xe8d5a8, 0xfff1cf], WATER = [0xffffff, 0xbfeaff, 0x7fd0f5], CONFETTI = [0xff5f8f, 0xffd23f, 0x62d26f, 0x4fb3e8, 0xb79bff];
export interface Hooks { hud(s: GameState): void; banner(text: string | null): void; rolling(id: string | null): void }

function label(text: string, me: boolean) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 72; const c = cv.getContext('2d')!;
  c.font = '40px Jua, sans-serif'; const w = Math.min(248, c.measureText(text).width + 36); c.fillStyle = me ? '#ff6b35' : 'rgba(18,48,58,.85)'; c.beginPath(); c.roundRect(128 - w / 2, 6, w, 58, 28); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 38, 220);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); s.scale.set(2, .56, 1); s.renderOrder = 10; return s;
}
interface Unit { a: Actor; tag: T.Sprite; off: T.Vector3; bubble: T.Mesh; croc: T.Object3D | null }

export class GameView implements View {
  scene = new T.Scene(); camera = new T.PerspectiveCamera(38, 1, .1, 400); overlay: { scene: T.Scene; camera: T.PerspectiveCamera };
  board: Board; vis: GameState; dice = new Dice(); overview = false;
  private units = new Map<string, Unit>(); private fx: Fx; private tweens: { t: number; ms: number; fn: (k: number) => void; done: () => void }[] = [];
  private focus = new T.Vector3(); private look: T.Vector3 | null = null; private pan = new T.Vector3(); private zoom = 1; private shake = 0; private t = 0; private portrait = false; private aspect = 1; private close = 0;
  private arrow: T.Mesh; private follow: (p: T.Vector3) => void; private off: (() => void)[] = []; private rate = 1; private sharkY = -.35; private jaw = 0;

  constructor(state: GameState, private me: string, canvas: HTMLElement, private hooks: Hooks) {
    this.vis = structuredClone(state); const sea = state.mode === 'shark';
    this.follow = lights(this.scene, sea ? 0x8fd8ff : 0xa8e4ff); this.scene.fog = new T.Fog(sea ? 0x8fd8ff : 0xa8e4ff, 60, 130);
    this.board = new Board(state.map); this.scene.add(this.board.group); this.fx = new Fx(this.scene);
    this.overlay = { scene: this.dice.scene, camera: this.dice.camera };
    const bub = new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .3, depthWrite: false });
    state.players.forEach((p, i) => {
      const a = new Actor(charById(p.charId), p.stage, 1.35), n = state.players.length, ang = i / n * 6.28 + .8;
      a.swim = sea; a.urge = p.urge; this.scene.add(a.root);
      const tag = label(p.id === me ? '나' : p.name, p.id === me); this.scene.add(tag);
      const bubble = new T.Mesh(new T.SphereGeometry(1.25, 20, 14), bub); this.scene.add(bubble);
      this.units.set(p.id, { a, tag, off: n > 1 ? new T.Vector3(Math.cos(ang) * .72, 0, Math.sin(ang) * .6) : new T.Vector3(), bubble, croc: null });
    });
    this.arrow = mesh(new GeoBuilder().cone(.3, .5, 0xffd23f, 0, 0, 0, { r: [Math.PI, 0, 0], glow: true }, 4), false); this.scene.add(this.arrow);
    this.sync(state); this.focus.copy(this.target()); this.input(canvas);
  }
  // ------------------------------------------------------------ 보조
  private P(id: string) { return this.vis.players.find(p => p.id === id)!; }
  private U(id: string) { return this.units.get(id)!; }
  private spot(id: string, pos: number) { const v = this.board.pts[pos].clone().add(this.U(id).off); if (this.board.sea) v.y = -.3; return v; }
  private tween(ms: number, fn: (k: number) => void) { return new Promise<void>(done => this.tweens.push({ t: 0, ms: ms / this.rate / BALANCE.anim.speed, fn, done })); }
  private wait(ms: number) { return this.tween(ms, () => {}); }
  private face(a: Actor, to: T.Vector3) { const dx = to.x - a.root.position.x, dz = to.z - a.root.position.z; if (Math.hypot(dx, dz) > .01) a.root.rotation.y = Math.atan2(dx, dz); }
  private hud() { this.hooks.hud(this.vis = { ...this.vis }); }
  private nextFace(id: string) { const p = this.P(id); this.face(this.U(id).a, this.spot(id, Math.min(p.pos + 1, this.board.pts.length - 1))); }

  /** 연출 없이 상태를 그대로 맞춘다 (재접속·밀린 연출 건너뛰기) */
  sync(s: GameState) {
    this.vis = structuredClone(s);
    for (const p of s.players) { const u = this.U(p.id), won = p.status === 'win'; u.a.urge = won ? 0 : p.urge; if (!won) u.a.root.position.copy(this.spot(p.id, p.pos)); if (p.status === 'play') this.nextFace(p.id); if (p.status === 'out') { if (p.urge < 100) u.a.root.visible = u.tag.visible = false; else if (u.a.emoting !== 'lose') u.a.emote('lose'); } this.trapCroc(p.id); }
    this.hooks.hud(this.vis);
  }
  private trapCroc(id: string) {
    const u = this.U(id), p = this.P(id), on = p.stop > 0 && p.status === 'play' && this.vis.map.tiles[p.pos].kind === 'croc';
    if (on && !u.croc) { const c = croc(); u.croc = c.o; c.jaw!.rotation.x = -.35; this.scene.add(c.o); c.o.position.copy(u.a.root.position).add(new T.Vector3(1.15, .35, -.75)); c.o.rotation.y = -1; const b = this.board.props.get(p.pos); if (b) b.o.visible = false; }
    else if (!on && u.croc) { u.croc.removeFromParent(); u.croc = null; for (const [i, b] of this.board.props) if (this.vis.map.tiles[i].kind === 'croc') b.o.visible = true; }
  }

  /** 시작 안내: 도착점을 보여 주고(상어 모드는 상어도) 출발점으로 돌아온다 */
  async intro() {
    const sea = this.board.sea, n = this.board.pts.length - 1; this.look = this.board.goal.position.clone(); this.focus.copy(this.look).setY(0);
    this.hooks.banner(sea ? `무인도까지 ${n}칸! 상어보다 빨리!` : `화장실까지 ${n}칸! 참을 수 있을까?`); await this.wait(1500);
    if (sea) { this.look = this.board.at(this.vis.shark!.pos).clone(); await this.wait(1100); this.hooks.banner('상어가 나타났다!'); audio.play('roar'); this.shake = .2; this.jaw = 1; await this.wait(1000); this.jaw = 0; }
    this.hooks.banner(null); this.look = null; await this.wait(700);
  }
  // ------------------------------------------------------------ 사건 연출
  async play(events: GameEvent[]) {
    for (const e of events) { await this.one(e); this.hud(); }
    this.rate = 1; this.look = null;
  }
  private async one(e: GameEvent) {
    switch (e.t) {
      case 'roll': {
        const bot = this.P(e.p).bot; this.rate = bot ? 1.45 : 1; this.pan.set(0, 0, 0); this.close = 0;
        this.hooks.rolling(e.p); audio.play('dice'); this.dice.roll(e.pair ?? [e.value]); await new Promise<void>(r => this.tweens.push({ t: 0, ms: 1200, fn: () => {}, done: r }));
        audio.play('land'); this.hooks.banner(`${e.value}${e.bonus ? ` + ${e.bonus}` : ''}`); const p = this.P(e.p); p.diceBonus = 0; if (e.pair) p.lucky = Math.max(0, p.lucky - 1);
        await this.wait(560); this.hooks.banner(null); this.hooks.rolling(null); break;
      }
      case 'move': await this.move(e.p, e.from, e.to, e.how); this.P(e.p).pos = e.to; if (this.P(e.p).status === 'play') this.nextFace(e.p); break;
      case 'tile': await this.tile(e.p, e.kind, e.text); break;
      case 'block': this.P(e.p).shield = Math.max(0, this.P(e.p).shield - (this.P(e.p).invincible ? 0 : 1)); audio.play('shield'); this.fx.burst(this.mid(e.p), [0x9fe8ff, 0xffffff], 24, 4); this.hooks.banner('막았다!'); await this.wait(800); this.hooks.banner(null); break;
      case 'urge': {
        const u = this.U(e.p), p = this.P(e.p), up = e.to > e.from; p.urge = e.to; this.hud();
        if (up && e.to >= 70 && e.p === this.me) audio.play('warn');
        if (!up) audio.play('bonus'); else if (e.to >= 60 && e.from < 60) u.a.emote('shock');
        await this.tween(up ? 520 : 700, k => { u.a.urge = e.from + (e.to - e.from) * k; });
        if (e.p === this.me) audio.tension = clamp((e.to - 40) / 60, 0, 1); break;
      }
      case 'stop': this.P(e.p).stop = e.turns; this.U(e.p).a.emote('hurt'); this.trapCroc(e.p); await this.wait(450); break;
      case 'skip': {
        this.look = this.U(e.p).a.root.position; this.vis.current = this.vis.players.findIndex(p => p.id === e.p); this.hud();
        await this.wait(350); this.hooks.banner(`${this.P(e.p).name} 쉬는 중! ${e.left ? `${e.left}턴 남았어요` : '다음엔 움직일 수 있어요'}`); this.U(e.p).a.emote('hurt'); audio.play('bonk'); this.shake = .15;
        await this.wait(950); this.hooks.banner(null); this.P(e.p).stop = e.left; this.trapCroc(e.p); break;
      }
      case 'gain': { const p = this.P(e.p); if (e.what === 'shield') p.shield++; if (e.what === 'dice') p.diceBonus = BALANCE.bonus.dice; if (e.what === 'invincible') p.invincible = BALANCE.event.invincible; if (e.what === 'safe') p.safe = BALANCE.sea.turtleSafe; audio.play('shield'); this.fx.burst(this.mid(e.p), CONFETTI, 18, 3); await this.wait(400); break; }
      case 'shark': await this.shark(e.from, e.to); break;
      case 'guard': this.P(e.p).safe = 0; audio.play('shield'); this.shake = .3; this.fx.burst(this.mid(e.p), WATER, 30, 5); this.hooks.banner('거북이가 상어를 막았다!'); if (this.P(e.p).invincible) this.hooks.banner('무적! 상어가 튕겨 나갔다!'); await this.wait(900); this.hooks.banner(null); break;
      case 'out': await this.out(e.p, e.cause); break;
      case 'win': await this.win(e.p); break;
      case 'turn': { this.look = null; this.vis.current = this.vis.players.findIndex(p => p.id === e.p); const c = this.P(e.p); this.vis.turn++; if (c.invincible) c.invincible--; if (c.safe) c.safe--; if (e.p === this.me) audio.play('turn'); await this.wait(150); break; }
    }
  }
  private mid(id: string) { const v = this.U(id).a.root.position.clone(); v.y += .8; return v; }

  private async move(id: string, from: number, to: number, how: MoveHow) {
    const u = this.U(id), a = u.a, sea = this.board.sea, pts = this.board.pts, pos = a.root.position; this.look = pos;
    const path = async (ms: number, hop: number, sfx: Sfx | null, fwd = true, spin = 0) => {
      const d = Math.sign(to - from);
      for (let i = from; i !== to; i += d) {
        const s = pos.clone(), q = this.spot(id, i + d); if (fwd) this.face(a, q);
        if (sfx) audio.play(sea && sfx === 'step' ? 'splash' : sfx);
        await this.tween(ms, k => { pos.lerpVectors(s, q, k); const h = Math.sin(k * Math.PI) * hop; pos.y = s.y + (q.y - s.y) * k + h; a.anim.air = hop > .2 && k > .08 && k < .92; a.anim.speed = 6; if (spin) a.anim.spin += spin; });
        this.P(id).pos = i + d; this.fx.burst(q.clone().setY(.1), sea ? WATER : DUST, hop > .2 ? 5 : 3, 1.8, .18);
        if (how === 'walk' && Math.abs(i + d - to) % 2 === 0) this.hud();
      }
      a.anim.speed = 0; a.anim.air = false; a.anim.spin = 0;
    };
    /** 탈것: 말·돌고래·보트 */
    const ride = async (o: T.Object3D, y: number, ms: number, sfx: Sfx) => {
      const b = this.board.props.get(from); if (b) b.o.visible = false; this.scene.add(o); audio.play(sfx);
      const base = new T.Vector3().copy(pos), lift = this.tween(250, k => { pos.y = base.y + y * k; o.position.set(pos.x, sea ? 0 : .22, pos.z); }); await lift;
      const tick = this.tween(1e6, () => {}); void tick; const rider = this.tweens.at(-1)!;
      rider.fn = () => { o.position.set(pos.x, (sea ? -.05 : .22) + Math.abs(Math.sin(this.t * 14)) * .18, pos.z); o.rotation.y = a.root.rotation.y; };
      for (let i = from; i < to; i++) { const s = pos.clone(), q = this.spot(id, i + 1); q.y += y; this.face(a, q); if (i % 2 === 0) audio.play(sfx); await this.tween(ms, k => { pos.lerpVectors(s, q, k); pos.y = q.y + Math.abs(Math.sin(this.t * 14)) * .18; }); this.P(id).pos = i + 1; this.fx.burst(q.clone().setY(.1), sea ? WATER : DUST, 8, 2.6, .22); }
      this.tweens.splice(this.tweens.indexOf(rider), 1); const s = pos.clone(), q = this.spot(id, to); await this.tween(220, k => { pos.lerpVectors(s, q, k); }); o.removeFromParent(); if (b) b.o.visible = true;
    };
    const along = async (h: number, ms: number) => { const cv = this.board.arc(from, to, h); audio.play('slide'); let last = pos.clone(); await this.tween(ms, k => { const p = cv.getPoint(ease(k)); if (k > .02) this.face(a, p); pos.copy(p); pos.y += h > .3 ? .3 : sea ? -.2 : 0; last = p; a.anim.air = k < .95; }); void last; pos.copy(this.spot(id, to)); a.anim.air = false; this.fx.burst(pos.clone(), sea ? WATER : DUST, 12, 3); };
    switch (how) {
      case 'walk': await path(BALANCE.anim.stepMs, sea ? .12 : .55, 'step'); break;
      case 'run': a.anim.run = true; await path(BALANCE.anim.stepMs * .65, sea ? .1 : .3, 'step'); a.anim.run = false; break;
      case 'back': audio.play('bonk'); a.emote('hurt'); await path(230, .12, 'slide', false, .12); break;
      case 'whirl': audio.play('fall'); await this.tween(700, k => { a.anim.spin = k * 14; }); await path(230, 0, 'splash', false, .2); break;
      case 'ice': await path(260, 0, 'slide', false, .1); break;
      case 'horse': await ride(horse().o, .95, 170, 'horse'); break;
      case 'dolphin': await ride(dolphin().o, .55, 180, 'splash'); break;
      case 'boat': await ride(boat().o, .6, 240, 'splash'); break;
      case 'slide': await along(1.1, 1000); break;
      case 'short': await along(.8, 1100); break;
      case 'drift': { const o = log().o; this.scene.add(o); const cv = this.board.arc(from, to, .05); audio.play('slide'); await this.tween(1200, k => { const p = cv.getPoint(ease(k)); if (k > .02) this.face(a, p); o.position.copy(p); o.rotation.y = a.root.rotation.y; pos.copy(p); pos.y = .25; }); o.removeFromParent(); pos.copy(this.spot(id, to)); break; }
      case 'swap': { const s = pos.clone(), q = this.spot(id, to); audio.play('event'); await this.tween(800, k => { pos.lerpVectors(s, q, ease(k)); pos.y += Math.sin(k * Math.PI) * 4; a.anim.spin = k * 12.56; a.anim.air = true; }); a.anim.spin = 0; a.anim.air = false; break; }
      case 'fall': {
        audio.play('fall'); a.emote('shock'); const s = pos.clone(); await this.tween(500, k => { pos.x = s.x + (pts[from].x - s.x) * k; pos.z = s.z + (pts[from].z - s.z) * k; });
        await this.tween(800, k => { pos.y = s.y - k * k * 2.6; a.anim.spin = k * 16; a.root.scale.setScalar(a.size * (1 - k * .75)); }); this.fx.burst(pts[from].clone(), [0x8fd14f, 0x5d7a33, 0xb5e07a], 30, 5); this.shake = .25;
        a.root.visible = false; await this.wait(500); const q = this.spot(id, to); a.root.visible = true; a.root.scale.setScalar(a.size); a.anim.spin = 0;
        pos.copy(q); await this.tween(650, k => { pos.y = q.y + (1 - k * k) * 8; a.anim.air = k < .97; }); pos.copy(q); this.fx.burst(q, [0x8fd14f, ...DUST], 20, 4); audio.play('bonk'); a.emote('hurt'); break;
      }
    }
    pos.copy(this.spot(id, to)); a.anim.spin = 0; a.anim.air = false;
    await this.wait(120);
  }
  private async tile(id: string, kind: string, text: string) {
    const u = this.U(id), a = u.a, i = this.P(id).pos, prop = this.board.props.get(i); this.look = a.root.position; this.hooks.banner(text);
    if (kind === 'croc' && prop) {
      a.emote('shock'); audio.play('croc'); const o = prop.o, s = o.position.clone(), q = a.root.position.clone().add(new T.Vector3(.75, .5, -.6));
      prop.tick = undefined; this.face2(o, a.root.position);
      await this.tween(380, k => { o.position.lerpVectors(s, q, k); o.position.y += Math.sin(k * Math.PI) * 1; prop.jaw!.rotation.x = -.9; });
      this.shake = .3; this.fx.burst(this.mid(id), [0xff5252, 0xffffff], 18, 4); a.emote('hurt');
      await this.tween(700, k => { prop.jaw!.rotation.x = -.5 + Math.sin(k * 30) * .4; o.position.x = q.x + Math.sin(k * 40) * .1; }); o.position.copy(s);
      const j = prop.jaw!; prop.tick = t => { j.rotation.x = -.15 - Math.max(0, Math.sin(t * 3)) * .4; };
    } else {
      const bad = ['sewer', 'trap', 'jelly', 'whirl', 'rock'].includes(kind);
      if (kind === 'jelly') { audio.play('zap'); this.fx.burst(this.mid(id), [0xfff06a, 0xff9be8], 26, 5); a.emote('hurt'); }
      else if (bad) { a.emote('shock'); audio.play('bonk'); this.shake = kind === 'rock' ? .3 : .1; }
      else { audio.play(kind === 'event' ? 'event' : 'bonus'); this.fx.burst(this.mid(id), CONFETTI, 16, 3.5); }
      await this.wait(1050);
    }
    await this.wait(250); this.hooks.banner(null);
  }
  private face2(o: T.Object3D, to: T.Vector3) { o.rotation.y = Math.atan2(to.x - o.position.x, to.z - o.position.z); }

  // ------------------------------------------------------------ 상어
  private nearest() { const s = this.vis.shark!; return Math.min(99, ...this.vis.players.filter(p => p.status === 'play').map(p => p.pos - s.pos)); }
  private async shark(from: number, to: number) {
    const m = this.board.shark; if (!m) return; const s = this.vis.shark!;
    this.look = this.board.at(from).clone(); await this.wait(260); const fwd = to > from; if (fwd) audio.play('splash');
    await this.tween(fwd ? 950 : 700, k => { s.pos = from + (to - from) * ease(k); this.look = this.board.at(s.pos).clone(); this.hooks.hud(this.vis = { ...this.vis, shark: { pos: s.pos } }); this.vis.shark = s; if (Math.random() < .5) this.fx.burst(m.o.position.clone().setY(.1), WATER, 2, 2.4, .25); });
    s.pos = to; const d = this.nearest(), lv = sharkLevel(d); audio.tension = (lv - 1) / 4;
    if (fwd && lv >= 3) { audio.play('roar'); this.shake = lv * .07; for (const p of this.vis.players) if (p.status === 'play' && p.pos - to < 5) this.U(p.id).a.emote('shock'); await this.wait(500); }
    this.look = null;
  }
  private sharkUpdate(dt: number) {
    const m = this.board.shark; if (!m || !this.vis.shark) return;
    const f = this.vis.shark.pos, lv = sharkLevel(this.nearest()), p = this.board.at(f, new T.Vector3()), q = this.board.at(f + .5, new T.Vector3());
    const ang = Math.atan2(q.x - p.x, q.z - p.z), side = lv === 3 ? Math.sin(this.t * 1.6) * 1.5 : Math.sin(this.t * 1.1) * .35;
    this.sharkY += ((lv >= 4 ? -.1 : lv >= 2 ? -.55 : -.75) - this.sharkY) * dt * 2;
    m.o.position.set(p.x + Math.cos(ang) * side, this.sharkY + Math.sin(this.t * 2.2) * .12, p.z - Math.sin(ang) * side);
    let d = ang + Math.cos(this.t * 1.6) * (lv === 3 ? .5 : .15) - m.o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.o.rotation.y += d * Math.min(1, dt * 5);
    m.jaw.rotation.x = Math.max(this.jaw, lv >= 4 ? .35 + Math.sin(this.t * 7) * .25 : .05);
  }
  // ------------------------------------------------------------ 승패
  private async out(id: string, cause: string) {
    const u = this.U(id), a = u.a, p = this.P(id); p.status = 'out'; this.look = a.root.position; this.hud(); this.trapCroc(id); this.rate = 1;
    if (cause === 'leave') { this.fx.burst(this.mid(id), [0xffffff], 20, 3); a.root.visible = u.tag.visible = false; return; }
    if (cause === 'urge') {
      a.urge = 100; this.close = 1; a.root.rotation.y = .4; this.hooks.banner(`${p.name}: 더는 못 참아!`); a.emote('cry'); audio.play('cry'); await this.wait(1900);
      audio.play('fart'); this.shake = .35; this.fx.burst(this.mid(id), [0x9a6a3e, 0xb58a4e, 0xc9d46a], 46, 5, .4, 2, 1.4); a.emote('lose'); await this.wait(1500);
    } else {
      const m = this.board.shark!; this.close = 1; this.hooks.banner(`${p.name}: 상어다!!`); a.emote('cry'); audio.play('roar'); this.shake = .4; this.jaw = 1.1;
      await this.wait(700); audio.play('croc'); await this.tween(420, k => { this.sharkY = .9 * Math.sin(k * Math.PI); }); this.fx.burst(this.mid(id), WATER, 70, 8, .35); audio.play('splash'); this.shake = .5; a.root.visible = u.tag.visible = false; this.jaw = 0; await this.wait(1200); void m;
    }
    if (id !== this.me) this.close = 0; this.hooks.banner(null);
  }
  private async win(id: string) {
    const u = this.U(id), a = u.a, g = this.board.goal.position, s = a.root.position.clone(), q = new T.Vector3(g.x, this.board.sea ? .3 : .15, g.z + (this.board.sea ? 1.6 : 1.9)); this.P(id).status = 'win'; this.look = a.root.position; this.rate = 1; audio.tension = 0;
    this.face(a, q); a.anim.speed = 7; a.anim.run = true; a.swim = false; await this.tween(700, k => { a.root.position.lerpVectors(s, q, k); }); a.anim.speed = 0; a.root.rotation.y = .3; const from = a.urge; audio.play('win'); a.emote('win'); this.close = 1;
    const god = a.stage === 4;
    for (let i = 0; i < 6; i++) { this.fx.burst(this.mid(id).add(new T.Vector3(0, 1, 0)), god ? [0xffffff, a.def.ability.color, 0xffd23f] : CONFETTI, god ? 44 : 30, god ? 8 : 6, .3, 7, 1.6); await this.tween(380, k => { a.urge = from * (1 - (i + k) / 6); }); }
  }

  // ------------------------------------------------------------ 카메라
  private target() { const p = this.vis.players[this.vis.current] ?? this.vis.players[0], v = this.U(p.id).a.root.position.clone(), ahead = this.board.at(Math.min(p.pos + 3, this.board.pts.length - 1)); return v.lerp(ahead, .4); }
  resetCam() { this.pan.set(0, 0, 0); this.zoom = 1; }
  private input(el: HTMLElement) {
    const pts = new Map<number, { x: number; y: number }>(); let pinch = 0;
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => { el.addEventListener(k, f, { passive: true }); this.off.push(() => el.removeEventListener(k, f)); };
    on('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; try { el.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ } });
    on('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { const k = .03 * this.zoom * (this.overview ? 2 : 1); this.pan.x = clamp(this.pan.x - (e.clientX - p.x) * k, -30, 30); this.pan.z = clamp(this.pan.z - (e.clientY - p.y) * k, -60, 60); }
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.zoom = clamp(this.zoom * pinch / d, .5, 2.2); pinch = d; }
    });
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0; }; on('pointerup', up); on('pointercancel', up);
    on('wheel', e => { this.zoom = clamp(this.zoom * Math.exp(e.deltaY * .001), .5, 2.2); });
  }
  resize(w: number, h: number) { this.portrait = h > w; this.aspect = w / h; this.camera.setViewOffset(w, h, 0, this.portrait ? h * .07 : h * .03, w, h); this.dice.camera.position.z = this.portrait ? 15 : 11; }

  update(dt: number) {
    this.t += dt;
    for (const w of [...this.tweens]) { w.t += dt * 1000; const k = Math.min(1, w.t / w.ms); w.fn(k); if (k >= 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done(); } }
    this.board.update(dt); this.sharkUpdate(dt); this.fx.update(dt); this.dice.update(dt);
    const cur = this.vis.players[this.vis.current];
    for (const p of this.vis.players) {
      const u = this.U(p.id), r = u.a.root.position; u.a.step(dt); u.tag.position.set(r.x, r.y + u.a.size * Math.max(.9, u.a.h) + .75, r.z);
      u.bubble.visible = p.status === 'play' && (p.shield > 0 || p.invincible > 0 || p.safe > 0); u.bubble.position.set(r.x, r.y + .9, r.z);
      if (u.a.def.id && u.a.stage >= 3 && u.a.root.visible && Math.random() < dt * (u.a.stage === 4 ? 8 : 3)) this.fx.burst(new T.Vector3(r.x + (Math.random() - .5) * 1.6, r.y + .3, r.z + (Math.random() - .5) * 1.6), [0xffd23f, u.a.def.ability.color], 1, .6, .14, -1.5, 1);
    }
    this.arrow.visible = !!cur && cur.status === 'play' && !this.vis.over; if (cur) { const u = this.U(cur.id); this.arrow.position.copy(u.tag.position); this.arrow.position.y += .75 + Math.abs(Math.sin(this.t * 4)) * .25; this.arrow.rotation.y = this.t * 2; }

    const goal = this.overview ? this.board.center.clone().add(new T.Vector3(0, 0, this.board.size.z * .06)) : (this.look ?? this.target()).clone(); goal.add(this.pan); goal.y = 0;
    this.focus.lerp(goal, 1 - Math.exp(-dt * 3.2)); this.follow(this.focus);
    const B = this.board, over = Math.max(B.size.z * .85 + 14, (B.size.x + 8) / Math.max(.4, this.aspect) * 1.5), dist = (this.overview ? over * 1.35 : (this.portrait ? 31 : 20.5) * (1 - this.close * .45)) * this.zoom;
    this.camD += (dist - this.camD) * (1 - Math.exp(-dt * 3.5)); const d = this.camD;
    this.camera.position.set(this.focus.x + d * .26, d * .72, this.focus.z + d * .64); this.camera.lookAt(this.focus.x, .4, this.focus.z);
    if (this.shake > .005) { this.shake *= Math.exp(-dt * 4); this.camera.position.x += (Math.random() - .5) * this.shake * 2; this.camera.position.y += (Math.random() - .5) * this.shake * 2; }
    const fog = this.scene.fog as T.Fog; fog.near = d + 35; fog.far = d + 110;
  }
  private camD = 34;
  dispose() { this.off.forEach(f => f()); this.board.dispose(); for (const u of this.units.values()) u.a.dispose(); this.tweens.length = 0; }
}
