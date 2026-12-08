import { SPECIES } from '../characters/DinosaurData';
import { DIFF, type Difficulty, type MapId } from '../game/GameConfig';

export interface SaveData {
  dino: string; map: MapId; games: number; wins: number; bestLv: number; bestRank: number; won: string[];
  set: { bgm: number; sfx: number; shake: boolean; quality: 'high' | 'low'; diff: Difficulty };
}
const KEY = 'dino-survival-arena-v1', coarse = matchMedia('(pointer:coarse)').matches;
const fresh = (): SaveData => ({ dino: 'trex', map: 'basic', games: 0, wins: 0, bestLv: 1, bestRank: 20, won: [], set: { bgm: 0.5, sfx: 0.8, shake: true, quality: coarse ? 'low' : 'high', diff: 'normal' } });
function load(): SaveData {
  const f = fresh();
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!r || typeof r !== 'object') return f;
    const s: SaveData = { ...f, ...r, set: { ...f.set, ...r.set } };
    if (!SPECIES.some(x => x.id === s.dino)) s.dino = f.dino;
    if (s.map !== 'basic' && s.map !== 'special') s.map = f.map;
    if (!DIFF[s.set.diff]) s.set.diff = f.set.diff;
    if (!Array.isArray(s.won)) s.won = [];
    return s;
  } catch { return f; }
}
export const save = load();
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장이 막힌 브라우저에서는 메모리로만 */ } }
