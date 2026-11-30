// 공개 API (docs/interface.md 1~7절). UI는 이 파일만 import한다.
export { AGES, BACKGROUNDS, getAgeConfig, getStages, getStage } from './config.js';
export { TILE_TYPES, getTileType } from './tiles.js';
export { createGame, restoreGame } from './game.js';
export { createDefaultProgress, isStageUnlocked, getUnlockedDinoIds, recordClear, setSettings } from './progress.js';
export { createStorage } from './storage.js';
