// 데이터 검사: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foodNeeded, stageOf, stageStartLevel, STAGES } from '../src/data/levels.js';
import { SPECIES, GROUPS } from '../src/data/species.js';
import { PREY, ENEMIES } from '../src/data/fauna.js';
import { MAPS, floorAt } from '../src/data/maps.js';
import { sanitize } from '../src/core/Save.js';

test('레벨별 먹이 수: 10~90, 이후 구간마다 100~1000', () => {
  for (let l = 1; l < 10; l++) assert.equal(foodNeeded(l), l * 10);
  assert.deepEqual([10, 19, 20, 35, 90, 98, 99].map(foodNeeded), [100, 100, 200, 300, 900, 900, 1000]); assert.equal(foodNeeded(100), Infinity);
});
test('진화 단계 10개와 경계 레벨', () => {
  assert.equal(STAGES.length, 10); assert.deepEqual([1, 9, 10, 19, 20, 89, 90, 100].map(stageOf), [0, 0, 1, 1, 2, 8, 9, 9]); for (let s = 0; s < 10; s++) assert.equal(stageOf(stageStartLevel(s)), s);
});
test('5분류 × 15종, 겹치는 id 없음', () => {
  for (const g of Object.keys(GROUPS)) assert.equal(SPECIES.filter(s => s.group === g).length, 15, g); assert.equal(new Set(SPECIES.map(s => s.id)).size, 75); assert.equal(new Set(SPECIES.map(s => s.name)).size, 75);
});
test('모든 단계에 먹을 수 있는 먹이와 공격 생물이 있음', () => {
  for (let s = 1; s <= 10; s++) { assert.ok(PREY.filter(p => s >= p.from && s <= p.to && s >= p.eat).length >= 2, `단계 ${s} 먹이`); assert.ok(ENEMIES.some(e => s >= e.from && s <= e.to && s < e.eat), `단계 ${s} 적`); }
});
test('바닥은 항상 물속', () => { const m = MAPS.find(x => x.ready); for (let x = -160; x <= 160; x++) assert.ok(floorAt(m, x) < -10); });
test('망가진 저장 데이터 복구', () => {
  for (const bad of [null, 5, 'x', {}, { run: { species: '없음' } }, { run: { species: 'mosasaurus', level: 'abc', food: -5, hp: NaN } }, { settings: { music: 99 } }]) { const d = sanitize(bad); assert.ok(d.settings.music <= 1); if (d.run) { assert.equal(d.run.level, 1); assert.equal(d.run.food, 0); } }
});
