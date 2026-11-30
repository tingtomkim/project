// LocalStorage 래퍼 (interface 7절). 저장소 객체를 주입받고, 예외는 삼킨다.
import { createDefaultProgress, normalizeProgress } from './progress.js';

export const PROGRESS_KEY = 'dinoMahjong.progress.v1';
export const GAME_KEY = 'dinoMahjong.game.v1';

export function createStorage(storageLike) {
  const get = key => {
    try { return storageLike ? storageLike.getItem(key) : null; } catch (e) { return null; }
  };
  const set = (key, value) => {
    try {
      if (!storageLike) return false;
      storageLike.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  };
  const parse = raw => {
    if (typeof raw !== 'string') return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  };
  return {
    loadProgress() {
      const v = parse(get(PROGRESS_KEY));
      return v ? normalizeProgress(v) : createDefaultProgress();
    },
    saveProgress(p) { return set(PROGRESS_KEY, p); },
    saveGame(snapshot) { return set(GAME_KEY, snapshot); },
    loadGame() {
      const v = parse(get(GAME_KEY));
      return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    },
    clearGame() {
      try {
        if (!storageLike) return false;
        storageLike.removeItem(GAME_KEY);
        return true;
      } catch (e) { return false; }
    },
    hasSavedGame() { return this.loadGame() !== null; }
  };
}
