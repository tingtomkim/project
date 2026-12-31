import { speciesById } from '../characters/DinosaurData';
import { META } from './MetaConfig';
import type { Mission, Profile } from './Profile';
import { give, type Gift } from './RewardSystem';

/** 한 판의 결과 요약 (경기 → 성장 시스템) */
export interface MatchSum { mode: 'kids' | 'basic' | 'special' | 'boss'; dino: string; win: boolean; rank: number; level: number; food: number; kills: number; time: number; skills: number; items: number; stage: number; region?: number }
type Kind = { text: (n: number) => string; goal: number; add: (m: MatchSum) => number };
const D: Record<string, Kind> = {
  win: { text: () => '경기에서 1번 우승하기', goal: 1, add: m => +m.win }, play: { text: n => `경기 ${n}판 하기`, goal: 3, add: () => 1 },
  food: { text: n => `먹이 ${n}개 먹기`, goal: 20, add: m => m.food }, live: { text: () => '한 판에서 3분 살아남기', goal: 1, add: m => +(m.time >= 180 || (m.win && m.time >= 60)) },
  skill: { text: n => `스킬 ${n}번 쓰기 (LV.30부터)`, goal: 3, add: m => m.skills }, grow: { text: () => '성체 공룡(LV.30)까지 자라기', goal: 1, add: m => +(m.stage >= 3) },
  herb: { text: () => '초식 공룡으로 1판 하기', goal: 1, add: m => +(speciesById(m.dino).diet === 'herb') }, carn: { text: () => '육식 공룡으로 1판 하기', goal: 1, add: m => +(speciesById(m.dino).diet === 'carn') },
  item: { text: n => `아이템전에서 아이템 ${n}개 쓰기`, goal: 3, add: m => m.items }, theme: { text: () => '지금 열린 테마 맵에서 1판 하기', goal: 1, add: m => +(m.mode !== 'boss') },
};
const W: Record<string, Kind> = {
  wins: { text: n => `이번 주 ${n}번 우승하기`, goal: 10, add: m => +m.win }, games: { text: n => `이번 주 ${n}판 하기`, goal: 20, add: () => 1 }, skills: { text: n => `이번 주 스킬 ${n}번 쓰기`, goal: 50, add: m => m.skills },
  dinos: { text: n => `서로 다른 공룡 ${n}종으로 하기`, goal: 5, add: () => 0 }, boss: { text: () => '보스전에서 이기기', goal: 1, add: m => +(m.mode === 'boss' && m.win) }, foods: { text: n => `이번 주 먹이 ${n}개 먹기`, goal: 300, add: m => m.food },
};
export const missionText = (m: Mission) => (D[m.id] ?? W[m.id])?.text(m.goal) ?? m.id;

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** 그 주 월요일 날짜 */
export const weekKey = (d = new Date()) => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); return dayKey(m); };
const seeded = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => (h = (h * 1664525 + 1013904223) >>> 0) / 2 ** 32; };
const mk = (T: Record<string, Kind>, id: string, goal = T[id].goal): Mission => ({ id, goal, n: 0, got: false });

/** 날짜가 바뀌면 미션을 새로 만든다. 기기 시계를 뒤로 돌려도 다시 받을 수 없다. 못 받은 보상은 자동으로 넣어 준다 */
export function refresh(p: Profile, now = new Date()): Gift {
  const day = dayKey(now), week = weekKey(now), g: Gift = { cards: 0, wild: 0, gold: 0 }, sum = (x: Gift | null) => { if (x) { g.cards! += x.cards ?? 0; g.wild! += x.wild ?? 0; g.gold! += x.gold ?? 0; } };
  if (day > p.daily.day) {
    for (const m of p.daily.list) sum(claimOf(p, 'daily', m)); sum(claimAll(p));
    const rnd = seeded(day), has = new Set(Object.keys(p.owned).map(i => speciesById(i).diet)), pool = Object.keys(D).filter(i => i !== 'win' && i !== 'play' && (i !== 'herb' && i !== 'carn' || has.has(i))).sort((a, b) => a < b ? -1 : 1), ids = ['win', 'play'];
    while (ids.length < META.daily.count && pool.length) ids.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    p.daily = { day, list: ids.map(i => mk(D, i)), all: false };
  }
  if (week > p.weekly.week) {
    for (const m of p.weekly.list) sum(claimOf(p, 'weekly', m));
    const t = p.maps.main, near = t.lv >= (t.boss + 1) * 100 - 12; // 보스를 만날 수 있는 주에만 보스 미션
    p.weekly = { week, dinos: [], list: [mk(W, 'wins'), mk(W, 'games'), mk(W, 'skills'), mk(W, 'dinos', Math.min(5, Object.keys(p.owned).length + 1)), mk(W, near ? 'boss' : 'foods')] };
  }
  return g;
}
/** 경기 결과를 미션에 반영 */
export function track(p: Profile, m: MatchSum) {
  for (const q of p.daily.list) q.n = Math.min(q.goal, q.n + (D[q.id]?.add(m) ?? 0));
  if (!p.weekly.dinos.includes(m.dino)) p.weekly.dinos.push(m.dino);
  for (const q of p.weekly.list) q.n = Math.min(q.goal, q.id === 'dinos' ? p.weekly.dinos.length : q.n + (W[q.id]?.add(m) ?? 0));
}
export const ready = (m: Mission) => !m.got && m.n >= m.goal;
function claimOf(p: Profile, kind: 'daily' | 'weekly', m: Mission): Gift | null { if (!ready(m)) return null; m.got = true; const c = META[kind], g: Gift = { cards: c.cards, gold: c.gold, wild: kind === 'weekly' ? META.weekly.wild : 0 }; return give(p, g); }
export function claim(p: Profile, kind: 'daily' | 'weekly', id: string) { const m = p[kind].list.find(q => q.id === id); return m ? claimOf(p, kind, m) : null; }
/** 일일 미션을 모두 끝낸 보너스: 원하는 공룡에 쓸 수 있는 만능 카드 */
export function claimAll(p: Profile): Gift | null { if (p.daily.all || !p.daily.list.length || p.daily.list.some(m => m.n < m.goal)) return null; p.daily.all = true; return give(p, { wild: META.daily.allWild }); }

export const canAttend = (p: Profile, now = new Date()) => dayKey(now) > p.attend.day;
/** 출석: 7일마다 되풀이, 사흘 연속부터 카드가 더 붙는다 */
export function attend(p: Profile, now = new Date()): Gift | null {
  if (!canAttend(p, now)) return null; const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1); p.attend.streak = p.attend.day === dayKey(y) ? p.attend.streak + 1 : 1;
  const g = { ...META.attend[p.attend.count % 7] }; p.attend.count++; p.attend.day = dayKey(now); g.cards = (g.cards ?? 0) + streakBonus(p.attend.streak); return give(p, g);
}
export const streakBonus = (n: number) => Math.max(0, Math.min(META.streak.max, n - META.streak.from + 1));
export const shopLeft = (p: Profile, now = new Date()) => META.shop.perDay - (p.shop.day === dayKey(now) ? p.shop.n : 0);
export function buyWild(p: Profile, now = new Date()) { if (shopLeft(p, now) <= 0 || p.gold < META.shop.gold) return false; const d = dayKey(now); if (d < p.shop.day) return false; if (p.shop.day !== d) p.shop = { day: d, n: 0 }; p.shop.n++; p.gold -= META.shop.gold; p.wild++; return true; }
export const missionBadge = (p: Profile, k: 'daily' | 'weekly') => p[k].list.filter(ready).length + (k === 'daily' && !p.daily.all && p.daily.list.length > 0 && p.daily.list.every(m => m.n >= m.goal) ? 1 : 0);
