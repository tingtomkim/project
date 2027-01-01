import { SPECIES, speciesById } from '../characters/DinosaurData';
import type { Mission, SaveData } from '../save/SaveManager';
import { PER_REGION, PER_THEME, REGIONS, REGION_BOSS, THEMES, themeName } from './Themes';

type Rnd = () => number;
/** 수집·보상 밸런스. tests/meta.ts 의 시뮬레이션으로 "하루 5판이면 약 6주(한두 달)에 50종"이 되도록 맞춘 값 */
export const META = {
  merges: 4,                                   // 공룡 알 → 아기 → 유치원 → 성체 → 공룡 획득: 2장씩 4번 = 공룡 알 카드 16장
  draw: { locked: 0.9 },                       // 아직 없는 공룡 카드가 나올 확률. 나머지는 가진 공룡의 별 재료
  win: { cards: 1, coins: 40 }, play: { coins: 20, perKill: 2 }, weekend: 1,
  theme: 2, boss: { cards: 6, wild: 4, coins: 500, gold: 12 } /* 금화는 GameScene 이 보스 승리 때 넣는다 */,
  daily: { count: 5, cards: 1, coins: 30, allWild: 2 }, weekly: { cards: 3, wild: 1, coins: 150 },
  attend: [{ cards: 2 }, { coins: 100 }, { wild: 1 }, { cards: 2 }, { coins: 150 }, { wild: 2 }, { cards: 4 }] as Gift[],
  streak: { from: 3, max: 2 },
  shop: { coins: 100, perDay: 2, scale: { coins: 120, perDay: 2, n: 10 } },
  recycle: 2,
  up: [60, 90, 150, 240],                      // 코인 능력치 포인트 1개 값: 25개마다 비싸진다
  reroll: 300, skillRegion: 1,
  star: [0, 0, 150, 300, 600, 1200], starMax: 5,
};
export interface Gift { cards?: number; wild?: number; coins?: number; list?: string[] }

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
  p.wild += wild; p.coins += g.coins ?? 0; return { cards: list.length, wild, coins: g.coins ?? 0, list };
}
export interface HuntSum { dino: string; kills: number; combo: number; specials: number; time: number; mats: number; drops: number; plan: HuntPlan }
export interface HuntReward { gift: Gift; event: number; mapUp: boolean; themeGift: Gift | null; bossGift: Gift | null; region: number; gold: number }
export function finishHunt(p: SaveData, m: HuntSum, now = new Date(), rnd: Rnd = Math.random): HuntReward {
  const day = now.getDay(), weekend = day === 0 || day === 6 ? META.weekend : 0, pl = m.plan;
  p.games++; const o = p.owned[m.dino]; if (o) o.hunts++;
  const out: HuntReward = { gift: {}, event: weekend, mapUp: false, themeGift: null, bossGift: null, region: 0, gold: 0 };
  if (pl.regionBoss) { if (bossReady(p) && pl.region === topRegion(p)) { p.map.boss++; out.bossGift = give(p, META.boss, rnd); out.gold = META.boss.gold; out.region = Math.min(p.map.boss, REGIONS.length - 1); if (p.map.boss < REGIONS.length) p.region = p.map.boss; } }
  else if (pl.climb && !bossReady(p)) { p.map.lv++; out.mapUp = true; if (p.map.lv % PER_THEME === 0) out.themeGift = give(p, { cards: META.theme }, rnd); }
  out.gift = give(p, { cards: META.win.cards + weekend, coins: Math.round((META.play.coins + m.kills * META.play.perKill + META.win.coins) * REGIONS[pl.region].coin) }, rnd);
  track(p, m); return out;
}

// ───────── 성장: 코인 능력치 포인트 · 스킬 바꾸기 ─────────
export const upCap = (p: SaveData) => REGIONS[topRegion(p)].cap;
export const upCost = (p: SaveData) => META.up[Math.min(META.up.length - 1, Math.floor(p.buys / 25))];
export const canBuyUp = (p: SaveData) => p.buys < upCap(p) && p.coins >= upCost(p);
export function buyUp(p: SaveData) { if (!canBuyUp(p)) return false; p.coins -= upCost(p); p.buys++; p.points++; return true; }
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
  kills: { text: n => `공룡 ${n}마리 사냥하기`, goal: 20, add: m => m.kills }, combo: { text: n => `한 판에서 ${n}콤보 달성하기`, goal: 15, add: m => +(m.combo >= 15) * 15 },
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
  const day = dayKey(now), week = weekKey(now), g: Gift = { cards: 0, wild: 0, coins: 0 }, sum = (x: Gift | null) => { if (x) { g.cards! += x.cards ?? 0; g.wild! += x.wild ?? 0; g.coins! += x.coins ?? 0; } };
  if (day > p.daily.day) {
    for (const m of p.daily.list) sum(claimOf(p, 'daily', m)); sum(claimAll(p));
    const rnd = seeded(day), has = new Set(Object.keys(p.owned).map(i => speciesById(i).diet)), pool = Object.keys(D).filter(i => i !== 'win' && i !== 'play' && (i !== 'herb' && i !== 'carn' || has.has(i))).sort(), ids = ['win', 'play'];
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
function claimOf(p: SaveData, kind: 'daily' | 'weekly', m: Mission): Gift | null { if (!ready(m)) return null; m.got = true; const c = META[kind]; return give(p, { cards: c.cards, coins: c.coins, wild: kind === 'weekly' ? META.weekly.wild : 0 }); }
export function claim(p: SaveData, kind: 'daily' | 'weekly', id: string) { const m = p[kind].list.find(q => q.id === id); return m ? claimOf(p, kind, m) : null; }
export function claimAll(p: SaveData): Gift | null { if (p.daily.all || !p.daily.list.length || p.daily.list.some(m => m.n < m.goal)) return null; p.daily.all = true; return give(p, { wild: META.daily.allWild }); }
export const missionBadge = (p: SaveData) => p.daily.list.filter(ready).length + p.weekly.list.filter(ready).length + (!p.daily.all && p.daily.list.length > 0 && p.daily.list.every(m => m.n >= m.goal) ? 1 : 0);
export const canAttend = (p: SaveData, now = new Date()) => dayKey(now) > p.attend.day;
export const streakBonus = (n: number) => Math.max(0, Math.min(META.streak.max, n - META.streak.from + 1));
export function attend(p: SaveData, now = new Date()): Gift | null {
  if (!canAttend(p, now)) return null; const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1); p.attend.streak = p.attend.day === dayKey(y) ? p.attend.streak + 1 : 1;
  const g = { ...META.attend[p.attend.count % 7] }; p.attend.count++; p.attend.day = dayKey(now); g.cards = (g.cards ?? 0) + streakBonus(p.attend.streak); return give(p, g);
}
const shopDay = (p: SaveData, now: Date) => { const d = dayKey(now); if (p.shop.day !== d) p.shop = { day: d, n: 0, scale: 0 }; };
export const shopLeft = (p: SaveData, now = new Date()) => META.shop.perDay - (p.shop.day === dayKey(now) ? p.shop.n : 0);
export const scaleLeft = (p: SaveData, now = new Date()) => META.shop.scale.perDay - (p.shop.day === dayKey(now) ? p.shop.scale : 0);
export function buyWild(p: SaveData, now = new Date()) { if (dayKey(now) < p.shop.day || shopLeft(p, now) <= 0 || p.coins < META.shop.coins) return false; shopDay(p, now); p.shop.n++; p.coins -= META.shop.coins; p.wild++; return true; }
export function buyScale(p: SaveData, now = new Date()) { const c = META.shop.scale; if (dayKey(now) < p.shop.day || scaleLeft(p, now) <= 0 || p.coins < c.coins) return false; shopDay(p, now); p.shop.scale++; p.coins -= c.coins; p.mats.scale = (p.mats.scale ?? 0) + c.n; return true; }
/** 친구와 함께하기: 고른 지형의 첫 테마를 지금 맵 레벨로 (맵 레벨은 오르지 않는다) */
export function mapPlan(p: SaveData, map: import('../save/SaveManager').MapId): HuntPlan {
  const r = topRegion(p), t = Math.max(0, THEMES.findIndex(x => x.map === map)), pl = planFor(p, r, t);
  return { ...pl, climb: false, lv: Math.max(1, Math.min(p.map.lv + 1, (r + 1) * PER_REGION)) };
}
