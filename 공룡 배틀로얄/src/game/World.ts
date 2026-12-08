import { CFG, DIFF, KIDS, MAP_RULE, type Difficulty, type MapId } from './GameConfig';
import { SPECIES, speciesById } from '../characters/DinosaurData';
import { TAU, angDiff, clamp, damp, rand } from '../core/util';
import { newBrain, updateAI, type Personality } from '../ai/AIController';
import { CollisionSystem } from '../systems/CollisionSystem';
import { HazardSystem } from '../systems/HazardSystem';
import { SafeZone } from '../systems/SafeZoneSystem';
import { FoodSystem } from '../items/FoodSystem';
import { MapLayout } from '../maps/MapData';
import { newDino, type Cause, type Dino, type Ev } from './GameState';

const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** 경기 한 판의 모든 규칙 (화면과 분리되어 있어 그대로 자동 테스트할 수 있다) */
export class World {
  time = 0; dinos: Dino[] = []; player: Dino; alive: Dino[]; over = false; winner: Dino | null = null; final = false;
  map: MapLayout; zone = new SafeZone(); food = new FoodSystem(this); hazards: HazardSystem; autoPlayer = false; kids: boolean; ai: { think: number; speed: number; hunt: number };
  private hits = new CollisionSystem(this); private queue: Ev[] = [];
  constructor(mapId: MapId, playerSp: string, diff: Difficulty) {
    Object.assign(CFG, MAP_RULE[mapId]); this.kids = mapId === 'kids'; this.ai = this.kids ? KIDS.ai : DIFF[diff]; this.map = new MapLayout(mapId);
    const list = [speciesById(playerSp), ...shuffle(SPECIES.filter(s => s.id !== playerSp))].slice(0, CFG.total), ps: Personality[] = ['hunter', 'runner', 'explorer', 'balanced', 'sneaky'];
    const pers = shuffle(list.map((_, i) => ps[i % 5])), rot = rand(0, TAU);
    // 해바라기 배치로 서로 멀리 떨어져 시작
    const spots = shuffle(list.map((_, i) => { const r = Math.sqrt((i + 1.5) / (CFG.total + 1)) * CFG.mapR * 0.88, a = rot + i * 2.39996; return this.map.push(Math.sin(a) * r, Math.cos(a) * r, 1.5); }));
    list.forEach((s, i) => { const d = newDino(i, s, i === 0, newBrain(pers[i]), spots[i].x, spots[i].z); if (i) d.speedMul = this.ai.speed; else if (this.kids) { d.hearts = KIDS.hearts; d.speedMul = KIDS.speed; } this.dinos.push(d); });
    this.player = this.dinos[0]; this.alive = [...this.dinos];
    this.hazards = new HazardSystem(this, mapId === 'special'); this.zone.update(0); this.food.fill();
  }
  emit(e: Ev) { this.queue.push(e); }
  drain() { const q = this.queue; this.queue = []; return q; }
  step(dt: number) {
    if (this.over) return;
    this.time += dt; this.zone.rate = this.final ? CFG.finalRate : 1;
    if (this.zone.update(dt)) this.emit({ t: 'shrink' });
    for (const d of this.alive) { if (!d.isPlayer || this.autoPlayer) updateAI(this, d, dt); this.move(d, dt); }
    this.hazards.update(dt); this.hits.update(); if (this.over) return;
    this.food.update(dt); this.zoneDamage(dt);
  }
  private move(d: Dino, dt: number) {
    d.dashCd -= dt; d.grabCd -= dt; d.stunT -= dt; d.slipT -= dt; d.trapCd -= dt; d.comboT -= dt; d.streakT -= dt; d.safeT -= dt;
    let ix = d.inX, iz = d.inZ; const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    const air = d.y > 0 || d.vy > 0, stun = d.stunT > 0, mv = stun ? 0 : Math.min(1, l);
    d.running = d.run && mv > 0.1 && d.sta > 0 && !d.tired && !air;
    if (d.running) { d.sta -= CFG.staDrain * dt; if (d.sta <= 0) { d.sta = 0; d.tired = true; } } else { d.sta = Math.min(100, d.sta + CFG.staRegen * dt); if (d.sta > 25) d.tired = false; }
    if (d.wantDash && d.dashCd <= 0 && !stun && !air && d.slipT <= 0) { d.dashCd = CFG.dashCd; d.dashT = CFG.dashTime; const a = mv > 0.1 ? Math.atan2(ix, iz) : d.yaw; d.dashX = Math.sin(a); d.dashZ = Math.cos(a); this.emit({ t: 'dash', d }); }
    d.wantDash = false;
    const slow = this.map.inWater(d.x, d.z) ? Math.min(d.slow, 0.72) : d.slow; d.slow = 1;
    if (!air) { const s = d.sp.spd * d.speedMul * slow * (d.running ? CFG.runMul : 1), k = d.slipT > 0 ? 0.5 : 11; d.vx = damp(d.vx, stun ? 0 : ix * s, k, dt); d.vz = damp(d.vz, stun ? 0 : iz * s, k, dt); }
    let ux = d.vx + d.kx + (air ? 0 : this.hazards.wind.x), uz = d.vz + d.kz + (air ? 0 : this.hazards.wind.z);
    if (d.dashT > 0) { d.dashT -= dt; ux = d.dashX * CFG.dashSpeed + d.kx; uz = d.dashZ * CFG.dashSpeed + d.kz; }
    const decay = Math.exp(-4.5 * dt); d.kx *= decay; d.kz *= decay;
    d.x += ux * dt; d.z += uz * dt;
    if (air) { d.vy -= CFG.gravity * dt; d.y += d.vy * dt; if (d.y <= 0) { d.y = 0; d.vy = 0; } }
    const p = this.map.push(d.x, d.z, d.y > 2.5 ? 0 : 0.75); d.x = p.x; d.z = p.z;
    d.moving = damp(d.moving, air ? 0 : Math.min(1, Math.hypot(d.vx, d.vz) / d.sp.spd), 12, dt);
    const fx = d.dashT > 0 ? d.dashX : d.vx, fz = d.dashT > 0 ? d.dashZ : d.vz; if (Math.hypot(fx, fz) > 0.6) d.yaw += clamp(angDiff(d.yaw, Math.atan2(fx, fz)), -11 * dt, 11 * dt);
  }
  private zoneDamage(dt: number) {
    const dying: Dino[] = [];
    for (const d of this.alive) {
      d.outside = !this.zone.inside(d.x, d.z);
      if (!d.outside) { d.hp = Math.min(CFG.hp, d.hp + CFG.hpRegen * dt); continue; }
      d.hp -= CFG.zoneDmg * dt; if (d.hp <= 0) dying.push(d);
    }
    dying.sort((a, b) => a.level - b.level || a.kills - b.kills || a.hp - b.hp); // 동시에 쓰러지면 강한 쪽이 끝까지 남는다
    for (const d of dying) { this.eliminate(d, null, 'zone'); if (this.over) return; }
  }
  /** 탈락 처리: 순위 기록 → 먹이 드롭 → 우승 판정 */
  eliminate(b: Dino, a: Dino | null, cause: Cause) {
    if (!b.alive || this.over) return;
    if (b.hearts > 1) { // 유아용 맵: 하트를 하나 잃고 다시 도전
      b.hearts--; b.safeT = KIDS.safe; b.hp = CFG.hp;
      if (a) { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; b.kx = dx / l * 18; b.kz = dz / l * 18; } else { b.x = b.z = 0; }
      this.emit({ t: 'heart', d: b }); return;
    }
    b.alive = false; b.rank = this.alive.length; b.diedAt = this.time; b.killer = a; b.killerLv = a?.level ?? 0; this.alive = this.alive.filter(d => d !== b);
    if (a) { a.kills++; a.streak = a.streakT > 0 ? a.streak + 1 : 1; a.streakT = CFG.streakTime; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; b.kx = dx / l * 13; b.kz = dz / l * 13; }
    this.food.drop(b); this.emit({ t: 'kill', a, b, cause });
    if (this.alive.length <= CFG.finalAt && !this.final) { this.final = true; this.emit({ t: 'final' }); }
    if (this.alive.length === 1) { this.over = true; this.winner = this.alive[0]; this.winner.rank = 1; this.emit({ t: 'win', d: this.winner }); }
  }
  ranking() { return [...this.alive].sort((a, b) => b.level - a.level || b.kills - a.kills || a.id - b.id); }
}
