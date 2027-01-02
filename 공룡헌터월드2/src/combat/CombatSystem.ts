import * as THREE from 'three';
import { AFFIX, affixPow } from '../items/Affix';
import { activeAffixes } from '../items/Inventory';
import { CFG } from '../config/gameConfig';
import { angDiff, rand } from '../core/util';
import { sfx } from '../audio/AudioManager';
import type { GameScene } from '../scenes/GameScene';
import type { Monster } from '../monsters/Monster';
import { ELEMENTS, affinity, elementOf, type Element } from '../skills/SkillData';
import { save } from '../save/SaveManager';

export type HitKind = 'slash' | 'special';
/** el 속성 · spow 상태 이상 세기(0이면 없음) · tier 이펙트 단계 · slot 스킬 칸(1 기본 2 특수 3 궁극기) */
export interface Elem { el?: Element; spow?: number; tier?: number; slot?: number; ult?: boolean }
export interface HitOpt extends Elem { x: number; z: number; yaw: number; range: number; arc: number; mul: number; kb: number; kind: HitKind; stun?: number; set?: Set<object> }
/** 피해 숫자 색: 흰색 일반 · 노랑 치명타 · 주황 화염 · 초록 독 · 하늘 얼음 · 보라 번개 · 금색 궁극기 */
export const DMG_COLOR: Partial<Record<Element, string>> = { fire: '#ff9a3a', lava: '#ff7a2a', poison: '#7ad64a', ice: '#8fe0ff', thunder: '#c79cff' };

/** 피해량 = 공격력 x 배율 x 방어 감소 */
export const calcDamage = (atk: number, mul: number, def: number, crit: boolean) => Math.max(1, Math.round(atk * mul * rand(0.9, 1.1) * (crit ? CFG.critMul : 1) * 100 / (100 + def * 4)));

const inArc = (o: HitOpt, x: number, z: number, r: number) => {
  const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
  if (d > o.range + r) return false;
  return o.arc >= 6.28 || d < r + 0.5 || Math.abs(angDiff(o.yaw, Math.atan2(dx, dz))) < o.arc / 2 + Math.min(0.6, r / Math.max(d, 0.1));
};

interface Shot { m: THREE.Object3D; x: number; y: number; z: number; vx: number; vz: number; r: number; t: number; life: number; dmg: number; mine: boolean; home: number; look: string; el?: Element }
const bubbleMat = new THREE.MeshToonMaterial({ color: 0x7dff5a, transparent: true, opacity: 0.75 }), tornadoMat = new THREE.MeshToonMaterial({ color: 0xe8c27a, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
const bubbleGeo = new THREE.SphereGeometry(0.4, 12, 10), tornadoGeo = new THREE.CylinderGeometry(1.2, 0.25, 3, 10, 4, true);
const elMat = new Map<string, THREE.Material>(), bubbleOf = (el?: Element) => { if (!el) return bubbleMat; let m = elMat.get(el); if (!m) elMat.set(el, m = new THREE.MeshToonMaterial({ color: ELEMENTS[el].color, transparent: true, opacity: 0.8 })); return m; };
const bulletGeo = new THREE.SphereGeometry(0.18, 8, 6).scale(1, 1, 2.4), bulletMat = new THREE.MeshBasicMaterial({ color: 0xffd23a }), shellMat = new THREE.MeshToonMaterial({ color: 0x3a3f45 });

export class CombatSystem {
  shots: Shot[] = [];
  combo = 0; comboT = 0; maxCombo = 0;
  constructor(private g: GameScene) { }

  /** 플레이어의 범위 공격. 맞은 대상 수를 돌려준다 */
  playerHit(o: HitOpt) {
    const g = this.g, p = g.player; let n = 0;
    for (const m of [...g.monsters]) if (m.hp > 0 && !o.set?.has(m) && inArc(o, m.pos.x, m.pos.z, m.radius)) { o.set?.add(m); this.hitMonster(m, o.mul, o.kb, o.kind, o.stun, o); n++; }
    for (const c of g.critters) if (c.alive && !o.set?.has(c) && inArc(o, c.pos.x, c.pos.z, 0.6)) { o.set?.add(c); c.hit(p.pos); this.impact(c.pos.x, 0.8, c.pos.z, false, false); n++; }
    for (const q of g.map.props) if (q.alive && !o.set?.has(q) && inArc(o, q.x, q.z, q.radius)) { o.set?.add(q); g.map.hitProp(q, o.kind === 'slash' ? 1 : 2); n++; }
    return n;
  }
  hitMonster(m: Monster, mul: number, kb: number, kind: HitKind, stun = 0, e: Elem = {}) {
    const g = this.g, p = g.player, el = e.el, E = el ? ELEMENTS[el] : null;
    const crit = Math.random() < p.critRate + (e.ult ? 0.1 : 0), aff = el ? affinity(el, elementOf(m.sp.id)) : 1;
    const high = p.gy - m.gy > 0.45 ? 1.15 : 1; // 높은 곳에서 내려치면 더 세다
    const dmg = calcDamage(p.atkPower, mul * aff * high, m.def, crit);
    // 콤보 · 궁극기 게이지
    this.combo++; this.comboT = CFG.comboWindow; this.maxCombo = Math.max(this.maxCombo, this.combo);
    g.hud.combo(this.combo, this.combo % 5 === 0);
    if (!e.ult) p.charge(e.slot === 2 ? 6 : 3);
    // 상태 이상
    let kbk = 1, extra = 0, kbAff = 0;
    // 무기·방어구 속성 옵션: 추가 피해 · 확률 상태 이상 · 넉백 · 흡혈
    for (const a of activeAffixes()) {
      const A = AFFIX[a.k], P = affixPow(a.g);
      if (a.k === 'knock') { kbAff += P.kb; continue; }
      if (a.k === 'vamp') { p.hp = Math.min(p.maxHp, p.hp + Math.max(1, dmg * P.vamp)); continue; }
      const add = Math.max(1, Math.round(dmg * P.dmg)); extra += add;
      g.fx.text(m.pos.x + 0.6, m.gy + m.model.height + 0.1, m.pos.z, `${A.icon}${add}`, A.css, 18);
      if (A.status && Math.random() < P.chance) m.addStatus(A.status, dmg, 1, 2.5);
    }
    if (E && e.spow) {
      const st = E.status, pow = e.spow;
      if (st === 'knock') kbk = 1 + pow; else if (st === 'haste') p.hasteT = 3 * pow; else if (st === 'cleanse') p.lightHeal(0.012 * pow);
      else m.addStatus(st, dmg, pow, e.slot === 3 ? 4 : e.slot === 2 ? 3 : 2.5);
    }
    // 타격감: 넉백 · 반짝임 · 별 · 흔들림 · 이펙트 · 소리 · 피해 숫자
    const big = e.ult || (kind === 'special' && mul > 1.4), tier = e.tier ?? 0;
    // 기본 공격(일반·스플래시)의 넉백은 💨넉백 옵션이 있어야 생긴다
    const kbBase = kind === 'slash' ? kbAff : 1 + kbAff * 0.5;
    m.hurt(dmg + extra, p.pos, kb * kbk * kbBase * p.kbPower * (crit ? 1.4 : 1), stun);
    const y = Math.min(m.model.height * 0.6, 2.2) + m.gy;
    this.impact(m.pos.x, y, m.pos.z, crit, big, E ? E.color : undefined);
    g.fx.burst(m.pos.x, y, m.pos.z, E ? [E.color, E.color2, ...p.weaponFx.slice(0, 1)] : p.weaponFx, (big ? 10 : 6) + tier * 2, 'chip', big ? 7 : 5, 0.18);
    if (E && tier >= 3) g.fx.ring(m.pos.x, m.pos.z, 1.6 + tier * 0.3, E.color, 0.35, 0.5);
    const col = e.ult ? '#ffd23a' : crit ? '#ffe14a' : el && DMG_COLOR[el] ? DMG_COLOR[el]! : '#ffffff';
    g.fx.text(m.pos.x, m.gy + m.model.height + 0.5, m.pos.z, String(dmg) + (aff > 1 ? '↑' : ''), col, e.ult ? 48 : crit ? 40 : big ? 32 : 25, crit);
    sfx(crit ? 'crit' : big ? 'hitBig' : 'hit');
    if (crit && save.set.vib) navigator.vibrate?.(20);
    g.fx.shake(e.ult ? 0.6 : crit ? 0.5 : big ? 0.42 : 0.16 + tier * 0.03); g.hitStop = Math.max(g.hitStop, crit || big ? 0.085 : 0.035);
  }
  private impact(x: number, y: number, z: number, crit: boolean, heavy: boolean, tint?: number) {
    const fx = this.g.fx, gold = crit ? 0xffc42e : tint ?? 0xffffff, big = crit || heavy;
    fx.impact(x, y, z, gold, big ? 4 : 2.4); fx.burst(x, y, z, crit ? [0xffc42e, 0xfff0a0] : [0xffe566, 0xffffff], big ? 9 : 5, 'star', big ? 7 : 5, 0.16);
    if (big) fx.ring(x, z, 3, gold);
  }
  shoot(x: number, z: number, yaw: number, o: { mine: boolean; dmg: number; speed: number; r: number; life: number; home?: number; look?: 'tornado' | 'bullet' | 'shell'; y?: number; el?: Element }) {
    const look = o.mine ? 'bubble' : o.look ?? 'tornado';
    const m = new THREE.Mesh(look === 'bubble' ? bubbleGeo : look === 'bullet' ? bulletGeo : look === 'shell' ? bubbleGeo : tornadoGeo, look === 'bubble' ? bubbleOf(o.el) : look === 'bullet' ? bulletMat : look === 'shell' ? shellMat : tornadoMat);
    if (o.mine) m.scale.setScalar(rand(0.8, 1.3)); if (look === 'shell') m.scale.setScalar(1.6); m.rotation.y = yaw;
    this.g.scene.add(m); this.shots.push({ m, x, y: o.y ?? (o.mine ? 1.2 : 1.5), z, vx: Math.sin(yaw) * o.speed, vz: Math.cos(yaw) * o.speed, r: o.r, t: 0, life: o.life, dmg: o.dmg, mine: o.mine, home: o.home ?? 0, look, el: o.el });
    this.onShoot?.(x, z, yaw, o);
  }
  /** 같이하기: 적의 탄을 다른 사람 화면에도 보여 주기 위한 연결점 */
  onShoot: ((x: number, z: number, yaw: number, o: { mine: boolean; dmg: number; speed: number; r: number; life: number; home?: number; look?: 'tornado' | 'bullet' | 'shell'; y?: number; el?: Element }) => void) | null = null;
  update(dt: number) {
    const g = this.g, p = g.player;
    if (this.combo && (this.comboT -= dt) <= 0) { this.combo = 0; g.hud.combo(0, false); }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt;
      if (s.home) { const a = Math.atan2(s.vx, s.vz), sp = Math.hypot(s.vx, s.vz), b = a + angDiff(a, Math.atan2(p.pos.x - s.x, p.pos.z - s.z)) * Math.min(1, s.home * dt); s.vx = Math.sin(b) * sp; s.vz = Math.cos(b) * sp; }
      s.x += s.vx * dt; s.z += s.vz * dt; const flat = s.look === 'bullet' || s.look === 'shell'; s.m.position.set(s.x, s.y + (flat ? 0 : Math.sin(s.t * 6) * 0.15), s.z); if (flat) s.m.rotation.y = Math.atan2(s.vx, s.vz); else s.m.rotation.y += dt * 9;
      let end = s.t > s.life;
      if (s.mine) { for (const m of g.monsters) if (m.hp > 0 && Math.hypot(m.pos.x - s.x, m.pos.z - s.z) < m.radius + s.r) { this.hitMonster(m, s.dmg, 4, 'special', 0.9, { el: s.el, spow: s.el ? 1 : 0, slot: 2 }); end = true; break; } }
      else if (g.map.blocksShot(s.x, s.z)) { end = true; g.fx.burst(s.x, 1, s.z, [0xd8cfc0, 0xffffff], 6, 'chip', 4, 0.16); } // 바위·나무 뒤에 숨으면 탄이 막힌다
      else { if (s.look === 'tornado' && Math.random() < 0.4) g.fx.puff(s.x, 0.4, s.z, 0xe8c27a); if (p.hp > 0 && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < p.radius + s.r) { p.hurt(s.dmg, new THREE.Vector3(s.x, 0, s.z), 12); end = true; } }
      if (end) { if (s.mine) { g.fx.burst(s.x, s.y, s.z, s.el ? [ELEMENTS[s.el].color, ELEMENTS[s.el].color2] : [0x7dff5a, 0xd8ffc0], 6, 'chip', 4, 0.16); sfx('bubble'); } s.m.removeFromParent(); this.shots.splice(i, 1); }
    }
  }
}
