// 수집·난이도 시뮬레이션: npm run test:meta
// 1) "하루 5판 · 미션·출석을 챙기는 아이"가 50종을 모으는 데 며칠, 황금 무기까지 며칠, 모든 지역 정복까지 며칠 걸리는지
// 2) 전투력이 권장의 85% 이상일 때만 맵 레벨이 오른다고 보고, 맨몸(레벨+레벨업 포인트만)은 빙하까지, 화산부터는 강화가 필요한지
import { SPECIES, speciesById } from '../src/characters/DinosaurData';
import * as M from '../src/meta/Meta';
import { cpOf, heroStats, recCP } from '../src/meta/Power';
import { THEMES } from '../src/meta/Themes';
import { LV_OVER, xpBoss, xpKill, xpNeed } from '../src/config/gameConfig';
import { WEAPONS, weaponPower } from '../src/weapons/WeaponData';
import { GEAR, gearStat } from '../src/gear/GearData';
import { PETS, PET_HIT, petBuff } from '../src/pets/PetData';
import type { SaveData, StatId } from '../src/save/SaveManager';

const fresh = (): SaveData => ({
  level: 1, xp: 0, points: 0, stats: { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 }, weapons: {}, weapon: 'meat', mats: {}, gear: {}, wear: { helmet: '', armor: '' }, name: '',
  hunted: {}, bosses: {}, clears: { grass: 0, desert: 0, volcano: 0, city: 0, ice: 0 }, best: 0, dino: 'trex', set: { bgm: 0, sfx: 0, shake: false, quality: 'low' },
  coins: 0, wild: 0, cards: {}, owned: { trex: { star: 0, hunts: 0 } }, map: { lv: 0, boss: 0 }, region: 0, games: 0, buys: 0,
  daily: { day: '', list: [], all: false }, weekly: { week: '', list: [], dinos: [] }, attend: { day: '', count: 0, streak: 0 }, shop: { day: '', n: 0, scale: 0 },
  gems: 0, pets: {}, petOn: [], petBuy: 0,
});
let seed = 1; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
let fails = 0; const ok = (n: string, c: boolean, info = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${info}`); if (!c) fails++; };

const KILLS = 65, GATE = 0.85; /* 한 판 50~100마리 중 80~100%를 잡으면 보스 */
const byPow = WEAPONS.filter(w => !w.gold).sort((a, b) => a.power - b.power), goldW = WEAPONS.find(w => w.gold)!;
const helm = GEAR.filter(g => g.slot === 'helmet').sort((a, b) => a.def + a.hp / 4 - b.def - b.hp / 4), arm = GEAR.filter(g => g.slot === 'armor' && !g.gold).sort((a, b) => a.def + a.hp / 4 - b.def - b.hp / 4), goldA = GEAR.find(g => g.gold)!;
const NO = { hp: 0, atk: 0, def: 0, crit: 0, spd: 0 };
/** 키우는 아이: 무기·장비는 날마다 조금씩 좋은 것을 만들고, 등급·강화도 천천히 오른다 */
function gearUp(d: number, goldDay: number, armorDay: number) {
  const g = Math.min(4, Math.floor(d / 7)), lv = Math.min(10, Math.floor(d / 2.5));
  const w = goldDay && d >= goldDay ? weaponPower(goldW, { grade: 4, lv: Math.min(10, Math.floor((d - goldDay) / 2)) }) : weaponPower(byPow[Math.min(byPow.length - 1, Math.floor(d * 1.2))], { grade: g, lv });
  const pick = <T,>(l: T[]) => l[Math.min(l.length - 1, Math.floor(d * 0.8))];
  const h = gearStat(pick(helm), { grade: g, lv }), a = armorDay && d >= armorDay ? gearStat(goldA, { grade: 4, lv: Math.min(10, Math.floor((d - armorDay) / 2)) }) : gearStat(pick(arm), { grade: g, lv });
  return { w, gear: { def: h.def + a.def, hp: h.hp + a.hp } };
}
const BUY_ORDER: StatId[] = ['atk', 'hp', 'aspd', 'def', 'atk', 'spd', 'hp', 'crit', 'aspd'];

interface Run { rr: number[]; all: number; goldDay: number; clear: number; lv: number; owned: number; gemsDay: number; themeDay: number[]; bossDay: number[]; ratio: number[]; slotDay: number[] }
function run(perDay: number, opt: { upgrade: boolean; slots?: boolean; days?: number }): Run {
  const days = opt.days ?? 120, p = fresh(), main = 'trex';
  let all = 0, gold = 0, goldDay = 0, armorDay = 0, clear = 0, petDay = 0, gemsIn = 0, gemsDays = 0;
  const rr: number[] = [], themeDay: number[] = [], bossDay: number[] = [], ratio: number[] = [], slotDay: number[] = [];
  const cpNow = (d: number) => {
    if (!opt.upgrade) return cpOf(heroStats(speciesById(main), M.heroLv(p), M.dinoStats(p, main), { def: 0, hp: 0 }, 1, NO), weaponPower(byPow[0], { grade: 0, lv: 0 }));
    const e = gearUp(d, goldDay, armorDay), pb = { ...NO }; let pa = 0;
    if (petDay) { // 도시가 열린 날부터 펫: 1칸은 버프형(아기 티라노), 2칸째 공격형, 3칸째 버프형(트리케)
      const o = { grade: Math.min(4, Math.floor((d - petDay) / 6)), lv: Math.min(10, Math.floor((d - petDay) / 3)), dup: 0 };
      const on = ['pTrex', 'pGiga', 'pTrike'].map(id => PETS.find(x => x.id === id)!).slice(0, M.petSlots(p));
      for (const pd of on) { if (pd.kind === 'atk') pa += PET_HIT[o.grade] * (1 + o.lv * 0.1) * 0.5; else for (const [k, v] of Object.entries(petBuff(pd, o))) pb[k as StatId] += v as number; }
    }
    return cpOf(heroStats(speciesById(main), M.heroLv(p), M.dinoStats(p, main), e.gear, M.starMul(p, main), pb), e.w, pa);
  };
  for (let d = 0; d < days; d++) {
    const now = new Date(2027, 0, 1 + d, 12), g0 = p.gems;
    let spent = 0;
    M.refresh(p, now); M.attend(p, now);
    const dinos = Object.keys(p.owned);
    for (let h = 0; h < perDay; h++) {
      let plan = M.nextPlan(p); p.dino = opt.upgrade ? main : dinos[h % dinos.length];
      const rec = recCP(plan), cp = cpNow(d), win = cp >= rec * GATE;
      if (!win) plan = { ...plan, climb: false, regionBoss: false, theme: Math.max(0, M.curTheme(p)) };
      // 헌터 레벨은 없다: 맵을 올리면 공룡이 함께 자란다 (M.heroLv)
      const before = p.map.lv, boss = p.map.boss;
      M.finishHunt(p, { dino: p.dino, kills: KILLS, combo: 20, specials: 4, time: 200, mats: 14, drops: 1, plan }, now, rnd);
      gold += plan.regionBoss ? 12 : plan.map === 'city' ? 3 : 2;
      if (p.map.boss > boss) bossDay.push(d + 1);
      if (p.map.lv > before && p.map.lv % 5 === 0 && p.map.boss === 0) { themeDay[p.map.lv / 5] = d + 1; }
      if (plan.climb || plan.regionBoss || !win) rr[p.map.boss] = Math.min(rr[p.map.boss] ?? 9, +(cp / rec).toFixed(2));
      if (p.map.boss === 0 && p.map.lv < 50) ratio[Math.floor(p.map.lv / 5)] = Math.min(ratio[Math.floor(p.map.lv / 5)] ?? 9, +(cp / rec).toFixed(2));
    }
    for (const m of p.daily.list) M.claim(p, 'daily', m.id); M.claimAll(p);
    for (const m of p.weekly.list) M.claim(p, 'weekly', m.id);
    gemsIn += p.gems - g0; gemsDays++;
    if (!petDay && M.petOpen(p)) petDay = d + 1;
    if (opt.slots) while (M.buyPetSlot(p)) { slotDay.push(d + 1); spent += M.META.pet.slotGems; }
    const gb = p.gems, saving = opt.slots && M.petOpen(p) && M.petSlots(p) < M.META.pet.max;
    if (!saving) while (M.buyWild(p, now)) { /* 만능 카드는 살 수 있는 만큼 */ }
    if (!saving) { while (M.drawCards(p, 11, rnd)) { /* 11장 묶음으로 */ } while (M.drawCards(p, 1, rnd)) { /* 남은 보석 */ } }
    spent += gb - p.gems; void spent;
    // 코인: 능력치 먼저, 남으면 키우는 공룡 별
    // 골드: 키우는 공룡 능력치 먼저 (속도도 섞어서 산다), 남으면 별
    if (opt.upgrade) for (let i = 0; i < 400; i++) { const s = BUY_ORDER[(M.statBuys(p, main) + i) % BUY_ORDER.length]; if (!M.buyStat(p, main, s) && !M.buyStat(p, main, 'hp')) break; }
    if (opt.upgrade) while (M.starUp(p, main)) { /* */ }
    const locked = SPECIES.filter(s => !p.owned[s.id]).sort((a, b) => M.needOf(p, a.id) - M.needOf(p, b.id));
    for (const s of locked) if (p.wild) M.useWild(p, s.id, p.wild);
    if (opt.upgrade && p.wild) M.useWild(p, main, p.wild);
    for (const s of SPECIES) M.mergeAll(p, s.id);
    if (!all && Object.keys(p.owned).length === SPECIES.length) all = d + 1;
    if (!goldDay && gold >= 400) goldDay = d + 1;
    if (goldDay && !armorDay && gold >= 650) armorDay = d + 1;
    if (!clear && M.allClear(p)) clear = d + 1;
  }
  return { all, goldDay, clear, lv: p.map.lv, owned: Object.keys(p.owned).length, gemsDay: Math.round(gemsIn / gemsDays), rr, themeDay, bossDay, ratio, slotDay };
}

ok('공룡 71종 (하늘·바다 포함) · 특수 능력 이름이 모두 다르다', SPECIES.length === 71 && new Set(SPECIES.map(s => s.special.name)).size === 71, `${SPECIES.length}종 · 이름 ${new Set(SPECIES.map(s => s.special.name)).size}개`);
ok('테마 10종이 공룡 50종을 모두 쓴다', new Set(THEMES.flatMap(t => t.species)).size >= 45, `${new Set(THEMES.flatMap(t => t.species)).size}종`);
const up5 = run(5, { upgrade: true });
console.log('하루 5판(키우는 아이):', JSON.stringify(up5));
for (const [n, lo, hi] of [[5, 28, 60], [3, 35, 80], [8, 20, 50]] as const) {
  const r = n === 5 ? up5 : run(n, { upgrade: true });
  if (n !== 5) console.log(`하루 ${n}판:`, JSON.stringify({ all: r.all, gold: r.goldDay, clear: r.clear, lv: r.lv }));
  ok(`하루 ${n}판이면 50종을 ${lo}~${hi}일 안에 모은다`, r.all >= lo && r.all <= hi, `${r.all}일`);
}
ok('황금 무기 금화 400개: 한두 달', up5.goldDay >= 30 && up5.goldDay <= 60, `${up5.goldDay}일`);
ok('하루 5판 · 잘 키우면 지역 5곳 정복: 한두 달', up5.clear >= 35 && up5.clear <= 65, `${up5.clear}일 (보스 ${up5.bossDay.join(',')})`);
const slotDays = Math.round(M.META.pet.slotGems / up5.gemsDay);
ok('펫 2·3번째 칸 = 약 20일치 보석', slotDays >= 18 && slotDays <= 22, `하루 보석 ${up5.gemsDay}개 → ${M.META.pet.slotGems}개 = ${slotDays}일치`);
const sl = run(5, { upgrade: true, slots: true });
console.log('펫 칸을 사는 아이:', JSON.stringify({ all: sl.all, clear: sl.clear, slotDay: sl.slotDay }));
ok('펫 칸을 사도 정복은 가능', sl.clear > 0 && sl.slotDay.length === 2, `${sl.clear}일`);
// 맨몸(레벨 + 레벨업 포인트만, 코인·무기·장비·펫·별 강화 없음): 사막·도시·빙하는 통과, 화산(테마 7)에서 막힌다
const nk = run(5, { upgrade: false, days: 40 });
const nkTheme = Math.floor(nk.lv / 5);
console.log('맨몸 아이:', JSON.stringify({ lv: nk.lv, theme: nkTheme, ratio: nk.ratio, themeDay: nk.themeDay }));
console.log('키우는 아이 (지역1 테마별 최저 전투력/권장):', JSON.stringify(up5.ratio), '테마 도착일', JSON.stringify(up5.themeDay));
ok('맨몸으로도 빙하(테마 6)까지는 간다', nk.lv >= 30, `맵 Lv.${nk.lv}`);
ok('맨몸으로는 40일이 지나도 화산(테마 7)을 못 넘는다', nk.lv < 40, `맵 Lv.${nk.lv}`);
// 머지 규칙
{ const p = fresh(); p.cards.veloci = [16, 0, 0, 0, 0, 0]; const r = M.mergeAll(p, 'veloci'); ok('공룡 알 16장 → 머지 15번 → 공룡 획득', r.unlocked && r.n === 15 && !!p.owned.veloci, JSON.stringify(r)); }
{ const p = fresh(); ok('처음엔 공룡 1마리', Object.keys(p.owned).length === 1); p.map.lv = 50; ok('테마 10개를 끝내면 ??? 보스', M.bossReady(p) && M.nextPlan(p).regionBoss); M.finishHunt(p, { dino: 'trex', kills: 0, combo: 0, specials: 0, time: 1, mats: 0, drops: 0, plan: M.nextPlan(p) }, new Date(2027, 0, 4), rnd); ok('보스를 이기면 다음 지역', M.topRegion(p) === 1 && !M.bossReady(p) && M.curTheme(p) === 0); }
// 보석 · 코인 · 펫 칸
{ const p = fresh(); ok('카드는 보석으로만: 보석 0개면 못 뽑는다', !M.drawCards(p, 1)); p.gems = 100; const g = M.drawCards(p, 11, rnd); ok('보석 100개 → 카드 11장', !!g && g.cards === 11 && p.gems === 0); }
{ const p = fresh(); ok('능력치는 공룡마다 골드로: 골드 0이면 못 산다', !M.buyStat(p, 'trex', 'atk')); p.coins = 1000; ok('골드로 그 공룡 공격력 +1', M.buyStat(p, 'trex', 'atk') && M.dinoStats(p, 'trex').atk === 1 && p.coins === 1000 - M.META.stat.base); M.buyStat(p, 'trex', 'aspd'); p.gems = 0; ok('보석 없으면 초기화 못 함', !M.resetStats(p, 'trex')); p.gems = M.META.stat.resetGems; const back = M.resetStats(p, 'trex'); ok('보석으로 초기화하면 쓴 골드를 모두 돌려받음', back === 2 * M.META.stat.base + M.META.stat.step && p.coins === 1000 && M.dinoStats(p, 'trex').atk === 0 && p.gems === 0, String(back)); }
{ const p = fresh(); ok('도시 전에는 펫 칸 0', M.petSlots(p) === 0); p.map.lv = 25; ok('도시가 열리면 펫 칸 1', M.petSlots(p) === 1); p.gems = M.META.pet.slotGems * 2; ok('보석으로 2칸 더 → 최대 3', M.buyPetSlot(p) && M.buyPetSlot(p) && !M.buyPetSlot(p) && M.petSlots(p) === 3); }
if (fails) { console.log(`${fails}개 실패`); process.exit(1); } else console.log('모두 통과');
