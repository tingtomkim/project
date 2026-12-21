// 저장. 지금은 LocalStorage만 쓰고, 나중에 Firebase를 붙일 때는 storage 객체만 바꾸면 됩니다.
import { CONFIG } from '../data/config.js';
import { SPECIES } from '../data/species.js';

export const localStorageAdapter = {
  load() { try { return JSON.parse(localStorage.getItem(CONFIG.saveKey)); } catch { return null; } },
  save(d) { try { localStorage.setItem(CONFIG.saveKey, JSON.stringify(d)); } catch { /* 저장이 막힌 브라우저: 이번 판만 유지 */ } },
};
const fresh = () => ({ v: 1, settings: { music: .6, sfx: .8, shake: true, tags: true }, species: 'ichthyosaurus', run: null, best: { level: 1, eaten: 0, time: 0 }, dex: { stages: {}, fauna: {} }, seenIntro: false });
const num = (v, d, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

// 망가진 저장 데이터가 있어도 게임이 켜지도록 값마다 검사
export function sanitize(raw) {
  const d = fresh(); if (!raw || typeof raw !== 'object') return d; const ok = id => SPECIES.some(s => s.id === id);
  const s = raw.settings || {}; d.settings = { music: num(s.music, .6, 0, 1), sfx: num(s.sfx, .8, 0, 1), shake: s.shake !== false, tags: s.tags !== false };
  if (ok(raw.species)) d.species = raw.species; d.seenIntro = !!raw.seenIntro;
  const b = raw.best || {}; d.best = { level: num(b.level, 1, 1, CONFIG.maxLevel), eaten: num(b.eaten, 0, 0, 1e9), time: num(b.time, 0, 0, 1e9) };
  for (const [k, v] of Object.entries(raw.dex?.stages || {})) if (ok(k)) d.dex.stages[k] = num(v, 0, 0, 9);
  for (const [k, v] of Object.entries(raw.dex?.fauna || {})) d.dex.fauna[k] = num(v, 0, 0, 1e9);
  const r = raw.run; if (r && ok(r.species)) d.run = { species: r.species, level: Math.floor(num(r.level, 1, 1, CONFIG.maxLevel)), food: num(r.food, 0, 0, 1e6), eaten: num(r.eaten, 0, 0, 1e9), time: num(r.time, 0, 0, 1e9), hp: num(r.hp, 100, 1, 1e5), o2: num(r.o2, 100, 0, 1e5), revives: num(r.revives, 0, 0, 99), over: !!r.over };
  return d;
}
export class Save {
  constructor(storage = localStorageAdapter) { this.storage = storage; this.data = sanitize(storage.load()); }
  write() { this.storage.save(this.data); }
  sawStage(species, stage) { const s = this.data.dex.stages; s[species] = Math.max(s[species] ?? 0, stage); }
  ate(id) { this.data.dex.fauna[id] = (this.data.dex.fauna[id] || 0) + 1; }
  record(run) { const b = this.data.best; b.level = Math.max(b.level, run.level); b.eaten = Math.max(b.eaten, run.eaten); b.time = Math.max(b.time, run.time); }
  reset() { const s = this.data.settings; this.data = fresh(); this.data.settings = s; this.write(); }
}
