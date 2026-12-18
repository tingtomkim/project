/** LocalStorage 저장: 새로고침해도 진행 상황이 남는다 */
const KEY = 'return-of-caveman-v1';
const FRESH = () => ({
  started: false, checkpoint: 0, cleared: 0, bestFood: 0, bestEnding: '',
  foods: {}, weapons: ['axe'], weapon: 'axe', stones: 8,
  tamed: [], unlocked: [], stage: 0, stageMax: 0, stageBest: {}, hp: 5, taken: [], boulders: [], bossDown: false, finished: false, chests: 0, hints: [],
  settings: { sfx: 0.8, bgm: 0.5, quality: 'auto' },
});
export const save = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s) { const o = Object.assign(FRESH(), s, { settings: Object.assign(FRESH().settings, s.settings) }); if (o.cleared && !s.stageMax) o.stageMax = 1; return o; } // 예전에 정글을 깬 기록이면 스테이지 2 를 열어 둔다
  } catch { }
  return FRESH();
}
let held = null;
export function persist() { if (held) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } }
/** 친구와 함께하기: 혼자 하던 기록을 잠시 맡겨 두고 저장을 멈춘다 */
export function holdSave() { if (!held) held = JSON.parse(JSON.stringify(save)); }
/** 친구와 함께하기 끝: 맡겨 둔 기록으로 되돌리고 다시 저장한다 */
export function releaseSave() { if (!held) return; const s = held; held = null; for (const k of Object.keys(save)) delete save[k]; Object.assign(save, s); }
/** 처음부터 다시 (설정·최고 기록·길들인 공룡 도감·열린 스테이지는 남긴다). stage: 시작할 스테이지 (빠지면 지금 스테이지) */
export function newRun(stage = save.stage) {
  const keep = { hints: save.hints, settings: save.settings, cleared: save.cleared, bestFood: save.bestFood, bestEnding: save.bestEnding, tamed: save.tamed, unlocked: save.unlocked, stageMax: save.stageMax, stageBest: save.stageBest };
  Object.assign(save, FRESH(), keep, { started: true, stage: stage | 0 });
  persist();
}
export function wipeAll() { Object.assign(save, FRESH()); persist(); }
