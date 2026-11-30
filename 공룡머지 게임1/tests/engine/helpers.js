// 테스트 도우미 (테스트 파일이 아님)
import { TILE_TYPES } from '../../src/engine/tiles.js';

export const IDS = TILE_TYPES.map(t => t.id);

// 평면 보드의 그림을 직접 칠한다. fn(x, y) → 그림 id. 엔진 내부 필드를 쓰는 테스트 전용 도구.
export function paint(game, fn) {
  for (const t of game.tiles) t.type = fn(t.x, t.y, t.z);
}

// 줄마다 좌우 대칭(회문)으로 칠한다. 바깥쪽부터 짝이 맞으므로 항상 풀 수 있다.
export function paintPalindrome(game, cols) {
  paint(game, (x, y) => IDS[(y + Math.min(x, cols - 1 - x) * 3) % IDS.length]);
}

// 6x6 평면에서 처음엔 K 한 쌍(0행 양 끝)만 맞출 수 있고, K를 지우면 막히는 배치
export function paintStuckAfterK(game) {
  const K = IDS[0], B = IDS[13];
  paint(game, (x, y) => {
    if (y === 0) return [K, IDS[1], IDS[1], IDS[7], IDS[7], K][x];
    return [IDS[1 + y], IDS[1 + y], B, B, IDS[7 + y], IDS[7 + y]][x];
  });
}

export const idAt = (game, x, y, z = 0) => game.getState().tiles.find(t => t.x === x && t.y === y && t.z === z).id;

// 선택 가능한 같은 그림 한 쌍
export function findPair(state) {
  const free = state.tiles.filter(t => t.selectable);
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) if (free[i].type === free[j].type) return [free[i].id, free[j].id];
  }
  return null;
}

// 선택 가능한 다른 그림 두 개
export function findMismatch(state) {
  const free = state.tiles.filter(t => t.selectable);
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) if (free[i].type !== free[j].type) return [free[i].id, free[j].id];
  }
  return null;
}

export function memoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    _map: m
  };
}
