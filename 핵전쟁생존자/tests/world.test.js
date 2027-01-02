import test from 'node:test';
import assert from 'node:assert/strict';
import { DIFFS, ESSENTIAL } from '../src/data.js';
import { makeWorld, distRect } from '../src/world.js';

const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

test('어느 판이든 모든 물품과 벙커에 갈 수 있다', () => {
  for (const d of DIFFS) for (let k = 0; k < 25; k++) {
    const w = makeWorld(d, rng(k * 77 + d.min)), n = w.nav, seen = new Uint8Array(n.n * n.n);
    const q = [n.near(w.start.x, w.start.z)]; seen[q[0]] = 1;
    for (let h = 0; h < q.length; h++) { const i = q[h] % n.n, j = Math.floor(q[h] / n.n); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = (j + b) * n.n + i + a; if (n.free(i + a, j + b) && !seen[c]) { seen[c] = 1; q.push(c); } } }
    const ok = (s, r) => q.some(c => distRect(c % n.n + .5, Math.floor(c / n.n) + .5, s) < r);
    for (const c of w.containers) assert.ok(ok(c, 1.3), `${d.id} ${k} ${c.b.type} ${c.look}`);
    assert.ok(n.path(w.start.x, w.start.z, (x, z) => Math.hypot(x - w.bunker.x, z - w.bunker.z) < 2));
    for (const id of ESSENTIAL) assert.ok(w.containers.some(c => c.loot.includes(id)), id);
  }
});

