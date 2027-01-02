import { setGfx } from '../core/geo';
import { WORLD1 } from '../config/edition';
import { SPECIES } from '../characters/DinosaurData';
import type { MatId } from '../items/Item';
import { GRADES, START_WEAPON, WEAPONS, type OwnedWeapon } from '../weapons/WeaponData';
import { AFFIX, rollAffix } from '../items/Affix';
import { GEAR, type OwnedGear, type Slot } from '../gear/GearData';
import { PETS, type OwnedPet } from '../pets/PetData';

export type StatId = 'hp' | 'atk' | 'def' | 'spd' | 'crit' | 'aspd';
export type MapId = 'grass' | 'desert' | 'volcano' | 'city' | 'ice';
/** lv·xp: 공룡 레벨 (스킬 해금). sk2·sk3: 특수 공격·궁극기 슬롯에 낀 스킬 id */
export interface Owned { star: number; skill?: string; hunts: number; lv?: number; xp?: number; sk2?: string; sk3?: string; /** 공룡마다 골드로 올린 능력치 · 산 횟수 */ st?: Partial<Record<StatId, number>>; buys?: number }
export interface OwnedSkill { lv: number; evo?: boolean }
export interface Mission { id: string; goal: number; n: number; got: boolean }
export interface SaveData {
  level: number; xp: number; points: number; stats: Record<StatId, number>;
  weapons: Record<string, OwnedWeapon>; weapon: string; mats: Partial<Record<MatId, number>>;
  gear: Record<string, OwnedGear>; wear: Record<Slot, string>; name: string;
  hunted: Record<string, number>; bosses: Record<string, number>; clears: Record<MapId, number>; best: number; dino: string;
  set: { bgm: number; sfx: number; shake: boolean; quality: Quality; ult?: boolean; vib?: boolean; /** 스킬 버튼 두 칸 자리 바꾸기 (true: 아래 칸 = 스플래시, 위 칸 = 특수) */ skSwap?: boolean };
  // ── 공룡헌터월드2: 카드 머지 · 맵 레벨 · 미션 · 출석 · 상점 ──
  coins: number; wild: number; cards: Record<string, number[]>; owned: Record<string, Owned>;
  map: { lv: number; boss: number }; region: number; games: number; buys: number; /** 능력치가 공룡마다로 바뀐 뒤의 저장 (옛 헌터 능력치는 골드로 돌려줌) */ statV2?: boolean;
  daily: { day: string; list: Mission[]; all: boolean }; weekly: { week: string; list: Mission[]; dinos: string[] };
  attend: { day: string; count: number; streak: number }; shop: { day: string; n: number; scale: number };
  // ── 보석(카드 뽑기) · 펫 ──
  gems: number; pets: Record<string, OwnedPet>; petOn: string[]; petBuy: number;
  // ── 스킬 레벨 · 진화 ──
  skills: Record<string, OwnedSkill>;
}
export type Quality = 'low' | 'mid' | 'high' | 'ultra';
export const QUALITIES: Quality[] = ['low', 'mid', 'high', 'ultra'];
export const QUALITY_NAME = ['낮음', '보통', '높음', '매우 높음'];
/** 그래픽 품질 0~3 */
export const qLv = () => Math.max(0, QUALITIES.indexOf(save.set.quality));
const KEY = WORLD1 ? 'dino-hunter-world1-v2' : 'dino-hunter-world2-v1';
/** 월드 1: 모든 공룡 (Lv.30 · 스킬 모두 열림) · 모든 지역·테마 */
function world1(s: SaveData) {
  if (!WORLD1) return s;
  for (const x of SPECIES) { s.owned[x.id] ??= { star: 0, hunts: 0 }; s.owned[x.id].lv = 30; }
  s.map = { lv: Math.max(s.map.lv, 250), boss: Math.max(s.map.boss, 5) }; // 지역 5곳 모두 정복한 상태
  return s;
}
/** 처음 받는 공룡: 50종 중 무작위 1마리 */
export const randomStart = () => SPECIES[Math.floor(Math.random() * SPECIES.length)].id;
const coarse = matchMedia('(pointer:coarse)').matches;
const fresh = (start = randomStart()): SaveData => world1({
  level: 1, xp: 0, points: 0, stats: { hp: 0, atk: 0, def: 0, spd: 0, crit: 0, aspd: 0 }, statV2: true,
  weapons: { [START_WEAPON]: { grade: 0, lv: 0, dup: 0 } }, weapon: START_WEAPON, mats: {}, gear: {}, wear: { helmet: '', armor: '' }, name: '',
  hunted: {}, bosses: {}, clears: { grass: 0, desert: 0, volcano: 0, city: 0, ice: 0 }, best: 0, dino: start,
  set: { bgm: 0.5, sfx: 0.8, shake: true, quality: coarse ? 'mid' : 'high' },
  coins: 0, wild: 0, cards: {}, owned: { [start]: { star: 0, hunts: 0 } }, map: { lv: 0, boss: 0 }, region: 0, games: 0, buys: 0,
  daily: { day: '', list: [], all: false }, weekly: { week: '', list: [], dinos: [] }, attend: { day: '', count: 0, streak: 0 }, shop: { day: '', n: 0, scale: 0 },
  gems: 0, pets: {}, petOn: [], petBuy: 0, skills: {},
});
function load(): SaveData {
  const f = fresh();
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!r || typeof r !== 'object') return f;
    const s: SaveData = { ...f, ...r, stats: { ...f.stats, ...r.stats }, clears: { ...f.clears, ...r.clears }, set: { ...f.set, ...r.set }, weapons: { ...f.weapons, ...r.weapons }, gear: { ...r.gear }, wear: { ...f.wear, ...r.wear }, owned: r.owned && typeof r.owned === 'object' && Object.keys(r.owned).length ? { ...r.owned } : f.owned, cards: { ...r.cards }, map: { ...f.map, ...r.map }, daily: { ...f.daily, ...r.daily }, weekly: { ...f.weekly, ...r.weekly }, attend: { ...f.attend, ...r.attend }, shop: { ...f.shop, ...r.shop } };
    // 손상되거나 옛 버전의 값 정리
    if (!(s.level >= 1)) s.level = 1;
    // 헌터 레벨·헌터 능력치 폐지: 코인으로 산 헌터 능력치는 골드로 돌려준다 (공룡마다 다시 올림)
    if (!s.statV2) { const b = Math.max(0, Math.floor(+s.buys || 0)); s.coins = Math.max(0, Math.floor(+s.coins || 0)) + 30 * b + Math.round(1.5 * b * (b - 1)); s.buys = 0; s.points = 0; s.stats = { ...f.stats }; s.statV2 = true; }
    for (const k of Object.keys(s.weapons)) if (!WEAPONS.some(w => w.id === k) || !GRADES[s.weapons[k]?.grade]) delete s.weapons[k];
    if (!s.weapons[s.weapon]) { s.weapon = START_WEAPON; s.weapons[START_WEAPON] ??= { grade: 0, lv: 0, dup: 0 }; }
    for (const k of Object.keys(s.owned)) if (!SPECIES.some(x => x.id === k)) delete s.owned[k];
    for (const k of Object.keys(s.cards)) { const c = s.cards[k]; if (!SPECIES.some(x => x.id === k) || !Array.isArray(c)) delete s.cards[k]; else s.cards[k] = [0, 1, 2, 3, 4, 5].map(i => Math.max(0, Math.floor(+c[i] || 0))); }
    for (const n of ['coins', 'wild', 'games', 'buys', 'gems', 'petBuy'] as const) s[n] = Math.max(0, Math.floor(+s[n] || 0));
    if (!s.owned[s.dino]) s.dino = Object.keys(s.owned)[0] ?? f.dino;
    for (const k of Object.keys(s.gear)) if (!GEAR.some(g => g.id === k) || !GRADES[s.gear[k]?.grade]) delete s.gear[k];
    // 속성 옵션이 생기기 전의 무기·방어구: 한 번만 굴려 준다 (null = 안 붙음)
    for (const o of [...Object.values(s.weapons), ...Object.values(s.gear)]) if (o.fx === undefined) o.fx = rollAffix(o.grade); else if (o.fx && !AFFIX[o.fx.k]) o.fx = null;
    for (const k of ['helmet', 'armor'] as const) if (s.wear[k] && !s.gear[s.wear[k]]) s.wear[k] = '';
    s.pets = { ...r.pets }; for (const k of Object.keys(s.pets)) if (!PETS.some(x => x.id === k) || !GRADES[s.pets[k]?.grade]) delete s.pets[k];
    s.petOn = Array.isArray(r.petOn) ? [...new Set(r.petOn as string[])].filter(k => s.pets[k]).slice(0, 3) : []; s.petBuy = Math.min(2, s.petBuy);
    s.skills = r.skills && typeof r.skills === 'object' ? { ...r.skills } : {};
    if (!QUALITIES.includes(s.set.quality)) s.set.quality = 'high';
    s.name = String(s.name ?? '').slice(0, 10);
    return world1(s);
  } catch { return f; }
}
export const save: SaveData = load();
setGfx(qLv());
let timer = 0;
export function persist(now = false) {
  clearTimeout(timer); timer = 0;
  const w = () => { timer = 0; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장 불가 환경에서는 메모리로만 진행 */ } };
  if (now) w(); else timer = window.setTimeout(w, 400);
}
addEventListener('pagehide', () => { if (timer) persist(true); });
export function resetSave() { Object.assign(save, fresh(), { set: save.set }); persist(true); }
