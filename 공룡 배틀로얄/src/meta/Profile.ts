import { SPECIES } from '../characters/DinosaurData';
import { topRegion } from './MapProgress';
import { NO_UP, type Up } from '../game/Regions';
import { DIFF, MODES, type Difficulty, type MapId } from '../game/GameConfig';

export interface Owned { star: number; games: number; wins: number; best: number; xp: number; skill?: string } // skill: 바꾼 스킬 (없으면 원래 스킬)
export interface Track { lv: number; boss: number } // 이긴 횟수 = 맵 레벨, 클리어한 보스 수
export interface Mission { id: string; goal: number; n: number; got: boolean }
export interface Profile {
  v: 2; starter: string; dino: string; map: MapId; owned: Record<string, Owned>; cards: Record<string, number[]>; order: string[]; wild: number; gold: number; region: number; up: Up;
  maps: { main: Track; kids: Track }; games: number; wins: number; bestLv: number; bestRank: number;
  daily: { day: string; list: Mission[]; all: boolean }; weekly: { week: string; list: Mission[]; dinos: string[] }; attend: { day: string; count: number; streak: number }; shop: { day: string; n: number };
  titles: string[]; title: string; tints: string[]; tint: string; tutorial: boolean;
  set: { bgm: number; sfx: number; shake: boolean; full: boolean; quality: 'high' | 'low'; diff: Difficulty };
}
type Rnd = () => number;
export const shuffled = <T>(a: T[], rnd: Rnd = Math.random) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
export const newOwned = (): Owned => ({ star: 1, games: 0, wins: 0, best: 1, xp: 0 });

/** 새 계정: 50종 가운데 무작위 1마리만 지급하고, 나머지 49종의 탐사 순서를 섞어 둔다 */
export function newProfile(rnd: Rnd = Math.random, starter = SPECIES[Math.floor(rnd() * SPECIES.length)].id, low = false): Profile {
  return {
    v: 2, starter, dino: starter, map: 'basic', owned: { [starter]: newOwned() }, cards: {}, order: shuffled(SPECIES.map(s => s.id).filter(i => i !== starter), rnd), wild: 0, gold: 0, region: 0, up: { ...NO_UP },
    maps: { main: { lv: 0, boss: 0 }, kids: { lv: 0, boss: 0 } }, games: 0, wins: 0, bestLv: 1, bestRank: 20,
    daily: { day: '', list: [], all: false }, weekly: { week: '', list: [], dinos: [] }, attend: { day: '', count: 0, streak: 0 }, shop: { day: '', n: 0 },
    titles: ['새내기 탐험가'], title: '새내기 탐험가', tints: ['none'], tint: 'none', tutorial: false,
    set: { bgm: 0.5, sfx: 0.8, shake: true, full: true, quality: low ? 'low' : 'high', diff: 'normal' },
  };
}
const num = (v: unknown, d: number, lo = 0, hi = 1e9) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d, int = (v: unknown, d: number, lo = 0, hi = 1e9) => Math.floor(num(v, d, lo, hi));
const obj = (v: unknown): Record<string, any> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, any> : {}, strs = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const IDS = new Set(SPECIES.map(s => s.id));

/** 저장된 값을 항목별로 검사해 되살린다. 일부가 깨져도 나머지 진행은 지킨다 */
export function repair(raw: unknown, low = false, rnd: Rnd = Math.random): Profile | null {
  const r = obj(raw); if (r.v !== 2) return null; const own = obj(r.owned), ids = Object.keys(own).filter(i => IDS.has(i)), first = IDS.has(r.starter) ? r.starter : ids[0], f = newProfile(rnd, first, low), S = obj(r.set), M = obj(r.maps);
  for (const i of ids) { const o = obj(own[i]); f.owned[i] = { star: int(o.star, 1, 1, 5), games: int(o.games, 0), wins: int(o.wins, 0), best: int(o.best, 1, 1), xp: int(o.xp, 0) }; if (IDS.has(o.skill) && o.skill !== i) f.owned[i].skill = o.skill; }
  for (const [i, c] of Object.entries(obj(r.cards))) if (IDS.has(i) && Array.isArray(c)) f.cards[i] = Array.from({ length: 6 }, (_, k) => int(c[k], 0, 0, 9999));
  for (const [i, c] of Object.entries(f.cards)) if (!f.owned[i] && c[4] + c[5] > 0) { f.owned[i] = newOwned(); if (c[4]) c[4]--; else { c[5]--; c[4]++; } } // 머지 5번 → 4번으로 줄어 이미 해금 단계인 카드
  const seen = new Set([f.starter]); f.order = [...strs(r.order), ...f.order].filter(i => IDS.has(i) && !seen.has(i) && !!seen.add(i));
  f.dino = f.owned[r.dino] ? r.dino : f.starter; f.map = MODES.includes(r.map) ? r.map : 'basic'; f.wild = int(r.wild, 0); f.gold = int(r.gold, 0);
  for (const k of ['main', 'kids'] as const) { const t = obj(M[k]); f.maps[k] = { lv: int(t.lv, 0), boss: int(t.boss, 0) }; const max = (f.maps[k].boss + 1) * 100; f.maps[k].lv = Math.min(max, f.maps[k].lv); }
  const top = topRegion(f.maps.main), U = obj(r.up); f.region = int(r.region, top, 0, top); f.up = { sta: int(U.sta, 0, 0, 400), cd: int(U.cd, 0, 0, 400), spd: int(U.spd, 0, 0, 400) };
  f.games = int(r.games, 0); f.wins = int(r.wins, 0); f.bestLv = int(r.bestLv, 1, 1); f.bestRank = int(r.bestRank, 20, 1, 20);
  const list = (v: unknown): Mission[] => (Array.isArray(v) ? v : []).map(obj).filter(m => typeof m.id === 'string').map(m => ({ id: m.id, goal: int(m.goal, 1, 1), n: int(m.n, 0), got: m.got === true })), D = obj(r.daily), W = obj(r.weekly), A = obj(r.attend), H = obj(r.shop), str = (v: unknown) => typeof v === 'string' ? v : '';
  f.daily = { day: str(D.day), list: list(D.list), all: D.all === true }; f.weekly = { week: str(W.week), list: list(W.list), dinos: strs(W.dinos) }; f.attend = { day: str(A.day), count: int(A.count, 0), streak: int(A.streak, 0) }; f.shop = { day: str(H.day), n: int(H.n, 0) };
  f.titles = [...new Set([...f.titles, ...strs(r.titles)])]; f.title = f.titles.includes(r.title) ? r.title : f.titles[0]; f.tints = [...new Set(['none', ...strs(r.tints)])]; f.tint = f.tints.includes(r.tint) ? r.tint : 'none'; f.tutorial = r.tutorial === true;
  f.set = { bgm: num(S.bgm, 0.5, 0, 1), sfx: num(S.sfx, 0.8, 0, 1), shake: S.shake !== false, full: S.full !== false, quality: S.quality === 'low' || S.quality === 'high' ? S.quality : f.set.quality, diff: S.diff in DIFF ? S.diff : 'normal' };
  return f;
}
/** 예전 저장(v1: 모든 공룡 개방)에서 옮기기: 쓰던 공룡과 우승한 공룡, 우승 횟수, 설정을 이어받는다 */
export function migrate(old: unknown, low = false, rnd: Rnd = Math.random): Profile | null {
  const r = obj(old); if (!Object.keys(r).length) return null; const p = newProfile(rnd, IDS.has(r.dino) ? r.dino : undefined, low);
  for (const i of strs(r.won)) if (IDS.has(i) && !p.owned[i]) p.owned[i] = newOwned();
  p.games = int(r.games, 0); p.wins = int(r.wins, 0); p.bestLv = int(r.bestLv, 1, 1); p.bestRank = int(r.bestRank, 20, 1, 20); p.maps.main.lv = Math.min(100, p.wins); p.region = topRegion(p.maps.main); if (MODES.includes(r.map)) p.map = r.map;
  p.set = repair({ v: 2, set: r.set }, low, rnd)!.set; p.titles.push('원조 생존자'); p.title = '원조 생존자'; return p;
}
/** 저장 문자열: 앞에 검사값을 붙여 손상을 알아낸다 */
const sum = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export const encode = (p: Profile) => { const s = JSON.stringify(p); return sum(s) + '|' + s; };
/** strict: 검사값까지 맞아야 한다 */
export function decode(t: string | null, strict: boolean, low = false): Profile | null {
  if (!t) return null; const i = t.indexOf('|'), s = t.slice(i + 1); if (strict && (i < 1 || sum(s) !== t.slice(0, i))) return null;
  try { return repair(JSON.parse(s), low); } catch { return null; }
}
