/** LocalStorage 저장. 버전이 오르면 MIGRATIONS 에 변환 함수를 추가한다. */
export interface CharSave { level: number; xp: number; destroyed: number; playTime: number; bosses: number }
export interface Settings { sfx: number; bgm: number; quality: 'auto' | 'high' | 'low'; sens: number; vibrate: boolean; voice: boolean }
export interface SaveData { version: number; char: string; map: string; chars: Record<string, CharSave>; maxLevel: number; unlockedMaps: string[]; settings: Settings; learn: Record<string, { ok: number; no: number }>; missions: number; group: Record<string, string> }

const KEY = 'dino-hangul-save', VERSION = 1;
export const newChar = (): CharSave => ({ level: 1, xp: 0, destroyed: 0, playTime: 0, bosses: 0 });
export const defaults = (): SaveData => ({ version: VERSION, char: '', map: 'hangul', chars: {}, maxLevel: 1, unlockedMaps: ['hangul', 'number', 'abc'], settings: { sfx: .7, bgm: .4, quality: 'auto', sens: 1, vibrate: true, voice: true }, learn: {}, missions: 0, group: {} });

/** MIGRATIONS[n] : 버전 n -> n+1 변환 */
const MIGRATIONS: Record<number, (d: any) => any> = {};

const num = (v: unknown, lo: number, hi: number, def: number) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;

class SaveManager {
  data = this.load();
  private load(): SaveData {
    try {
      const raw = localStorage.getItem(KEY); if (!raw) return defaults();
      let d = JSON.parse(raw);
      while (d.version < VERSION && MIGRATIONS[d.version]) d = { ...MIGRATIONS[d.version](d), version: d.version + 1 };
      const b = defaults(), out: SaveData = { ...b, ...d, version: VERSION, settings: { ...b.settings, ...d.settings }, chars: {}, learn: {}, missions: num(d.missions, 0, 1e9, 0), group: d.group && typeof d.group === 'object' ? d.group : {} };
      for (const [k, v] of Object.entries<any>(d.learn ?? {})) out.learn[k] = { ok: num(v?.ok, 0, 1e6, 0), no: num(v?.no, 0, 1e6, 0) };
      for (const [k, v] of Object.entries<any>(d.chars ?? {})) out.chars[k] = { level: Math.floor(num(v?.level, 1, 50, 1)), xp: num(v?.xp, 0, 1e6, 0), destroyed: num(v?.destroyed, 0, 1e9, 0), playTime: num(v?.playTime, 0, 1e9, 0), bosses: num(v?.bosses, 0, 1e6, 0) };
      return out;
    } catch { return defaults(); }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 저장 공간이 막힌 환경에서는 저장 없이 진행 */ } }
  char(id: string) { return (this.data.chars[id] ??= newChar()); }
  resetChar(id: string) { this.data.chars[id] = newChar(); this.save(); }
  resetAll() { const s = this.data.settings; this.data = { ...defaults(), settings: s }; this.save(); }
}
export const saves = new SaveManager();
