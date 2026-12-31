import { CFG, bodyR } from '../game/GameConfig';
import type { Dino } from '../game/GameState';
import type { World } from '../game/World';
import { angDiff, rand } from '../core/util';
import { DASH, SKILLS, type Fx } from './SkillData';
import { UNLOCK } from '../game/Balance';

export interface Patch { kind: 'venom' | 'quake' | 'trail' | 'fog' | 'slick'; x: number; z: number; r: number; t: number; slow: number; owner: Dino }
export interface Wall { x: number; z: number; r: number; t: number }
export interface Decoy { x: number; z: number; yaw: number; t: number; owner: Dino }
type Timed = 'guard' | 'curl' | 'stealth' | 'bush' | 'sense' | 'burrow' | 'phase' | 'surf' | 'tireless' | 'ward' | 'homing' | 'steady' | 'trail' | 'haste';
export type Buffs = Partial<Record<Timed, number>> & { arc?: 'front' | 'back' | 'side' | 'all'; mul?: number; trailR?: number; trailT?: number };
export const has = (d: Dino, k: Timed) => (d.buf[k] ?? 0) > 0;
export const hasUlt = (d: Dino, k: string) => d.stage >= 5 && d.tier >= 3 && d.sp.ult === k;
const TIMED: Timed[] = ['guard', 'curl', 'stealth', 'bush', 'sense', 'burrow', 'phase', 'surf', 'tireless', 'ward', 'homing', 'steady', 'trail', 'haste'];

/** 스킬 실행. 상대를 직접 탈락시키는 효과는 하나도 없다 */
export class SkillSystem {
  patches: Patch[] = []; walls: Wall[] = []; decoys: Decoy[] = [];
  constructor(private w: World) { }
  canDash = (d: Dino) => d.tier >= 2 && d.level >= UNLOCK.skill1 && d.dashCd <= 0;
  canSkill = (d: Dino) => d.tier >= 3 && d.level >= UNLOCK.skill2 && d.skillCd <= 0;
  use(d: Dino) {
    const s = SKILLS[d.skill]; if (!s || !this.canSkill(d) || d.stunT > 0 || d.y > 0) return false;
    d.skillCd = d.skillMax = s.cd * d.st.cd; d.skills++; for (const f of s.fx) this.apply(d, f, d.st.skill); this.w.emit({ t: 'skill', d, name: s.name }); return true;
  }
  dash(d: Dino, x: number, z: number) { d.dashCd = d.dashMax = DASH.cd * d.st.cd; d.dashT = DASH.time; d.dashX = x; d.dashZ = z; d.skills++; this.w.emit({ t: 'dash', d }); }
  apply(d: Dino, f: Fx, k = 1) {
    const w = this.w, b = d.buf, on = (n: Timed, t: number) => { b[n] = Math.max(b[n] ?? 0, t * k); }, fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
    const others = (r: number) => w.alive.filter(o => o !== d && Math.hypot(o.x - d.x, o.z - d.z) < r);
    const lose = (o: Dino, t: number) => { if (o.isPlayer && !w.autoPlayer) return; const q = o.brain; if (q.target === d) { q.target = null; q.state = 'wander'; } q.banId = d.id; q.banT = Math.max(q.banT, t); q.timer = 0; };
    switch (f[0]) {
      case 'guard': on('guard', f[2]); b.arc = f[1]; break;
      case 'curl': on('curl', f[1]); on('guard', f[1]); b.arc = 'all'; break;
      case 'puddle': this.patch(d, 'venom', d.x + fx * 7, d.z + fz * 7, f[1], f[2] * k, f[3]); break;
      case 'quake': this.patch(d, 'quake', d.x, d.z, f[1], f[2] * k, f[3]); w.emit({ t: 'boom', x: d.x, z: d.z, r: f[1] }); break;
      case 'fog': this.patch(d, 'fog', d.x, d.z, f[1], f[2] * k, 1); break;
      case 'slick': this.patch(d, 'slick', d.x - fx * 3.5, d.z - fz * 3.5, f[1], f[2] * k, 1); break;
      case 'trail': on('trail', f[1]); b.trailR = f[2]; b.trailT = 0; break;
      case 'haste': on('haste', f[1]); b.mul = f[2]; break;
      case 'decoy': this.decoys.push({ x: d.x, z: d.z, yaw: d.yaw, t: f[1] * k, owner: d }); break;
      case 'rest': d.sta = Math.min(d.st.sta, d.sta + f[1] * k); d.tired = false; break;
      case 'leap': { const t = this.threat(d), a = f[1] === 'front' ? d.yaw : f[1] === 'back' || !t ? d.yaw + (t ? Math.PI : 0) : Math.atan2(d.x - t.x, d.z - t.z); w.hazards.launch(d, a, f[2], f[3]); break; }
      case 'blink': {
        const t = this.threat(d), base = t ? Math.atan2(d.x - t.x, d.z - t.z) : d.yaw; let best = -1e9, bx = d.x, bz = d.z;
        for (let i = -2; i <= 2; i++) { const a = base + i * 0.6, p = w.map.push(d.x + Math.sin(a) * f[1], d.z + Math.cos(a) * f[1], 0.75), s = (t ? Math.hypot(p.x - t.x, p.z - t.z) : 0) - (w.zone.inside(p.x, p.z, 1) ? 0 : 50) - (w.alive.some(o => o.level > d.level && Math.hypot(o.x - p.x, o.z - p.z) < 3.5) ? 40 : 0); /* 강한 공룡 옆에는 내려서지 않는다 */ if (s > best) { best = s; bx = p.x; bz = p.z; } }
        w.emit({ t: 'blink', x: d.x, z: d.z }); d.x = bx; d.z = bz; if (!w.zone.inside(bx, bz)) w.hold(d); break;
      }
      case 'gust': for (const o of others(f[1])) w.knock(o, d.x, d.z, f[2]); w.emit({ t: 'gust', x: d.x, z: d.z, r: f[1] }); break;
      case 'scare': for (const o of others(f[1])) lose(o, f[2] * k + 1.5); break;
      case 'flash': for (const o of others(f[1])) if (Math.abs(angDiff(d.yaw, Math.atan2(o.x - d.x, o.z - d.z))) < 1) { lose(o, 3); if (!o.isPlayer || w.autoPlayer) o.brain.timer = 0.9; } w.emit({ t: 'gust', x: d.x + fx * 3, z: d.z + fz * 3, r: 4 }); break;
      case 'rocks': for (let i = 0; i < f[1]; i++) { const a = d.yaw + Math.PI + (i - (f[1] - 1) / 2) * 0.45, x = d.x + Math.sin(a) * 3.6, z = d.z + Math.cos(a) * 3.6; if (Math.hypot(x, z) < CFG.mapR - 1 && !w.map.blocked(x, z, 0.4)) { const q = { x, z, r: 0.85, t: f[2] * k }; this.walls.push(q); w.map.solids.push(q); } } break;
      case 'magnet': for (const o of w.food.list) if (!o.gone && o.flyT >= o.fly && (o.kind.diet === 'gold' || o.kind.diet === d.sp.diet) && Math.hypot(o.x - d.x, o.z - d.z) < f[1]) { const l = Math.hypot(o.x - d.x, o.z - d.z), q = Math.min(1, (bodyR(d.level) + 0.4) / (l || 1)); o.fx = o.x; o.fz = o.z; o.x = d.x + (o.x - d.x) * q; o.z = d.z + (o.z - d.z) * q; o.fly = 0.4; o.flyT = 0; o.fall = false; } break;
      case 'forage': w.food.scatter(d.sp.diet, d.x, d.z, f[1]); break;
      default: on(f[0], f[1]);
    }
  }
  private patch(owner: Dino, kind: Patch['kind'], x: number, z: number, r: number, t: number, slow: number) { this.patches.push({ kind, x, z, r, t, slow, owner }); }
  /** 가장 가까운, 나보다 강한 공룡 */
  private threat(d: Dino) { let b: Dino | null = null, l = 16; for (const o of this.w.alive) if (o.level > d.level) { const q = Math.hypot(o.x - d.x, o.z - d.z); if (q < l) { l = q; b = o; } } return b; }
  /** from 이 o 를 볼 수 없는가 (은신·위장·안개·땅굴) */
  hidden(o: Dino, from: { x: number; z: number }) {
    const l = Math.hypot(o.x - from.x, o.z - from.z); if (has(o, 'burrow')) return true; if (l < 2.6) return false;
    return has(o, 'stealth') || (has(o, 'bush') && o.moving < 0.25) || this.patches.some(p => p.kind === 'fog' && Math.hypot(o.x - p.x, o.z - p.z) < p.r && Math.hypot(from.x - p.x, from.z - p.z) > p.r * 0.6);
  }
  /** 상대가 보는 위치: 허상이 있으면 허상 쪽 */
  seen(o: Dino) { for (const q of this.decoys) if (q.owner === o) return q; return o; }
  /** 질 뻔한 충돌을 막아 냈는지. 막으면 방어는 바로 사라진다 */
  guard(d: Dino, by: Dino) {
    if (has(d, 'guard')) {
      const a = Math.abs(angDiff(d.yaw, Math.atan2(by.x - d.x, by.z - d.z))), arc = d.buf.arc;
      if (arc === 'all' || (arc === 'front' && a < 1.15) || (arc === 'back' && a > 1.95) || (arc === 'side' && a > 0.7 && a < 2.45)) { d.buf.guard = d.buf.curl = 0; return true; }
    }
    if (hasUlt(d, 'instinct') && !d.instinct) { d.instinct = true; return true; }
    return false;
  }
  update(dt: number) {
    const w = this.w;
    for (const d of w.alive) {
      for (const k of TIMED) if (d.buf[k]) d.buf[k] = Math.max(0, d.buf[k]! - dt);
      if (has(d, 'trail') && d.moving > 0.3 && (d.buf.trailT = (d.buf.trailT ?? 0) - dt) <= 0) { d.buf.trailT = 0.3; this.patch(d, 'trail', d.x, d.z, d.buf.trailR ?? 1.5, 4, 0.6); }
      if (d.y > 1 || has(d, 'burrow')) continue;
      for (const p of this.patches) {
        if (p.owner === d || p.kind === 'fog' || Math.hypot(d.x - p.x, d.z - p.z) > p.r + 0.3 || has(d, 'steady') || hasUlt(d, 'sure')) continue;
        if (p.kind === 'slick') { if (d.slipT <= 0 && d.trapCd <= 0 && d.moving > 0.3) { d.slipT = 0.8 * d.st.knock; d.trapCd = 1.8; w.emit({ t: 'slip', d }); } } else d.slow = Math.min(d.slow, p.slow);
      }
    }
    for (const p of this.patches) p.t -= dt; for (const q of this.decoys) q.t -= dt;
    let cut = false; for (const q of this.walls) if ((q.t -= dt) <= 0) cut = true;
    if (cut) { const gone = new Set<unknown>(this.walls.filter(q => q.t <= 0)); w.map.solids = w.map.solids.filter(s => !gone.has(s)); this.walls = this.walls.filter(q => q.t > 0); }
    this.patches = this.patches.filter(p => p.t > 0); this.decoys = this.decoys.filter(q => q.t > 0 && q.owner.alive);
  }
  /** AI 판단: 상황에 맞을 때만 쓴다 */
  aiUse(d: Dino, near: number, mode: 'flee' | 'zone' | 'food' | 'hunt') {
    if (!this.canSkill(d)) return; const kinds = SKILLS[d.skill]?.fx.map(f => f[0]) ?? [], any = (...k: string[]) => kinds.some(x => k.includes(x)), q = rand(0, 1);
    if (mode === 'flee' ? near < 6.5 && q < 0.55 : mode === 'zone' ? any('ward', 'homing', 'haste', 'tireless', 'rest') && q < 0.3 : mode === 'food' ? any('forage', 'magnet') && !any('guard', 'curl') && q < 0.1 : any('tireless', 'rest') && d.sta < 30 && q < 0.2) d.wantSkill = true;
  }
}
