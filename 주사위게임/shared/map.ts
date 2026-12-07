import { BAD, BALANCE as B, GOOD } from './balance.ts';
import type { Difficulty, GameMap, MapType, Mode, Tile, TileKind } from './types.ts';

/** 시드 난수: 같은 시드 = 같은 맵 */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const isBad = (k: TileKind) => BAD.includes(k);
/** 나쁜 칸이 4칸 연속으로 나오면 안 된다 = 어떤 위치에서든 피할 수 있는 눈이 항상 있다 */
const MAX_BAD_RUN = 3;

export function generateMap(mode: Mode, difficulty: Difficulty, type: MapType | 'random', seed: number): GameMap {
  const r = rng(seed), int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const D = B.difficulty[difficulty], mt = type === 'random' ? D.maps[int(0, D.maps.length - 1)] : type, M = B.maps[mt];
  const n = int(...M.len) + 1;

  // 1) 길 모양: 위로 올라가며 좌우로 꺾인다. 위로만 진행하므로 절대 겹치지 않는다.
  const tiles: Tile[] = []; let x = 0, z = 0, dir = r() < .5 ? -1 : 1;
  const push = () => { tiles.push({ kind: 'normal', x, z }); };
  push();
  while (tiles.length < n) {
    for (let k = int(2, 5); k > 0 && Math.abs(x + dir) <= 3 && tiles.length < n; k--) { x += dir; push(); }
    for (let k = 0; k < 2 && tiles.length < n; k++) { z++; push(); }
    dir = x >= 2 ? -1 : x <= -2 ? 1 : r() < .7 ? -dir : dir;
  }
  tiles[0].kind = 'start'; tiles[n - 1].kind = 'goal';

  // 2) 칸 배치
  const badRun = (i: number) => { let c = 1; for (let k = i - 1; k > 0 && isBad(tiles[k].kind); k--) c++; for (let k = i + 1; k < n && isBad(tiles[k].kind); k++) c++; return c; };
  const put = (i: number, kind: TileKind) => {
    if (tiles[i].kind !== 'normal' || (isBad(kind) && badRun(i) > MAX_BAD_RUN)) return false;
    if (kind === 'sewer' && tiles.filter(t => t.kind === 'sewer').length >= M.maxSewer) return false;
    const link = B.link[kind as 'slide'];
    if (link) { const to = i + int(link[0], link[1]); if (to > n - 2) return false; tiles[i].to = to; }
    tiles[i].kind = kind; return true;
  };
  for (const k of B.always[mode]) for (let tries = 0; tries < 60; tries++) if (put(int(2, n - 3), k)) break;
  const bag = Object.entries(B.weights[mode]).map(([k, w]) => [k as TileKind, w! * (isBad(k as TileKind) ? M.bad : GOOD.includes(k as TileKind) ? M.good : k === 'event' ? M.event : 1)] as const);
  const sum = bag.reduce((s, b) => s + b[1], 0);
  let left = Math.round((n - 4) * Math.min(.85, D.density * M.density)) - B.always[mode].length;
  for (let tries = 0; left > 0 && tries < 400; tries++) {
    let q = r() * sum, kind = bag[0][0]; for (const [k, w] of bag) { kind = k; if ((q -= w) <= 0) break; }
    if (put(int(2, n - 2), kind)) left--;
  }
  return { seed, mode, type: mt, tiles };
}

/** 완주 가능 검사: 어떤 칸에서든 주사위만으로 도착점까지 갈 수 있는가 */
export function isCompletable(map: GameMap) {
  const T = map.tiles, n = T.length, seen = new Set([0]), q = [0];
  while (q.length) {
    const p = q.shift()!;
    for (let d = 1; d <= 6; d++) {
      let to = Math.min(n - 1, p + d);
      for (let k = p + 1; k < to; k++) if (T[k].kind === 'rock') { to = k; break; }
      if (to === n - 1) return true;
      if (['sewer', 'trap', 'whirl'].includes(T[to].kind) || seen.has(to)) continue;
      seen.add(to); q.push(to);
    }
  }
  return false;
}
