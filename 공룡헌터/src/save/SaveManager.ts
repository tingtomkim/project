import { SPECIES, type Diet } from '../characters/DinosaurData';
import type { MatId } from '../items/Item';
import { GRADES, START_WEAPON, WEAPONS, type OwnedWeapon } from '../weapons/WeaponData';
import { GEAR, type OwnedGear, type Slot } from '../gear/GearData';

export type StatId = 'hp' | 'atk' | 'def' | 'spd' | 'crit';
export type MapId = 'grass' | 'desert' | 'volcano' | 'city';
export interface SaveData {
  level: number; xp: number; points: number; stats: Record<StatId, number>;
  weapons: Record<string, OwnedWeapon>; equip: Record<Diet, string>; mats: Partial<Record<MatId, number>>;
  gear: Record<string, OwnedGear>; wear: Record<Slot, string>; name: string;
  hunted: Record<string, number>; bosses: Record<string, number>; clears: Record<MapId, number>; best: number; dino: string;
  set: { bgm: number; sfx: number; shake: boolean; quality: 'high' | 'low' };
}
const KEY = 'dino-hunter-world-v1';
const coarse = matchMedia('(pointer:coarse)').matches;
const fresh = (): SaveData => ({
  level: 1, xp: 0, points: 0, stats: { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 },
  weapons: { meat: { grade: 0, lv: 0, dup: 0 }, grass: { grade: 0, lv: 0, dup: 0 } }, equip: { ...START_WEAPON }, mats: {}, gear: {}, wear: { helmet: '', armor: '' }, name: '',
  hunted: {}, bosses: {}, clears: { grass: 0, desert: 0, volcano: 0, city: 0 }, best: 0, dino: 'trex',
  set: { bgm: 0.5, sfx: 0.8, shake: true, quality: coarse ? 'low' : 'high' },
});
function load(): SaveData {
  const f = fresh();
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!r || typeof r !== 'object') return f;
    const s: SaveData = { ...f, ...r, stats: { ...f.stats, ...r.stats }, equip: { ...f.equip, ...r.equip }, clears: { ...f.clears, ...r.clears }, set: { ...f.set, ...r.set }, weapons: { ...f.weapons, ...r.weapons }, gear: { ...r.gear }, wear: { ...f.wear, ...r.wear } };
    // 손상되거나 옛 버전의 값 정리
    if (!(s.level >= 1)) s.level = 1;
    for (const k of Object.keys(s.weapons)) if (!WEAPONS.some(w => w.id === k) || !GRADES[s.weapons[k]?.grade]) delete s.weapons[k];
    for (const d of ['carn', 'herb'] as const) if (!s.weapons[s.equip[d]]) { s.equip[d] = START_WEAPON[d]; s.weapons[s.equip[d]] ??= { grade: 0, lv: 0, dup: 0 }; }
    if (!SPECIES.some(x => x.id === s.dino)) s.dino = f.dino;
    for (const k of Object.keys(s.gear)) if (!GEAR.some(g => g.id === k) || !GRADES[s.gear[k]?.grade]) delete s.gear[k];
    for (const k of ['helmet', 'armor'] as const) if (s.wear[k] && !s.gear[s.wear[k]]) s.wear[k] = '';
    s.name = String(s.name ?? '').slice(0, 10);
    return s;
  } catch { return f; }
}
export const save: SaveData = load();
let timer = 0;
export function persist(now = false) {
  clearTimeout(timer); timer = 0;
  const w = () => { timer = 0; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장 불가 환경에서는 메모리로만 진행 */ } };
  if (now) w(); else timer = window.setTimeout(w, 400);
}
addEventListener('pagehide', () => { if (timer) persist(true); });
export function resetSave() { Object.assign(save, fresh(), { set: save.set }); persist(true); }
