import { SPECIES, speciesById } from '../characters/DinosaurData';
import type { Mission, SaveData } from '../save/SaveManager';
import { PER_REGION, PER_THEME, PET_THEME, REGIONS, REGION_BOSS, THEMES, themeName } from './Themes';
import type { StatId } from '../save/SaveManager';
import { LV_OVER } from '../config/gameConfig';

type Rnd = () => number;
/** 수집·보상 밸런스. tests/meta.ts 의 시뮬레이션으로 "하루 5판이면 약 6주(한두 달)에 50종"이 되도록 맞춘 값 */
export const META = {
  merges: 4,                                   // 공룡 알 → 아기 → 유치원 → 성체 → 공룡 획득: 2장씩 4번 = 공룡 알 카드 16장
  draw: { locked: 0.9, one: 10, ten: 100, tenN: 11 }, // 카드는 💎보석으로만 뽑는다: 1장 10개, 11장 100개
  win: { gems: 14, coins: 60 }, play: { coins: 30, perKill: 1 }, weekend: 12, // 한 판에 50~100마리라 잡은 수 코인은 1개씩
  theme: 28, boss: { gems: 140, coins: 500, gold: 12 } /* 금화는 GameScene 이 보스 승리 때 넣는다 */,
  daily: { count: 5, gems: 13, coins: 30, allGems: 28 }, weekly: { gems: 55, coins: 150 },
  attend: [{ gems: 20 }, { coins: 100 }, { gems: 15 }, { gems: 20 }, { coins: 150 }, { gems: 30 }, { gems: 40 }] as Gift[],
  streak: { from: 3, max: 2, gems: 10 },
  shop: { gems: 25, perDay: 2, scale: { coins: 120, perDay: 2, n: 10 } },
  recycle: 2,
  // 능력치는 💰코인으로 산다: 1단계 값 = base + step × 지금까지 산 수. 지역마다 살 수 있는 한도가 늘어난다
  /** 공룡마다 골드로 능력치를 산다. 한도는 지역을 정복할수록 늘고, 💎보석으로 초기화하면 쓴 골드를 모두 돌려받는다 */
  stat: { base: 30, step: 3, cap: [60, 100, 140, 180, 220], max: { spd: 30, crit: 20, aspd: 40 } as Partial<Record<StatId, number>>, resetGems: 30 },
  reroll: 300, skillRegion: 1,
  star: [0, 0, 150, 300, 600, 1200], starMax: 5,
  // 펫: 도시가 열리면 1칸, 2·3번째 칸은 보석으로 (하루 5판 기준 약 20일치 보석. tests/meta.ts 로 계산)
  pet: { max: 3, slotGems: 4800 },
};
export interface Gift { cards?: number; wild?: number; coins?: number; gems?: number; list?: string[] }

// ───────── 카드 머지 ─────────
export const NEED = 2 ** META.merges; // 16
export const STAGE_NAME = ['공룡 알', '아기 공룡', '유치원 공룡', '성체 공룡', '대장 공룡', '전설 공룡'];
export const STAGE_ICON = ['🥚', '🐣', '🎒', '🦖', '👑', '🌟'];
export const cardsOf = (p: SaveData, id: string) => p.cards[id] ??= [0, 0, 0, 0, 0, 0];
export const valueOf = (p: SaveData, id: string) => (p.cards[id] ?? []).reduce((s, n, i) => s + n * 2 ** i, 0);
const starStage = (star: number) => star + 1;
export function needOf(p: SaveData, id: string) {
  const o = p.owned[id]; let n = NEED; if (o) { n = 0; for (let s = o.star; s < META.starMax; s++) n += 2 ** starStage(s); }
  return Math.max(0, n - valueOf(p, id));
}
export const addCard = (p: SaveData, id: string, n = 1, stage = 0) => { cardsOf(p, id)[stage] += n; };
/** 카드 한 장: 꼭 필요한 공룡 카드만 나온다. 모두 모았으면 null(만능 카드) */
export function draw(p: SaveData, rnd: Rnd = Math.random): string | null {
  const locked = SPECIES.filter(s => !p.owned[s.id] && needOf(p, s.id) > 0).map(s => s.id), own = Object.keys(p.owned).filter(i => needOf(p, i) > 0), q = rnd();
  const pool = [q < META.draw.locked ? locked : own, locked, own].find(x => x.length); if (!pool) return null;
  return pool[Math.floor(rnd() * pool.length)];
}
export const maxStage = (p: SaveData, id: string) => { const o = p.owned[id]; return !o ? META.merges : o.star >= META.starMax ? 0 : starStage(o.star); };
export const canMerge = (p: SaveData, id: string, stage: number) => stage >= 0 && stage < maxStage(p, id) && (p.cards[id]?.[stage] ?? 0) >= 2;
export function merge(p: SaveData, id: string, stage: number) {
  if (!canMerge(p, id, stage)) return { ok: false, stage, unlocked: false };
  const c = cardsOf(p, id); c[stage] -= 2; const to = stage + 1;
  if (to === META.merges && !p.owned[id]) { p.owned[id] = { star: 0, hunts: 0 }; return { ok: true, stage: to, unlocked: true }; }
  c[to]++; return { ok: true, stage: to, unlocked: false };
}
export const canMergeAny = (p: SaveData, id: string) => [0, 1, 2, 3, 4].some(k => canMerge(p, id, k));
export const mergeables = (p: SaveData) => SPECIES.filter(s => canMergeAny(p, s.id)).map(s => s.id);
export function mergeAll(p: SaveData, id: string) { let n = 0, unlocked = false, top = 0; for (let k = 0; k < STAGE_NAME.length - 1; k++) while (canMerge(p, id, k)) { n++; const r = merge(p, id, k); top = Math.max(top, r.stage); if (r.unlocked) { unlocked = true; break; } } return { n, unlocked, top }; }
export function starCost(p: SaveData, id: string) { const o = p.owned[id]; return !o || o.star >= META.starMax ? null : { stage: starStage(o.star), coins: META.star[o.star + 1] }; }
export const canStar = (p: SaveData, id: string) => { const c = starCost(p, id); return !!c && (p.cards[id]?.[c.stage] ?? 0) >= 1 && p.coins >= c.coins; };
export function starUp(p: SaveData, id: string) { if (!canStar(p, id)) return false; const c = starCost(p, id)!; cardsOf(p, id)[c.stage]--; p.coins -= c.coins; p.owned[id].star++; return true; }
export function useWild(p: SaveData, id: string, n: number) { const k = Math.min(n, p.wild, needOf(p, id)); if (k > 0) { p.wild -= k; addCard(p, id, k); } return Math.max(0, k); }
export const surplus = (p: SaveData, id: string) => p.owned[id]?.star === META.starMax ? Math.floor(valueOf(p, id) / META.recycle) : 0;
export function recycle(p: SaveData, id: string) { const n = surplus(p, id); if (n) { p.wild += n; p.cards[id] = [valueOf(p, id) % META.recycle, 0, 0, 0, 0, 0]; } return n; }
/** 별 하나마다 체력·공격력 +6% */
export const starMul = (p: SaveData, id: string) => 1 + (p.owned[id]?.star ?? 0) * 0.06;

// ───────── 맵 레벨 ─────────
export const bossReady = (p: SaveData) => p.map.lv >= (p.map.boss + 1) * PER_REGION && p.map.boss < REGIONS.length;
export const topRegion = (p: SaveData) => Math.min(REGIONS.length - 1, p.map.boss);
/** 가장 높은 지역에서 지금 도전 중인 테마 (0~9) */
export const curTheme = (p: SaveData) => Math.min(9, Math.floor((p.map.lv - topRegion(p) * PER_REGION) / PER_THEME));
export const themeOpen = (p: SaveData, r: number, t: number) => r < topRegion(p) || (r === topRegion(p) && t <= curTheme(p));
export const allClear = (p: SaveData) => p.map.boss >= REGIONS.length;
export interface HuntPlan { map: import('../save/SaveManager').MapId; name: string; species: string[]; boss: string; bossName: string; lv: number; climb: boolean; regionBoss: boolean; region: number; theme: number }
/** 고른 지역·테마로 한 판의 설정을 만든다. theme = -1 이면 지역 보스(???) */
export function planFor(p: SaveData, r: number, t: number, rnd: Rnd = Math.random): HuntPlan {
  r = Math.min(r, topRegion(p));
  if (t < 0) { const b = REGION_BOSS[r]; return { map: b.map, name: `${REGIONS[r].name} · ???`, species: b.species, boss: b.boss, bossName: b.name, lv: (r + 1) * PER_REGION + 3, climb: false, regionBoss: true, region: r, theme: -1 }; }
  const th = THEMES[t], climb = r === topRegion(p) && t === curTheme(p) && !bossReady(p) && !allClear(p), base = r * PER_REGION + t * PER_THEME;
  return { map: th.map, name: themeName(r, t), species: th.species, boss: th.boss, bossName: (REGIONS[r].pre ? REGIONS[r].pre + ' ' : '') + th.bossName, lv: climb ? p.map.lv + 1 : base + 1 + Math.floor(rnd() * PER_THEME), climb, regionBoss: false, region: r, theme: t };
}
/** 메뉴의 "사냥 시작"이 고르는 판: 보스가 열렸으면 보스, 아니면 지금 테마 */
export const nextPlan = (p: SaveData) => planFor(p, topRegion(p), bossReady(p) ? -1 : curTheme(p));

// ───────── 보상 ─────────
export function give(p: SaveData, g: Gift, rnd: Rnd = Math.random): Gift {
  const list: string[] = []; let wild = g.wild ?? 0;
  for (let i = 0; i < (g.cards ?? 0); i++) { const id = draw(p, rnd); if (id) { addCard(p, id); list.push(id); } else wild++; }
  p.wild += wild; p.coins += g.coins ?? 0; p.gems += g.gems ?? 0; return { cards: list.length, wild, coins: g.coins ?? 0, gems: g.gems ?? 0, list };
}
/** 💎 보석으로 카드 뽑기: 1장 또는 11장 */
export const drawCost = (n: number) => n >= META.draw.tenN ? META.draw.ten : META.draw.one * n;
export const canDraw = (p: SaveData, n: number) => p.gems >= drawCost(n);
export function drawCards(p: SaveData, n: 1 | 11, rnd: Rnd = Math.random): Gift | null {
  if (!canDraw(p, n)) return null; p.gems -= drawCost(n); return give(p, { cards: n }, rnd);
}
export interface HuntSum { dino: string; kills: number; combo: number; specials: number; time: number; mats: number; drops: number; plan: HuntPlan }
export interface HuntReward { gift: Gift; event: number; mapUp: boolean; themeGift: Gift | null; bossGift: Gift | null; region: number; gold: number }
export function finishHunt(p: SaveData, m: HuntSum, now = new Date(), rnd: Rnd = Math.random): HuntReward {
  const day = now.getDay(), weekend = day === 0 || day === 6 ? META.weekend : 0, pl = m.plan;
  p.games++; const o = p.owned[m.dino]; if (o) o.hunts++;
  const out: HuntReward = { gift: {}, event: weekend, mapUp: false, themeGift: null, bossGift: null, region: 0, gold: 0 };
  if (pl.regionBoss) { if (bossReady(p) && pl.region === topRegion(p)) { p.map.boss++; out.bossGift = give(p, { gems: META.boss.gems, coins: META.boss.coins }, rnd); out.gold = META.boss.gold; out.region = Math.min(p.map.boss, REGIONS.length - 1); if (p.map.boss < REGIONS.length) p.region = p.map.boss; } }
  else if (pl.climb && !bossReady(p)) { p.map.lv++; out.mapUp = true; if (p.map.lv % PER_THEME === 0) out.themeGift = give(p, { gems: META.theme }, rnd); }
  out.gift = give(p, { gems: META.win.gems + weekend, coins: Math.round((META.play.coins + m.kills * META.play.perKill + META.win.coins) * REGIONS[pl.region].coin) }, rnd);
  track(p, m); return out;
}

// ───────── 성장: 코인 능력치 · 스킬 바꾸기 ─────────
/** 헌터 레벨 대신: 맵을 올리면 공룡들이 함께 자란다 (예전 헌터 레벨 한도 = 맵 레벨 + 5) */
export const heroLv = (p: SaveData) => Math.max(1, p.map.lv + LV_OVER);
export const STAT_IDS: StatId[] = ['hp', 'atk', 'def', 'spd', 'aspd', 'crit'];
/** 이 공룡의 능력치 단계 (없으면 0) */
export const dinoStats = (p: SaveData, id: string): Record<StatId, number> => { const st = p.owned[id]?.st ?? {}; return Object.fromEntries(STAT_IDS.map(k => [k, Math.max(0, Math.floor(st[k] ?? 0))])) as Record<StatId, number>; };
export const statBuys = (p: SaveData, id: string) => p.owned[id]?.buys ?? 0;
export const statCap = (p: SaveData) => META.stat.cap[Math.min(META.stat.cap.length - 1, p.map.boss)];
export const statCost = (p: SaveData, id: string) => META.stat.base + META.stat.step * statBuys(p, id);
/** 지금까지 이 공룡 능력치에 쓴 골드 */
export const statSpent = (p: SaveData, id: string) => { const b = statBuys(p, id); return META.stat.base * b + META.stat.step * b * (b - 1) / 2; };
export const statFull = (p: SaveData, id: string, s: StatId) => dinoStats(p, id)[s] >= (META.stat.max[s] ?? Infinity);
export const canBuyStat = (p: SaveData, id: string, s: StatId) => !!p.owned[id] && statBuys(p, id) < statCap(p) && !statFull(p, id, s) && p.coins >= statCost(p, id);
export function buyStat(p: SaveData, id: string, s: StatId) {
  if (!canBuyStat(p, id, s)) return false; const o = p.owned[id]; p.coins -= statCost(p, id);
  o.buys = statBuys(p, id) + 1; o.st = { ...o.st, [s]: (o.st?.[s] ?? 0) + 1 }; return true;
}
/** 💎보석을 쓰면 이 공룡 능력치를 모두 0으로 되돌리고 쓴 골드를 돌려받는다 */
export const canResetStats = (p: SaveData, id: string) => statBuys(p, id) > 0 && p.gems >= META.stat.resetGems;
export function resetStats(p: SaveData, id: string) { if (!canResetStats(p, id)) return 0; const back = statSpent(p, id), o = p.owned[id]; p.gems -= META.stat.resetGems; p.coins += back; o.st = {}; o.buys = 0; return back; }
export const canReroll = (p: SaveData) => topRegion(p) >= META.skillRegion;
/** 이 공룡이 지금 쓰는 특수 능력의 주인 (바꾸지 않았으면 자기 자신) */
export const skillOf = (p: SaveData, id: string) => { const k = p.owned[id]?.skill; return k && SPECIES.some(s => s.id === k) ? k : id; };
export function reroll(p: SaveData, id: string, rnd: Rnd = Math.random) {
  const o = p.owned[id]; if (!o || !canReroll(p) || p.coins < META.reroll) return null;
  const now = skillOf(p, id), l = SPECIES.filter(s => s.id !== now).map(s => s.id), k = l[Math.floor(rnd() * l.length)];
  p.coins -= META.reroll; o.skill = k === id ? undefined : k; return k;
}
export const withSkill = (p: SaveData, id: string) => { const s = speciesById(id), k = skillOf(p, id); return k === id ? s : { ...s, special: speciesById(k).special }; };

// ───────── 미션 · 출석 · 상점 ─────────
type Kind = { text: (n: number) => string; goal: number; add: (m: HuntSum) => number };
const D: Record<string, Kind> = {
  win: { text: () => '사냥 1번 성공하기', goal: 1, add: () => 1 }, play: { text: n => `사냥 ${n}번 하기`, goal: 3, add: () => 1 },
  kills: { text: n => `공룡 ${n}마리 사냥하기`, goal: 120, add: m => m.kills }, combo: { text: n => `한 판에서 ${n}콤보 달성하기`, goal: 15, add: m => +(m.combo >= 15) * 15 },
  special: { text: n => `특수 능력 ${n}번 쓰기`, goal: 5, add: m => m.specials }, mats: { text: n => `재료 ${n}개 모으기`, goal: 40, add: m => m.mats },
  drops: { text: n => `무기·장비 ${n}개 줍기`, goal: 3, add: m => m.drops }, herb: { text: () => '초식 공룡으로 1번 사냥하기', goal: 1, add: m => +(speciesById(m.dino).diet === 'herb') },
  carn: { text: () => '육식 공룡으로 1번 사냥하기', goal: 1, add: m => +(speciesById(m.dino).diet === 'carn') }, theme: { text: () => '지금 도전 중인 테마에서 1번 이기기', goal: 1, add: m => +(m.plan.climb || m.plan.regionBoss) },
};
const W: Record<string, Kind> = {
  wins: { text: n => `이번 주 사냥 ${n}번 성공하기`, goal: 20, add: () => 1 }, kills: { text: n => `이번 주 공룡 ${n}마리 사냥하기`, goal: 250, add: m => m.kills },
  specials: { text: n => `이번 주 특수 능력 ${n}번 쓰기`, goal: 60, add: m => m.specials }, dinos: { text: n => `서로 다른 공룡 ${n}종으로 사냥하기`, goal: 5, add: () => 0 },
  boss: { text: () => '??? 지역 보스 이기기', goal: 1, add: m => +m.plan.regionBoss }, mats: { text: n => `이번 주 재료 ${n}개 모으기`, goal: 400, add: m => m.mats },
};
export const missionText = (m: Mission) => (D[m.id] ?? W[m.id])?.text(m.goal) ?? m.id;
const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const weekKey = (d = new Date()) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7));
const seeded = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => (h = (h * 1664525 + 1013904223) >>> 0) / 2 ** 32; };
const mk = (T: Record<string, Kind>, id: string, goal = T[id].goal): Mission => ({ id, goal, n: 0, got: false });
/** 날짜가 바뀌면 미션을 새로 만든다. 못 받은 보상은 자동으로 넣어 준다 */
export function refresh(p: SaveData, now = new Date()): Gift {
  const day = dayKey(now), week = weekKey(now), g: Gift = { cards: 0, wild: 0, coins: 0, gems: 0 }, sum = (x: Gift | null) => { if (x) { g.cards! += x.cards ?? 0; g.wild! += x.wild ?? 0; g.coins! += x.coins ?? 0; g.gems! += x.gems ?? 0; } };
  if (day > p.daily.day) {
    for (const m of p.daily.list) sum(claimOf(p, 'daily', m)); sum(claimAll(p));
    const rnd = seeded(day), has = new Set(Object.keys(p.owned).map(i => speciesById(i).diet)), pool = Object.keys(D).filter(i => i !== 'win' && i !== 'play' && i !== 'drops' /* 무기·장비는 줍지 않고 만든다 */ && (i !== 'herb' && i !== 'carn' || has.has(i))).sort(), ids = ['win', 'play'];
    while (ids.length < META.daily.count && pool.length) ids.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    p.daily = { day, list: ids.map(i => mk(D, i)), all: false };
  }
  if (week > p.weekly.week) {
    for (const m of p.weekly.list) sum(claimOf(p, 'weekly', m));
    const near = p.map.lv >= (p.map.boss + 1) * PER_REGION - 12 && p.map.boss < REGIONS.length;
    p.weekly = { week, dinos: [], list: [mk(W, 'wins'), mk(W, 'kills'), mk(W, 'specials'), mk(W, 'dinos', Math.min(5, Object.keys(p.owned).length + 1)), mk(W, near ? 'boss' : 'mats')] };
  }
  return g;
}
export function track(p: SaveData, m: HuntSum) {
  for (const q of p.daily.list) q.n = Math.min(q.goal, q.n + (D[q.id]?.add(m) ?? 0));
  if (!p.weekly.dinos.includes(m.dino)) p.weekly.dinos.push(m.dino);
  for (const q of p.weekly.list) q.n = Math.min(q.goal, q.id === 'dinos' ? p.weekly.dinos.length : q.n + (W[q.id]?.add(m) ?? 0));
}
export const ready = (m: Mission) => !m.got && m.n >= m.goal;
function claimOf(p: SaveData, kind: 'daily' | 'weekly', m: Mission): Gift | null { if (!ready(m)) return null; m.got = true; const c = META[kind]; return give(p, { gems: c.gems, coins: c.coins }); }
export function claim(p: SaveData, kind: 'daily' | 'weekly', id: string) { const m = p[kind].list.find(q => q.id === id); return m ? claimOf(p, kind, m) : null; }
export function claimAll(p: SaveData): Gift | null { if (p.daily.all || !p.daily.list.length || p.daily.list.some(m => m.n < m.goal)) return null; p.daily.all = true; return give(p, { gems: META.daily.allGems }); }
export const missionBadge = (p: SaveData) => p.daily.list.filter(ready).length + p.weekly.list.filter(ready).length + (!p.daily.all && p.daily.list.length > 0 && p.daily.list.every(m => m.n >= m.goal) ? 1 : 0);
export const canAttend = (p: SaveData, now = new Date()) => dayKey(now) > p.attend.day;
export const streakBonus = (n: number) => Math.max(0, Math.min(META.streak.max, n - META.streak.from + 1));
export function attend(p: SaveData, now = new Date()): Gift | null {
  if (!canAttend(p, now)) return null; const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1); p.attend.streak = p.attend.day === dayKey(y) ? p.attend.streak + 1 : 1;
  const g = { ...META.attend[p.attend.count % 7] }; p.attend.count++; p.attend.day = dayKey(now); g.gems = (g.gems ?? 0) + streakBonus(p.attend.streak) * META.streak.gems; return give(p, g);
}
const shopDay = (p: SaveData, now: Date) => { const d = dayKey(now); if (p.shop.day !== d) p.shop = { day: d, n: 0, scale: 0 }; };
export const shopLeft = (p: SaveData, now = new Date()) => META.shop.perDay - (p.shop.day === dayKey(now) ? p.shop.n : 0);
export const scaleLeft = (p: SaveData, now = new Date()) => META.shop.scale.perDay - (p.shop.day === dayKey(now) ? p.shop.scale : 0);
export function buyWild(p: SaveData, now = new Date()) { if (dayKey(now) < p.shop.day || shopLeft(p, now) <= 0 || p.gems < META.shop.gems) return false; shopDay(p, now); p.shop.n++; p.gems -= META.shop.gems; p.wild++; return true; }
export function buyScale(p: SaveData, now = new Date()) { const c = META.shop.scale; if (dayKey(now) < p.shop.day || scaleLeft(p, now) <= 0 || p.coins < c.coins) return false; shopDay(p, now); p.shop.scale++; p.coins -= c.coins; p.mats.scale = (p.mats.scale ?? 0) + c.n; return true; }
/** 친구와 함께하기: 고른 지형의 첫 테마를 지금 맵 레벨로 (맵 레벨은 오르지 않는다) */
export function mapPlan(p: SaveData, map: import('../save/SaveManager').MapId): HuntPlan {
  const r = topRegion(p), t = Math.max(0, THEMES.findIndex(x => x.map === map)), pl = planFor(p, r, t);
  return { ...pl, climb: false, lv: Math.max(1, Math.min(p.map.lv + 1, (r + 1) * PER_REGION)) };
}

// ───────── 펫 칸 ─────────
/** 도시 테마가 열리면 펫을 쓸 수 있다 */
export const petOpen = (p: SaveData) => p.map.boss > 0 || p.map.lv >= PET_THEME * PER_THEME;
export const petSlots = (p: SaveData) => petOpen(p) ? Math.min(META.pet.max, 1 + p.petBuy) : 0;
export const canBuyPetSlot = (p: SaveData) => petOpen(p) && petSlots(p) < META.pet.max && p.gems >= META.pet.slotGems;
export function buyPetSlot(p: SaveData) { if (!canBuyPetSlot(p)) return false; p.gems -= META.pet.slotGems; p.petBuy++; return true; }
/** 펫 데리고 가기/내려놓기. 칸이 모자라면 false */
export function togglePet(p: SaveData, id: string) {
  if (!p.pets[id]) return false; const i = p.petOn.indexOf(id);
  if (i >= 0) { p.petOn.splice(i, 1); return true; }
  if (p.petOn.length >= petSlots(p)) return false; p.petOn.push(id); return true;
}
/** 데리고 갈 수 있는 펫만 (칸이 줄었으면 뒤에서부터 뺀다) */
export const activePets = (p: SaveData) => p.petOn.filter(id => p.pets[id]).slice(0, petSlots(p));
