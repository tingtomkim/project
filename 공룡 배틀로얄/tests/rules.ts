// 화면 없이 게임 규칙을 검사한다:  npm test  (자동 경기 수: npm test -- 50)
import { World } from '../src/game/World';
import { CFG, STAGES } from '../src/game/GameConfig';
import { FOODS, HERB, CARN, GOLD } from '../src/items/FoodData';
import { SPECIES } from '../src/characters/DinosaurData';
import { EVENTS, type EventId } from '../src/systems/HazardSystem';
import { skinTier } from '../src/characters/Skins';
import type { Dino } from '../src/game/GameState';
import { SKILLS } from '../src/skills/SkillData';
import { has } from '../src/skills/SkillSystem';
import { ITEMS, type ItemId } from '../src/items/PowerItems';
import { BOSSES, bossOf } from '../src/boss/BossData';

declare const process: { argv: string[]; exit(n: number): never };
let fail = 0; const ok = (n: string, c: boolean, info: unknown = '') => { if (!c) fail++; console.log(c ? 'PASS' : 'FAIL', n, info); };
const DT = 1 / 60;
/** AI 를 멈추고 멀리 흩어 놓은 실험용 경기 */
const lab = (map: 'basic' | 'special' = 'basic') => {
  const w = new World(map, 'trex', 'normal'); w.food.list = []; w.map.solids = []; w.map.waters = [];
  w.dinos.forEach((d, i) => { const a = i / 20 * 6.283; d.x = Math.sin(a) * 40; d.z = Math.cos(a) * 40; d.brain.timer = 1e9; d.brain.gx = d.x; d.brain.gz = d.z; d.brain.stuckT = 1e9; }); return w;
};
const freeze = (w: World) => w.dinos.forEach(d => { d.brain.gx = d.x; d.brain.gz = d.z; });
const meet = (w: World, a: Dino, b: Dino, la: number, lb: number) => { a.level = la; b.level = lb; a.x = 0; a.z = 0; b.x = 0.5; b.z = 0; freeze(w); w.step(DT); };

ok('공룡 50종(육25·초25), 먹이 20종+황금', SPECIES.length === 50 && SPECIES.filter(s => s.diet === 'carn').length === 25 && HERB.length === 10 && CARN.length === 10 && FOODS.length === 21);
{
  const w = new World('basic', 'trike', 'normal'); ok('시작 20마리·플레이어 1·전원 LV1·종 중복 없음', w.dinos.length === 20 && w.dinos.filter(d => d.isPlayer).length === 1 && w.dinos.every(d => d.level === 1) && new Set(w.dinos.map(d => d.sp.id)).size === 20 && w.player.sp.id === 'trike');
  let m = 1e9; w.dinos.forEach((a, i) => w.dinos.slice(i + 1).forEach(b => m = Math.min(m, Math.hypot(a.x - b.x, a.z - b.z)))); ok('시작 위치가 떨어져 있음', m > 6, m.toFixed(1));
}
for (const [x, y, dead] of [[5, 3, 'b'], [10, 5, 'b'], [20, 8, 'b'], [2, 1, 'b'], [3, 9, 'a'], [15, 15, '']] as const) {
  const w = lab(), [, a, b] = w.dinos; meet(w, a, b, x, y); ok(`충돌 ${x} vs ${y}`, a.alive === (dead !== 'a') && b.alive === (dead !== 'b') && (!dead || w.alive.length === 19));
  if (!dead) ok(' 같은 레벨은 튕김', Math.abs(a.kx) > 5 && w.drain().some(e => e.t === 'bump'));
}
{ const w = lab(), p = w.player, b = w.dinos[1]; meet(w, p, b, 1, 2); ok('플레이어도 같은 규칙으로 탈락', !p.alive && b.alive && p.rank === 20); for (let i = 0; i < 300; i++) w.step(DT); ok('탈락 후 부활 없음', !p.alive && !w.alive.includes(p)); }
for (const diet of ['carn', 'herb'] as const) { let good = true; for (let k = 0; k < 40; k++) { const w = lab(), b = w.dinos.find(d => !d.isPlayer && d.sp.diet === diet)!, a = w.dinos.find(d => d !== b)!; w.eliminate(b, a, 'fight'); const n = w.food.list.length; good &&= n >= 2 && n <= 5 && w.food.list.every(f => f.kind.diet === diet); } ok('탈락 드롭 2~5개 ' + diet, good); }
{
  const w = lab(), c = w.dinos.find(d => d.sp.diet === 'carn')!, h = w.dinos.find(d => d.sp.diet === 'herb')!; let good = true;
  for (let i = 1; i <= 20; i++) { w.food.list = []; w.food.add(CARN[i % 10], c.x, c.z); w.food.add(HERB[i % 10], h.x, h.z); w.step(DT); good &&= c.level === i + 1 && h.level === i + 1; } ok('먹이 1개 = 정확히 +1', good && c.ate === 20, [c.level, h.level]);
  w.food.list = []; w.food.add(HERB[0], c.x, c.z); w.food.add(CARN[0], h.x, h.z); w.step(DT); ok('다른 식성 먹이는 못 먹음', c.level === 21 && h.level === 21 && w.food.list.length >= 2);
  w.food.list = []; w.food.add(GOLD, c.x, c.z); w.step(DT); ok('황금 먹이 +2', c.level === 23);
}
{ const z = lab().zone; let good = true; for (const [t, k] of STAGES.slice(1)) { while (z.t < t) z.update(DT); good &&= Math.abs(z.r / CFG.mapR - k) < 0.005; } ok('안전구역 60/120/180/240/300초 크기', good); while (z.t < 340) z.update(DT); ok('연장전에는 완전히 닫힘', z.r === 0); }
{
  const w = lab(), [, a, b] = w.dinos; w.dinos.forEach(d => { d.x *= 0.4; d.z *= 0.4; }); const far = () => { w.zone.t = 200; a.x = 60; a.z = 0; b.x = -60; b.z = 0; b.level = 30; freeze(w); w.step(DT); };
  far(); ok('빨간 선을 넘으면 레벨과 상관없이 바로 탈락', !a.alive && !b.alive && w.drain().filter(e => e.t === 'kill' && e.cause === 'zone').length === 2);
  const q = lab(), p = q.player, R = q.zone.r; p.x = R - 0.2; p.z = 0; q.step(DT); ok('선 안쪽이면 괜찮음', p.alive); q.knock(p, 0, 0, 40); for (let i = 0; i < 40; i++) q.step(DT); ok('밀려서는 선을 넘지 않음', p.alive && Math.hypot(p.x, p.z) <= q.zone.r);
  p.inX = 1; p.inZ = 0; let n = 0; while (p.alive && n++ < 60) q.step(DT); ok('스스로 걸어 넘으면 바로 탈락', !p.alive, n);
  const v = lab(), c = v.player; c.level = 40; v.step(DT); v.skills.apply(c, ['ward', 2]); c.x = 57.9; c.z = 0; c.inX = 1; for (let i = 0; i < 60; i++) v.step(DT); const safe = c.alive && c.outside; for (let i = 0; i < 90; i++) v.step(DT); ok('버티기 스킬은 정해진 시간만', safe && !c.alive);
  const k = new World('kids', 'trex', 'normal'), h = k.player; h.x = 40; h.z = 0; k.step(DT); ok('유아용: 선을 넘으면 하트 1개를 잃고 가운데로', h.alive && h.hearts === 2 && Math.hypot(h.x, h.z) < 1);
  const f = lab(); f.zone.t = 200; f.dinos.forEach(d => { d.x *= 0.3; d.z *= 0.3; }); f.step(DT); for (let i = 0; i < 30; i++) f.food.spawn('carn'); f.step(DT); ok('먹이는 선 안쪽에만', f.food.list.length > 10 && f.food.list.every(o => f.zone.inside(o.x, o.z)));
}
{
  const w = lab('special'), d = w.player; w.hazards.list = []; d.x = d.z = 0; (w.hazards as any).next = 1e9; (w.hazards as any).boltT = 1e9; (w.hazards as any).goldT = 1e9;
  const H = (kind: any, r: number) => { w.hazards.list = [{ kind, x: d.x, z: d.z, r, dir: 1, t: 0, fuse: 0, life: Infinity }]; d.trapCd = 0; return w.hazards.list[0]; };
  H('pad', 1.5); w.step(DT); let top = 0; for (let i = 0; i < 120; i++) { w.step(DT); top = Math.max(top, d.y); } ok('점프 발판', top > 3 && d.y === 0, top.toFixed(1));
  H('pumpkin', 0.9).x += 1; const x0 = d.x; for (let i = 0; i < 160; i++) w.step(DT); ok('폭발 호박은 밀기만', d.alive && d.x < x0 - 2);
  H('box', 0.9); w.food.list = []; d.y = 0; w.step(DT); ok('먹이 상자는 내 먹이', w.food.list.filter(f => f.drop).length === 3 && w.food.list.filter(f => f.drop).every(f => f.kind.diet === 'carn'));
  w.hazards.list = []; w.hazards.bolts = [{ x: d.x, z: d.z, r: 3, t: 0.01 }]; w.step(DT); ok('번개는 기절만', d.stunT > 1 && d.alive);
  for (const e of Object.keys(EVENTS) as EventId[]) { w.hazards.start(e); const n = w.alive.length; for (let i = 0; i < 90; i++) { w.dinos.forEach(q => q.level = 1); w.step(DT); } ok('이벤트로는 탈락 없음: ' + e, n === w.alive.length && w.hazards.event?.id === e); }
}

{ const w = new World('kids', 'trex', 'hard'), p = w.player, b = w.dinos[1]; ok('유아용: 7마리·하트 3개', w.dinos.length === 7 && p.hearts === 3);
  for (let i = 0; i < 3; i++) { p.safeT = 0; w.eliminate(p, b, 'fight'); } ok('유아용: 하트 3개를 다 잃으면 탈락', !p.alive && p.rank === 7); w.eliminate(b, w.dinos[2], 'fight'); ok('유아용: AI 는 하트 없음', !b.alive); }
ok('변신 단계 9/10/20/30/40/50/99', [9, 10, 20, 30, 40, 50, 99].map(skinTier).join() === '0,1,2,3,4,5,5');

// ── 스킬 ──
const quiet = (w: World) => { w.dinos.forEach(d => { d.level = 1; }); };
{
  const w = lab(), p = w.player; quiet(w); p.level = 29; w.step(DT); p.wantDash = p.wantSkill = true; w.step(DT); ok('LV.29: 스킬 1·2 모두 잠김', p.dashT <= 0 && p.skillCd <= 0 && p.skills === 0);
  p.level = 30; p.wantDash = p.wantSkill = true; w.step(DT); ok('LV.30: 스킬 1만 열림', p.dashT > 0 && p.skills === 1); p.dashCd = 0; p.level = 40; p.wantSkill = true; w.step(DT); ok('LV.40: 스킬 2 열림', p.skills === 2 && p.skillCd > 0); const c = p.skillCd; p.wantSkill = true; w.step(DT); ok('쿨타임 동안 다시 못 씀', p.skills === 2 && p.skillCd < c);
}
{ // 50종 고유 스킬을 실제로 써 본다: 누구도 탈락하거나 체력이 바뀌지 않아야 한다
  const bad: string[] = [], none: string[] = [];
  for (const s of SPECIES) {
    const w = new World('basic', s.id, 'normal'), p = w.player; w.map.solids = []; w.map.waters = []; w.food.list = []; w.food.update = () => {}; w.dinos.forEach((d, i) => { const a = i / 19 * 6.283; d.x = Math.sin(a) * 11; d.z = Math.cos(a) * 11; d.brain.timer = 1e9; d.brain.gx = d.x; d.brain.gz = d.z; d.brain.stuckT = 1e9; d.level = 45; }); p.x = p.z = 0; p.level = 40; p.sta = 40;
    w.step(DT); w.drain(); const pos = w.dinos.map(d => [d.x, d.z]); p.wantSkill = true; w.step(DT); const ev = w.drain().filter(e => !(e.t === 'skill' && e.d === p)); if (p.skills !== 1) bad.push(s.id + ':미발동');
    const acted = Object.values(p.buf).some(v => typeof v === 'number' && v > 0) || w.skills.patches.length + w.skills.decoys.length + w.skills.walls.length + w.food.list.length > 0 || ev.length > 0 || p.sta > 41 || w.dinos.some((d, i) => Math.hypot(d.x - pos[i][0], d.z - pos[i][1]) > 0.05); if (!acted) none.push(s.id);
    for (let i = 0; i < 90; i++) { w.dinos.forEach(d => { d.level = 40; }); w.step(DT); } if (w.alive.length !== 20) bad.push(s.id + ':피해 ' + w.alive.length + ' ' + (p.killer?.sp.id ?? ''));
  }
  ok('고유 스킬 50개 모두 발동, 피해·탈락 없음', !bad.length && !none.length, [...bad, ...none.map(x => x + ':효과없음')]);
}
{ // 방어는 한 번만: 막은 뒤에는 원래 규칙대로
  const w = lab(), [, a, b] = w.dinos; quiet(w); a.level = 45; w.step(DT); w.skills.apply(a, ['guard', 'all', 2]); meet(w, a, b, 45, 50); ok('방어 중에는 한 번 버팀', a.alive && b.alive && !has(a, 'guard')); a.safeT = b.safeT = 0; for (let i = 0; i < 60; i++) { a.kx = a.kz = b.kx = b.kz = 0; w.step(DT); } let n = 0; while (a.alive && n++ < 200) meet(w, a, b, 45, 50); ok('막은 다음 충돌에서는 탈락', !a.alive && b.alive);
  const w2 = lab(), [, c, d] = w2.dinos; quiet(w2); c.level = 45; w2.step(DT); w2.skills.apply(c, ['guard', 'front', 2]); c.yaw = -Math.PI / 2; meet(w2, c, d, 45, 50); ok('앞 방어는 뒤에서 온 충돌을 못 막음', !c.alive);
  const w3 = lab(), [, e, f] = w3.dinos; quiet(w3); e.level = 45; w3.step(DT); w3.skills.apply(e, ['guard', 'all', 2]); meet(w3, e, f, 45, 20); ok('방어하면서 이기는 충돌은 그대로 이김', e.alive && !f.alive);
}
{ const mk = (s: number, l: number) => { const w = new World('basic', 'trex', 'normal', { star: s }), a = w.dinos[0], b = w.dinos[1]; w.map.solids = []; meet(w, a, b, l, l + 1); return !a.alive && b.alive; }; ok('별 5개도 레벨이 낮으면 별 1개에게 짐', [5, 12, 25, 35].every(l => mk(5, l))); }
{ const w = lab(), p = w.player; let good = true; for (const [l, s] of [[9, 0], [10, 1], [20, 2], [30, 3], [40, 4], [50, 5]]) { p.level = l; w.step(DT); good &&= p.stage === s; } ok('성장 단계 6개가 레벨에 맞춰 바뀜', good); }
// ── 아이템 ──
{ const w = new World('basic', 'trex', 'normal'); for (let i = 0; i < 60 * 25; i++) w.items.update(DT); ok('아이템은 아이템전에만 나옴', w.items.list.length === 0); const v = new World('special', 'trex', 'normal'); for (let i = 0; i < 60 * 25; i++) v.items.update(DT); ok('아이템전 아이템 등장', v.items.list.length > 0, v.items.list.length);
  let good = true; for (const id of Object.keys(ITEMS) as ItemId[]) { const q = lab('special'), p = q.player; quiet(q); q.hazards.list = []; (q.hazards as any).next = (q.hazards as any).boltT = (q.hazards as any).goldT = 1e9; p.item = id; p.wantItem = true; q.step(DT); good &&= p.item === null && p.itemUsed === 1; for (let i = 0; i < 60; i++) q.step(DT); good &&= q.alive.length === 20; } ok('아이템 7종 사용, 피해 없음', good && Object.keys(ITEMS).length === 7); }
// ── 보스 ──
for (let i = 0; i < 7; i++) {
  const b = bossOf(i), w = new World('boss', 'trex', 'normal', { boss: b, level: 100 + i * 100 }), p = w.player; ok(`보스 ${i + 1} ${b.name}: 1대1, 보스가 더 높게 시작`, w.dinos.length === 2 && w.boss!.boss.level > p.level); let bad = 0, moves = new Set<string>();
  for (let k = 0; k < 60 * 45 && !w.over; k++) { p.x = Math.sin(k / 700) * 14; p.z = Math.cos(k / 700) * 14; p.safeT = 1; w.step(DT); moves.add(w.boss!.move); const q = w.boss!.boss; if (!Number.isFinite(q.x) || Math.hypot(q.x, q.z) > CFG.mapR + 1) bad++; } ok('  패턴을 모두 쓰고 경기장을 벗어나지 않음', !bad && !w.over && b.pattern.every(m => moves.has(m)), [...moves]);
  const w2 = new World('boss', 'trex', 'normal', { boss: b }), q = w2.boss!.boss; w2.player.level = q.level + 1; w2.player.x = q.x + 0.5; w2.player.z = q.z; w2.step(DT); ok('  더 커져서 부딪히면 승리', w2.over && w2.winner === w2.player);
}
void BOSSES; void SKILLS;

// 자동 경기: 플레이어도 AI 로 움직여 처음부터 끝까지 진행
const N = +(process.argv[2] ?? 20);
for (const map of ['kids', 'basic', 'special'] as const) {
  const wins: Record<string, number> = {}, at = [0, 0, 0, 0, 0], len: number[] = [], lv: number[] = [], zoneDeaths: number[] = [], lead = [0, 0, 0, 0, 0]; let playerWins = 0, bad = 0, stuck = 0;
  for (let g = 0; g < N; g++) {
    const w = new World(map, SPECIES[(g * 7) % 50].id, 'normal'); w.autoPlayer = true; let zd = 0, mark = 0; const last = w.dinos.map(d => ({ x: d.x, z: d.z, t: 0 }));
    while (!w.over && w.time < 420) {
      w.step(DT);
      for (const e of w.drain()) if (e.t === 'kill') { if (e.cause === 'zone') zd++; else if (e.a!.level <= e.b.level) bad++; }
      for (const d of w.alive) {
        if (!Number.isFinite(d.x + d.z + d.y) || Math.hypot(d.x, d.z) > CFG.mapR + 2.1) bad++;
        const q = last[d.id]; if (Math.hypot(d.x - q.x, d.z - q.z) > 0.7) { q.x = d.x; q.z = d.z; q.t = w.time; } else if (w.time - q.t > 5 && w.zone.r > 12) { stuck++; q.t = w.time; }
      }
      if (mark < 5 && w.time >= [30, 60, 120, 180, 240][mark]) { at[mark] += w.alive.length; lead[mark] += w.ranking()[0].level; mark++; }
    }
    if (!w.over || w.alive.length !== 1 || w.winner!.rank !== 1 || new Set(w.dinos.map(d => d.rank)).size !== w.dinos.length) bad++;
    const p = w.winner ?? w.alive[0]; wins[p.brain.p] = (wins[p.brain.p] ?? 0) + 1; if (p.isPlayer) playerWins++; while (mark < 5) { at[mark] += 1; lead[mark] += p.level; mark++; } len.push(w.time); lv.push(p.level); zoneDeaths.push(zd);
  }
  const avg = (a: number[]) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  ok(`${map} 자동 경기 ${N}판: 오류 0, 우승자 1마리`, bad === 0 && stuck <= N, { bad, stuck, 시간: [Math.min(...len) | 0, avg(len), Math.max(...len) | 0], 우승레벨: avg(lv), 구역탈락: avg(zoneDeaths), 생존_30_60_120_180_240: at.map(x => x / N), 선두레벨: lead.map(x => x / N), wins, playerWins });
}
console.log(fail ? `실패 ${fail}건` : '모두 통과'); process.exit(fail ? 1 : 0);
