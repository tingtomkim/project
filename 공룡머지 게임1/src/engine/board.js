// 선택 가능 판정, 풀 수 있는 보드 생성(역순 배치), 셔플, 매칭 가능 쌍 탐색, 솔버
// tiles: [{ x, y, z, type, removed }] 배열. 함수는 인덱스로 다룬다.

const PLAN_ATTEMPTS_RANDOM = 60;
const PLAN_ATTEMPTS_STRICT = 60;

// 이웃 인덱스 표 (-1 = 없음). 위치만 보므로 보드 구조가 같으면 다시 써도 된다.
export function buildNeighbors(tiles) {
  const n = tiles.length;
  const key = (x, y, z) => `${x},${y},${z}`;
  const map = new Map();
  tiles.forEach((t, i) => map.set(key(t.x, t.y, t.z), i));
  const get = (x, y, z) => { const v = map.get(key(x, y, z)); return v === undefined ? -1 : v; };
  const left = new Int32Array(n), right = new Int32Array(n), above = new Int32Array(n), below = new Int32Array(n);
  tiles.forEach((t, i) => {
    left[i] = get(t.x - 1, t.y, t.z);
    right[i] = get(t.x + 1, t.y, t.z);
    above[i] = get(t.x, t.y, t.z + 1);
    below[i] = get(t.x, t.y, t.z - 1);
  });
  const z = Int32Array.from(tiles, t => t.z);
  return { n, left, right, above, below, z };
}

// game-rules 2절: 위가 비어 있고, 좌우 중 한쪽 이상이 비어 있음
export function isSelectableAt(tiles, nb, i) {
  if (tiles[i].removed) return false;
  const gone = j => j < 0 || tiles[j].removed;
  if (!gone(nb.above[i])) return false;
  return gone(nb.left[i]) || gone(nb.right[i]);
}

export function computeSelectable(tiles, nb) {
  const out = new Uint8Array(tiles.length);
  for (let i = 0; i < tiles.length; i++) out[i] = isSelectableAt(tiles, nb, i) ? 1 : 0;
  return out;
}

// 지금 매칭 가능한 쌍 목록 [[i, j], ...] (인덱스 오름차순)
export function findMatchPairs(tiles, nb, selectable = computeSelectable(tiles, nb)) {
  const groups = new Map();
  for (let i = 0; i < tiles.length; i++) {
    if (!selectable[i]) continue;
    const g = groups.get(tiles[i].type);
    if (g) g.push(i); else groups.set(tiles[i].type, [i]);
  }
  const pairs = [];
  for (const g of groups.values()) {
    for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) pairs.push([g[a], g[b]]);
  }
  pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return pairs;
}

// ---- 역순 배치 ----
// active[i]가 참인 자리들을 "놓는 순서"의 쌍 목록으로 만든다.
// 놓을 때마다 그 쌍이 (이미 놓인 타일 + 그 쌍) 안에서 선택 가능해야 한다.
// 그러면 놓은 순서의 반대가 곧 끝까지 푸는 순서가 된다.
// 막다른 길을 줄이려고: 아래층이 먼저 놓여야 위층을 놓고, 한 줄(연속 구간) 안에서는 놓인 구간을 한 칸씩 넓힌다.
function planOnce(nb, active, rng, strict) {
  const n = nb.n;
  const placed = new Uint8Array(n);
  const z = nb.z;
  // 줄 구간 id
  const seg = new Int32Array(n).fill(-1);
  let segCount = 0;
  for (let i = 0; i < n; i++) {
    if (!active[i] || seg[i] >= 0) continue;
    const l = nb.left[i];
    if (l >= 0 && active[l]) continue; // 구간 시작이 아님
    let j = i;
    while (j >= 0 && active[j]) { seg[j] = segCount; j = nb.right[j]; }
    segCount++;
  }
  const segPlaced = new Int32Array(segCount);
  let remaining = 0;
  for (let i = 0; i < n; i++) if (active[i]) remaining++;
  if (remaining % 2 !== 0) return null;

  const isPlaced = j => j >= 0 && placed[j] === 1;
  const placeable = i => {
    if (!active[i] || placed[i]) return false;
    const b = nb.below[i];
    if (b >= 0 && active[b] && !placed[b]) return false;
    if (isPlaced(nb.above[i])) return false;
    if (segPlaced[seg[i]] === 0) return true;
    return isPlaced(nb.left[i]) || isPlaced(nb.right[i]);
  };
  const selectableNow = i => !isPlaced(nb.above[i]) && (!isPlaced(nb.left[i]) || !isPlaced(nb.right[i]));
  const candidates = () => {
    let list = [];
    for (let i = 0; i < n; i++) if (placeable(i)) list.push(i);
    if (strict && list.length) {
      let mz = Infinity;
      for (const i of list) if (z[i] < mz) mz = z[i];
      list = list.filter(i => z[i] === mz);
    }
    return rng.shuffle(list);
  };
  const put = i => { placed[i] = 1; segPlaced[seg[i]]++; };
  const take = i => { placed[i] = 0; segPlaced[seg[i]]--; };

  const order = [];
  while (remaining > 0) {
    let done = false;
    for (const p1 of candidates()) {
      put(p1);
      for (const p2 of candidates()) {
        put(p2);
        if (selectableNow(p1) && selectableNow(p2)) { order.push([p1, p2]); done = true; break; }
        take(p2);
      }
      if (done) break;
      take(p1);
    }
    if (!done) return null;
    remaining -= 2;
  }
  return order;
}

export function planPairs(tiles, nb, active, rng) {
  for (let a = 0; a < PLAN_ATTEMPTS_RANDOM; a++) {
    const r = planOnce(nb, active, rng, false);
    if (r) return r;
  }
  for (let a = 0; a < PLAN_ATTEMPTS_STRICT; a++) {
    const r = planOnce(nb, active, rng, true);
    if (r) return r;
  }
  return null;
}

// 그림 풀에서 쌍별 그림 목록을 만든다. 쌍 수가 풀보다 많으면 같은 그림이 여러 쌍 나온다.
export function pickPairTypes(pool, pairs, rng) {
  const p = rng.shuffle([...pool]);
  const out = [];
  for (let k = 0; k < pairs; k++) out.push(p[k % p.length]);
  return rng.shuffle(out);
}

// layout: [{x,y,z}], pairTypes: 쌍 수만큼의 그림 id
export function generateBoard(layout, pairTypes, rng) {
  const tiles = layout.map(p => ({ x: p.x, y: p.y, z: p.z, type: null, removed: false }));
  const nb = buildNeighbors(tiles);
  const active = new Uint8Array(tiles.length).fill(1);
  const plan = planPairs(tiles, nb, active, rng);
  if (!plan || plan.length !== pairTypes.length) throw new Error('board generation failed');
  plan.forEach(([a, b], k) => { tiles[a].type = pairTypes[k]; tiles[b].type = pairTypes[k]; });
  return tiles;
}

// 남은 타일의 그림만 다시 배치한다. 위치는 그대로다.
// 반환: { types: 타일별 새 그림 배열, solvable: 끝까지 풀 수 있음 보장 여부 } 또는 null(선택 가능 타일이 2개 미만이라 어떤 배치도 소용없음)
export function shuffleBoard(tiles, nb, rng) {
  const active = Uint8Array.from(tiles, t => (t.removed ? 0 : 1));
  const sel = computeSelectable(tiles, nb);
  const selIdx = [];
  for (let i = 0; i < tiles.length; i++) if (sel[i]) selIdx.push(i);
  if (selIdx.length < 2) return null;

  const counts = new Map();
  tiles.forEach(t => { if (!t.removed) counts.set(t.type, (counts.get(t.type) || 0) + 1); });
  const pairTypes = [];
  for (const [type, c] of counts) for (let k = 0; k < Math.floor(c / 2); k++) pairTypes.push(type);
  rng.shuffle(pairTypes);

  const types = tiles.map(t => t.type);
  const plan = planPairs(tiles, nb, active, rng);
  if (plan && plan.length === pairTypes.length) {
    plan.forEach(([a, b], k) => { types[a] = pairTypes[k]; types[b] = pairTypes[k]; });
    return { types, solvable: true };
  }
  // 대비책: 풀 수 있는 배치를 찾지 못하면 적어도 한 쌍은 바로 맞출 수 있게 한다.
  const rest = [];
  pairTypes.forEach(t => { rest.push(t, t); });
  const first = rest.splice(0, 2);
  rng.shuffle(rest);
  rng.shuffle(selIdx);
  const [s1, s2] = selIdx;
  types[s1] = first[0]; types[s2] = first[1];
  let r = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i].removed || i === s1 || i === s2) continue;
    types[i] = rest[r++];
  }
  return { types, solvable: false };
}

// ---- 솔버 (테스트와 검증용) ----
// 끝까지 푸는 순서 [[i, j], ...]를 반환한다. 못 풀면 null. 탐색 한도를 넘으면 undefined.
export function solveBoard(tilesIn, maxNodes = 200000) {
  const tiles = tilesIn.map(t => ({ ...t }));
  const nb = buildNeighbors(tiles);
  const n = tiles.length;
  const remainingByType = new Map();
  let left = 0;
  tiles.forEach(t => {
    if (!t.removed) { left++; remainingByType.set(t.type, (remainingByType.get(t.type) || 0) + 1); }
  });
  const failed = new Set();
  const seq = [];
  let nodes = 0;
  const keyOf = () => { let s = ''; for (let i = 0; i < n; i++) s += tiles[i].removed ? '1' : '0'; return s; };
  const apply = (a, b) => {
    tiles[a].removed = true; tiles[b].removed = true;
    remainingByType.set(tiles[a].type, remainingByType.get(tiles[a].type) - 2);
    seq.push([a, b]); left -= 2;
  };
  const revert = (a, b) => {
    tiles[a].removed = false; tiles[b].removed = false;
    remainingByType.set(tiles[a].type, remainingByType.get(tiles[a].type) + 2);
    seq.pop(); left += 2;
  };
  let aborted = false;
  const dfs = () => {
    if (left === 0) return true;
    if (++nodes > maxNodes) { aborted = true; return false; }
    const k = keyOf();
    if (failed.has(k)) return false;
    const groups = new Map();
    for (let i = 0; i < n; i++) {
      if (!isSelectableAt(tiles, nb, i)) continue;
      const g = groups.get(tiles[i].type);
      if (g) g.push(i); else groups.set(tiles[i].type, [i]);
    }
    // 안전한 수: 그 그림이 전부 선택 가능하면 지금 지워도 손해가 없다
    for (const [type, g] of groups) {
      if (g.length >= 2 && g.length === remainingByType.get(type)) {
        apply(g[0], g[1]);
        if (dfs()) return true;
        revert(g[0], g[1]);
        if (!aborted) failed.add(k);
        return false;
      }
    }
    const moves = [];
    for (const g of groups.values()) {
      for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) moves.push([g[a], g[b]]);
    }
    moves.sort((p, q) => (tiles[q[0]].z + tiles[q[1]].z) - (tiles[p[0]].z + tiles[p[1]].z));
    for (const [a, b] of moves) {
      apply(a, b);
      if (dfs()) return true;
      revert(a, b);
      if (aborted) return false;
    }
    failed.add(k);
    return false;
  };
  const ok = dfs();
  if (ok) return seq.slice();
  return aborted ? undefined : null;
}
