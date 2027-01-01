import * as THREE from 'three';
import { speciesById } from '../characters/DinosaurData';
import { DinosaurModel, newAnim, type Action } from '../characters/DinosaurModel';
import { angDiff, damp } from '../core/util';
import { makeGear } from '../gear/GearModel';
import { equipped, worn } from '../items/Inventory';
import { BossMonster } from '../monsters/BossMonster';
import { Monster } from '../monsters/Monster';
import { UnitMonster } from '../monsters/UnitMonster';
import { save } from '../save/SaveManager';
import { bgm, sfx } from '../audio/AudioManager';
import { makeWeapon } from '../weapons/WeaponModel';
import type { GameScene } from '../scenes/GameScene';
import type { Coop } from './Coop';

const V = new THREE.Vector3(), r2 = (n: number) => Math.round(n * 100) / 100;
type Gear = [string, number] | 0;

/** 같이 하는 친구의 공룡 (그 사람이 보내 주는 위치·동작을 따라 그린다) */
export class Ghost {
  model: DinosaurModel; anim = newAnim(); pos = new THREE.Vector3(); yaw = 0; hp = 1; maxHp = 1; radius = 0.8; name = ''; look = '';
  private to = new THREE.Vector3(); private toYaw = 0; private act: Action | null = null; private prog = 0; private mv = 0;
  constructor(private link: Link, public id: string, s: any) { this.model = this.build(s); this.pos.set(s.x, s.y, s.z); this.apply(s); }
  private build(s: any) {
    const sp = speciesById(String(s.d)), m = new DinosaurModel(sp); this.look = this.key(s); this.radius = (sp.plan === 'theropod' || sp.plan === 'ornitho' ? 0.75 : 0.95) * sp.scale;
    if (Array.isArray(s.w)) m.setWeapon(makeWeapon(String(s.w[0]), Number(s.w[1]) || 0));
    for (const [k, slot] of [['h', 'helmet'], ['ar', 'armor']] as const) { const g = s[k] as Gear; if (Array.isArray(g)) m.setGear(slot, makeGear(String(g[0]), Number(g[1]) || 0)); }
    this.link.g.scene.add(m.root); return m;
  }
  private key(s: any) { return JSON.stringify([s.d, s.w, s.h, s.ar]); }
  apply(s: any) {
    if (this.key(s) !== this.look) { this.model.dispose(); this.model = this.build(s); }
    this.to.set(+s.x || 0, +s.y || 0, +s.z || 0); this.toYaw = +s.yaw || 0; this.hp = +s.hp || 0; this.maxHp = +s.mh || 1; this.name = String(s.n ?? '친구').slice(0, 10);
    this.act = s.a || null; this.prog = +s.p || 0; this.mv = +s.mv || 0; this.anim.run = !!s.r; if (this.act) this.anim.alt = +s.al || 0;
  }
  get alive() { return this.hp > 0; }
  /** 방장 화면의 적이 이 친구를 때렸다 → 그 사람에게 알린다 */
  hurt(atk: number, from: THREE.Vector3, kb: number) { if (this.link.host && this.hp > 0) this.link.c.ev({ t: 'hurt', to: this.id, a: r2(atk), x: r2(from.x), z: r2(from.z), k: kb }); }
  update(dt: number) {
    const k = Math.min(1, dt * 12); this.pos.lerp(this.to, k); this.yaw += angDiff(this.yaw, this.toYaw) * k;
    const a = this.anim; a.move = damp(a.move, this.mv, 10, dt); a.action = this.act; a.t = this.prog; this.prog = Math.min(1, this.prog + dt * 1.5);
    a.down = this.hp <= 0 ? Math.max(0.01, a.down + dt) : 0;
    this.model.animate(dt, a); this.model.root.position.copy(this.pos); this.model.root.position.y += this.link.g.map.hAt(this.pos.x, this.pos.z); this.model.root.rotation.y = this.yaw;
  }
  dispose() { this.model.dispose(); }
}

/** 방장이 움직이는 적을 친구 화면에 그대로 보여 주는 인형 */
export class Puppet extends Monster {
  nid: number; dead = false; paid = false; private to = new THREE.Vector3(); private toYaw = 0; private hitT = 0; private act: Action | null = null;
  constructor(g: GameScene, private link: Link, s: any[]) {
    const sp = speciesById(String(s[1])), boss = !!(s[11] & 1);
    super(g, sp, +s[2] || 1, boss ? sp.scale * 2.1 : sp.scale * 0.95);
    this.nid = +s[0]; this.boss = boss; if (boss) this.kbMul = 0.14; if (s[12]) this.giveWeapon(String(s[12]));
    this.pos.set(+s[3], +s[5], +s[4]); this.yaw = +s[6]; this.apply(s);
  }
  apply(s: any[]) {
    this.to.set(+s[3], +s[5], +s[4]); this.toYaw = +s[6]; this.maxHp = +s[8] || 1;
    this.hp = this.hitT > 0 ? Math.min(this.hp, +s[7]) : +s[7];
    const a = s[9] || null; if (a !== this.act || (a && +s[10] < this.actT)) { this.act = a; this.action = a; this.actT = +s[10] || 0; this.actDur = 1; }
    if (s[11] & 2) this.die();
    if (s[11] & 4) { this.flash = Math.max(this.flash, 0.4); this.flashColor = 0xff2a00; }
    this.provoked = true;
  }
  protected think() { }
  /** 친구 화면에서 때림: 화면에는 바로 보여 주고, 진짜 피해는 방장에게 맡긴다 */
  hurt(dmg: number, from: THREE.Vector3, kb: number, stun: number) {
    if (this.dead) return;
    this.flash = 1.2; this.flashColor = 0xffffff; this.anim.hit = 1; this.hitT = 0.6; this.hp = Math.max(1, this.hp - dmg);
    this.link.c.ev({ t: 'hit', i: this.nid, d: dmg, k: kb, s: stun, x: r2(from.x), z: r2(from.z) });
  }
  die() { if (this.dead) return; this.dead = true; this.hp = 0; this.action = null; this.state = 'down'; this.anim.down = 0.01; sfx('ko'); }
  update(dt: number) {
    this.hitT -= dt; this.iconT -= dt;
    if (this.dead) { this.anim.down += dt; this.downT += dt; if (this.downT > (this.boss ? 3.2 : 2)) { this.gone = true; this.g.fx.burst(this.pos.x, 0.8, this.pos.z, [0xffffff, 0xffe566], 14, 'star', 5); sfx('pop'); } }
    else {
      const k = Math.min(1, dt * 10), ox = this.pos.x, oz = this.pos.z; this.pos.lerp(this.to, k); this.turn(this.toYaw, 12, dt);
      this.moving = Math.min(1, Math.hypot(this.pos.x - ox, this.pos.z - oz) / dt / Math.max(1, this.sp.spd * 0.5)); this.anim.run = this.moving > 0.8;
      if (this.action) { this.actT += dt * 1.2; if (this.actT >= 1) this.action = null; }
    }
    this.sync(dt);
  }
}

/** 게임 화면과 방(Coop)을 잇는다: 내 공룡 보내기, 친구 공룡 그리기, 적 맞추기 */
export class Link {
  ghosts = new Map<string, Ghost>(); puppets = new Map<number, Puppet>(); private sendT = 0; private snapT = 0; private gotSnap = false;
  constructor(public g: GameScene, public c: Coop) {
    c.onPl = (u, s) => { const gh = this.ghosts.get(u); if (!s) { gh?.dispose(); this.ghosts.delete(u); return; } if (gh) gh.apply(s); else this.ghosts.set(u, new Ghost(this, u, s)); };
    c.onSnap = s => this.snap(s);
    c.onEvent = (u, m) => this.event(u, m);
    c.onHost = me => { if (me) this.promote(); };
    c.openGame();
    if (c.host) this.hostHooks();
  }
  private forced = false;
  get host() { return this.c.host || this.forced; }
  /** 연결이 끊김: 혼자서 계속 (적은 이제 내 화면이 움직인다) */
  solo() { if (this.forced) return; const was = this.host; this.forced = true; if (!was) this.promote(); for (const gh of this.ghosts.values()) gh.dispose(); this.ghosts.clear(); }
  /** 말풍선 (uid → 글, 남은 시간) */
  bubbles = new Map<string, { text: string; t: number }>();
  /** 공격 대상이 될 수 있는 사람들 */
  targets() { const r: { pos: THREE.Vector3; hp: number; radius: number; hurt(a: number, f: THREE.Vector3, k: number): void }[] = [this.g.player]; for (const gh of this.ghosts.values()) if (gh.alive) r.push(gh); return r; }
  private hostHooks() { this.g.combat.onShoot = (x, z, yaw, o) => { if (!o.mine) this.c.ev({ t: 'shot', x: r2(x), z: r2(z), yaw: r2(yaw), o }); }; }

  update(dt: number) {
    for (const gh of this.ghosts.values()) gh.update(dt);
    for (const [k, b] of this.bubbles) if ((b.t -= dt) <= 0) this.bubbles.delete(k);
    if (this.forced) return;
    if ((this.sendT -= dt) <= 0) { this.sendT = 0.125; this.sendMe(); }
    if (this.host && (this.snapT -= dt) <= 0) { this.snapT = 0.125; this.sendSnap(); }
  }
  private sendMe() {
    const p = this.g.player, { def, own } = equipped(p.sp.diet), h = worn('helmet'), a = worn('armor');
    this.c.pl({ d: p.sp.id, n: save.name || '친구', x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z), yaw: r2(p.yaw), a: p.action ?? 0, p: r2(p.prog), al: p.anim.alt, mv: r2(p.moving), r: p.anim.run ? 1 : 0, hp: Math.ceil(p.hp), mh: p.maxHp, w: [def.id, own.grade], h: h ? [h.def.id, h.own.grade] : 0, ar: a ? [a.def.id, a.own.grade] : 0 });
  }
  private sendSnap() {
    const g = this.g;
    this.c.snap({ s: g.state, m: g.monsters.filter(m => !m.gone).map(m => [m.nid, m.sp.id, m.lv, r2(m.pos.x), r2(m.pos.z), r2(m.pos.y), r2(m.yaw), Math.ceil(m.hp), m.maxHp, m.action ?? 0, r2(m.prog), (m.boss ? 1 : 0) | (m.hp <= 0 ? 2 : 0) | ((m as BossMonster).rage ? 4 : 0), m.weaponId ?? 0]) });
  }
  /** 친구 화면: 방장이 보낸 적 목록에 맞춘다 */
  private snap(s: { s: string; m: any[][] }) {
    if (this.host) return; const g = this.g, seen = new Set<number>(); this.gotSnap = true;
    for (const e of s.m ?? []) {
      const id = +e[0]; seen.add(id); let p = this.puppets.get(id);
      if (!p) {
        if (e[11] & 2) continue; // 이미 쓰러진 적은 새로 만들지 않는다
        p = new Puppet(g, this, e); this.puppets.set(id, p); g.monsters.push(p);
        if (p.boss && !g.boss) { g.boss = p as unknown as BossMonster; sfx('boss'); bgm('boss'); g.fx.shake(0.8); g.hud.banner(g.plan.bossName + ' 등장!', '친구와 힘을 합쳐 싸워요', 'boss'); g.hud.refresh(); }
      } else p.apply(e);
    }
    for (const [id, p] of this.puppets) if ((!seen.has(id) && !p.dead) || p.gone) { p.gone = true; this.puppets.delete(id); }
  }
  /** 내가 쓰러뜨린 적 (방장) → 모두에게 */
  killed(m: Monster) { if (this.host) this.c.ev({ t: 'kill', i: m.nid, x: r2(m.pos.x), z: r2(m.pos.z) }); }
  /** 방장만: 적의 포탄 · 경고 표시를 모두에게 */
  meteor(x: number, z: number, r: number, delay: number, dmg: number) { if (this.host) this.c.ev({ t: 'met', x: r2(x), z: r2(z), r, d: r2(delay), a: r2(dmg) }); }
  warn(kind: 'c' | 'l', a: number[]) { if (this.host) this.c.ev({ t: 'warn', k: kind, a: a.map(r2) }); }
  crate(x: number, z: number) { if (this.host) this.c.ev({ t: 'crate', x: r2(x), z: r2(z) }); }

  private event(u: string, m: any) {
    const g = this.g; if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'hit': { // 친구가 적을 때림 (방장이 처리)
        if (!this.host) return; const t = g.monsters.find(x => x.nid === +m.i && x.hp > 0); if (!t) return;
        const d = Math.max(1, Math.min(9999, +m.d || 0)); t.hurt(d, V.set(+m.x, 0, +m.z).clone(), Math.min(30, +m.k || 0), Math.min(3, +m.s || 0));
        g.fx.text(t.pos.x, t.model.height + 0.5, t.pos.z, String(d), '#9fe8ff', 22); return;
      }
      case 'kill': { // 적이 쓰러짐 → 모두 각자 보상
        if (this.host) return; const p = this.puppets.get(+m.i);
        if (p && !p.paid) { p.paid = true; p.die(); g.onHunt(p); }
        return;
      }
      case 'hurt': if (m.to === this.c.me) g.player.hurt(+m.a || 0, V.set(+m.x, 0, +m.z).clone(), +m.k || 0); return;
      case 'shot': if (!this.host && m.o) g.combat.shoot(+m.x, +m.z, +m.yaw, { ...m.o, mine: false }); return;
      case 'met': if (!this.host) g.map.meteor(+m.x, +m.z, +m.r || 2, +m.d || 1, +m.a || 5); return;
      case 'warn': if (!this.host) { const a = (m.a as number[]).map(Number); if (m.k === 'c') g.fx.warnCircle(a[0], a[1], a[2], a[3]); else g.fx.warnLine(a[0], a[1], a[2], a[3], a[4], a[5]); } return;
      case 'crate': if (!this.host) (g.map as { dropCrate?(x: number, z: number): void }).dropCrate?.(+m.x, +m.z); return;
    }
    void u;
  }
  /** 방장이 나가서 내가 이어받음: 인형을 진짜 적으로 바꾼다 */
  private promote() {
    const g = this.g; this.hostHooks();
    for (const [, p] of this.puppets) {
      const i = g.monsters.indexOf(p); if (i < 0) continue;
      if (p.dead) continue;
      const m = p.boss ? new BossMonster(g, p.sp, p.lv) : new (p.sp.unit ? UnitMonster : Monster)(g, p.sp, p.lv);
      m.nid = p.nid; m.pos.copy(p.pos); m.yaw = p.yaw; m.hp = p.hp; m.maxHp = p.maxHp; m.dispHp = p.hp; m.provoked = true; if (p.weaponId) m.giveWeapon(p.weaponId);
      g.monsters[i] = m; p.remove(); if (g.boss === (p as unknown)) g.boss = m as BossMonster;
    }
    this.puppets.clear(); g.netPromoted(); g.hud.toast('<b>방장이 나갔어요</b><br>이제 내가 방장이에요!');
  }
  get ready() { return this.host || this.gotSnap; }
  dispose() { this.c.closeGame(); this.c.onPl = () => { }; this.c.onSnap = () => { }; this.c.onEvent = () => { }; this.c.onHost = () => { }; for (const gh of this.ghosts.values()) gh.dispose(); this.ghosts.clear(); this.g.combat.onShoot = null; }
}
