// 수집 속도 시뮬레이션: npm run test:meta
// "하루 5판 · 미션·출석을 챙기는 아이"가 50종을 모으는 데 며칠, 황금 무기를 만드는 데 며칠 걸리는지 본다
import { SPECIES } from '../src/characters/DinosaurData';
import * as M from '../src/meta/Meta';
import type { SaveData } from '../src/save/SaveManager';

const fresh = (): SaveData => ({
  level: 1, xp: 0, points: 0, stats: { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 }, weapons: {}, weapon: 'meat', mats: {}, gear: {}, wear: { helmet: '', armor: '' }, name: '',
  hunted: {}, bosses: {}, clears: { grass: 0, desert: 0, volcano: 0, city: 0 }, best: 0, dino: 'trex', set: { bgm: 0, sfx: 0, shake: false, quality: 'low' },
  coins: 0, wild: 0, cards: {}, owned: { trex: { star: 0, hunts: 0 } }, map: { lv: 0, boss: 0 }, region: 0, games: 0, buys: 0,
  daily: { day: '', list: [], all: false }, weekly: { week: '', list: [], dinos: [] }, attend: { day: '', count: 0, streak: 0 }, shop: { day: '', n: 0, scale: 0 },
});
let seed = 1; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
let fails = 0; const ok = (n: string, c: boolean, info = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${info}`); if (!c) fails++; };

function run(perDay: number, days = 120) {
  const p = fresh(); let all = 0, gold = 0, goldDay = 0, regionDays: number[] = [];
  for (let d = 0; d < days; d++) {
    const now = new Date(2027, 0, 1 + d, 12);
    M.refresh(p, now); M.attend(p, now);
    const dinos = Object.keys(p.owned);
    for (let h = 0; h < perDay; h++) {
      const plan = M.nextPlan(p); p.dino = dinos[h % dinos.length];
      M.finishHunt(p, { dino: p.dino, kills: 8, combo: 20, specials: 4, time: 200, mats: 14, drops: 1, plan }, now, rnd);
      gold += plan.regionBoss ? 12 : plan.map === 'city' ? 3 : 2;
      if (plan.regionBoss) regionDays.push(d + 1);
    }
    for (const m of p.daily.list) M.claim(p, 'daily', m.id); M.claimAll(p);
    for (const m of p.weekly.list) M.claim(p, 'weekly', m.id);
    while (M.buyWild(p, now)) { /* 만능 카드는 살 수 있는 만큼 */ }
    // 만능 카드는 가장 가까운 공룡에 쓰고, 머지는 모두
    const locked = SPECIES.filter(s => !p.owned[s.id]).sort((a, b) => M.needOf(p, a.id) - M.needOf(p, b.id));
    for (const s of locked) if (p.wild) M.useWild(p, s.id, p.wild);
    for (const s of SPECIES) M.mergeAll(p, s.id);
    if (!all && Object.keys(p.owned).length === SPECIES.length) all = d + 1;
    if (!goldDay && gold >= 400) goldDay = d + 1;
  }
  return { all, goldDay, regionDays, lv: p.map.lv, owned: Object.keys(p.owned).length };
}
ok('공룡 50종 · 스킬 50개가 모두 다르다', SPECIES.length === 50 && new Set(SPECIES.map(s => s.special.name)).size === 50 && SPECIES.filter(s => s.diet === 'carn').length === 25);
for (const [n, lo, hi] of [[5, 28, 60], [3, 35, 75], [8, 20, 50]] as const) {
  const r = run(n);
  console.log(`하루 ${n}판:`, JSON.stringify(r));
  ok(`하루 ${n}판이면 50종을 ${lo}~${hi}일 안에 모은다`, r.all >= lo && r.all <= hi, `${r.all}일`);
  if (n === 5) ok('황금 무기 금화 400개: 한두 달', r.goldDay >= 30 && r.goldDay <= 60, `${r.goldDay}일`);
}
// 머지 규칙
{ const p = fresh(); p.cards.veloci = [16, 0, 0, 0, 0, 0]; const r = M.mergeAll(p, 'veloci'); ok('공룡 알 16장 → 머지 15번 → 공룡 획득', r.unlocked && r.n === 15 && !!p.owned.veloci, JSON.stringify(r)); }
{ const p = fresh(); ok('처음엔 공룡 1마리', Object.keys(p.owned).length === 1); p.map.lv = 50; ok('테마 10개를 끝내면 ??? 보스', M.bossReady(p) && M.nextPlan(p).regionBoss); M.finishHunt(p, { dino: 'trex', kills: 0, combo: 0, specials: 0, time: 1, mats: 0, drops: 0, plan: M.nextPlan(p) }, new Date(2027, 0, 4), rnd); ok('보스를 이기면 다음 지역', M.topRegion(p) === 1 && !M.bossReady(p) && M.curTheme(p) === 0); }
if (fails) { console.log(`${fails}개 실패`); process.exit(1); } else console.log('모두 통과');
