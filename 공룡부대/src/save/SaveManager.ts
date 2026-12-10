import type { SpeciesId } from '../characters/SpeciesData';
import type { Quality } from '../config/GameConfig';

export const SAVE_VERSION = 2;
const KEY = 'dino-squad-save';

export type UpgradeId = 'hp' | 'bite' | 'squad';

export interface Settings { sound: boolean; quality: Quality; showFps: boolean }

export interface SaveData {
  version: number;
  gold: number;
  gems: number;
  rescued: Partial<Record<SpeciesId, number>>;
  best: { distance: number; score: number; clears: number; runs: number };
  upgrades: Record<UpgradeId, number>;
  settings: Settings;
}

export function defaultSave(): SaveData {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return {
    version: SAVE_VERSION,
    gold: 0,
    gems: 0,
    rescued: {},
    best: { distance: 0, score: 0, clears: 0, runs: 0 },
    upgrades: { hp: 0, bite: 0, squad: 0 },
    settings: { sound: true, quality: coarse ? 'low' : 'high', showFps: false },
  };
}

const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/**
 * 버전별 마이그레이션. 저장 형식을 바꾸면 SAVE_VERSION 을 올리고 여기에 변환을 추가한다.
 * v1: best 가 숫자 하나(bestDistance)였음 → v2: best 객체
 */
export function migrate(raw: unknown): SaveData {
  const d = defaultSave();
  const r = obj(raw);
  const version = num(r.version, 0);
  if (version > SAVE_VERSION) console.warn('[save] 더 새로운 버전의 저장 데이터입니다. 아는 항목만 읽습니다.');
  d.gold = Math.floor(num(r.gold));
  d.gems = Math.floor(num(r.gems));
  for (const [k, v] of Object.entries(obj(r.rescued))) d.rescued[k as SpeciesId] = Math.floor(num(v));
  if (version < 2) d.best.distance = num(r.bestDistance);
  else {
    const b = obj(r.best);
    d.best = { distance: num(b.distance), score: num(b.score), clears: num(b.clears), runs: num(b.runs) };
  }
  const u = obj(r.upgrades);
  d.upgrades = { hp: Math.min(5, num(u.hp)), bite: Math.min(5, num(u.bite)), squad: Math.min(5, num(u.squad)) };
  const s = obj(r.settings);
  if (typeof s.sound === 'boolean') d.settings.sound = s.sound;
  if (s.quality === 'high' || s.quality === 'low') d.settings.quality = s.quality;
  if (typeof s.showFps === 'boolean') d.settings.showFps = s.showFps;
  return d;
}

/** LocalStorage 저장. 시크릿 모드 등에서 저장이 막혀도 메모리로 계속 동작한다. */
export class SaveManager {
  data: SaveData;

  constructor() { this.data = this.load(); }

  load(): SaveData {
    try {
      const text = localStorage.getItem(KEY);
      return text ? migrate(JSON.parse(text)) : defaultSave();
    } catch (e) {
      console.warn('[save] 불러오기 실패, 새로 시작합니다.', e);
      return defaultSave();
    }
  }

  save(): void {
    this.data.version = SAVE_VERSION;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 저장 불가 환경 */ }
  }

  reset(): void {
    const keep = this.data.settings;
    this.data = defaultSave();
    this.data.settings = keep;
    this.save();
  }

  upgradeCost(id: UpgradeId): number {
    const lv = this.data.upgrades[id];
    return Math.round(80 * Math.pow(lv + 1, 1.6));
  }

  buyUpgrade(id: UpgradeId): boolean {
    const cost = this.upgradeCost(id);
    if (this.data.upgrades[id] >= 5 || this.data.gold < cost) return false;
    this.data.gold -= cost;
    this.data.upgrades[id]++;
    this.save();
    return true;
  }
}
