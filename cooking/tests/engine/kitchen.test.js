// ENG-001 엔진 테스트 — 실행: node --test tests/engine/
'use strict';
const test = require('node:test');
const assert = require('node:assert');

require('../../src/engine/data/allergens.js');
require('../../src/engine/data/ingredients.js');
require('../../src/engine/data/foods.js');
require('../../src/engine/data/recipes.js');
require('../../src/engine/data/seasons.js');
require('../../src/engine/data/daycare.js');
const IK = require('../../src/engine/kitchen.js');

function memStorage() {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}
function make(today, extra) {
  const t = { v: today || '2026-12-01' };
  const storage = (extra && extra.storage) || memStorage();
  const k = IK.createKitchen(Object.assign({ storage, today: () => t.v }, extra || {}));
  return { k, t, storage };
}
const pad = (x) => (x < 10 ? '0' : '') + x;
function daysOf(year) {
  const out = [];
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()));
  }
  return out;
}
const key = (s) => s.replace(/\s+/g, '');
const dishes = (m) => [m.soup, m.main].concat(m.sides, [m.rice, m.fruit]).filter(Boolean);
const codeIs = (code) => (err) => err instanceof IK.KitchenError && err.code === code;

// 하드 규칙 검사 (전체 해)
function checkHardRules(k, year, opts) {
  const o = opts || {};
  const days = daysOf(year);
  const meals = days.map((d) => k.getMeal(d));
  const errors = [];
  meals.forEach((m, i) => {
    const d = days[i];
    const foods = dishes(m).map((id) => k.getFood(id));
    for (const f of foods) {
      if (o.allergens && f.allergens.some((a) => o.allergens.includes(a))) errors.push(d + ' 알레르기 ' + f.id);
      if (o.never && o.never.includes(f.id)) errors.push(d + ' never ' + f.id);
    }
    for (let g = 1; g <= 6 && i - g >= 0; g++) if (meals[i - g].soup === m.soup) errors.push(d + ' 국 6일 ' + m.soup);
    if (i > 0 && meals[i - 1].main === m.main) errors.push(d + ' 전날 메인 ' + m.main);
    if (new Set(m.sides).size !== m.sides.length) errors.push(d + ' 반찬 중복');
    for (let g = 1; g <= 3 && i - g >= 0; g++) m.sides.forEach((s) => { if (meals[i - g].sides.includes(s)) errors.push(d + ' 반찬 3일 ' + s); });
    const dc = k.getDaycareLunch(d);
    if (dc) {
      const keys = new Set(dc.map(key));
      foods.forEach((f) => { if (keys.has(key(f.name))) errors.push(d + ' 유치원 동일 ' + f.name); });
    }
  });
  return { errors, meals, days };
}

test('데이터: 최소 개수, 레시피, 예시 메뉴, 알레르기 19종', () => {
  const { k } = make();
  const foods = k.getFoods();
  const by = (slot) => foods.filter((f) => f.slot === slot);
  assert.ok(by('soup').length >= 30, '국 30+');
  assert.ok(by('main').length >= 30, '메인 30+');
  assert.ok(by('side').length >= 45, '반찬 45+');
  assert.ok(by('rice').length >= 8, '밥 8+');
  assert.ok(by('fruit').length >= 12, '과일 12+');
  for (const p of ['beef', 'pork', 'chicken', 'fish', 'egg', 'tofu']) {
    assert.ok(by('main').filter((f) => f.protein === p).length >= 3, '메인 단백질 ' + p);
  }
  for (const s of ['spring', 'summer', 'autumn', 'winter']) {
    assert.ok(k.getFoods({ slot: 'soup', season: s }).length >= 8, s + ' 국 8+');
  }
  const colors = new Set(by('side').flatMap((f) => f.colors));
  ['green', 'orange', 'white', 'red', 'purple'].forEach((c) => assert.ok(colors.has(c), '반찬 색 ' + c));
  for (const f of foods) {
    const r = k.getRecipe(f.id);
    assert.ok(r && r.steps.length >= 2, '레시피 ' + f.id);
    assert.ok(f.nutrition.estimated === true && f.nutrition.kcal > 0, '영양 ' + f.id);
  }
  const names = new Set(foods.map((f) => key(f.name)));
  ['소고기 미역국', '소불고기', '계란말이', '애호박볶음', '브로콜리 두부무침', '소고기뭇국', '닭고기 간장조림', '두부부침', '시금치나물', '감자채볶음', '황태국', '돼지고기 수육', '계란찜', '브로콜리무침', '무생채']
    .forEach((n) => assert.ok(names.has(key(n)), '예시 메뉴 ' + n));
  assert.strictEqual(k.getAllergens().length, 19);
  assert.strictEqual(k.getCategories().length, 13);
  assert.ok(k.getFoods({ category: 'noodle' }).length > 0 && k.getFoods({ category: 'snack' }).length > 0);
  // 계산된 알레르기
  assert.deepStrictEqual(k.getFood('beef-seaweed-soup').allergens, [5, 6, 16]);
});

test('제철 정보: 12월 시금치(섬초)·방어', () => {
  const { k } = make();
  const s = k.getSeasonInfo(12);
  assert.strictEqual(s.season, 'winter');
  const h = s.highlights.map((x) => x.name);
  assert.ok(h.includes('시금치(섬초)') && h.includes('방어'));
  assert.ok(s.ingredients.some((i) => i.id === 'yellowtail'));
  for (let m = 1; m <= 12; m++) assert.ok(k.getSeasonInfo(m).highlights.length >= 2);
  assert.throws(() => k.getSeasonInfo(13), codeIs('INVALID_INPUT'));
});

test('2026년 365일 생성: 후보 부족 0일, 1초 안', () => {
  const { k } = make();
  const t0 = Date.now();
  k.getMeal('2026-06-01');
  const ms = Date.now() - t0;
  assert.ok(ms < 1000, '생성 시간 ' + ms + 'ms');
  const days = daysOf(2026);
  assert.strictEqual(days.length, 365);
  for (const d of days) {
    const m = k.getMeal(d);
    assert.ok(m.soup && m.main && m.rice && m.fruit, d + ' 슬롯');
    assert.ok(m.sides.length >= 3, d + ' 반찬 3');
    assert.deepStrictEqual(m.warnings, [], d + ' 경고 ' + m.warnings.join(','));
  }
});

test('하드 규칙 위반 0건 (알레르기·never·국 6일·전날 메인·반찬·유치원)', () => {
  const { k } = make();
  k.updateProfile({ allergens: [1, 2] });
  k.setPreference('bulgogi', 'never');
  k.setPreference('spinach-namul', 'never');
  const r = checkHardRules(k, 2026, { allergens: [1, 2], never: ['bulgogi', 'spinach-namul'] });
  assert.deepStrictEqual(r.errors, []);
  // 유치원 점심과 같은 이름(예: 12-09 된장찌개·동그랑땡)은 그날 저녁에 없음
  const m = k.getMeal('2026-12-09');
  assert.ok(!dishes(m).includes('doenjang-jjigae') && !dishes(m).includes('donggeurangttaeng'));
});

test('기본 프로필에서도 1년 하드 규칙 위반 0건', () => {
  const { k } = make();
  assert.deepStrictEqual(checkHardRules(k, 2026).errors, []);
});

test('결정성: 같은 seed → 같은 결과, 다른 seed → 다른 결과', () => {
  const a = make().k, b = make().k, c = make('2026-12-01', { seed: 7 }).k;
  const ma = daysOf(2026).map((d) => JSON.stringify(a.getMeal(d)));
  const mb = daysOf(2026).map((d) => JSON.stringify(b.getMeal(d)));
  const mc = daysOf(2026).map((d) => JSON.stringify(c.getMeal(d)));
  assert.deepStrictEqual(ma, mb);
  assert.notDeepStrictEqual(ma, mc);
});

test('과거 불변 + 취향 never 즉시 반영(안전 강제)', () => {
  const { k } = make('2026-12-10');
  const days = daysOf(2026);
  const before = days.map((d) => k.getMeal(d));
  // 과거와 미래에 모두 나온 메인 하나를 never로
  const counts = {};
  before.forEach((m) => { counts[m.main] = (counts[m.main] || 0) + 1; });
  const pastMains = new Set(before.filter((m) => m.date < '2026-12-10').map((m) => m.main));
  const target = before.filter((m) => m.date >= '2026-12-10').map((m) => m.main).find((id) => pastMains.has(id));
  assert.ok(target, '대상 메인');
  const res = k.setPreference(target, 'never');
  assert.ok(res.fixedDates.length > 0);
  assert.ok(res.fixedDates.every((d) => d >= '2026-12-10'));
  days.forEach((d, i) => {
    const m = k.getMeal(d);
    if (d < '2026-12-10') {
      assert.deepStrictEqual(dishes(m), dishes(before[i]), '과거 불변 ' + d);
      assert.strictEqual(m.status, 'done');
    } else assert.notStrictEqual(m.main, target, '미래 제외 ' + d);
  });
  assert.throws(() => k.regenerate('2026-12-09'), codeIs('PAST_DATE'));
  assert.throws(() => k.replaceDish('2026-12-09', 'main', 0, 'tofu-steak'), codeIs('PAST_DATE'));
});

test('love 등록 → refreshableCount, refreshFutureMeals는 오늘 이후 planned만', () => {
  const { k } = make('2026-12-10');
  const days = daysOf(2026);
  const before = days.map((d) => k.getMeal(d));
  k.setLocked('2026-12-20', true);
  const lockedBefore = k.getMeal('2026-12-20');
  const target = 'grilled-yellowtail';
  const cnt = (list) => list.filter((m) => m.date >= '2026-12-10' && m.main === target).length;
  const res = k.setPreference(target, 'love');
  assert.deepStrictEqual(res.fixedDates, []);
  assert.ok(res.refreshableCount > 0);
  // 반영 전에는 변화 없음
  assert.deepStrictEqual(days.map((d) => dishes(k.getMeal(d))), before.map(dishes));
  const r = k.refreshFutureMeals();
  assert.ok(r.updatedDates.length > 0);
  assert.ok(r.updatedDates.every((d) => d >= '2026-12-10' && d !== '2026-12-20'));
  const after = days.map((d) => k.getMeal(d));
  assert.ok(cnt(after) > cnt(before), 'love 음식 증가');
  after.forEach((m, i) => { if (m.date < '2026-12-10') assert.deepStrictEqual(dishes(m), dishes(before[i])); });
  assert.deepStrictEqual(k.getMeal('2026-12-20'), lockedBefore);
  assert.deepStrictEqual(checkHardRules(k, 2026).errors, []);
});

test('regenerate·replaceDish·getAlternatives 와 오류 코드', () => {
  const { k } = make('2026-12-01');
  const v0 = k.getMealView('2026-12-05');
  const v = k.regenerate('2026-12-05', { mode: 'other' });
  assert.strictEqual(v.status, 'locked');
  const old = new Set([v0.dishes[0].food.id, v0.dishes[1].food.id]);
  assert.ok(!old.has(v.dishes[0].food.id) && !old.has(v.dishes[1].food.id), 'other: 국·메인 변경');
  const q = k.regenerate('2026-12-06', { mode: 'quick', maxTime: 20 });
  q.dishes.filter((d) => ['soup', 'main', 'side'].includes(d.slot)).forEach((d) => assert.ok(d.food.cookingTime <= 20));
  k.regenerate('2026-12-07', { mode: 'random' });
  const alts = k.getAlternatives('2026-12-08', 'main', 0, { limit: 4 });
  assert.ok(alts.length > 0 && alts.length <= 4 && alts[0].reason);
  const rv = k.replaceDish('2026-12-08', 'main', 0, alts[0].food.id);
  assert.strictEqual(rv.dishes[1].food.id, alts[0].food.id);
  assert.strictEqual(rv.status, 'locked');
  k.updateProfile({ allergens: [1] });
  assert.throws(() => k.replaceDish('2026-12-08', 'side', 0, 'rolled-omelet'), codeIs('ALLERGEN_CONFLICT'));
  k.setPreference('braised-tofu', 'never');
  assert.throws(() => k.replaceDish('2026-12-08', 'main', 0, 'braised-tofu'), codeIs('NEVER_FOOD'));
  assert.throws(() => k.replaceDish('2026-12-08', 'main', 0, 'nope'), codeIs('UNKNOWN_FOOD'));
  assert.throws(() => k.replaceDish('2026-12-08', 'main', 0, 'spinach-namul'), codeIs('INVALID_INPUT'));
  assert.throws(() => k.getMeal('2026-13-01'), codeIs('INVALID_DATE'));
  assert.throws(() => k.getMeal('abc'), codeIs('INVALID_DATE'));
  assert.throws(() => k.regenerate('2026-12-10', { mode: 'xx' }), codeIs('INVALID_INPUT'));
  assert.strictEqual(k.getFood('nope'), null);
  assert.strictEqual(k.getRecipe('nope'), null);
});

test('MealView 형태, totalTime, 주간', () => {
  const { k } = make('2026-12-01');
  const v = k.getMealView('2026-12-01');
  assert.strictEqual(v.weekday, '화');
  assert.ok(v.isToday && !v.isPast);
  assert.deepStrictEqual(v.dishes.map((d) => d.slot), ['soup', 'main', 'side', 'side', 'side', 'rice', 'fruit']);
  assert.ok(v.totalTime > 0 && v.totalTime % 5 === 0);
  assert.ok(v.nutrition.estimated && v.nutrition.vegetableCount >= 1);
  assert.deepStrictEqual(v.daycareLunch, ['기장밥', '홍게살순두부국', '돈육바베큐볶음', '콩나물김가루무침', '배추김치']);
  assert.ok(v.dishes[0].expected.label);
  const w = k.getWeek('2026-12-03');
  assert.strictEqual(w.length, 7);
  assert.strictEqual(w[0].date, '2026-11-30');
  assert.strictEqual(w[0].weekday, '월');
  assert.strictEqual(k.getMonth(2026, 2).length, 28);
  const wn = k.getWeekNutrition('2026-12-03');
  assert.ok(wn.total.kcal > wn.dailyAverage.kcal && wn.proteinKinds.length >= 3);
  // 반환값은 복사본
  v.dishes[0].food.name = '변경';
  assert.notStrictEqual(k.getMealView('2026-12-01').dishes[0].food.name, '변경');
});

test('장보기 합산 + 냉장고 부족분', () => {
  const { k } = make('2026-12-01');
  const days = ['2026-12-01', '2026-12-02', '2026-12-03'];
  const raw = {};
  days.forEach((d) => dishes(k.getMeal(d)).forEach((id) => {
    const r = k.getRecipe(id);
    r.ingredients.forEach((it) => {
      const ing = k.getIngredients().find((x) => x.id === it.ingredientId);
      if (ing.category === 'seasoning') return;
      const kk = it.ingredientId + '|' + it.unit;
      raw[kk] = (raw[kk] || 0) + it.amount * (1 / r.servings);
    });
  }));
  const list = k.getShoppingList('2026-12-01', '2026-12-03');
  assert.strictEqual(list.length, Object.keys(raw).length);
  for (const it of list) {
    const exp = raw[it.ingredientId + '|' + it.unit];
    assert.ok(Math.abs(it.quantity - exp) < 1.01, it.name + ' ' + it.quantity + ' vs ' + exp);
    assert.strictEqual(it.needed, it.quantity);
    assert.notStrictEqual(it.category, 'seasoning');
  }
  // 냉장고에 절반
  const g = list.find((x) => x.unit === 'g' && x.quantity >= 20);
  k.addFridgeItem({ ingredientId: g.ingredientId, quantity: 10, expiryDate: '2026-12-05' });
  const after = k.getShoppingList('2026-12-01', '2026-12-03').find((x) => x.ingredientId === g.ingredientId);
  assert.ok(after.inFridge);
  assert.strictEqual(after.needed, Math.ceil(raw[g.ingredientId + '|g'] - 10 - 1e-9));
  // 다 있으면 onlyMissing에서 빠짐
  k.addFridgeItem({ ingredientId: g.ingredientId, quantity: 10000 });
  assert.ok(!k.getShoppingList('2026-12-01', '2026-12-03', { onlyMissing: true }).some((x) => x.ingredientId === g.ingredientId));
  assert.strictEqual(k.getFridge()[0].quantity, 10010);
  assert.ok(k.getShoppingList('2026-12-01', '2026-12-03', { includeSeasonings: true }).some((x) => x.category === 'seasoning'));
  k.setPurchased(list[0].ingredientId, true);
  assert.ok(k.getShoppingList('2026-12-01', '2026-12-03')[0].purchased);
  assert.ok(k.getShoppingText('2026-12-01', '2026-12-03').includes('☑'));
  k.clearPurchased();
  assert.ok(!k.getShoppingList('2026-12-01', '2026-12-03').some((x) => x.purchased));
  assert.throws(() => k.getShoppingList('2026-12-05', '2026-12-01'), codeIs('INVALID_INPUT'));
});

test('냉장고 상태·추천', () => {
  const { k } = make('2026-12-01');
  k.addFridgeItem({ ingredientId: 'tofu', quantity: 300, expiryDate: '2026-12-03' });
  k.addFridgeItem({ ingredientId: 'beef', quantity: 200, expiryDate: '2026-11-30' });
  k.addFridgeItem({ ingredientId: 'onion', quantity: 2, unit: '개' });
  const fr = k.getFridge();
  assert.deepStrictEqual(fr.map((x) => x.state), ['expired', 'soon', 'none']);
  assert.strictEqual(fr[1].daysLeft, 2);
  const rec = k.recommendFromFridge({ limit: 5 });
  assert.ok(rec.length > 0 && rec.every((x) => x.matched.length >= 1));
  assert.ok(rec.every((x) => !x.matched.some((i) => i.id === 'beef')), '지난 재료 제외');
  assert.ok(k.recommendLeftovers('2026-12-02').length > 0);
  k.updateFridgeItem('tofu', { quantity: 0 });
  k.removeFridgeItem('beef');
  assert.strictEqual(k.getFridge().length, 2);
  assert.throws(() => k.addFridgeItem({ ingredientId: 'x', quantity: 1 }), codeIs('INVALID_INPUT'));
});

test('식사 기록, done, TOP 10', () => {
  const { k } = make('2026-12-10');
  assert.ok(k.getTopFoods().length > 0, '기록 없어도 빈 목록 아님');
  const m = k.getMeal('2026-12-10');
  assert.strictEqual(m.status, 'planned');
  k.addFeedback({ date: '2026-12-10', foodId: m.main, eatingStatus: 'ate_well', rating: 5 });
  k.addFeedback({ date: '2026-12-10', foodId: m.main, eatingStatus: 'again' }); // 덮어쓰기
  assert.strictEqual(k.getFeedback({ date: '2026-12-10' }).length, 1);
  assert.strictEqual(k.getMeal('2026-12-10').status, 'done');
  assert.throws(() => k.regenerate('2026-12-09'), codeIs('PAST_DATE'));
  assert.throws(() => k.addFeedback({ date: '2026-12-11', foodId: m.main, eatingStatus: 'ate_well' }), codeIs('INVALID_INPUT'));
  const top = k.getTopFoods(3);
  assert.strictEqual(top[0].food.id, m.main);
  assert.strictEqual(top[0].count, 1);
  assert.strictEqual(top[0].score, 2);
  k.removeFeedback('2026-12-10', m.main);
  assert.strictEqual(k.getFeedback().length, 0);
});

test('중복 분석·유치원 점심 수정', () => {
  const { k } = make('2026-12-01');
  const dup = k.getRecentDuplicates('2026-12-31', 14);
  dup.forEach((x) => assert.ok(x.count >= 2 && x.dates.length === x.count));
  for (let i = 1; i < dup.length; i++) assert.ok(dup[i - 1].count >= dup[i].count);
  const m = k.getMeal('2026-12-29');
  const name = k.getFood(m.main).name;
  k.setDaycareLunch('2026-12-29', ['쌀밥', name]);
  assert.notStrictEqual(k.getMeal('2026-12-29').main, m.main);
  assert.deepStrictEqual(k.getDaycareLunch('2026-12-29'), ['쌀밥', name]);
  k.setDaycareLunch('2026-12-29', null);
  assert.strictEqual(k.getDaycareLunch('2026-12-29'), null);
  assert.strictEqual(k.getDaycareLunch('2026-12-25'), null);
});

test('백업 → 복원 동일성, 형식 오류 시 기존 데이터 유지, 초기화', () => {
  const a = make('2026-12-10').k;
  a.getMeal('2026-12-01');
  a.updateProfile({ name: '이안', sideCount: 2, allergens: [12] });
  a.setPreference('bulgogi', 'love', '최고');
  a.addFeedback({ date: '2026-12-09', foodId: 'bulgogi', eatingStatus: 'again', rating: 5 });
  a.addFridgeItem({ ingredientId: 'egg', quantity: 6, expiryDate: '2026-12-20' });
  a.setPurchased('beef', true);
  a.regenerate('2026-12-15', { mode: 'all' });
  const json = a.exportData();
  const strip = (s) => { const o = JSON.parse(s); delete o.exportedAt; return o; };
  const b = make('2026-12-10').k;
  assert.deepStrictEqual(b.importData(json), { ok: true });
  assert.deepStrictEqual(strip(b.exportData()), strip(json));
  assert.deepStrictEqual(b.getMealView('2026-12-15'), a.getMealView('2026-12-15'));
  const snap = b.exportData();
  const bad = b.importData('{oops');
  assert.strictEqual(bad.ok, false);
  assert.ok(bad.error);
  assert.strictEqual(b.importData(JSON.stringify({ app: 'other', version: 1 })).ok, false);
  assert.strictEqual(b.importData(JSON.stringify({ app: 'ians-kitchen', version: 1, meals: { 2026: { '2026-12-01': { soup: 'zzz', sides: [] } } } })).ok, false);
  assert.deepStrictEqual(strip(b.exportData()), strip(snap));
  // storage에서 다시 불러와도 동일
  const s = make('2026-12-10');
  s.k.importData(json);
  const reload = IK.createKitchen({ storage: s.storage, today: () => '2026-12-10' });
  assert.deepStrictEqual(strip(reload.exportData()), strip(json));
  b.resetData();
  assert.deepStrictEqual(b.getPreferences(), []);
  assert.deepStrictEqual(b.getFeedback(), []);
  assert.deepStrictEqual(b.getFridge(), []);
  assert.strictEqual(b.getProfile().sideCount, 2, '프로필은 유지');
});

test('이벤트 구독·storage-error', () => {
  const failing = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => {} };
  const { k } = make('2026-12-01', { storage: failing });
  const events = [];
  const off = k.subscribe((e) => events.push(e.type));
  k.setPreference('bulgogi', 'like');
  assert.ok(events.includes('preferences-changed'));
  assert.ok(events.includes('storage-error'));
  assert.strictEqual(k.getPreference('bulgogi').rating, 'like', '메모리에는 반영');
  k.getMeal('2026-12-01');
  k.regenerate('2026-12-02', { mode: 'soup' });
  assert.ok(events.includes('meal-changed'));
  off();
  const n = events.length;
  k.setPreference('bulgogi', 'love');
  assert.strictEqual(events.length, n);
});

test('레시피 인분 환산·타이머', () => {
  const { k } = make();
  const r = k.getRecipe('beef-seaweed-soup', { servings: 4 });
  assert.strictEqual(r.servings, 4);
  assert.strictEqual(r.ingredients.find((x) => x.ingredientId === 'beef').amount, 120);
  assert.ok(r.steps.some((s) => s.timerSec === 1200));
  assert.ok(r.steps.every((s) => s.timerSec === undefined || s.timerSec > 0));
  assert.throws(() => k.getRecipe('beef-seaweed-soup', { servings: 0 }), codeIs('INVALID_INPUT'));
});
