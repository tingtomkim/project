import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { COUNT_WORDS, MISSION, PRAISE, RAINBOW, courseOf, type Group, type Item, type Lang, type Word } from '../../data/learn';
import { saves } from '../save/SaveManager';
import { setUI } from '../../store';
import { xpNeed } from '../../data/config';
import type { Game } from '../core/Game';
import type { Obj } from '../world/World';

type Mission =
  | { kind: 'find'; group: Group; item: Item }
  | { kind: 'math'; group: Group; item: Item; a: number; b: number }
  | { kind: 'rainbow'; group: Group; seq: Item[]; i: number }
  | { kind: 'word'; group: Group; word: Word }
  | { kind: 'count'; group: Group; word: Word; n: number; i: number };
interface Tile { m: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>; item: Item | null; x: number; z: number; s: number; state: 'idle' | 'eaten' | 'wrong'; t: number; age: number; cd: number; seed: number; ex: number; ez: number }

const pick = <X,>(a: X[]) => a[Math.floor(Math.random() * a.length)];
const textures = new Map<string, T.CanvasTexture>();
/** 글자 블록 텍스처: 흰 바탕 + 남색 글자. 블록 색은 재질 색으로 입힌다 */
function texture(s: string) {
  let t = textures.get(s); if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(255,255,255,1)'; x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 10; x.beginPath(); x.roundRect(18, 18, 220, 220, 34); x.stroke();
  x.font = `${s.length > 1 ? 140 : 190}px Jua, "Malgun Gothic", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const m = x.measureText(s), y = 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; x.fillStyle = '#14213d'; x.strokeStyle = '#14213d'; x.lineWidth = 6; x.lineJoin = 'round'; x.strokeText(s, 128, y); x.fillText(s, 128, y);
  t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; textures.set(s, t); return t;
}

/** 미션 출제, 글자 블록 배치, 정답/오답 판정, 힌트 */
export class MissionManager {
  group = new T.Group(); cur: Mission | null = null; tiles: Tile[] = []; done = 0;
  private t = 0; private wrong = 0; private gap = 0; private said = 0; private last = ''; private praised = false;
  private arrow: T.Group; private beam: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; private goal: { x: number; z: number } | null = null; private goalT = 0; private time = 0;

  constructor(private g: Game) {
    const geo = new RoundedBoxGeometry(1, 1, .5, 4, .14);
    for (let i = 0; i < MISSION.tiles; i++) {
      const m = new T.Mesh(geo, new T.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: .06 })); m.castShadow = true; m.visible = false; this.group.add(m);
      this.tiles.push({ m, item: null, x: 0, z: 0, s: 1, state: 'idle', t: 0, age: 0, cd: 0, seed: i * 1.7, ex: 0, ez: 0 });
    }
    this.arrow = new T.Group(); const am = new T.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false }), cone = new T.Mesh(new T.ConeGeometry(.22, .4, 4), am), stem = new T.Mesh(new T.BoxGeometry(.14, .1, .4), am); cone.rotation.x = Math.PI / 2; cone.position.z = .35; this.arrow.add(cone, stem); this.arrow.visible = false;
    const bg = new T.CylinderGeometry(1, 1, 1, 20, 1, true); bg.translate(0, .5, 0);
    this.beam = new T.Mesh(bg, new T.MeshBasicMaterial({ color: 0xffe25a, transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); this.beam.visible = false;
    this.group.add(this.arrow, this.beam);
  }
  private get groups() { const c = courseOf(this.g.map.id), sel = saves.data.group[c.map]; return c.groups.filter(x => x.id === sel).length ? c.groups.filter(x => x.id === sel) : c.groups; }
  /** 처음에는 앞 글자 몇 개만, 익힐수록 늘어난다 */
  private pool(g: Group) { const ok = g.items.filter(i => (saves.data.learn[i.show]?.ok ?? 0) >= 2).length; return g.items.slice(0, Math.min(g.items.length, g.start + ok)); }
  private learn(k: string) { return (saves.data.learn[k] ??= { ok: 0, no: 0 }); }

  begin() { this.clear(); this.done = 0; this.gap = 2.2; }
  clear() { this.cur = null; for (const t of this.tiles) { t.item = null; t.m.visible = false; } this.arrow.visible = this.beam.visible = false; this.g.speech.stop(); setUI({ mission: null }); }

  // ---------------------------------------------------------- 출제
  private next() {
    this.done++; this.t = 0; this.wrong = 0; this.goal = null; this.goalT = 0; this.praised = false;
    const letters = this.groups.filter(x => x.kind === 'letter');
    let m: Mission | null = null;
    if (this.done % MISSION.rainbowEvery === 0 && letters.length) {
      const g = pick(letters), p = this.pool(g), n = Math.min(p.length, this.done < 12 ? 4 : this.done < 24 ? 5 : 7), s = Math.floor(Math.random() * (p.length - n + 1));
      m = { kind: 'rainbow', group: g, seq: p.slice(s, s + n), i: 0 };
    }
    for (let k = 0; k < 10 && !m; k++) m = this.make(pick(this.groups));
    if (!m) m = this.make(courseOf(this.g.map.id).groups[0])!;
    this.cur = m; this.deal(); this.show();
    if (m.kind === 'rainbow') { this.g.banner('🌈 무지개 미션!', '순서대로 먹어요', 'rainbow'); this.g.audio.play('level'); }
    this.speak();
  }
  private make(g: Group): Mission | null {
    const P = this.g.player;
    if (g.kind === 'letter') {
      // 덜 익힌 글자, 자주 틀린 글자가 더 자주 나온다
      const p = this.pool(g).filter(i => i.show !== this.last), w = p.map(i => { const l = saves.data.learn[i.show]; return .4 + 3 / (1 + (l?.ok ?? 0)) + Math.min(3, (l?.no ?? 0) * .4); });
      let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0; while (k < p.length - 1 && (r -= w[k]) > 0) k++;
      this.last = p[k].show; return { kind: 'find', group: g, item: p[k] };
    }
    if (g.kind === 'math') { const top = Math.min(10, 4 + Math.floor((saves.data.learn['더하기']?.ok ?? 0) / 4)), sum = 2 + Math.floor(Math.random() * (top - 1)), a = 1 + Math.floor(Math.random() * (sum - 1)); return { kind: 'math', group: g, item: g.items[sum - 1], a, b: sum - a }; }
    // 낱말/세기: 가까운 곳에 실제로 있는 것만 낸다
    const R = 34 + P.H * 6, n = g.kind === 'count' ? 2 + Math.floor(Math.random() * 4) : 1, lv = this.g.prog.level;
    const ok = g.words.filter(w => w.show !== this.last && this.g.world.objs.filter(o => o.state === 0 && w.ids.includes(o.d.id) && o.d.minLevel <= lv && Math.hypot(o.x - P.x, o.z - P.z) < R).length >= n);
    if (!ok.length) return null;
    const word = pick(ok); this.last = word.show;
    return g.kind === 'count' ? { kind: 'count', group: g, word, n, i: 0 } : { kind: 'word', group: g, word };
  }
  /** 지금 찾아야 하는 글자 */
  private get want(): Item | null { const m = this.cur; return !m ? null : m.kind === 'find' || m.kind === 'math' ? m.item : m.kind === 'rainbow' ? m.seq[m.i] : null; }
  /** 블록을 나눠 준다: 정답이 반드시 근처에 있게 */
  private deal() {
    const m = this.cur!; if (m.kind === 'word' || m.kind === 'count') { for (const t of this.tiles) if (!t.item) this.place(t, pick(this.filler())); return; }
    const need = m.kind === 'rainbow' ? [...m.seq] : [m.item, m.item], all = this.pool(m.group).concat(m.group.items).filter((v, i, a) => a.indexOf(v) === i), P = this.g.player;
    const free = [...this.tiles].sort((a, b) => Math.hypot(b.x - P.x, b.z - P.z) - Math.hypot(a.x - P.x, a.z - P.z));
    for (const t of free) { if (t.item && need.includes(t.item) && Math.hypot(t.x - P.x, t.z - P.z) > 3 + P.H) { need.splice(need.indexOf(t.item), 1); t.age = 1; (t as any).keep = true; } else (t as any).keep = false; }
    for (const t of free) {
      if ((t as any).keep) { this.paint(t); continue; }
      const it = need.shift(); if (it) this.place(t, it); else if (!t.item || !m.group.items.includes(t.item) || t.item === this.want || Math.random() < .3) this.place(t, pick(all.slice(0, Math.max(8, this.pool(m.group).length)).filter(i => i !== this.want)));
      this.paint(t);
    }
  }
  private filler() { const l = courseOf(this.g.map.id).groups.find(x => x.kind === 'letter')!; return this.pool(l); }
  private paint(t: Tile) { const m = this.cur; const k = m?.kind === 'rainbow' && t.item ? m.seq.indexOf(t.item) : -1; t.m.material.color.set(k >= 0 ? RAINBOW[k] : RAINBOW[Math.floor(t.seed * 10) % 7]).lerp(new T.Color(0xffffff), .08); }
  private place(t: Tile, item: Item) {
    const P = this.g.player, W = this.g.world, s = t.s = .95 + P.H * .42, r0 = 4 + P.H * 1.5, r1 = 12 + P.H * 3.6;
    for (let k = 0; k < 20; k++) {
      const a = k < 12 ? P.heading + (Math.random() - .5) * 2.6 : Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0), x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; t.x = x; t.z = z;
      if (Math.hypot(x, z) > 240) continue;
      if (this.tiles.some(o => o !== t && o.item && Math.hypot(o.x - x, o.z - z) < s * 1.9)) continue;
      if (W.inCircle(x, z, s * .7).some(o => !o.d.decor && !o.d.animal)) continue;
      break;
    }
    const l = Math.hypot(t.x, t.z); if (l > 240) { t.x *= 240 / l; t.z *= 240 / l; }
    t.item = item; t.state = 'idle'; t.age = 0; t.cd = .4; t.m.material.map = t.m.material.emissiveMap = texture(item.show); t.m.material.needsUpdate = true; t.m.visible = true; this.paint(t);
  }

  // ---------------------------------------------------------- 안내
  speak() {
    const m = this.cur; if (!m) return; this.said = 0; const S = this.g.speech;
    const find = (i: { say: string; lang: Lang; eul: string }) => i.lang === 'en-US' ? S.say([[`Find ${i.say}!`, 'en-US']]) : S.ko(`${i.say}${i.eul} 찾으세요!`);
    if (m.kind === 'find') find(m.item); else if (m.kind === 'word') find(m.word);
    else if (m.kind === 'math') S.ko(`${m.group.items[m.a - 1].say} 더하기 ${m.group.items[m.b - 1].say}${m.group.items[m.b - 1].eul === '을' ? '은' : '는'}?`);
    else if (m.kind === 'count') S.ko(`${m.word.show} ${['', '한', '두', '세', '네', '다섯'][m.n]} ${m.word.unit}를 먹어요!`);
    else if (m.i) find(m.seq[m.i]); else S.say([['무지개 미션!', 'ko-KR'], ...m.seq.map(i => [i.say, i.lang] as [string, Lang])]);
  }
  private show() {
    const m = this.cur!; let v;
    if (m.kind === 'find') v = { big: m.item.show, rest: `${m.item.eul} 찾으세요!` };
    else if (m.kind === 'math') v = { big: `${m.a} + ${m.b}`, rest: '답을 찾으세요!' };
    else if (m.kind === 'word') v = { big: m.word.show, emoji: m.word.emoji, rest: m.word.lang === 'en-US' ? `${m.word.ko}${m.word.eul} 찾으세요!` : `${m.word.eul} 찾으세요!` };
    else if (m.kind === 'count') v = { big: `${m.word.show} ${m.n}`, emoji: m.word.emoji, rest: `${m.word.unit} 먹기`, count: m.i, total: m.n };
    else v = { big: '', rest: '', seq: m.seq.map(s => s.show), at: m.i };
    setUI({ mission: { id: this.done, ...v } });
  }

  // ---------------------------------------------------------- 판정
  private xp(f: number, x: number, y: number, z: number) { const n = Math.max(5, Math.round(xpNeed(this.g.prog.level) * f * (this.g.rainbow.active ? 2 : 1))); this.g.grant(n, x, y, z); }
  private complete(f: number, x: number, z: number, line: [string, Lang]) {
    const g = this.g, P = g.player, m = this.cur!; this.cur = null; this.gap = 2.1; this.arrow.visible = this.beam.visible = false; saves.data.missions++;
    const pr = pick(PRAISE); g.speech.say([line, [pr, 'ko-KR']]); g.audio.play('level');
    RAINBOW.forEach(c => g.fx.sparks(P.x, P.y + P.H * .8, P.z, 7, .2 + P.H * .07, c, 3 + P.H, 1.8)); P.roar = .7;
    setUI({ mission: { id: -this.done, big: '⭐', rest: pr, ok: true } });
    if (m.kind === 'rainbow') { g.rainbow.start(); g.banner('🌈 무지개 공룡!', '빨라지고 경험치도 2배!', 'rainbow'); g.audio.play('evolve'); }
    this.xp(f, x, P.H * 1.4 + .6, z); g.save();
  }
  private eat(t: Tile) {
    const g = this.g, m = this.cur, it = t.item!, P = g.player;
    if (it !== this.want || !m) {
      t.state = 'wrong'; t.t = 0; t.cd = 1.6; const d = Math.hypot(t.x - P.x, t.z - P.z) || 1; t.ex = (t.x - P.x) / d; t.ez = (t.z - P.z) / d;
      g.audio.play('jump'); g.text.add(t.x, t.s * 1.8, t.z, it.show, 'letter');
      if (m && this.want) { this.wrong++; this.said = 0; this.learn(this.want.show).no++; g.speech.say(this.want.lang === 'en-US' ? [[it.say, it.lang]] : [[`이건 ${it.say}!`, 'ko-KR']]); } else g.speech.say([[it.say, it.lang]]);
      return;
    }
    t.state = 'eaten'; t.t = 0; P.bash = 1; g.audio.play('smash', .3); g.vibrate(30); this.learn(it.show).ok++;
    g.fx.sparks(t.x, t.s, t.z, 18, .25 + P.H * .08, t.m.material.color.getHex(), 4 + P.H);
    if (m.kind === 'find') this.complete(MISSION.xp.find, t.x, t.z, [it.say, it.lang]);
    else if (m.kind === 'math') { this.learn('더하기').ok++; this.complete(MISSION.xp.math, t.x, t.z, [it.say, it.lang]); }
    else if (m.kind === 'rainbow') {
      m.i++; g.audio.play('combo', m.i * 2); g.fx.ring(P.x, P.z, P.H * 2, RAINBOW[m.i - 1], .5);
      if (m.i >= m.seq.length) this.complete(MISSION.xp.rainbow, t.x, t.z, [it.say, it.lang]);
      else { this.t = 0; this.wrong = 0; this.said = 0; this.goalT = 0; g.speech.say([[it.say, it.lang]]); this.show(); if (!this.tiles.some(q => q.item === this.want && q.state !== 'eaten')) { const q = this.tiles.find(q => q.state === 'idle' && !m.seq.slice(m.i).includes(q.item!)); if (q) this.place(q, this.want!); } this.xp(MISSION.xp.step, t.x, t.s * 2, t.z); }
    }
  }
  /** 세상의 물체를 부쉈을 때 */
  onObject(o: Obj) {
    const m = this.cur; if (!m || (m.kind !== 'word' && m.kind !== 'count') || !m.word.ids.includes(o.d.id)) return;
    if (m.kind === 'word') { this.learn(m.word.show).ok++; this.complete(MISSION.xp.word, o.x, o.z, [m.word.say, m.word.lang]); return; }
    m.i++; this.t = 0; this.goalT = 0; this.g.text.add(o.x, o.d.h + 1, o.z, String(m.i), 'letter'); this.g.audio.play('combo', m.i * 2);
    if (m.i >= m.n) { this.learn(String(m.n)).ok++; this.complete(MISSION.xp.count, o.x, o.z, [COUNT_WORDS[m.i - 1], 'ko-KR']); } else { this.g.speech.ko(COUNT_WORDS[m.i - 1]); this.show(); this.said = 0; }
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt: number) {
    const g = this.g, P = g.player; this.time += dt;
    if (!this.cur) { this.gap -= dt; if (this.gap <= 0) this.next(); }
    this.t += dt; this.said += dt; if (this.cur && this.said > MISSION.repeatSec) this.speak();
    const yaw = g.cam.yaw, far = 22 + P.H * 6;
    for (const t of this.tiles) {
      if (!t.item) continue; t.age += dt; t.cd -= dt; t.t += dt; let x = t.x, z = t.z, y = t.s * .72 + Math.sin(this.time * 2.2 + t.seed) * t.s * .1, k = Math.min(1, t.age * 3), rot = yaw + Math.PI + Math.sin(this.time * 1.3 + t.seed) * .22;
      k = k < 1 ? k * (1.7 - .7 * k) : 1;
      if (t.state === 'eaten') { const q = Math.min(1, t.t / .28); x += (P.x + Math.sin(P.heading) * P.H * .4 - x) * q; z += (P.z + Math.cos(P.heading) * P.H * .4 - z) * q; y += (P.H * .65 - y) * q; k = 1 - q; rot += q * 6; if (q >= 1) { const m = this.cur, pool = this.filler(), from = m && 'group' in m && m.group.items.length ? this.pool(m.group) : pool, skip = m?.kind === 'rainbow' ? m.seq : [this.want]; const c = from.filter(i => !skip.includes(i)); this.place(t, pick(c.length ? c : from)); continue; } }
      else if (t.state === 'wrong') { const q = Math.min(1, t.t / .55); t.x += t.ex * dt * (2 + P.H) * (1 - q); t.z += t.ez * dt * (2 + P.H) * (1 - q); y += Math.sin(q * Math.PI) * t.s; rot += Math.sin(t.t * 34) * .4 * (1 - q); if (q >= 1) t.state = 'idle'; }
      else {
        const d = Math.hypot(t.x - P.x, t.z - P.z);
        if (d > far) { this.place(t, t.item); continue; }
        // 무지개 변신 중에는 정답이 공룡에게 끌려온다
        if (g.rainbow.active && t.item === this.want && d < 4 + P.H * 2.5) { t.x += (P.x - t.x) * dt * 2; t.z += (P.z - t.z) * dt * 2; }
        if (t.cd <= 0 && d < P.r * 1.15 + t.s * .5 && P.y < t.s * 1.5) { this.eat(t); if (g.mode !== 'play') return; }
      }
      t.m.position.set(x, y, z); t.m.rotation.y = rot; t.m.scale.setScalar(Math.max(.001, t.s * k));
    }
    // 힌트: 화살표 -> 빛기둥
    this.goalT -= dt;
    if (this.cur && this.goalT <= 0) { this.goalT = .25; this.goal = this.findGoal(); }
    const show = !!this.cur && !!this.goal && (this.t > MISSION.arrowSec || this.wrong > 1);
    this.arrow.visible = show; this.beam.visible = show && (this.t > MISSION.beamSec || this.wrong > 2);
    if (show && this.goal) {
      this.arrow.position.set(P.x, P.y + P.H * 1.45 + Math.sin(this.time * 5) * P.H * .06 + .3, P.z); this.arrow.rotation.y = Math.atan2(this.goal.x - P.x, this.goal.z - P.z); this.arrow.scale.setScalar(.8 + P.H * .5);
      this.beam.position.set(this.goal.x, 0, this.goal.z); this.beam.scale.set(.6 + P.H * .3, 10 + P.H * 5, .6 + P.H * .3); this.beam.material.opacity = .28 + Math.sin(this.time * 4) * .1;
    }
  }
  private findGoal() {
    const P = this.g.player, m = this.cur!; let best: { x: number; z: number } | null = null, bd = 1e9; const test = (o: { x: number; z: number }) => { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < bd) { bd = d; best = o; } };
    if (m.kind === 'word' || m.kind === 'count') { for (const o of this.g.world.objs) if (o.state === 0 && m.word.ids.includes(o.d.id) && o.d.minLevel <= this.g.prog.level) test(o); }
    else for (const t of this.tiles) if (t.item === this.want && t.state !== 'eaten') test(t);
    if (!best && this.want) { const t = this.tiles.find(t => t.state === 'idle'); if (t) { this.place(t, this.want); best = t; } }
    return best;
  }
  /** 정답 위치(미니맵용) */
  get hint() { return this.arrow.visible ? this.goal : null; }
}
