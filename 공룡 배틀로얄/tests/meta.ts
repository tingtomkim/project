// 카드·별·맵 레벨·미션·저장·30일 수집 시뮬레이션:  npm run test:meta
import { SPECIES } from '../src/characters/DinosaurData';
import { FEAT } from '../src/characters/Features';
import { BASE_SPEED, statsOf } from '../src/characters/DinosaurStats';
import { SKILLS, signature } from '../src/skills/SkillData';
import { rollPowers, difficultyOf } from '../src/game/Balance';
import { MOODS, THEMES, lookAt, placeAt } from '../src/maps/Themes';
import { addCard, canStar, cardsOf, draw, lockedIds, merge, mergeAll, needOf, recycle, starUp, useWild, valueOf } from '../src/meta/CardSystem';
import { decode, encode, migrate, newProfile, repair, type Profile } from '../src/meta/Profile';
import { attend, buyWild, claim, claimAll, ready, refresh, type MatchSum } from '../src/meta/MissionSystem';
import { finishMatch } from '../src/meta/RewardSystem';
import { bossReady, nextLevel, playLevel, regionNow, topRegion } from '../src/meta/MapProgress';
import { buyUp, canReroll, reroll, skillOf, upCap, upPrice } from '../src/meta/Growth';
import { REGIONS, regionOf, upSum } from '../src/game/Regions';
import { foeMirror, foeTier } from '../src/game/Balance';
import { placeAt as placeOfLv } from '../src/maps/Themes';
import { BOSSES, bossOf } from '../src/boss/BossData';

declare const process: { exit(n: number): never };
let fail = 0; const ok = (n: string, c: boolean, info: unknown = '') => { if (!c) fail++; console.log(c ? 'PASS' : 'FAIL', n, info); };
const uniq = <T>(a: T[]) => new Set(a).size === a.length;
const rng = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;

// ── 공룡 50종 ──
ok('공룡 50종, 초식 25 · 육식 25', SPECIES.length === 50 && SPECIES.filter(s => s.diet === 'herb').length === 25 && SPECIES.filter(s => s.diet === 'carn').length === 25);
ok('이름·id·몸 색이 모두 다름', uniq(SPECIES.map(s => s.id)) && uniq(SPECIES.map(s => s.name)) && uniq(SPECIES.map(s => s.colors.join())));
ok('스테미나·쿨타임 조합이 모두 다름', uniq(SPECIES.map(s => s.sta + '/' + s.cd)));
ok('새 공룡 30종은 모두 고유한 외형 부위 조합', (() => { const n = SPECIES.filter(s => s.look.f); return n.length === 30 && uniq(n.map(s => s.plan + s.look.f!.join())) && n.every(s => s.look.f!.every(f => FEAT[f])); })());
ok('별 1개는 50종 모두 기본 이동속도가 같음', SPECIES.every(s => [0, 1, 2, 3, 4, 5].every(g => statsOf(s, 1, g).speed === BASE_SPEED)));
ok('별 2개부터 능력치 차이, 별 5개도 속도 이점은 5% 이하', uniq(SPECIES.map(s => statsOf(s, 2, 2).sta + '/' + statsOf(s, 2, 2).cd)) && SPECIES.every(s => statsOf(s, 5, 2).speed <= BASE_SPEED * 1.05));
const S = (id: string) => SPECIES.find(s => s.id === id)!;
ok('대표 3종: 티라노(높음·김) 트리케라(낮음·짧음) 파키케팔로(중간)', S('trex').sta === Math.max(...SPECIES.map(s => s.sta)) && S('trex').cd > 1.3 && S('trike').sta === Math.min(...SPECIES.map(s => s.sta)) && S('trike').cd < 0.75 && S('pachy').sta === 100 && S('pachy').cd === 1);
ok('아기 공룡은 능력치가 모두 같음', new Set(SPECIES.map(s => JSON.stringify(statsOf(s, 1, 0)))).size === 1);
// ── 스킬 ──
ok('스킬 2번 50개, 이름·효과 조합이 모두 다름', SPECIES.every(s => SKILLS[s.id]) && Object.keys(SKILLS).length === 50 && uniq(Object.values(SKILLS).map(s => s.name)) && uniq(Object.values(SKILLS).map(signature)), Object.values(SKILLS).map(signature).filter((x, i, a) => a.indexOf(x) !== i));
ok('방어 시간은 모두 3초 미만 (한방 규칙을 무력화하지 않음)', Object.values(SKILLS).every(s => s.fx.every(f => f[0] !== 'guard' || f[2] < 3)));
// ── 첫 지급과 카드 ──
{ const got = new Set<string>(); let good = true; for (let i = 0; i < 4000; i++) { const p = newProfile(); good &&= Object.keys(p.owned).length === 1 && lockedIds(p).length === 49 && p.owned[p.dino].star === 1; got.add(p.starter); } ok('처음에는 1종만 해금, 49종 잠금, 시작 공룡은 50종 모두에서 무작위', good && got.size === 50, got.size); }
{
  const p = newProfile(rng(1), 'trex'); addCard(p, 'trike', 1); ok('1장으로는 머지 불가', !merge(p, 'trike', 0).ok); addCard(p, 'stego', 1); ok('다른 공룡 카드끼리는 머지 불가', !merge(p, 'trike', 0).ok && !merge(p, 'stego', 0).ok);
  addCard(p, 'trike', 1); const r = merge(p, 'trike', 0); ok('같은 카드 2장 → 1단계 1장', r.ok && r.stage === 1 && cardsOf(p, 'trike').join() === '0,1,0,0,0,0');
  addCard(p, 'trike', 1, 0); ok('단계가 다르면 머지 불가', !merge(p, 'trike', 0).ok && !merge(p, 'trike', 1).ok);
  const q = newProfile(rng(2), 'trex'); addCard(q, 'trike', 15); mergeAll(q, 'trike'); ok('15장으로는 해금 안 됨', !q.owned.trike && valueOf(q, 'trike') === 15); addCard(q, 'trike', 1);
  let steps = 0, un = false; for (let k = 0; k < 4; k++) { const m = merge(q, 'trike', k); if (m.ok) steps++; un = m.unlocked; if (k < 3) ok(`  ${k + 1}번째 머지에서는 아직 잠금`, !q.owned.trike); } ok('공룡 알 → 아기 → 유치원 → 성체 → 공룡 획득: 정확히 4번 머지에서 해금, 카드는 모두 사용', steps === 4 && un && q.owned.trike.star === 1 && valueOf(q, 'trike') === 0);
}
{
  const p = newProfile(rng(3), 'trex'); p.gold = 5000; let good = !canStar(p, 'trex'); for (let s = 1; s < 5; s++) { addCard(p, 'trex', 2 ** (s + 1)); good &&= !canStar(p, 'trex'); mergeAll(p, 'trex'); good &&= canStar(p, 'trex') && starUp(p, 'trex') && p.owned.trex.star === s + 1; }
  ok('별 1→5: 4·8·16·32장과 골드', good && valueOf(p, 'trex') === 0 && p.gold === 3500); addCard(p, 'trex', 5); ok('별 5개는 더 오르지 않고 남는 카드는 만능 카드로', !starUp(p, 'trex') && needOf(p, 'trex') === 0 && recycle(p, 'trex') === 2 && p.wild === 2 && valueOf(p, 'trex') === 1);
  p.wild = 50; ok('만능 카드는 필요한 만큼만', useWild(p, 'trike', 99) === 16 && p.wild === 34 && useWild(p, 'trike', 5) === 0);
}
{ const p = newProfile(rng(4)); for (const s of SPECIES) p.owned[s.id] = { star: 5, games: 0, wins: 0, best: 1, xp: 0 }; ok('모두 모으면 카드 대신 만능 카드', draw(p) === null && finishMatch(p, { mode: 'basic', dino: p.dino, win: true, rank: 1, level: 50, food: 1, kills: 0, time: 200, skills: 0, items: 0, stage: 5 }, false, new Date(2027, 0, 6)).gift.wild === 1); }
// ── 맵 레벨·테마·보스 ──
const M = (o: Partial<MatchSum> = {}): MatchSum => ({ mode: 'basic', dino: 'trex', win: true, rank: 1, level: 45, food: 44, kills: 4, time: 210, skills: 3, items: 0, stage: 4, ...o });
{
  const p = newProfile(rng(5), 'trex'), wd = new Date(2027, 0, 6); let good = true; for (let i = 1; i <= 100; i++) { const r = finishMatch(p, M(), false, wd); good &&= p.maps.main.lv === i && r.opened === (i % 10 === 0) && r.gift.list!.length === 1; } ok('승리마다 맵 레벨 +1, 카드 1장, 10승마다 테마 개방', good);
  ok('100승 뒤 보스 대기, 일반전으로는 더 오르지 않음', bossReady(p.maps.main) && !finishMatch(p, M(), false, wd).mapUp && p.maps.main.lv === 100); finishMatch(p, M({ mode: 'boss', win: false }), false, wd); ok('보스에게 지면 그대로', p.maps.main.boss === 0);
  const r = finishMatch(p, M({ mode: 'boss' }), false, wd); ok('보스 승리: LV101 개방 + 보상', p.maps.main.boss === 1 && nextLevel(p.maps.main) === 101 && r.bossGift!.cards! + r.bossGift!.wild! >= 18 && r.tint === 'lava'); ok('패배는 카드 없음', finishMatch(p, M({ win: false }), false, wd).gift.cards === 0);
  finishMatch(p, M({ mode: 'kids' }), false, wd); ok('유아용 맵 레벨은 따로', p.maps.kids.lv === 1 && p.maps.main.lv === 100);
  ok('테마 순서와 반복', placeAt(1).theme === 0 && placeAt(10).theme === 0 && placeAt(11).theme === 1 && placeAt(100).theme === 9 && placeAt(101).theme === 0 && placeAt(101).cycle === 1 && THEMES.length === 10);
  const L = (l: number) => { const x = lookAt(placeAt(l)); return [...x.ground, x.sky, x.sun, x.weather].join(); }; ok('같은 테마도 12회차까지 색·하늘·빛이 모두 다름', THEMES.every((_, t) => uniq(Array.from({ length: 12 }, (_, c) => L(c * 100 + t * 10 + 1))))); ok('회차마다 지형물 구성도 다름', MOODS.slice(1).every(m => m.add.length && Object.keys(m.swap).length));
  ok('보스 5종, 다시 만나면 더 강함', BOSSES.length === 5 && uniq(BOSSES.map(b => b.name)) && bossOf(5).level > bossOf(0).level);
}
{ let good = true, hi = 0, n = 0; for (let i = 0; i < 3000; i++) { const a = rollPowers(19), h = a.filter(x => x === 'high').length; good &&= h >= 1 && h <= 2; hi += h; n += a.filter(x => x === 'normal').length; } ok('높은 능력치 공룡은 한 판에 1~2마리, 보통이 과반', good && n / 57000 > 0.5, { 평균높음: hi / 3000, 보통비율: +(n / 57000).toFixed(2) }); let prev = -1, step = 0, up = true; for (let l = 0; l <= 200; l++) { const v = difficultyOf(l, 1).v; up &&= v >= prev; step = Math.max(step, l ? v - prev : 0); prev = v; } ok('난이도는 조금씩만 오름', up && step < 0.006 && difficultyOf(1, 5).v - difficultyOf(1, 1).v <= 0.21); }
// ── 지역·능력치·스킬 변경 ──
{
  const wd = new Date(2027, 0, 6), p = newProfile(rng(8), 'trex'); p.gold = 1e6; ok('평화의 숲에서는 능력치·스킬 변경 불가', !buyUp(p, 'spd') && upCap(p) === 0 && reroll(p, 'trex') === null && p.gold === 1e6);
  for (let i = 0; i < 100; i++) finishMatch(p, M(), false, wd); ok('100승에는 평화의 숲 보스(???)가 길을 막음', topRegion(p.maps.main) === 0 && bossReady(p.maps.main)); const r = finishMatch(p, M({ mode: 'boss' }), false, wd); ok('보스를 이기면 야생의 숲이 열리고 자동으로 고름', r.region === 1 && p.region === 1 && regionOf(nextLevel(p.maps.main)) === 1);
  let n = 0; while (buyUp(p, 'spd')) n++; ok('야생의 숲은 100개까지, 1개에 0.1', n === 100 && upPrice(p) === null && Math.abs(statsOf(S('trex'), 1, 0, 0, p.up).speed / BASE_SPEED - 1.1) < 1e-9 && Math.abs(statsOf(S('trex'), 1, 0, 0, { sta: 1, cd: 0, spd: 0 }).sta - 100.1) < 1e-9); ok('야생의 숲에서는 스킬 변경 불가', !canReroll(p));
  p.region = 0; const g = p.gold, q = finishMatch(p, M({ region: regionNow(p) }), false, wd); ok('아래 지역에서 이기면 맵 레벨은 그대로, 골드는 그 지역 배율', !q.mapUp && p.maps.main.lv === 100 && p.gold - g === 63 && Array.from({ length: 200 }, () => playLevel(p)).every(l => l >= 1 && l <= 100)); p.region = 1;
  for (let i = 0; i < 100; i++) finishMatch(p, M(), false, wd); finishMatch(p, M({ mode: 'boss' }), false, wd); ok('200승 + 보스에 위험한 밀림, 능력치 200개', topRegion(p.maps.main) === 2 && upCap(p) === 200); const a = p.gold, k = reroll(p, 'trex', rng(3)); ok('스킬 변경은 골드를 쓰고 다른 스킬로 바뀜', !!k && k !== 'trex' && skillOf(p, 'trex') === k && a - p.gold === 300 && skillOf(decode(encode(p), true)!, 'trex') === k);
  p.gold = 299; ok('골드가 모자라면 변경 불가', reroll(p, 'trex') === null && p.gold === 299); for (let i = 0; i < 100; i++) finishMatch(p, M(), false, wd); ok('보스를 이겨야 죽음의 계곡', topRegion(p.maps.main) === 2); ok('보스 승리로 죽음의 계곡', finishMatch(p, M({ mode: 'boss' }), false, wd).region === 3 && upCap(p) === 300);
  for (let i = 0; i < 100; i++) finishMatch(p, M(), false, wd); finishMatch(p, M({ mode: 'boss' }), false, wd); ok('400승 + 보스 4마리에 지옥의 세계', topRegion(p.maps.main) === 4 && p.region === 4); const old = JSON.parse(JSON.stringify(p)); delete old.region; delete old.up; old.owned.trex.skill = 'nope'; const f = repair(old)!; ok('예전 저장에는 갈 수 있는 가장 높은 지역을 줌', f.region === 4 && upSum(f.up) === 0 && skillOf(f, 'trex') === 'trex');
}
// ── 미션·출석 ──
{
  const p = newProfile(rng(6), 'trex'), d = new Date(2027, 0, 4); refresh(p, d); ok('일일 5개·주간 5개', p.daily.list.length === 5 && p.weekly.list.length === 5 && uniq(p.daily.list.map(m => m.id)) && !p.daily.list.some(m => m.id === 'herb'));
  for (let i = 0; i < 3; i++) finishMatch(p, M({ items: 1 }), false, d); const c0 = valueSum(p); ok('미션 완료 → 카드 3장, 두 번 받을 수 없음', p.daily.list.every(ready) && claim(p, 'daily', 'win')!.cards === 3 && valueSum(p) === c0 + 3 && claim(p, 'daily', 'win') === null); ok('모두 완료 보너스 1번', claimAll(p)!.wild === 6 && claimAll(p) === null);
  const back = JSON.stringify(p.daily); refresh(p, new Date(2027, 0, 3)); ok('시계를 뒤로 돌려도 초기화 안 됨', JSON.stringify(p.daily) === back); const g = refresh(p, new Date(2027, 0, 5)); ok('날이 바뀌면 못 받은 보상 자동 지급', g.cards === 12 && p.daily.list.every(m => m.n === 0));
  ok('출석은 하루 1번, 연속 보너스', attend(p, new Date(2027, 0, 5))!.cards === 2 && attend(p, new Date(2027, 0, 5)) === null && !!attend(p, new Date(2027, 0, 6)) && attend(p, new Date(2027, 0, 7))!.cards === 1 && p.attend.streak === 3); attend(p, new Date(2027, 0, 20)); ok('건너뛰면 연속만 끊김', p.attend.streak === 1 && p.attend.count === 4);
  p.gold = 1000; let n = 0; while (buyWild(p, d)) n++; ok('만능 카드 교환 하루 4장', n === 4 && p.gold === 680);
}
function valueSum(p: Profile) { return Object.keys(p.cards).reduce((s, i) => s + valueOf(p, i), 0); }
// ── 저장 ──
{
  const p = newProfile(rng(7), 'spino'); addCard(p, 'trex', 7); p.gold = 321; p.maps.main.lv = 37; const t = encode(p); ok('저장 → 불러오기 그대로', encode(decode(t, true)!) === t); ok('손상되면 정상본으로 인정하지 않음', decode(t.replace('321', '999'), true) === null && decode(t.slice(0, 200), true) === null);
  { const o = JSON.parse(JSON.stringify(p)); o.cards.trike = [1, 0, 0, 0, 1, 0]; const f = repair(o)!; ok('예전 저장: 잠긴 공룡의 4단계 카드는 이제 공룡 획득', !!f.owned.trike && f.cards.trike[4] === 0 && f.cards.trike[0] === 1); }
  const bad = JSON.parse(JSON.stringify(p)); bad.cards.trex = 'x'; bad.gold = 'NaN'; bad.owned.nope = {}; bad.maps.main.lv = 250; bad.set = null; bad.daily = 5; const q = repair(bad)!; ok('일부가 깨져도 나머지 진행 유지', q.owned.spino.star === 1 && !q.owned.nope && q.gold === 0 && q.maps.main.lv === 100 && q.starter === 'spino' && q.order.length === 49 && q.set.diff === 'normal');
  const o = migrate({ dino: 'stego', map: 'special', games: 30, wins: 12, bestLv: 61, bestRank: 1, won: ['trex', 'stego'], set: { bgm: 0.2, diff: 'hard' } })!; ok('예전 저장 이어받기', o.dino === 'stego' && !!o.owned.trex && Object.keys(o.owned).length === 2 && o.wins === 12 && o.maps.main.lv === 12 && o.set.diff === 'hard' && o.set.bgm === 0.2 && lockedIds(o).length === 48); ok('빈 저장은 새로 시작', migrate(null) === null && repair({ v: 9 }) === null);
}
// ── 30일 수집 시뮬레이션 ──
const TYPES = { 서툴게: { games: 8, win: 0.2 }, 가볍게: { games: 4, win: 0.3 }, 보통: { games: 8, win: 0.4 }, 열심히: { games: 14, win: 0.5 } }, RUNS = 40, SPEND = 0.6;
const out: Record<string, unknown> = {}, zones: Record<string, unknown> = {};
let hell = 0, full: number[] = [];
for (const [name, t] of Object.entries(TYPES)) {
  const done: number[] = [], at30: number[] = [], first: number[] = [], w1: number[] = [], w2: number[] = [], stars: number[] = [], boss: number[] = [], last: string[] = [], per: number[] = [], reach: number[][] = [[], [], [], [], []], pts: number[][] = [[], [], [], [], []];
  for (let r = 0; r < RUNS; r++) {
    const rnd = rng(r * 7919 + 13), p = newProfile(rnd), R = Math.random; Math.random = rnd; let zone = 0, fin = 0, f1 = 0, start = 0;
    for (let day = 1; day <= 120; day++) {
      const now = new Date(2027, 0, 3 + day); refresh(p, now); attend(p, now);
      for (let g = 0; g < t.games; g++) {
        if (bossReady(p.maps.main)) { finishMatch(p, M({ mode: 'boss', dino: p.dino, win: rnd() < 0.5 }), false, now); const z = topRegion(p.maps.main); if (z > zone) { reach[z].push(day); pts[z].push(upSum(p.up)); zone = z; } continue; }
        const ids = Object.keys(p.owned), want = p.daily.list.some(m => m.id === 'herb' && m.n < 1) ? 'herb' : 'carn', dino = ids.filter(i => S(i).diet === want)[0] ?? ids[g % ids.length], win = rnd() < t.win, len = win ? 200 : 60 + rnd() * 150;
        finishMatch(p, M({ mode: g % 3 === 2 ? 'special' : 'basic', dino: g ? ids[g % ids.length] : dino, win, rank: win ? 1 : 8, time: len, food: Math.round(len * 0.2), kills: win ? 4 : 1, skills: len > 130 ? 5 : 0, items: g % 3 === 2 ? 3 : 0, stage: len > 110 ? 3 : 1 }), false, now, rnd); const z = topRegion(p.maps.main); if (z > zone) { reach[z].push(day); pts[z].push(upSum(p.up)); zone = z; }
      }
      for (const k of ['daily', 'weekly'] as const) for (const m of p[k].list) claim(p, k, m.id); claimAll(p); for (let b = p.gold * SPEND; b >= (upPrice(p) ?? 1e9);) { b -= upPrice(p)!; buyUp(p, (['sta', 'cd', 'spd'] as const)[Math.floor(rnd() * 3)]); } /* 그날 골드의 일부는 능력치에 */ while (p.gold >= 40 && lockedIds(p).length && buyWild(p, now)); // 해금이 끝나기 전에는 골드로 카드를 산다
      const goal = lockedIds(p).filter(i => needOf(p, i) > 0).sort((a, b) => needOf(p, a) - needOf(p, b))[0]; if (goal) useWild(p, goal, p.wild); for (const s of SPECIES) mergeAll(p, s.id); for (const i of Object.keys(p.owned)) while (starUp(p, i)) mergeAll(p, i);
      const n = Object.keys(p.owned).length; if (n > 1 && !f1) f1 = day; if (day === 7) w1.push(n); if (day === 14) w2.push(n); if (day === 30) { at30.push(n); start = valueSum(p); } if (n === 50 && !fin) fin = day;
      if (day === 70) { stars.push(Object.values(p.owned).filter(o => o.star === 5).length); boss.push(p.maps.main.boss); per.push(p.maps.main.lv); }
    }
    void start; done.push(fin || 99); first.push(f1); last.push(lockedIds(p).join()); Math.random = R;
  }
  const avg = (a: number[]) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1); done.sort((a, b) => a - b);
  zones[name] = Object.fromEntries(REGIONS.flatMap((q, i) => i ? [[q.name, reach[i].length < RUNS / 2 ? '120일+' : `${avg(reach[i])}일 · ${avg(pts[i])}개`]] : [])); if (name === '열심히') { hell = avg(reach[4]); full = [pts[2], pts[3], pts[4]].map(avg); }
  out[name] = { 하루경기: t.games, 승률: t.win, 첫해금일: avg(first), 공룡7일: avg(w1), 공룡14일: avg(w2), 공룡30일: avg(at30), '50종완성일_중앙': done[RUNS >> 1], 가장늦음: done[RUNS - 1], '70일_별5': avg(stars), '70일_맵레벨': avg(per), 보스: avg(boss) };
}
{
  ok('적 공룡: LV.30까지 걷기만, 31~ 달리기, 야생의 숲 순간 가속, 위험한 밀림부터 모두', [1, 30, 31, 100, 101, 200, 201, 450].map(foeTier).join() === '0,0,1,1,2,2,3,3' && !foeMirror(300) && foeMirror(301));
  ok('지역별 테마 이름', placeOfLv(1).name === '초원' && placeOfLv(101).name === '야생의 초원' && placeOfLv(211).name === '위험한 정글' && placeOfLv(491).name === '지옥의 공룡 왕국', [placeOfLv(101).name, placeOfLv(211).name]); }
console.table(out); console.table(zones); const N = out['보통'] as any;
ok('30일 수집: 보통 플레이로 27~32일에 50종 완성', N['50종완성일_중앙'] >= 27 && N['50종완성일_중앙'] <= 32 && N['가장늦음'] <= 34); ok('가볍게 해도 45일 안에 완성', (out['가볍게'] as any)['가장늦음'] <= 45); ok('열심히 해도 20일 이상은 즐김', (out['열심히'] as any)['50종완성일_중앙'] >= 20); ok('첫 새 공룡은 이틀 안', N['첫해금일'] <= 2);
ok('열심히 하면 지옥의 세계까지 약 2달', hell >= 52 && hell <= 68, hell); ok('지역을 떠날 때 능력치가 한도(100·200·300) 가까이', full.every((n, i) => n >= (i + 1) * 100 * 0.8 && n <= (i + 1) * 100), full);
console.log(fail ? `실패 ${fail}건` : '모두 통과'); process.exit(fail ? 1 : 0);
