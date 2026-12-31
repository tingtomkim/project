import { CFG, DIFF, KIDS, MAP_RULE, type Difficulty, type MapId } from './GameConfig';
import { SPECIES, speciesById } from '../characters/DinosaurData';
import { TAU, angDiff, clamp, damp, rand } from '../core/util';
import { newBrain, updateAI, type Personality } from '../ai/AIController';
import { CollisionSystem } from '../systems/CollisionSystem';
import { HazardSystem } from '../systems/HazardSystem';
import { SafeZone } from '../systems/SafeZoneSystem';
import { FoodSystem } from '../items/FoodSystem';
import { MapLayout } from '../maps/MapData';
import { statsOf } from '../characters/DinosaurStats';
import { skinTier } from '../characters/Skins';
import { ItemSystem } from '../items/PowerItems';
import { SkillSystem, has, hasUlt } from '../skills/SkillSystem';
import { DASH } from '../skills/SkillData';
import { POWER, difficultyOf, foeMirror, foeTier, rollPowers } from './Balance';
import { NO_UP, REGIONS, regionOf, rollUp, type Up } from './Regions';
import { BossSystem } from '../boss/BossSystem';
import { BOSS_START, type BossDef } from '../boss/BossData';
import { newDino, type Cause, type Dino, type Ev } from './GameState';

const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** star: 내 공룡의 별, level: 지금 도전하는 맵 레벨, boss: 보스전 상대, up: 골드로 찍은 능력치, skill: 바꾼 스킬 */
export interface MatchOpt { star?: number; level?: number; boss?: BossDef; up?: Up; skill?: string }

/** 경기 한 판의 모든 규칙 (화면과 분리되어 있어 그대로 자동 테스트할 수 있다) */
export class World {
  time = 0; dinos: Dino[] = []; player: Dino; alive: Dino[]; over = false; winner: Dino | null = null; final = false;
  map: MapLayout; zone = new SafeZone(); food = new FoodSystem(this); hazards: HazardSystem; autoPlayer = false; kids: boolean; ai: { think: number; speed: number; hunt: number };
  private hits = new CollisionSystem(this); private queue: Ev[] = [];
  skills = new SkillSystem(this); items: ItemSystem; boss: BossSystem | null = null; level: number;
  constructor(mapId: MapId, playerSp: string, diff: Difficulty, opt: MatchOpt = {}) {
    const star = opt.star ?? 1, lv = this.level = opt.level ?? 1, q = difficultyOf(lv, star);
    Object.assign(CFG, MAP_RULE[mapId]); this.kids = mapId === 'kids'; this.ai = this.kids ? KIDS.ai : { think: DIFF[diff].think * q.think, speed: DIFF[diff].speed * q.speed, hunt: DIFF[diff].hunt * q.hunt }; this.map = new MapLayout(mapId, lv);
    const list = opt.boss ? [speciesById(playerSp), opt.boss.sp] : [speciesById(playerSp), ...shuffle(SPECIES.filter(s => s.id !== playerSp))].slice(0, CFG.total), ps: Personality[] = ['hunter', 'runner', 'explorer', 'balanced', 'sneaky'];
    const pers = shuffle(list.map((_, i) => ps[i % 5])), rot = rand(0, TAU);
    const foe = REGIONS[regionOf(lv)].foe, pw = rollPowers(list.length), tier = foeTier(lv), mirror = !this.kids && foeMirror(lv); // 상대마다 능력치가 조금씩 다르다
    // 해바라기 배치로 서로 멀리 떨어져 시작
    const spots = shuffle(list.map((_, i) => { const r = Math.sqrt((i + 1.5) / (CFG.total + 1)) * CFG.mapR * 0.88, a = rot + i * 2.39996; return this.map.push(Math.sin(a) * r, Math.cos(a) * r, 1.5); }));
    list.forEach((s, i) => { const d = newDino(i, s, i === 0, newBrain(pers[i]), spots[i].x, spots[i].z, i ? this.kids ? 1 : mirror ? star : Math.max(1, Math.min(5, Math.round(q.star + rand(-0.6, 0.6)))) : star, i && !this.kids ? POWER.value[pw[i]] : 0); if (i) { d.speedMul = this.ai.speed; d.tier = opt.boss ? 3 : tier; } else if (this.kids) { d.hearts = KIDS.hearts; d.speedMul = KIDS.speed; } if (!this.kids) { d.up = i ? mirror ? { ...(opt.up ?? NO_UP) } : rollUp(foe) : opt.up ?? NO_UP; d.st = statsOf(s, d.star, 0, d.power, d.up); d.sta = d.st.sta; } if (!i && opt.skill) d.skill = opt.skill; this.dinos.push(d); });
    this.player = this.dinos[0]; this.alive = [...this.dinos];
    if (opt.boss) { const p = this.player, b = this.dinos[1]; p.level = BOSS_START; p.x = 0; p.z = 16; b.level = opt.boss.level; b.x = 0; b.z = -12; b.big = opt.boss.big; b.speedMul = opt.boss.speed; b.noEat = true; b.power = 0; this.boss = new BossSystem(this, b, opt.boss); for (const d of this.dinos) { d.yaw = Math.atan2(-d.x, -d.z); this.grow(d); } }
    this.hazards = new HazardSystem(this, mapId === 'special'); this.zone.update(0); this.items = new ItemSystem(this, mapId === 'special'); this.food.fill();
  }
  emit(e: Ev) { this.queue.push(e); }
  drain() { const q = this.queue; this.queue = []; return q; }
  /** 성장 단계가 바뀌면 능력치를 다시 계산한다 */
  grow(d: Dino) { const s = skinTier(d.level); if (s === d.stage) return; const u = d.sta / d.st.sta; d.stage = s; d.st = statsOf(d.sp, d.star, s, d.power, d.up); d.sta = d.st.sta * u; }
  /** 위험 감지: 멀리 있는 강한 공룡도 알아챈다 */
  sees(d: Dino, o: Dino) { return o.level > d.level && (has(d, 'sense') || hasUlt(d, 'sense')); }
  /** 밀어내기 (피해 없음) */
  knock(d: Dino, x: number, z: number, p: number) { if (has(d, 'steady') || has(d, 'burrow')) return; const dx = d.x - x, dz = d.z - z, l = Math.hypot(dx, dz) || 1, k = p * d.st.knock; d.kx = dx / l * k; d.kz = dz / l * k; }
  step(dt: number) {
    if (this.over) return;
    this.time += dt; this.zone.rate = this.boss ? 1.5 : this.final ? CFG.finalRate : 1;
    if (this.zone.update(dt)) this.emit({ t: 'shrink' });
    this.boss?.update(dt);
    for (const d of this.alive) { this.grow(d); if (d !== this.boss?.boss && (!d.isPlayer || this.autoPlayer)) updateAI(this, d, dt); this.move(d, dt); }
    this.hazards.update(dt); this.skills.update(dt); this.items.update(dt); this.hits.update(); if (this.over) return;
    this.food.update(dt); this.zoneOut();
  }
  private move(d: Dino, dt: number) {
    d.dashCd -= dt; d.skillCd -= dt; d.dashT -= dt; if (d.wantSkill) { d.wantSkill = false; this.skills.use(d); } d.grabCd -= dt; d.stunT -= dt; d.slipT -= dt; d.trapCd -= dt; d.comboT -= dt; d.streakT -= dt; d.safeT -= dt;
    let ix = d.inX, iz = d.inZ; const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    const air = d.y > 0 || d.vy > 0, stun = d.stunT > 0 || has(d, 'curl'), S = d.st, dash = d.dashT > 0, mv = stun ? 0 : Math.min(1, l);
    d.running = d.run && d.tier >= 1 && mv > 0.1 && d.sta > 0 && !d.tired && !air && !has(d, 'burrow');
    if (d.running) { if (!dash && !has(d, 'tireless')) d.sta -= CFG.staDrain * S.drain * dt; if (d.sta <= 0) { d.sta = 0; d.tired = true; } } else { d.sta = Math.min(S.sta, d.sta + CFG.staRegen * S.regen * dt); if (d.sta > 25) d.tired = false; }
    if (d.wantDash && this.skills.canDash(d) && !stun && !air && d.slipT <= 0) { const a = mv > 0.1 ? Math.atan2(ix, iz) : d.yaw; this.skills.dash(d, Math.sin(a), Math.cos(a)); }
    d.wantDash = false;
    const wet = this.map.inWater(d.x, d.z), slow = has(d, 'steady') ? 1 : wet ? has(d, 'surf') ? 1.25 : Math.min(d.slow, S.water) : d.slow; d.slow = 1;
    if (!air) { if (d.dashT > 0 && l < 0.1 && !stun) { ix = d.dashX; iz = d.dashZ; } const out = Math.hypot(d.x, d.z), inward = out > 1 && -(ix * d.x + iz * d.z) / out > 0.4; // 안쪽으로 달리는 중인가
      const s = S.speed * d.speedMul * slow * (d.dashT > 0 ? DASH.mul : d.running ? CFG.runMul : 1) * (has(d, 'haste') ? d.buf.mul ?? 1 : 1) * (has(d, 'homing') && inward ? 1.15 : 1) * (inward && out > this.zone.r * 0.6 && hasUlt(d, 'glide') ? 1.12 : 1) * (has(d, 'burrow') ? 0.75 : 1), k = d.slipT > 0 ? 0.5 : 11 * S.turn; d.vx = damp(d.vx, stun ? 0 : ix * s, k, dt); d.vz = damp(d.vz, stun ? 0 : iz * s, k, dt); }
    const ux = d.vx + d.kx + (air ? 0 : this.hazards.wind.x), uz = d.vz + d.kz + (air ? 0 : this.hazards.wind.z);
    const decay = Math.exp(-4.5 * dt); d.kx *= decay; d.kz *= decay;
    const ox = d.x, oz = d.z, sx = ox + d.vx * dt, sz = oz + d.vz * dt; d.x += ux * dt; d.z += uz * dt;
    if (air) { d.vy -= CFG.gravity * dt; d.y += d.vy * dt; if (d.y <= 0) { d.y = 0; d.vy = 0; } }
    const p = this.map.push(d.x, d.z, d.y > 2.5 || has(d, 'phase') ? 0 : 0.75); d.x = p.x; d.z = p.z;
    if (!this.zone.inside(d.x, d.z) && this.zone.inside(ox, oz) && (air || stun || d.slipT > 0 || this.zone.inside(sx, sz))) this.hold(d); // 밀리거나 날아가서는 선을 넘지 않는다. 스스로 넘을 때만 탈락
    d.moving = damp(d.moving, air ? 0 : Math.min(1, Math.hypot(d.vx, d.vz) / S.cruise), 12, dt);
    const fx = d.vx, fz = d.vz; if (Math.hypot(fx, fz) > 0.6) d.yaw += clamp(angDiff(d.yaw, Math.atan2(fx, fz)), -11 * dt, 11 * dt);
  }
  /** 빨간 선 바로 안쪽에 세운다 */
  hold(d: Dino) { const l = Math.hypot(d.x, d.z) || 1, r = Math.max(0, this.zone.r - 0.05); d.x *= r / l; d.z *= r / l; }
  /** 빨간 선을 넘으면 바로 탈락 */
  private zoneOut() {
    const dying: Dino[] = [];
    for (const d of this.alive) {
      d.outside = !this.zone.inside(d.x, d.z);
      if (d.outside && d !== this.boss?.boss && !has(d, 'ward')) dying.push(d);
    }
    dying.sort((a, b) => a.level - b.level || a.kills - b.kills); // 동시에 넘으면 강한 쪽이 끝까지 남는다
    for (const d of dying) { this.eliminate(d, null, 'zone'); if (this.over) return; }
  }
  /** 탈락 처리: 순위 기록 → 먹이 드롭 → 우승 판정 */
  eliminate(b: Dino, a: Dino | null, cause: Cause) {
    if (!b.alive || this.over) return;
    if (b.hearts > 1) { // 유아용 맵: 하트를 하나 잃고 다시 도전
      b.hearts--; b.safeT = KIDS.safe;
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
