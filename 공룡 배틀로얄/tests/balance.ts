// 대량 자동 경기 분석:  npm run test:balance  (한 묶음: node balance.mjs <경기 수> <묶음 번호>)
import { World } from '../src/game/World';
import { SPECIES } from '../src/characters/DinosaurData';
import { rollPowers } from '../src/game/Balance';
import { bossOf } from '../src/boss/BossData';
import { REGIONS, regionOf, type Up } from '../src/game/Regions';
import type { Difficulty, MapId } from '../src/game/GameConfig';

declare const process: { argv: string[]; exit(n: number): never };
const N = +(process.argv[2] ?? 20), PART = +(process.argv[3] ?? 0), [KIND, BUILD = 'even'] = (process.argv[4] ?? 'match').split(':'), DT = 1 / 60;
type Rec = { n: number; w: number; t: number; sta: number; sk: number; r: number }; const T: Record<string, Record<string, Rec>> = {};
const put = (g: string, k: string | number, v: Partial<Rec>) => { const r = (T[g] ??= {})[k] ??= { n: 0, w: 0, t: 0, sta: 0, sk: 0, r: 0 }; r.n++; r.w += v.w ?? 0; r.t += v.t ?? 0; r.sta += v.sta ?? 0; r.sk += v.sk ?? 0; r.r += v.r ?? 0; };
const STARS = [1, 2, 3, 4, 5], LV = [1, 15, 25, 35, 45, 55, 65, 75, 85, 95, 150, 210], DF: Difficulty[] = ['easy', 'normal', 'hard'];
let bad = 0;
/** 내 능력치: even 고르게, sta·cd·spd 한쪽에 몰아 찍기 (지역 한도의 85%), none 안 찍음 */
const mine = (lv: number): Up => { const n = Math.round(REGIONS[regionOf(lv)].cap * 0.85), q = { sta: 0, cd: 0, spd: 0 }; if (BUILD === 'even') q.sta = q.cd = q.spd = Math.round(n / 3); else if (BUILD !== 'none') q[BUILD as 'sta'] = n; return q; };
for (let i = 0; i < N; i++) {
  const g = PART * N + i, sp = SPECIES[g % 50].id;
  if (KIND === 'boss') { const b = g % 8, star = STARS[Math.floor(g / 8) % 5], w = new World('boss', sp, 'normal', { star, level: 100 * (b + 1), boss: bossOf(b), up: mine(100 * (b + 1)) }); w.autoPlayer = true; while (!w.over && w.time < 240) { w.step(DT); w.drain(); } const win = +(w.winner === w.player); put('보스', b + 1, { w: win, t: w.time }); put('보스전 별', star, { w: win, t: w.time }); if (!w.over) bad++; continue; }
  // zone: 지역 2~5만 보통 난이도로 (능력치 찍는 방법 비교용)
  if (KIND === 'zone') { const lv = [40, 80, 150, 230][g % 4], w = new World('basic', sp, 'normal', { star: 2, level: lv, up: mine(lv) }); w.autoPlayer = true; while (!w.over && w.time < 420) { w.step(DT); w.drain(); } if (!w.over) bad++; put('지역', regionOf(lv) + 1, { w: +(w.winner === w.player), t: w.time, r: w.player.rank }); continue; }
  const map: MapId = g % 5 === 4 ? 'kids' : g % 5 === 3 ? 'special' : 'basic', star = STARS[Math.floor(g / 5) % 5], lv = LV[Math.floor(g / 7) % 12], df = map === 'basic' ? DF[Math.floor(g / 3) % 3] : 'normal', w = new World(map, sp, df, { star, level: lv, up: mine(lv) }); w.autoPlayer = true;
  const used = w.dinos.map(() => 0), last = w.dinos.map(d => d.sta); let guard = 0;
  while (!w.over && w.time < 420) { w.step(DT); for (const e of w.drain()) { if (e.t === 'skill') put('스킬', e.name, {}); if (e.t === 'guard') guard++; if (e.t === 'kill' && e.cause === 'fight' && e.a!.level <= e.b.level) bad++; } for (const d of w.alive) { if (d.sta < last[d.id]) used[d.id] += last[d.id] - d.sta; last[d.id] = d.sta; } }
  if (!w.over) { bad++; continue; } const p = w.player, win = +(w.winner === p);
  put('모드', map, { w: win, t: w.time, sk: guard }); put('테마별 경기 시간', w.map.place.theme, { t: w.time }); if (map !== 'kids') { put('내 별', star, { w: win, t: p.diedAt || w.time, r: p.rank }); put('지역', regionOf(lv) + 1, { w: win, r: p.rank }); put('맵 레벨', String(lv).padStart(3, '0'), { w: win, r: p.rank }); } if (map === 'basic') put('난이도', df, { w: win, r: p.rank });
  if (map !== 'kids') for (const d of w.dinos) { const o = { w: +(d === w.winner), t: d.rank === 1 ? w.time : d.diedAt, sta: used[d.id], sk: d.skills, r: d.rank }; put('공룡', d.sp.id, o); if (d !== p) put('상대 능력치', ['낮음', '보통', '조금 높음', '높음'][d.power + 1], o); }
}
if (KIND === 'match') for (let i = 0; i < 2000; i++) for (const x of rollPowers(19)) put('능력치 분포', x, {});
console.log('@@' + JSON.stringify({ bad, T })); process.exit(bad ? 1 : 0);
