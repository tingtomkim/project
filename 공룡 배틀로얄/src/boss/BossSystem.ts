import { CFG } from '../game/GameConfig';
import { angDiff, clamp, rand } from '../core/util';
import type { Dino } from '../game/GameState';
import type { World } from '../game/World';
import type { BossDef, Move } from './BossData';

/** 보스 1대1. 보스도 충돌 규칙은 똑같고(레벨이 높은 쪽이 이김) 피해를 주는 공격은 없다. 먹이로 보스보다 커진 뒤 부딪히면 이긴다 */
export class BossSystem {
  move: Move = 'chase'; phase: 'aim' | 'go' = 'go'; t = 2.2; private i = -1; private lv = 0; private dir = 0; private hop = 0; safe: { x: number; z: number; r: number } | null = null;
  constructor(private w: World, public boss: Dino, public def: BossDef) { this.lv = def.grow; }
  get weak() { return this.move === 'rest'; }
  private next() {
    const p = this.def.pattern; this.i = (this.i + 1) % p.length; this.move = p[this.i]; this.safe = null; const b = this.boss, q = this.w.player; this.phase = 'aim'; this.dir = Math.atan2(q.x - b.x, q.z - b.z);
    this.t = { chase: 0, rest: 0, guard: 0.3, charge: 0.95, stomp: 0.95, venom: 0.5, leap: 0.8, gust: 0.7 }[this.move];
    if (this.move === 'charge') { this.w.emit({ t: 'bossAim', x: b.x, z: b.z, dir: this.dir, len: 17, dur: this.t }); this.safe = { x: b.x + Math.sin(this.dir) * 7, z: b.z + Math.cos(this.dir) * 7, r: 7 }; }
    if (this.move === 'stomp' || this.move === 'gust') { this.w.emit({ t: 'boltWarn', x: b.x, z: b.z, r: 8.5, dur: this.t }); this.safe = { x: b.x, z: b.z, r: 10 }; }
    if (this.move === 'leap') { const l = Math.min(13, Math.hypot(q.x - b.x, q.z - b.z)), x = b.x + Math.sin(this.dir) * l, z = b.z + Math.cos(this.dir) * l; this.hop = l; this.w.emit({ t: 'boltWarn', x, z, r: 5, dur: this.t + 0.8 }); this.safe = { x, z, r: 7 }; }
  }
  private go() {
    const w = this.w, b = this.boss, q = w.player, S = w.skills; this.phase = 'go';
    this.t = { chase: 3.6, rest: 2.6, guard: 2.2, charge: 0.9, stomp: 0.5, venom: 0.4, leap: 0.95, gust: 0.4 }[this.move];
    if (this.move === 'charge') S.apply(b, ['haste', 0.9, 2.35]);
    if (this.move === 'stomp') { S.apply(b, ['quake', 8.5, 3.2, 0.5]); if (Math.hypot(q.x - b.x, q.z - b.z) < 8.5) w.knock(q, b.x, b.z, 9); }
    if (this.move === 'gust') S.apply(b, ['gust', 9, 17]);
    if (this.move === 'guard') S.apply(b, ['curl', 2.2]);
    if (this.move === 'venom') { const y = b.yaw; for (const k of [-0.7, 0, 0.7]) { b.yaw = this.dir + k; S.apply(b, ['puddle', 3.6, 6, 0.5]); } b.yaw = y; w.emit({ t: 'skill', d: b, name: '독 웅덩이' }); }
    if (this.move === 'leap') w.hazards.launch(b, this.dir, this.hop, 5);
  }
  update(dt: number) {
    const b = this.boss, q = this.w.player; if (!b.alive || this.w.over) return;
    if ((this.lv -= dt) <= 0) { this.lv = this.def.grow; b.level++; }
    if ((this.t -= dt) <= 0) { if (this.phase === 'aim') this.go(); else this.next(); }
    const strong = b.level > q.level, l = Math.hypot(q.x - b.x, q.z - b.z) || 1, run = this.move === 'chase' && this.phase === 'go';
    b.inX = b.inZ = 0; b.run = false; b.sta = b.st.sta; b.tired = false;
    if (this.move === 'charge' && this.phase === 'go') { b.inX = Math.sin(this.dir); b.inZ = Math.cos(this.dir); }
    else if (run || (!strong && this.move !== 'rest' && this.move !== 'guard')) { // 내가 더 커지면 보스가 물러난다
      const tx = q.x + q.vx * 0.25, tz = q.z + q.vz * 0.25; let a = Math.atan2(tx - b.x, tz - b.z); if (!strong) { a += Math.PI; const c = Math.hypot(b.x, b.z); if (c > this.w.zone.r * 0.6) a += clamp(angDiff(a, Math.atan2(-b.x, -b.z)), -1.5, 1.5); }
      const k = strong ? 1 : 0.8; b.inX = Math.sin(a) * k; b.inZ = Math.cos(a) * k; b.run = strong && l > 9;
    } else if (this.phase === 'aim') b.yaw += clamp(angDiff(b.yaw, this.dir), -6 * dt, 6 * dt);
    if (Math.hypot(b.x, b.z) > this.w.zone.r - 1.5) { const c = Math.hypot(b.x, b.z); b.inX = -b.x / c; b.inZ = -b.z / c; b.hp = CFG.hp; } // 보스는 구역 밖에서 쓰러지지 않는다
    b.brain.stuckT = rand(1, 2);
  }
}
