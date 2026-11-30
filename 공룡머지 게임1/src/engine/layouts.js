// 스테이지별 레이아웃. 층마다 [너비, 높이] 사각형을 쌓는다.
// 0층은 격자(cols×rows) 가운데, 위층은 바로 아래층 사각형의 가운데에 놓는다.
// 위층 타일은 항상 같은 (x, y)의 아래층 타일 위에만 있다.

export const GRID = Object.freeze({
  kid: { cols: 4, rows: 4 },
  child: { cols: 6, rows: 6 },
  adultFlat: { cols: 8, rows: 8 },
  adult: { cols: 10, rows: 8 }
});

// 번호가 클수록 층이 많고 덮이거나 좌우가 막힌 타일이 많다.
export const LAYER_SPECS = Object.freeze({
  'kid-1': [[4, 4]], 'kid-2': [[4, 4]], 'kid-3': [[4, 4]],
  'kid-4': [[4, 4]], 'kid-5': [[4, 4]], 'kid-6': [[4, 4]],
  'child-1': [[6, 6]], 'child-2': [[6, 6]], 'child-3': [[6, 6]],
  'child-4': [[6, 5], [3, 2]],                 // 30 + 6
  'child-5': [[6, 4], [6, 2]],                 // 24 + 12
  'child-6': [[6, 4], [4, 2], [2, 2]],         // 24 + 8 + 4
  'child-7': [[5, 4], [4, 3], [2, 2]],         // 20 + 12 + 4
  'child-8': [[6, 3], [6, 2], [6, 1]],         // 18 + 12 + 6
  'child-9': [[4, 4], [4, 3], [4, 2]],         // 16 + 12 + 8
  'child-10': [[4, 4], [4, 4], [2, 2]],        // 16 + 16 + 4
  'adult-1': [[8, 8]], 'adult-2': [[8, 8]],
  'adult-3': [[10, 6], [4, 2], [2, 2]],               // 72
  'adult-4': [[10, 6], [6, 2], [2, 2]],               // 76
  'adult-5': [[10, 6], [6, 3], [2, 1]],               // 80
  'adult-6': [[10, 6], [6, 3], [4, 1], [2, 1]],       // 84
  'adult-7': [[10, 6], [6, 3], [4, 2], [2, 1]],       // 88
  'adult-8': [[10, 6], [8, 3], [4, 2], [2, 1]],       // 94
  'adult-9': [[10, 7], [6, 3], [4, 2], [2, 1]],       // 98
  'adult-10': [[10, 7], [6, 4], [2, 2], [2, 1]]       // 100
});

export function gridFor(stageId) {
  const [age, numStr] = stageId.split('-');
  if (age === 'adult') return Number(numStr) <= 2 ? GRID.adultFlat : GRID.adult;
  return GRID[age];
}

const cache = new Map();

// 좌표 목록 [{x,y,z}] (z, y, x 순). 같은 배열을 공유하지 않도록 복사본을 반환한다.
export function getLayout(stageId) {
  if (!cache.has(stageId)) {
    const spec = LAYER_SPECS[stageId];
    if (!spec) return null;
    const { cols, rows } = gridFor(stageId);
    const out = [];
    let x0 = 0, y0 = 0, pw = cols, ph = rows;
    spec.forEach(([w, h], z) => {
      x0 += Math.floor((pw - w) / 2);
      y0 += Math.floor((ph - h) / 2);
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) out.push({ x, y, z });
      }
      pw = w; ph = h;
    });
    cache.set(stageId, out);
  }
  return cache.get(stageId).map(p => ({ ...p }));
}
