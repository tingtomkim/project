import { TAU, angDiff, clamp, rand } from '../core/util';
import type { Dino } from '../game/GameState';
import type { World } from '../game/World';
import { UNLOCK } from '../game/Balance';
import { has, hasUlt } from '../skills/SkillSystem';
import { edible } from '../items/FoodSystem';

export type Personality = 'hunter' | 'runner' | 'explorer' | 'balanced' | 'sneaky';
/** fear: 도망 시작 거리, hunt: 추적 거리, food: 먹이 탐지 거리, drop: 떨어진 먹이 선호도, chase: 최대 추적 시간 */
export const PERSONA: Record<Personality, { name: string; fear: number; hunt: number; food: number; drop: number; chase: number }> = {
  hunter: { name: '공격형', fear: 7.5, hunt: 20, food: 22, drop: 2, chase: 8 },
  runner: { name: '도망형', fear: 14, hunt: 6, food: 26, drop: 0, chase: 3 },
  explorer: { name: '탐험형', fear: 9.5, hunt: 7, food: 42, drop: 2, chase: 3 },
  balanced: { name: '균형형', fear: 9, hunt: 13, food: 28, drop: 3, chase: 5 },
  sneaky: { name: '기회주의형', fear: 10, hunt: 9, food: 28, drop: 14, chase: 4 },
};
export type State = 'wander' | 'food' | 'flee' | 'hunt' | 'zone' | 'box';
export interface Brain { p: Personality; state: State; timer: number; gx: number; gz: number; run: boolean; target: Dino | null; chaseT: number; banId: number; banT: number; wx: number; wz: number; wT: number; dir: number; stuckT: number; px: number; pz: number; detour: number; detourA: number }
export const newBrain = (p: Personality): Brain => ({ p, state: 'wander', timer: rand(0, 0.4), gx: 0, gz: 0, run: false, target: null, chaseT: 0, banId: -1, banT: 0, wx: 0, wz: 0, wT: 0, dir: rand(0, TAU), stuckT: 1, px: 0, pz: 0, detour: 0, detourA: 0 });

export function updateAI(w: World, d: Dino, dt: number) {
  const b = d.brain; b.timer -= dt; b.banT -= dt; b.wT -= dt; b.chaseT += dt;
  if (b.timer <= 0) { b.timer = rand(0.14, 0.28) * (d.isPlayer ? 1 : w.ai.think); think(w, d); }
  if (b.state === 'hunt' && b.target?.alive) { const t = b.target, s = w.skills.seen(t); if (s === t) { b.gx = t.x + t.vx * 0.2; b.gz = t.z + t.vz * 0.2; } else { b.gx = s.x; b.gz = s.z; } }
  steer(w, d, dt);
}

function think(w: World, d: Dino) {
  const b = d.brain, P = PERSONA[b.p], zone = w.zone, c = Math.hypot(d.x, d.z), k = w.final ? 0.7 : 1.3, huntK = d.isPlayer ? 1 : w.ai.hunt, rage = w.time < 15 ? 0 : clamp(w.time / 300, 0.25, 1); // 처음 15초는 사냥하지 않고, 갈수록 공격적
  let fx = 0, fz = 0, near = 1e9, prey: Dino | null = null, best = 1e9;
  for (const o of w.alive) {
    if (o === d) continue;
    if (w.skills.hidden(o, d)) continue;
    const see = w.skills.seen(o), dx = see.x - d.x, dz = see.z - d.z, l = Math.hypot(dx, dz) || 0.01, watch = has(d, 'sense') || hasUlt(d, 'sense') ? 1.25 : 1;
    if (o.level > d.level) { // 높은 레벨 → 도망
      if (l < P.fear * k * watch * (o.big > 1 ? 1.3 : 1) * (o.brain.target === d || o.isPlayer ? 1.15 : 1)) { const f = 1 / (l * l); fx -= dx / l * f; fz -= dz / l * f; near = Math.min(near, l); }
    } else if (o.level < d.level) { // 낮은 레벨 → 추적
      const R = (P.hunt * rage + (w.final ? 14 : 0)) * (o.isPlayer ? huntK : 1) * o.st.notice;
      if (l > R || (b.banId === o.id && b.banT > 0) || !zone.inside(o.x, o.z, -1)) continue;
      const score = l - Math.min(4, (d.level - o.level) * 0.5) - (b.target === o ? 2 : 0); if (score < best) { best = score; prey = o; }
    }
  }
  const go = (s: State, x: number, z: number, run: boolean) => { b.state = s; b.gx = x; b.gz = z; b.run = run; if (s !== 'hunt') b.target = null; };
  const toward = (r: number) => { const q = Math.max(0, r) / Math.max(0.1, c); return [d.x * q, d.z * q] as const; }; // 중앙에서 r 만큼 떨어진 곳

  // 1) 빨간 선에 가까우면 무조건 안으로 (넘으면 바로 탈락)
  if (c > zone.r - Math.min(2.4, zone.r * 0.3) && c > 1) {
    let [tx, tz] = toward(zone.r * 0.75);
    if (near < 5) { const m = Math.hypot(fx, fz) || 1; tx = d.x + fx / m * 4 - d.x / c * 5; tz = d.z + fz / m * 4 - d.z / c * 5; }
    else for (const f of w.food.list) if (edible(f, d) && Math.hypot(f.x - d.x, f.z - d.z) < 4 && Math.hypot(f.x, f.z) < c) { tx = f.x; tz = f.z; }
    w.skills.aiUse(d, near, 'zone'); if (d.item && c > zone.r) d.wantItem = d.item === 'zone' || d.item === 'speed';
    return go('zone', tx, tz, zone.shrinking || c > zone.r - 1);
  }
  // 2) 위협에서 도망
  if (near < 1e8) {
    const m = Math.hypot(fx, fz) || 1; let ax = fx / m, az = fz / m; const edge = clamp((c - zone.r * 0.65) / (zone.r * 0.35 + 0.1), 0, 1) * 1.3;
    if (c > 0.1) { // 경계 근처에서는 안쪽·옆으로 돌아서 도망
      const nx = d.x / c, nz = d.z / c, out = ax * nx + az * nz;
      if (out > 0) { const s = Math.sign(ax * -nz + az * nx) || 1; ax += (-nx * out - nz * s * 0.8) * edge; az += (-nz * out + nx * s * 0.8) * edge; }
    }
    if (near < 4 && w.skills.canDash(d)) d.wantDash = Math.random() < 0.5; else w.skills.aiUse(d, near, 'flee');
    if (d.item && near < 6 && Math.random() < 0.35) d.wantItem = d.item !== 'zone' && (d.item !== 'stamina' || d.sta < 40);
    return go('flee', d.x + ax * 10, d.z + az * 10, near < 7.5);
  }
  // 3) 곧 줄어들 구역으로 미리 이동
  if (c > zone.nextR - 2 && (c - zone.nextR) / d.st.cruise + 7 > zone.toNext) { const [x, z] = toward(zone.nextR * 0.75); return go('zone', x, z, zone.toNext < 6); }
  // 4) 먹이·상자 찾기
  let food: { x: number; z: number } | null = null, fs = 1e9, state: State = 'food';
  const safe = (zone.toNext < 10 ? zone.nextR : zone.r) - 1;
  for (const f of w.food.list) {
    if (!edible(f, d)) continue; const l = Math.hypot(f.x - d.x, f.z - d.z), gold = f.kind.diet === 'gold'; if (l > P.food * (gold ? 1.4 : 1) || Math.hypot(f.x, f.z) > safe) continue;
    let s = l - (gold ? 10 : 0) - (f.drop ? P.drop : 0);
    for (const o of w.alive) if (o !== d) { const ol = Math.hypot(o.x - f.x, o.z - f.z); if (o.level > d.level && ol < 6) s += 20; else if (o.sp.diet === d.sp.diet && ol < l * 0.6) s += 6; }
    if (s < fs && s < 60) { fs = s; food = f; }
  }
  for (const h of w.hazards.list) if (h.kind === 'box' && h.t <= 0) { const l = Math.hypot(h.x - d.x, h.z - d.z) - 4; if (l < fs && l < P.food && Math.hypot(h.x, h.z) < safe) { fs = l; food = h; state = 'box'; } }
  if (!d.item) for (const i of w.items.list) { const l = Math.hypot(i.x - d.x, i.z - d.z) + 2; if (l < fs && l < 14 && Math.hypot(i.x, i.z) < safe) { fs = l; food = i; state = 'box'; } }
  // 5) 사냥이 더 좋으면 추적
  if (prey && best < fs + (b.p === 'hunter' ? 12 : w.final ? 20 : 4)) {
    if (b.target !== prey) { b.target = prey; b.chaseT = 0; }
    if (b.chaseT > P.chase * (w.final ? 3 : 1)) { b.banId = prey.id; b.banT = 5; b.target = null; }
    else {
      w.skills.aiUse(d, near, 'hunt'); if (best < 4 && d.level >= UNLOCK.skill1 && d.dashCd <= 0 && Math.abs(angDiff(d.yaw, Math.atan2(prey.x - d.x, prey.z - d.z))) < 0.4) d.wantDash = Math.random() < 0.6;
      return go('hunt', prey.x, prey.z, best < 10);
    }
  }
  if (food) { w.skills.aiUse(d, near, 'food'); if (fs < 3.5 && d.grabCd <= 0 && Math.random() < 0.3) d.wantGrab = true; return go(state, food.x, food.z, fs < 12 && d.sta > 70); }
  if (b.wT <= 0 || Math.hypot(b.wx - d.x, b.wz - d.z) < 2) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * Math.min(zone.nextR, zone.r) * 0.85; b.wx = Math.sin(a) * r; b.wz = Math.cos(a) * r; b.wT = rand(4, 8); }
  go('wander', b.wx, b.wz, false);
}

function steer(w: World, d: Dino, dt: number) {
  const b = d.brain, l = Math.hypot(b.gx - d.x, b.gz - d.z);
  if (l < 0.3) { d.inX = d.inZ = 0; d.run = false; return; }
  const ux = (b.gx - d.x) / l, uz = (b.gz - d.z) / l; let dx = ux, dz = uz;
  for (const s of w.map.solids) { // 앞의 장애물을 옆으로 비켜 간다
    const sx = s.x - d.x, sz = s.z - d.z, ahead = sx * ux + sz * uz; if (ahead < 0 || ahead > 5 + s.r || ahead > l + 1) continue;
    const side = sx * -uz + sz * ux; if (Math.abs(side) < s.r + 1.2) { const q = (side > 0 ? -1.3 : 1.3) * (1 - ahead / (7 + s.r)); dx += -uz * q; dz += ux * q; }
  }
  const away = (x: number, z: number, R: number, k: number) => { const ox = d.x - x, oz = d.z - z, ol = Math.hypot(ox, oz) || 0.1; if (ol < R) { const f = k * (1.2 - ol / R); dx += ox / ol * f; dz += oz / ol * f; } };
  for (const o of w.alive) if (o !== d && o.level === d.level) away(o.x, o.z, 4, 1.1); // 같은 레벨과는 거리를 두어 뭉치지 않게
  for (const h of w.hazards.avoid()) away(h.x, h.z, h.r, 1.4);
  for (const p of w.skills.patches) if (p.owner !== d && p.kind !== 'fog') away(p.x, p.z, p.r + 1, 1.2);
  // 끼임 방지
  b.stuckT -= dt; b.detour -= dt;
  if (b.stuckT <= 0) { if (Math.hypot(d.x - b.px, d.z - b.pz) < 0.8 && d.stunT <= 0) { b.detour = rand(0.5, 1); b.detourA = Math.atan2(dx, dz) + rand(1, 2.2) * (Math.random() < 0.5 ? -1 : 1); } b.stuckT = 0.9; b.px = d.x; b.pz = d.z; }
  const want = b.detour > 0 ? b.detourA : Math.atan2(dx, dz);
  b.dir += clamp(angDiff(b.dir, want), -7 * dt, 7 * dt); // 자연스럽게 방향 전환
  d.inX = Math.sin(b.dir); d.inZ = Math.cos(b.dir);
  // 선 앞에서는 바깥으로 가는 힘을 지우고 선을 따라 돈다
  const c = Math.hypot(d.x, d.z), R = w.zone.r; if (c > 0.5 && !has(d, 'ward')) {
    const nx = d.x / c, nz = d.z / c, out = d.inX * nx + d.inZ * nz, v = d.st.speed * d.speedMul * (b.run ? 1.42 : 1), gap = R - Math.min(w.zone.shrinking ? 2.2 : 1.5, R * 0.3) - c;
    if (out > 0 && gap < out * v * 0.25) { const ix = d.inX - nx * (out + 0.25), iz = d.inZ - nz * (out + 0.25), m = Math.hypot(ix, iz) || 1; d.inX = ix / m; d.inZ = iz / m; b.dir = Math.atan2(d.inX, d.inZ); }
    if (out > 0.2 && R - c < 8) d.wantDash = false;
  }
  d.run = b.run && (d.running ? d.sta > 2 : d.sta > 30);
}
