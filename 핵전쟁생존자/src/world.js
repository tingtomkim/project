// 도시 생성 (화면과 무관한 순수 데이터). 매번 건물 배치와 물품이 달라집니다.
import { LOOT, ESSENTIAL, BNAME } from './data.js';

export const B = 28, R = 8, N = 5, SIZE = N * B + (N + 1) * R, WALL = 0.4, H = 3;
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export function weighted(t, r = Math.random) {
  let s = 0; for (const e of t) s += e[1];
  s *= r(); for (const e of t) if ((s -= e[1]) < 0) return e[0];
  return t[0][0];
}
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function makeWorld(diff, r = Math.random) {
  const w = { size: SIZE, blocks: [], buildings: [], containers: [], solids: [], props: [], bunker: null, start: null };
  const solid = (x, z, ww, d, o) => { const s = { x, z, w: ww, d, ...o }; w.solids.push(s); return s; };

  // 블록 배정: 벙커는 가장자리, 시작하는 집은 멀리
  const cells = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) cells.push({ i, j });
  const edge = cells.filter(c => c.i % (N - 1) === 0 || c.j % (N - 1) === 0);
  const bc = pick(edge, r);
  const far = cells.filter(c => { const d = Math.abs(c.i - bc.i) + Math.abs(c.j - bc.j); return d >= 3 && d <= 5; });
  const hc = pick(far, r);
  const rest = shuffle(cells.filter(c => c !== bc && c !== hc), r);
  const kinds = ['mart', 'mart', 'shops', 'shops', 'shops', 'army', ...Array(8).fill('homes'), ...Array(6).fill('tower'), ...Array(3).fill('park')];
  rest.forEach((c, k) => { c.kind = kinds[k]; }); bc.kind = 'bunker'; hc.kind = 'homes';

  function building(type, x, z, bw, bd, doors) {
    const b = { type, name: BNAME[type], x, z, w: bw, d: bd, h: H, doors, hue: r(), walls: [], furn: [] };
    w.buildings.push(b);
    const gap = 3.2;
    for (const side of ['n', 's', 'w', 'e']) {
      const hor = side === 'n' || side === 's', len = hor ? bw : bd;
      const at = side === 's' ? z + bd - WALL : z, ax = side === 'e' ? x + bw - WALL : x;
      const segs = doors.includes(side) ? [[0, (len - gap) / 2], [(len + gap) / 2, len]] : [[0, len]];
      for (const [a, e] of segs) b.walls.push(hor ? solid(x + a, at, e - a, WALL) : solid(ax, z + a, WALL, e - a));
    }
    const cont = (cx, cz, cw, cd, look, name) => {
      const c = { ...solid(cx, cz, cw, cd), look, name, b, loot: [], searched: false, id: w.containers.length };
      w.containers.push(c); b.furn.push(c);
    };
    // 벽을 따라 놓는 자리 (문 앞은 비움)
    const slots = [], L = 2.2, D = 0.9, off = WALL + 0.1;
    for (const side of ['n', 's', 'w', 'e']) {
      const hor = side === 'n' || side === 's', len = hor ? bw : bd;
      for (let a = hor ? 0.7 : 1.9; a + L < len - (hor ? 0.7 : 1.9); a += L + 0.5) {
        if (doors.includes(side) && Math.abs(a + L / 2 - len / 2) < 3.2) continue;
        slots.push(side === 'n' ? [x + a, z + off, L, D] : side === 's' ? [x + a, z + bd - off - D, L, D]
          : side === 'w' ? [x + off, z + a, D, L] : [x + bw - off - D, z + a, D, L]);
      }
    }
    shuffle(slots, r);
    const wall = list => list.forEach(([look, name]) => { const s = slots.pop(); if (s) cont(...s, look, name); });
    if (type === 'mart') {
      for (const cx of [x + 3.2, x + bw - 8.2]) for (const cz of [4.2, 7.6, 11]) cont(cx, z + cz, 5, 1, 'shelf', '진열대');
      wall([['fridge', '음료 냉장고'], ['fridge', '음료 냉장고'], ['shelf', '벽 선반'], ['crate', '창고 상자']]);
    } else if (type === 'army') {
      for (const cx of [x + 3.4, x + bw - 7.4]) for (const cz of [4, 8, 12]) cont(cx, z + cz, 4, 1.6, 'crate', '군용 상자');
      wall([['locker', '철제 사물함'], ['locker', '철제 사물함'], ['rack', '장비 선반'], ['rack', '장비 선반']]);
    } else if (type === 'pharm') wall([['shelf', '약 선반'], ['shelf', '약 선반'], ['drawer', '약 서랍'], ['drawer', '조제실 서랍']]);
    else if (type === 'tool') wall([['rack', '공구 선반'], ['rack', '공구 선반'], ['crate', '부품 상자']]);
    else {
      wall([['fridge', '냉장고'], pick([['drawer', '서랍장'], ['locker', '옷장']], r), pick([['shelf', '찬장'], ['drawer', '서랍장']], r)]);
      const s = slots.pop(); if (s) { const f = { ...solid(...s), look: 'sofa' }; b.furn.push(f); }
      b.furn.push({ ...solid(x + bw / 2 - 0.8, z + bd / 2 - 0.6, 1.6, 1.2), look: 'table' });
    }
    return b;
  }
  const prop = (kind, x, z, hw = 0, hd = hw, extra) => { w.props.push({ kind, x, z, hw, hd, v: r(), ...extra }); if (hw) solid(x - hw, z - hd, hw * 2, hd * 2); };

  for (const c of cells) {
    const x = R + c.i * (B + R), z = R + c.j * (B + R); c.x = x; c.z = z; w.blocks.push(c);
    if (c.kind === 'mart') { building('mart', x + 4, z + 3, 20, 15, ['s', 'n']); for (let k = 0; k < 4; k++) if (r() < 0.6) prop('car', x + 5 + k * 6, z + 23.5, 1, 2); }
    else if (c.kind === 'shops') {
      const s = shuffle(['pharm', 'tool'], r);
      building(s[0], x + 2, z + 9, 11, 11, ['s']); building(s[1], x + 15, z + 9, 11, 11, ['s']);
      prop('tree', x + 4, z + 4, 0.4); prop('tree', x + 14, z + 4, 0.4); prop('tree', x + 24, z + 4, 0.4); prop('bench', x + 14, z + 25, 1, 0.4);
    } else if (c.kind === 'army') {
      building('army', x + 4, z + 4, 20, 17, ['s', 'w']);
      for (const q of [3, 25]) prop('sandbag', x + q, z + 25, 1.6, 0.5);
      prop('truck', x + 14, z + 25, 2.4, 1.2);
    } else if (c.kind === 'homes') {
      building('house', x + 2, z + 2, 11, 10, ['n']); building('house', x + 15, z + 16, 11, 10, ['s']);
      prop('tree', x + 19, z + 5, 0.4); prop('tree', x + 24, z + 9, 0.4); prop('tree', x + 5, z + 18, 0.4); prop('tree', x + 9, z + 24, 0.4);
      if (r() < 0.6) prop('car', x + 17, z + 10, 1, 2);
      if (c === hc) w.start = { x: x + 14, z: z + 27 };
    } else if (c.kind === 'tower') {
      const h = 7 + Math.floor(r() * 3) * 2, t = { type: 'tower', x: x + 4, z: z + 4, w: 20, d: 18, h, hue: r(), walls: [], furn: [], doors: [] };
      solid(t.x, t.z, t.w, t.d); w.buildings.push(t);
      prop('bench', x + 7, z + 25, 1, 0.4); prop('tree', x + 21, z + 25, 0.4);
    } else if (c.kind === 'park') {
      for (let k = 0; k < 11; k++) { const px = x + 2.5 + (k % 4) * 7.6, pz = z + 3 + Math.floor(k / 4) * 10.5 + r() * 2; prop('tree', px, pz, 0.4); }
      prop('bench', x + 9, z + 10, 1, 0.4); prop('bench', x + 18, z + 18.5, 1, 0.4);
    } else {
      w.bunker = { x: x + 14, z: z + 15.5, r: 4.2 };
      solid(x + 11, z + 8, 6, 4.6);
      for (const [a, b] of [[4, 5], [24, 5], [4, 24], [24, 24]]) prop('tree', x + a, z + b, 0.4);
      prop('sandbag', x + 7.5, z + 12, 1.6, 0.5); prop('sandbag', x + 20.5, z + 12, 1.6, 0.5);
    }
  }
  // 길 위의 장애물: 길은 8칸이라 한쪽에 붙여 항상 지나갈 수 있음
  for (let k = 0; k < diff.wreck; k++) {
    const line = Math.floor(r() * (N + 1)) * (B + R), side = r() < 0.5 ? 2.1 : 5.9, a = R + Math.floor(r() * N) * (B + R) + 3 + r() * (B - 6);
    const ver = r() < 0.5, kind = r() < 0.65 ? 'car' : 'rubble', x = ver ? line + side : a, z = ver ? a : line + side;
    if (Math.hypot(x - w.start.x, z - w.start.z) < 5) continue;
    if (w.props.some(p => p.hw && Math.abs(p.x - x) < 5 && Math.abs(p.z - z) < 5)) continue;
    const q = kind === 'car' ? [ver ? 1 : 2, ver ? 2 : 1] : [1.3, 1.3];
    prop(kind, x, z, q[0], q[1], { burn: r() < diff.wreck / 130 });
  }
  for (const c of w.containers) {
    const L = LOOT[c.b.type], n = L.n * diff.loot; let k = Math.floor(n) + (r() < n % 1 ? 1 : 0);
    while (k-- > 0) c.loot.push(weighted(L.t, r));
  }
  // 필수 10종은 어떤 판에도 최소 2개씩
  for (const id of ESSENTIAL) {
    let have = 0; for (const c of w.containers) have += c.loot.filter(q => q === id).length;
    const fit = w.containers.filter(c => LOOT[c.b.type].t.some(e => e[0] === id));
    for (; have < 2; have++) pick(fit, r).loot.push(id);
  }
  pick(w.containers.filter(c => c.b.type === 'army'), r).loot.push('pack');
  w.nav = makeNav(w);
  return w;
}

// 1칸 격자 길찾기
function makeNav(w) {
  const n = Math.ceil(w.size), block = new Uint8Array(n * n), rad = 0.5;
  for (const s of w.solids) for (let j = Math.floor(s.z - rad); j <= s.z + s.d + rad; j++) for (let i = Math.floor(s.x - rad); i <= s.x + s.w + rad; i++) {
    if (i < 0 || j < 0 || i >= n || j >= n) continue;
    const cx = i + 0.5, cz = j + 0.5;
    if (cx > s.x - rad && cx < s.x + s.w + rad && cz > s.z - rad && cz < s.z + s.d + rad) block[j * n + i] = 1;
  }
  for (let i = 0; i < n; i++) block[i] = block[(n - 1) * n + i] = block[i * n] = block[i * n + n - 1] = 1;
  const from = new Int32Array(n * n), queue = new Int32Array(n * n);
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const free = (i, j) => i >= 0 && j >= 0 && i < n && j < n && !block[j * n + i];
  function near(x, z) {
    const i = Math.floor(x), j = Math.floor(z); if (free(i, j)) return j * n + i;
    for (let q = 1; q < 6; q++) for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (free(i + a, j + b)) return (j + b) * n + i + a;
    return -1;
  }
  // goal(x,z) 이 참인 가장 가까운 칸까지의 길. 없으면 null
  function path(x, z, goal) {
    const s = near(x, z); if (s < 0) return null;
    from.fill(-1); from[s] = s; let h = 0, t = 0; queue[t++] = s;
    while (h < t) {
      const c = queue[h++], i = c % n, j = (c - i) / n;
      if (goal(i + 0.5, j + 0.5)) { const out = []; for (let q = c; q !== s; q = from[q]) out.push({ x: q % n + 0.5, z: Math.floor(q / n) + 0.5 }); return out.reverse(); }
      for (const [a, b] of DIR) {
        if (!free(i + a, j + b) || (a && b && (!free(i + a, j) || !free(i, j + b)))) continue;
        const k = (j + b) * n + i + a; if (from[k] < 0) { from[k] = c; queue[t++] = k; }
      }
    }
    return null;
  }
  return { n, block, free, near, path };
}
export const distRect = (x, z, s) => Math.hypot(Math.max(s.x - x, 0, x - s.x - s.w), Math.max(s.z - z, 0, z - s.z - s.d));
