import test from 'node:test';
import assert from 'node:assert/strict';
import { DIFFS, PLACES, BUILDS } from '../src/data.js';
import * as S from '../src/shelter.js';

const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 평범하게 잘하는 사람처럼 행동하는 자동 플레이
export function autoplay(diff, stash, roles, r) {
  const s = S.newShelter(diff, stash, roles);
  for (let g = 0; g < 400 && !s.over; g++) {
    if (s.event) { const ev = S.EVENTS[s.event.id], can = i => !ev.choices[i].need || ev.choices[i].need(s); S.choose(s, s.event.id === 'goal' ? (can(1) ? 1 : 0) : can(0) ? 0 : 1, r); continue; }
    for (const k of ['pur', 'farm', 'gen', 'bed']) if (k !== 'gen' || S.forecast(s).power < 0.5) S.upgrade(s, k);
    for (const p of S.home(s)) {
      if (p.sick) S.treat(s, p, 'meds'); if (p.hurt || p.hp < 45) S.treat(s, p, 'medkit');
      p.job = p.mind < 45 || p.hp < 45 ? 'rest' : Object.values(s.broken).some(Boolean) ? 'fix' : S.forecast(s).power < 0 && s.res.power < 6 ? 'power' : s.build.farm && !S.home(s).some(q => q !== p && q.job === 'farm') ? 'farm' : 'fix';
    }
    const p = S.home(s).find(q => q.hp > 65 && q.mind > 40 && !S.canExplore(s, q));
    if (p && !s.people.some(q => q.away)) S.explore(s, p, s.res.water < 8 || s.res.food < 8 ? 'mart' : s.res.parts < 9 ? 'tool' : Object.keys(PLACES)[g % 4]);
    s.ration = s.res.water < s.people.length * 4 || s.res.food < s.people.length * 4 ? 'half' : 'full';
    S.nextDay(s, r); JSON.parse(JSON.stringify(s));
    for (const v of Object.values(s.res)) assert.ok(v >= 0 && Number.isFinite(v));
    for (const q of s.people) for (const k of ['hp', 'food', 'water', 'mind']) assert.ok(q[k] >= 0 && q[k] <= 100);
  }
  return s;
}
const kit = (w, c, rest) => [...Array(w).fill('water'), ...Array(c).fill('can'), ...rest];
test('난이도 균형: 준비하면 살고, 빈손이면 어렵다', () => {
  const good = kit(8, 10, ['medkit', 'medkit', 'mask', 'light', 'cell', 'cell', 'blanket', 'radio', 'meds', 'meds', 'battery', 'parts', 'parts', 'parts']);
  const rate = (d, st, ro) => { let n = 0, days = 0; for (let k = 0; k < 200; k++) { const s = autoplay(d, st, ro, rng(k + 5)); if (s.over?.win) n++; days += s.day; } return [n / 200, Math.round(days / 200)]; };
  const out = {};
  for (const d of DIFFS) out[d.id] = { 준비: rate(d.id, good, []), '준비+2명': rate(d.id, good, ['doctor', 'engineer']), 빈손: rate(d.id, [], []) };
  console.log(JSON.stringify(out, null, 1));
  assert.ok(out.normal.준비[0] > 0.6); assert.ok(out.doom.준비[0] > 0.25); assert.ok(out.normal.빈손[0] < 0.35);
});
test('시설 단계는 3까지', () => { const s = S.newShelter('normal', [], []); s.res.parts = 99; for (const k in BUILDS) { while (S.upgrade(s, k)); assert.equal(s.build[k], 3); } });
