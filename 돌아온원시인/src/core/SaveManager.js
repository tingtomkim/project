/** LocalStorage 저장: 새로고침해도 진행 상황이 남는다 */
const KEY = 'return-of-caveman-v1';
const FRESH = () => ({
  started: false, checkpoint: 0, cleared: 0, bestFood: 0, bestEnding: '',
  foods: {}, weapons: ['axe'], weapon: 'axe', stones: 8,
  tamed: [], unlocked: [], hp: 5, taken: [], boulders: [], bossDown: false, finished: false, chests: 0, hints: [],
  settings: { sfx: 0.8, bgm: 0.5, quality: 'auto' },
});
export const save = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s) return Object.assign(FRESH(), s, { settings: Object.assign(FRESH().settings, s.settings) }); } catch { }
  return FRESH();
}
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } }
/** 처음부터 다시 (설정·최고 기록·길들인 공룡 도감은 남긴다) */
export function newRun() {
  const keep = { hints: save.hints, settings: save.settings, cleared: save.cleared, bestFood: save.bestFood, bestEnding: save.bestEnding, tamed: save.tamed, unlocked: save.unlocked };
  Object.assign(save, FRESH(), keep, { started: true });
  persist();
}
export function wipeAll() { Object.assign(save, FRESH()); persist(); }
