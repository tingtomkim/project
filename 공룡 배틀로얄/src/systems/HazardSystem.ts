import { CFG } from '../game/GameConfig';
import { TAU, clamp, pick, rand } from '../core/util';
import type { Dino } from '../game/GameState';
import { has, hasUlt } from '../skills/SkillSystem';
import type { World } from '../game/World';

export type HazardKind = 'pad' | 'banana' | 'pumpkin' | 'shroom' | 'log' | 'mud' | 'wind' | 'box';
/** t: 다시 나타날 때까지 남은 시간(호박·상자), fuse: 호박 심지, life: 임시 오브젝트 수명 */
export interface Hazard { kind: HazardKind; x: number; z: number; r: number; dir: number; t: number; fuse: number; life: number }
interface Bolt { x: number; z: number; r: number; t: number }
export type EventId = 'gold' | 'shroom' | 'wind' | 'pumpkin' | 'supply' | 'storm' | 'rain' | 'giant';
export const EVENTS: Record<EventId, { name: string; dur: number }> = {
  gold: { name: '황금 먹이 대량 출현!', dur: 12 }, shroom: { name: '거대한 버섯 등장!', dur: 18 }, wind: { name: '강력한 바람 발생!', dur: 10 }, pumpkin: { name: '호박 폭발 주의!', dur: 15 },
  supply: { name: '먹이 보급 이벤트!', dur: 12 }, storm: { name: '번개 폭풍 시작!', dur: 14 }, rain: { name: '먹이 폭우!', dur: 10 }, giant: { name: '거대 공룡 출현!', dur: 25 },
};
const FUSE = 1.6, BOLT = 1.6, BLAST = 6;

/** 랜덤 이벤트(초원은 먹이 폭우만) + 특별 맵 함정. 공룡을 밀거나 기절시키기만 하고 직접 탈락시키지 않는다 */
export class HazardSystem {
  list: Hazard[] = []; bolts: Bolt[] = [];
  event: { id: EventId; name: string; t: number; dur: number } | null = null;
  giant: { x: number; z: number; yaw: number; gx: number; gz: number } | null = null;
  wind = { x: 0, z: 0 };
  private next: number; private bag: EventId[] = []; private tick = 0; private boltT = 8; private goldT = 14;
  constructor(private w: World, public special: boolean) {
    this.next = special ? 22 : w.kids ? 20 : w.boss ? 1e9 : 80; if (!special) return;
    const N: [HazardKind, number, number][] = [['pad', 7, 1.5], ['banana', 7, 2.4], ['pumpkin', 9, 0.9], ['shroom', 6, 1.5], ['log', 5, 3.2], ['mud', 6, 3.6], ['wind', 4, 5], ['box', 6, 0.9]];
    for (const [k, n, r] of N) for (let i = 0; i < n; i++) this.place(k, r);
  }
  private place(kind: HazardKind, r: number, life = Infinity, R = CFG.mapR * 0.92) {
    for (let k = 0; k < 30; k++) {
      const a = rand(0, TAU), l = Math.sqrt(rand(0.01, 1)) * R, x = Math.sin(a) * l, z = Math.cos(a) * l;
      if (this.w.map.blocked(x, z, r + 0.8) || this.w.map.inWater(x, z, r) || this.list.some(h => Math.hypot(h.x - x, h.z - z) < h.r + r + 1)) continue;
      this.list.push({ kind, x, z, r, dir: rand(0, TAU), t: 0, fuse: 0, life }); return;
    }
  }
  /** AI 가 피해야 할 곳 */
  avoid() {
    const o: { x: number; z: number; r: number }[] = [];
    for (const h of this.list) if (h.kind === 'pumpkin' && h.fuse > 0) o.push({ x: h.x, z: h.z, r: BLAST + 0.5 }); else if (h.kind === 'log') o.push({ x: h.x, z: h.z, r: 4 });
    for (const b of this.bolts) o.push({ x: b.x, z: b.z, r: b.r + 1 });
    if (this.w.boss?.safe) o.push(this.w.boss.safe);
    return o;
  }
  /** 하늘로 튀어 오르기. 착지점이 안전구역 밖이면 중앙 쪽으로 */
  launch(d: Dino, a: number, dist: number, h: number) {
    let x = Math.sin(a), z = Math.cos(a);
    if (Math.hypot(d.x + x * dist, d.z + z * dist) > this.w.zone.r - 2) { const c = Math.hypot(d.x, d.z) || 1; x = -d.x / c; z = -d.z / c; dist = Math.min(dist, c); }
    d.vy = Math.sqrt(2 * CFG.gravity * h); const T = 2 * d.vy / CFG.gravity; d.vx = x * dist / T; d.vz = z * dist / T; d.y = 0.05; d.dashT = 0; d.kx = d.kz = 0; d.yaw = Math.atan2(x, z);
  }
  private knock(d: Dino, x: number, z: number, p: number) { this.w.knock(d, x, z, p); }
  start(id: EventId) {
    if (this.event) this.stop();
    const e = EVENTS[id], R = this.w.zone.r * 0.9; this.event = { id, name: e.name, t: 0, dur: e.dur }; this.tick = 0; this.w.emit({ t: 'event', name: e.name });
    if (id === 'gold') for (let i = 0; i < 5; i++) this.w.food.gold();
    if (id === 'shroom') for (let i = 0; i < 6; i++) this.place('shroom', 2.1, e.dur, R);
    if (id === 'pumpkin') for (let i = 0; i < 9; i++) this.place('pumpkin', 0.9, e.dur, R);
    if (id === 'supply') for (let i = 0; i < 5; i++) this.place('box', 0.9, e.dur + 8, R);
    if (id === 'wind') { const a = Math.atan2(-this.w.player.x, -this.w.player.z) + rand(-1, 1); this.wind = { x: Math.sin(a) * 3.2, z: Math.cos(a) * 3.2 }; }
    if (id === 'giant') { const a = rand(0, TAU); this.giant = { x: Math.sin(a) * R * 0.8, z: Math.cos(a) * R * 0.8, yaw: a + Math.PI, gx: 0, gz: 0 }; }
  }
  private stop() { this.wind = { x: 0, z: 0 }; this.giant = null; this.event = null; }
  update(dt: number) {
    const w = this.w, e = this.event;
    if (e) {
      e.t += dt; this.tick -= dt;
      if (this.tick <= 0) { if (e.id === 'rain') { this.tick = 0.4; w.food.spawn('carn', true); w.food.spawn('herb', true); } if (e.id === 'storm') { this.tick = 0.7; this.bolt(); } }
      if (e.t >= e.dur) this.stop();
    } else if ((this.next -= dt) <= 0) {
      this.next = this.special ? rand(14, 20) : this.w.kids ? 25 : 70;
      if (!this.special) this.start('rain'); else { if (!this.bag.length) this.bag = (Object.keys(EVENTS) as EventId[]).sort(() => Math.random() - 0.5); this.start(this.bag.pop()!); }
    }
    if (w.kids && (this.goldT -= dt) <= 0) { this.goldT = 12; w.food.gold(); }
    if (!this.special) return;
    this.updateBolts(dt);
    if ((this.boltT -= dt) <= 0) { this.boltT = rand(5, 8); this.bolt(); }
    if ((this.goldT -= dt) <= 0) { this.goldT = rand(20, 28); w.food.gold(); }
    for (const h of this.list) {
      h.life -= dt; if (h.t > 0) h.t -= dt;
      if (h.kind === 'log') h.dir += dt * 1.7;
      if (h.kind === 'pumpkin' && h.fuse > 0 && (h.fuse -= dt) <= 0) {
        h.fuse = 0; h.t = 14; w.emit({ t: 'boom', x: h.x, z: h.z, r: BLAST });
        for (const d of w.alive) { const l = Math.hypot(d.x - h.x, d.z - h.z); if (d.y < 2 && l < BLAST) this.knock(d, h.x, h.z, 30 * (1 - l / (BLAST * 2))); }
      }
    }
    this.list = this.list.filter(h => h.life > 0);
    for (const d of w.alive) this.touch(d, dt);
    const g = this.giant;
    if (g) {
      if (Math.hypot(g.gx - g.x, g.gz - g.z) < 3 || Math.hypot(g.gx, g.gz) > w.zone.r) { const a = rand(0, TAU), r = rand(0, w.zone.r * 0.7); g.gx = Math.sin(a) * r; g.gz = Math.cos(a) * r; }
      const q = Math.atan2(g.gx - g.x, g.gz - g.z) - g.yaw; g.yaw += clamp(Math.atan2(Math.sin(q), Math.cos(q)), -dt, dt); g.x += Math.sin(g.yaw) * 3 * dt; g.z += Math.cos(g.yaw) * 3 * dt;
      for (const d of w.alive) if (d.y < 3 && Math.hypot(d.x - g.x, d.z - g.z) < 4) this.knock(d, g.x, g.z, 16);
    }
  }
  private bolt() {
    const a = rand(0, TAU), l = Math.sqrt(Math.random()) * this.w.zone.r, near = Math.random() < 0.35 ? pick(this.w.alive) : null, x = near ? near.x + rand(-3, 3) : Math.sin(a) * l, z = near ? near.z + rand(-3, 3) : Math.cos(a) * l;
    this.bolts.push({ x, z, r: 3.2, t: BOLT }); this.w.emit({ t: 'boltWarn', x, z, r: 3.2, dur: BOLT });
  }
  private updateBolts(dt: number) {
    for (const b of this.bolts) if ((b.t -= dt) <= 0) { this.w.emit({ t: 'bolt', x: b.x, z: b.z, r: b.r }); for (const d of this.w.alive) if (d.y < 3 && Math.hypot(d.x - b.x, d.z - b.z) < b.r && !has(d, 'steady')) { d.stunT = 1.3 * d.st.knock; d.vx = d.vz = 0; } }
    this.bolts = this.bolts.filter(b => b.t > 0);
  }
  private touch(d: Dino, dt: number) {
    if (d.y > 1 || has(d, 'burrow')) return;
    for (const h of this.list) {
      const dx = d.x - h.x, dz = d.z - h.z, l = Math.hypot(dx, dz); if (l > h.r + 3) continue;
      switch (h.kind) {
        case 'pad': if (l < h.r && d.trapCd <= 0) { d.trapCd = 1.6; this.launch(d, d.yaw, 16, 4.5); this.w.emit({ t: 'launch', d, kind: 'pad' }); return; } break;
        case 'shroom': if (l < h.r && d.trapCd <= 0) { d.trapCd = 1.6; this.launch(d, rand(0, TAU), 11, 6); this.w.emit({ t: 'launch', d, kind: 'shroom' }); return; } break;
        case 'banana': if (l < h.r && d.slipT <= 0 && d.trapCd <= 0 && d.moving > 0.3 && !has(d, 'steady')) { d.slipT = 1.1 * d.st.knock; d.trapCd = 2.2; const v = Math.hypot(d.vx, d.vz) || 1; d.vx = d.vx / v * 10; d.vz = d.vz / v * 10; this.w.emit({ t: 'slip', d }); } break;
        case 'pumpkin': if (l < 3 && h.t <= 0 && h.fuse <= 0) h.fuse = FUSE; break;
        case 'log': { // 막대(선분)와의 거리
          const ux = Math.sin(h.dir), uz = Math.cos(h.dir), s = clamp(dx * ux + dz * uz, -h.r, h.r), px = h.x + ux * s, pz = h.z + uz * s;
          if (Math.hypot(d.x - px, d.z - pz) < 1.1 && d.trapCd <= 0) { d.trapCd = 0.7; this.knock(d, px, pz, 15); this.w.emit({ t: 'log', d }); } break;
        }
        case 'mud': if (l < h.r && !hasUlt(d, 'sure')) d.slow = Math.min(d.slow, 0.5); break;
        case 'wind': if (l < h.r) { d.x += Math.sin(h.dir) * 4.5 * dt; d.z += Math.cos(h.dir) * 4.5 * dt; if (!d.outside && !this.w.zone.inside(d.x, d.z)) this.w.hold(d); } break;
        case 'box': if (l < h.r + 0.9 && h.t <= 0) { h.t = 22; this.w.emit({ t: 'box', x: h.x, z: h.z }); this.w.food.scatter(d.sp.diet, h.x, h.z, 3); if (h.life < 1e6) h.life = 0; } break;
      }
    }
  }
}
