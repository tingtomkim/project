import { DIFF, type Diff } from '../data/config';

/** 브라우저(localStorage)에 기록·설정·진행 중인 게임을 저장한다 */
export interface SaveData {
  coins: number; played: number; solved: number; streak: number; best: number; stars: number;
  caught: Record<string, number>; seen: string[]; recent: string[];
  owned: { reroll: boolean; hint: boolean; hats: string[] }; hat: string; detective: string; theme: string; tutorial: boolean;
  set: { bgm: number; sfx: number; shake: boolean; quality: 'high' | 'low'; diff: Diff; auto: boolean; players: number };
  game: unknown | null;
}
const KEY = 'dino-detective-v1', coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
const fresh = (): SaveData => ({
  coins: 0, played: 0, solved: 0, streak: 0, best: 0, stars: 0, caught: {}, seen: [], recent: [],
  owned: { reroll: false, hint: false, hats: ['brown'] }, hat: 'brown', detective: 'pachy', theme: 'day', tutorial: false,
  set: { bgm: 0.5, sfx: 0.8, shake: true, quality: coarse ? 'low' : 'high', diff: 'easy', auto: true, players: 1 }, game: null,
});
function load(): SaveData {
  const f = fresh();
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!r || typeof r !== 'object') return f;
    const s: SaveData = { ...f, ...r, set: { ...f.set, ...r.set }, owned: { ...f.owned, ...r.owned } };
    if (!DIFF[s.set.diff]) s.set.diff = 'easy';
    return s;
  } catch { return f; }
}
export const save = typeof localStorage !== 'undefined' ? load() : fresh();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장이 막힌 브라우저에서는 메모리로만 */ } }
