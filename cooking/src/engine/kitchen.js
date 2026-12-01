// Ian's Kitchen 엔진 — 식단 생성·취향·기록·장보기·냉장고·영양·백업 (docs/interface.md)
// 일반 스크립트(ES Module 아님). data/*.js 다음에 로드한다. DOM·window·localStorage를 직접 쓰지 않는다.
(function (root) {
  'use strict';
  const IK = (root.IanKitchen = root.IanKitchen || { data: {}, engine: {} });
  IK.data = IK.data || {};
  IK.engine = IK.engine || {};

  // ───────── 상수 ─────────
  const PREFIX = 'ik:v1:';
  const DEFAULT_SEED = 20261201;
  const MIN_YEAR = 2000;
  const MAX_YEAR = 2100;
  const SLOTS = ['soup', 'main', 'side', 'rice', 'fruit'];
  const RATINGS = ['love', 'like', 'neutral', 'dislike', 'never'];
  const PREF_SCORE = { love: 3, like: 1.5, neutral: 0, dislike: -3, never: 0 };
  const EATING = { ate_well: 1, again: 2, ate_little: -0.5, not_eaten: -1.5, different_recipe: -0.5 };
  const MODES = ['all', 'soup', 'main', 'sides', 'other', 'favorite', 'fridge', 'quick', 'random'];
  const PROTEINS = ['beef', 'pork', 'chicken', 'fish', 'egg', 'tofu', 'seafood', 'none'];
  const ING_CAT_ORDER = ['meat', 'seafood', 'vegetable', 'mushroom', 'egg_dairy', 'tofu_bean', 'grain', 'fruit', 'seasoning', 'etc'];
  const LEFTOVER_CATS = ['meat', 'seafood', 'vegetable', 'mushroom', 'tofu_bean'];
  const VEG_CATS = ['vegetable', 'mushroom'];
  const UNIT_G = { g: 1, ml: 1, '큰술': 15, '작은술': 5, '꼬집': 0.3 };
  const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  const SOUP_GAP = 6;
  const SOUP_GAP_RELAXED = 4;
  const SIDE_GAP = 3;
  const TOP_N = 5;

  const LABELS = {
    slot: { soup: '국/찌개', main: '메인 반찬', side: '반찬', rice: '밥', fruit: '과일' },
    rating: { love: '매우 좋아함', like: '좋아함', neutral: '보통', dislike: '싫어함', never: '먹지 못함' },
    eatingStatus: { ate_well: '잘 먹었어요', ate_little: '조금 먹었어요', not_eaten: '먹지 않았어요', again: '다시 만들어 주세요', different_recipe: '다른 조리법으로 해 주세요' },
    difficulty: { very_easy: '초간단', easy: '간편', normal: '일반', hard: '정성 요리' },
    season: { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울', all: '사계절' },
    protein: { beef: '소고기', pork: '돼지고기', chicken: '닭고기', fish: '생선', egg: '계란', tofu: '두부', seafood: '해산물', none: '채소' },
    ingredientCategory: { meat: '정육', seafood: '수산', vegetable: '채소', mushroom: '버섯', egg_dairy: '계란·유제품', tofu_bean: '두부·콩', grain: '곡류', fruit: '과일', seasoning: '양념', etc: '기타' },
    timeFilter: [{ max: 10, label: '초간단 10분' }, { max: 20, label: '간편 20분' }, { max: 30, label: '일반 30분' }, { max: null, label: '정성 요리 40분+' }]
  };
  const CATEGORIES = [
    { id: 'soup', label: '국/찌개' }, { id: 'meat', label: '고기' }, { id: 'fish', label: '생선' },
    { id: 'egg', label: '계란' }, { id: 'tofu', label: '두부' }, { id: 'vegetable', label: '채소·나물' },
    { id: 'stir_fry', label: '볶음' }, { id: 'braise', label: '조림' }, { id: 'grill', label: '구이' },
    { id: 'noodle', label: '면·떡' }, { id: 'rice', label: '밥' }, { id: 'snack', label: '전·간식' }, { id: 'fruit', label: '과일' }
  ];
  const EXPECT_LABEL = { love: '매우 좋아할 것 같아요', like: '좋아할 것 같아요', neutral: '보통일 것 같아요', dislike: '잘 안 먹을 수도 있어요', never: '먹지 못해요' };
  const DEFAULT_PROFILE = { name: '이안', ageYears: 5, heightCm: 110, servings: 1, sideCount: 3, allergens: [], excludedIngredientIds: [] };
  // 유치원 메뉴 이름 → 단백질 추정 (ENG-001 명세)
  const DAYCARE_PROTEIN = [
    [['오리'], 'none'], [['돈육', '제육', '돼지', '돈까스'], 'pork'], [['닭', '치킨'], 'chicken'],
    [['소고기', '설렁탕'], 'beef'], [['새우', '바지락'], 'seafood'], [['명태', '북어'], 'fish'],
    [['두부'], 'tofu'], [['달걀', '계란'], 'egg']
  ];

  class KitchenError extends Error {
    constructor(code, message) {
      super(message);
      this.name = 'KitchenError';
      this.code = code;
    }
  }
  const fail = (code, msg) => { throw new KitchenError(code, msg); };

  // ───────── 유틸 ─────────
  const pad = (x) => (x < 10 ? '0' : '') + x;
  const round1 = (x) => Math.round(x * 10) / 10;
  const round2 = (x) => Math.round(x * 100) / 100;
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const nameKey = (s) => String(s).replace(/\s+/g, '');
  const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

  function toDays(s) {
    const m = typeof s === 'string' ? DATE_RE.exec(s) : null;
    if (!m) return NaN;
    const y = +m[1], mo = +m[2], d = +m[3];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return NaN;
    return Math.round(dt.getTime() / 86400000);
  }
  function fromDays(n) {
    const dt = new Date(n * 86400000);
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }
  const dowOf = (n) => new Date(n * 86400000).getUTCDay(); // 0=일
  const mondayIdx = (n) => (dowOf(n) + 6) % 7; // 0=월
  function checkDate(s) {
    const n = toDays(s);
    if (isNaN(n)) fail('INVALID_DATE', '날짜 형식이 올바르지 않아요 (YYYY-MM-DD)');
    const y = +s.slice(0, 4);
    if (y < MIN_YEAR || y > MAX_YEAR) fail('INVALID_DATE', MIN_YEAR + '~' + MAX_YEAR + '년 사이의 날짜만 쓸 수 있어요');
    return n;
  }
  function seasonOf(month) {
    if (month >= 3 && month <= 5) return 'spring';
    if (month >= 6 && month <= 8) return 'summer';
    if (month >= 9 && month <= 11) return 'autumn';
    return 'winter';
  }
  function systemToday() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function makeRng(seedNum) {
    let a = seedNum >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function roundQty(q, unit) {
    if (unit === 'g' || unit === 'ml') return Math.max(1, Math.ceil(q - 1e-9));
    return Math.max(0.25, Math.ceil(q * 4 - 1e-9) / 4);
  }
  const fmtQty = (q, unit) => String(Math.round(q * 100) / 100) + unit;
  function memoryStorage() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); }
    };
  }

  // ───────── 데이터 준비 (1회) ─────────
  let PREPARED = null;
  function prepareData() {
    if (PREPARED) return PREPARED;
    const d = IK.data;
    if (!d.allergens || !d.ingredients || !d.foods || !d.recipes || !d.seasons) {
      throw new Error('IanKitchen: src/engine/data/*.js 를 kitchen.js 보다 먼저 로드해야 합니다');
    }
    const ingById = new Map();
    const publicIng = new Map();
    for (const ing of d.ingredients) {
      ingById.set(ing.id, ing);
      publicIng.set(ing.id, { id: ing.id, name: ing.name, category: ing.category, unit: ing.unit, allergens: ing.allergens.slice(), seasonMonths: ing.seasonMonths.slice() });
    }
    const grams = (amount, unit, ing) => amount * (UNIT_G[unit] !== undefined ? UNIT_G[unit] : (ing._w || 50));
    const foods = [];
    const foodById = new Map();
    const meta = new Map();
    const bySlot = { soup: [], main: [], side: [], rice: [], fruit: [] };
    const recipeById = new Map();
    for (const f of d.foods) {
      const allergenSet = new Set();
      const n = [0, 0, 0, 0, 0, 0, 0];
      const allIng = [], mainIng = [], vegIng = [];
      for (const it of f.ingredients) {
        const ing = ingById.get(it.ingredientId);
        if (!ing) throw new Error('IanKitchen: ' + f.id + ' 에 알 수 없는 재료 ' + it.ingredientId);
        ing.allergens.forEach((a) => allergenSet.add(a));
        const g = grams(it.amount, it.unit, ing);
        for (let k = 0; k < 7; k++) n[k] += (ing._n[k] * g) / 100;
        allIng.push(ing.id);
        if (ing.category !== 'seasoning') mainIng.push(ing.id);
        if (VEG_CATS.includes(ing.category)) vegIng.push(ing.id);
      }
      const servings = 2;
      const nutrition = {
        kcal: Math.round(n[0] / servings), protein: round1(n[1] / servings), carbs: round1(n[2] / servings), fat: round1(n[3] / servings),
        calcium: Math.round(n[4] / servings), iron: round1(n[5] / servings), fiber: round1(n[6] / servings), estimated: true
      };
      const food = {
        id: f.id, name: f.name, slot: f.slot, category: f.category, emoji: f.emoji, description: f.description,
        ingredients: f.ingredients.map((it) => ({ ingredientId: it.ingredientId, amount: it.amount, unit: it.unit })),
        tags: f.tags.slice(), season: f.season.slice(), protein: f.protein, colors: f.colors.slice(),
        cookingTime: f.cookingTime, difficulty: f.difficulty,
        allergens: Array.from(allergenSet).sort((a, b) => a - b), nutrition
      };
      foods.push(food);
      foodById.set(food.id, food);
      bySlot[food.slot].push(food);
      meta.set(food.id, {
        allIng, mainIng, vegIng, key: nameKey(food.name), seasons: new Set(food.season),
        search: nameKey([food.name, food.description, food.tags.join(' '), allIng.map((id) => ingById.get(id).name).join(' ')].join(' ')).toLowerCase()
      });
      const rd = d.recipes[f.id];
      if (!rd) throw new Error('IanKitchen: 레시피 없음 ' + f.id);
      recipeById.set(f.id, {
        id: 'recipe-' + f.id, foodId: f.id, servings,
        ingredients: f.ingredients.map((it) => ({ ingredientId: it.ingredientId, name: ingById.get(it.ingredientId).name, amount: it.amount, unit: it.unit, note: it.note || '' })),
        steps: rd[0].map((s, i) => {
          const p = s.lastIndexOf('|');
          const st = { order: i + 1, text: p > 0 ? s.slice(0, p) : s };
          if (p > 0) st.timerSec = Number(s.slice(p + 1));
          return st;
        }),
        storageMethod: rd[1], fridgeOk: rd[2].includes('R'), freezerOk: rd[2].includes('F'),
        childNotes: rd[3],
        substitutes: rd[4] ? rd[4].split('|').map((x) => { const [from, to] = x.split('>'); return { from, to }; }) : [],
        nutrition
      });
    }
    const seasons = new Map(d.seasons.map((s) => [s.month, s]));
    PREPARED = { ingById, publicIng, foods, foodById, meta, bySlot, recipeById, seasons, allergens: d.allergens, daycare: d.daycare || {} };
    return PREPARED;
  }

  // ───────── Kitchen ─────────
  function createKitchen(options) {
    options = options || {};
    const D = prepareData();
    const storage = options.storage || memoryStorage();
    const todayFn = typeof options.today === 'function' ? options.today : systemToday;
    const seed = Number.isFinite(options.seed) ? Math.floor(options.seed) : DEFAULT_SEED;
    const listeners = new Set();

    let profile, prefs, feedback, fridge, purchased, daycareOv, meals;
    let safeCache = null;
    let fbCache = null;
    let fbDates = null;

    // ── 이벤트 · 저장 ──
    function emit(type, payload) {
      for (const fn of Array.from(listeners)) {
        try { fn({ type, payload: payload === undefined ? null : payload }); } catch (e) { /* 리스너 오류는 무시 */ }
      }
    }
    function persist(key, value) {
      try { storage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch (e) {
        emit('storage-error', { key: PREFIX + key, message: '저장 공간이 부족해 브라우저에 저장하지 못했어요 (이번 접속 동안은 유지돼요)' });
        return false;
      }
    }
    function unpersist(key) { try { storage.removeItem(PREFIX + key); } catch (e) { /* 무시 */ } }
    function readJSON(key) {
      try { const s = storage.getItem(PREFIX + key); return s == null ? null : JSON.parse(s); } catch (e) { return null; }
    }
    const persistProfile = () => persist('profile', profile);
    const persistPrefs = () => persist('preferences', Array.from(prefs.values()));
    const persistFeedback = () => persist('feedback', feedback);
    const persistFridge = () => persist('fridge', Array.from(fridge.values()));
    const persistPurchased = () => persist('purchased', Array.from(purchased).sort());
    const persistDaycare = () => persist('daycare', daycareOv);
    const persistYear = (y) => persist('meals:' + y, meals.get(y));
    const persistYears = () => persist('meal-years', Array.from(meals.keys()).sort((a, b) => a - b));

    // ── 검증 · 정리 ──
    function sanitizeProfile(patch, base) {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('INVALID_INPUT', '프로필 형식이 올바르지 않아요');
      const p = clone(base);
      const has = (k) => Object.prototype.hasOwnProperty.call(patch, k) && patch[k] !== undefined;
      if (has('name')) {
        if (typeof patch.name !== 'string' || !patch.name.trim() || patch.name.length > 20) fail('INVALID_INPUT', '이름은 1~20자로 입력해 주세요');
        p.name = patch.name.trim();
      }
      const num = (k, min, max, msg) => {
        if (!has(k)) return;
        const v = Number(patch[k]);
        if (typeof patch[k] === 'boolean' || !Number.isFinite(v) || v < min || v > max) fail('INVALID_INPUT', msg);
        p[k] = v;
      };
      num('ageYears', 0, 18, '나이는 0~18 사이로 입력해 주세요');
      num('heightCm', 40, 200, '키는 40~200cm 사이로 입력해 주세요');
      num('servings', 0.5, 10, '인분은 0.5~10 사이로 입력해 주세요');
      if (has('sideCount')) {
        if (patch.sideCount !== 2 && patch.sideCount !== 3) fail('INVALID_INPUT', '반찬 수는 2 또는 3만 고를 수 있어요');
        p.sideCount = patch.sideCount;
      }
      if (has('allergens')) {
        if (!Array.isArray(patch.allergens) || patch.allergens.some((a) => !Number.isInteger(a) || a < 1 || a > 19)) fail('INVALID_INPUT', '알레르기 번호는 1~19 사이여야 해요');
        p.allergens = Array.from(new Set(patch.allergens)).sort((a, b) => a - b);
      }
      if (has('excludedIngredientIds')) {
        if (!Array.isArray(patch.excludedIngredientIds) || patch.excludedIngredientIds.some((id) => !D.ingById.has(id))) fail('INVALID_INPUT', '알 수 없는 재료가 제외 목록에 있어요');
        p.excludedIngredientIds = Array.from(new Set(patch.excludedIngredientIds));
      }
      return p;
    }
    function sanitizePref(x) {
      if (!x || !D.foodById.has(x.foodId) || !RATINGS.includes(x.rating)) return null;
      return { foodId: x.foodId, rating: x.rating, memo: typeof x.memo === 'string' ? x.memo : '', updatedAt: String(x.updatedAt || '') };
    }
    function sanitizeFeedback(x) {
      if (!x || isNaN(toDays(x.date)) || !D.foodById.has(x.foodId) || !(x.eatingStatus in EATING)) return null;
      const rating = Number.isInteger(x.rating) && x.rating >= 1 && x.rating <= 5 ? x.rating : null;
      return { date: x.date, foodId: x.foodId, eatingStatus: x.eatingStatus, rating, memo: typeof x.memo === 'string' ? x.memo : '', createdAt: String(x.createdAt || '') };
    }
    function sanitizeFridge(x) {
      if (!x || !D.ingById.has(x.ingredientId)) return null;
      const q = Number(x.quantity);
      if (!Number.isFinite(q) || q < 0) return null;
      const exp = x.expiryDate && !isNaN(toDays(x.expiryDate)) ? x.expiryDate : null;
      return { ingredientId: x.ingredientId, quantity: q, unit: typeof x.unit === 'string' && x.unit ? x.unit : D.ingById.get(x.ingredientId).unit, expiryDate: exp };
    }
    function sanitizeMeal(ds, m) {
      if (!m || typeof m !== 'object') throw new Error(ds + ' 식단 형식 오류');
      const chk = (id, slot) => {
        if (id == null) return null;
        const f = D.foodById.get(id);
        if (!f || f.slot !== slot) throw new Error(ds + ' 의 음식 ' + id + ' 을(를) 알 수 없어요');
        return id;
      };
      if (!Array.isArray(m.sides)) throw new Error(ds + ' 반찬 형식 오류');
      return {
        soup: chk(m.soup, 'soup'), main: chk(m.main, 'main'), sides: m.sides.map((s) => chk(s, 'side')).filter(Boolean),
        rice: chk(m.rice, 'rice'), fruit: chk(m.fruit, 'fruit'),
        status: m.status === 'planned' ? 'planned' : 'locked',
        warnings: Array.isArray(m.warnings) ? m.warnings.map(String) : [],
        r: Number.isInteger(m.r) ? m.r : 0
      };
    }
    function sanitizeYear(y, obj) {
      if (!obj || typeof obj !== 'object') throw new Error(y + '년 식단 형식 오류');
      const out = {};
      for (const ds of Object.keys(obj)) {
        if (isNaN(toDays(ds)) || ds.slice(0, 4) !== String(y)) throw new Error('잘못된 날짜 ' + ds);
        out[ds] = sanitizeMeal(ds, obj[ds]);
      }
      return out;
    }

    // ── 불러오기 ──
    function resetState() {
      profile = clone(DEFAULT_PROFILE);
      prefs = new Map(); feedback = []; fridge = new Map(); purchased = new Set(); daycareOv = {}; meals = new Map();
      invalidate();
    }
    function invalidate() { safeCache = null; fbCache = null; fbDates = null; }
    function load() {
      resetState();
      const p = readJSON('profile');
      if (p) { try { profile = sanitizeProfile(p, DEFAULT_PROFILE); } catch (e) { profile = clone(DEFAULT_PROFILE); } }
      (readJSON('preferences') || []).forEach((x) => { const s = sanitizePref(x); if (s) prefs.set(s.foodId, s); });
      (readJSON('feedback') || []).forEach((x) => { const s = sanitizeFeedback(x); if (s) feedback.push(s); });
      (readJSON('fridge') || []).forEach((x) => { const s = sanitizeFridge(x); if (s) fridge.set(s.ingredientId, s); });
      (readJSON('purchased') || []).forEach((id) => { if (D.ingById.has(id)) purchased.add(id); });
      const dc = readJSON('daycare');
      if (dc && typeof dc === 'object' && !Array.isArray(dc)) daycareOv = dc;
      const years = readJSON('meal-years');
      if (Array.isArray(years)) {
        for (const y of years) {
          try { const obj = readJSON('meals:' + y); if (obj) meals.set(+y, sanitizeYear(+y, obj)); } catch (e) { /* 손상된 해는 다시 생성 */ }
        }
      }
    }
    load();

    // ── 파생 상태 ──
    const todayN = () => checkDate(todayFn());
    const prefOf = (id) => prefs.get(id) || null;
    const prefScore = (id) => { const p = prefs.get(id); return p ? PREF_SCORE[p.rating] : 0; };
    function safeMap() {
      if (safeCache) return safeCache;
      safeCache = new Map();
      const al = new Set(profile.allergens);
      const ex = new Set(profile.excludedIngredientIds);
      for (const f of D.foods) {
        let reason = null;
        if (f.allergens.some((a) => al.has(a))) reason = 'ALLERGEN';
        else if (D.meta.get(f.id).allIng.some((id) => ex.has(id))) reason = 'EXCLUDED';
        else if (prefs.has(f.id) && prefs.get(f.id).rating === 'never') reason = 'NEVER';
        safeCache.set(f.id, reason);
      }
      return safeCache;
    }
    const isSafe = (id) => safeMap().get(id) === null;
    function fbStats() {
      if (fbCache) return fbCache;
      fbCache = new Map();
      fbDates = new Set();
      const byFood = new Map();
      for (const fb of feedback) {
        fbDates.add(fb.date);
        if (!byFood.has(fb.foodId)) byFood.set(fb.foodId, []);
        byFood.get(fb.foodId).push(EATING[fb.eatingStatus]);
      }
      for (const [id, arr] of byFood) {
        const last = arr.slice(-10);
        fbCache.set(id, { avg: last.reduce((a, b) => a + b, 0) / last.length, count: arr.length });
      }
      return fbCache;
    }
    const fbAvg = (id) => { const s = fbStats().get(id); return s ? s.avg : null; };
    const hasFeedback = (ds) => { fbStats(); return fbDates.has(ds); };
    function fridgeActive() {
      const tn = todayN();
      const set = new Set();
      for (const it of fridge.values()) {
        if (it.quantity > 0 && !(it.expiryDate && toDays(it.expiryDate) < tn)) set.add(it.ingredientId);
      }
      return set;
    }
    function daycareFor(ds) {
      if (Object.prototype.hasOwnProperty.call(daycareOv, ds)) {
        const v = daycareOv[ds];
        return Array.isArray(v) && v.length ? v.slice() : null;
      }
      const v = D.daycare[ds];
      return Array.isArray(v) && v.length ? v.slice() : null;
    }
    function daycareProteins(items) {
      const set = new Set();
      for (const name of items || []) {
        for (const [keys, p] of DAYCARE_PROTEIN) {
          if (keys.some((k) => name.includes(k))) { if (p !== 'none') set.add(p); break; }
        }
      }
      return set;
    }

    // ── 식단 저장소 ──
    function getStored(n) {
      const ds = fromDays(n);
      const ym = meals.get(+ds.slice(0, 4));
      return ym ? ym[ds] : undefined;
    }
    function ensureYear(y) { if (!meals.has(y)) generateYear(y); }
    function ensureDay(n) { ensureYear(+fromDays(n).slice(0, 4)); return getStored(n); }
    function effectiveStatus(n, m) {
      if (n < todayN()) return 'done';
      if (hasFeedback(fromDays(n))) return 'done';
      return m.status;
    }
    const dishIds = (m) => [m.soup, m.main].concat(m.sides, [m.rice, m.fruit]).filter(Boolean);

    // ── 생성 엔진 ──
    function buildCtx(n, opts) {
      const ds = fromDays(n);
      const month = +ds.slice(5, 7);
      const back = [null], fwd = [null];
      for (let k = 1; k <= 14; k++) back.push(getStored(n - k) || null);
      for (let k = 1; k <= SOUP_GAP; k++) {
        const m = getStored(n + k);
        fwd.push(m && !(opts.pending && opts.pending(n + k)) ? m : null);
      }
      const soupDist = new Map(), sideDist = new Map(), count14 = new Map();
      const setMin = (map, id, k) => { if (!map.has(id) || map.get(id) > k) map.set(id, k); };
      const inc = (id) => count14.set(id, (count14.get(id) || 0) + 1);
      for (let k = 1; k <= 14; k++) {
        const m = back[k];
        if (!m) continue;
        if (m.soup) { setMin(soupDist, m.soup, k); inc(m.soup); }
        if (m.main) inc(m.main);
        m.sides.forEach((s) => { setMin(sideDist, s, k); inc(s); });
        if (m.rice) inc(m.rice);
        if (m.fruit) inc(m.fruit);
      }
      for (let k = 1; k <= SOUP_GAP; k++) {
        const m = fwd[k];
        if (!m) continue;
        if (m.soup) setMin(soupDist, m.soup, k);
        m.sides.forEach((s) => setMin(sideDist, s, k));
      }
      const protein = (id) => (id ? D.foodById.get(id).protein : null);
      const recentProteins = new Set();
      for (let k = 1; k <= 3; k++) if (back[k] && back[k].main) recentProteins.add(protein(back[k].main));
      const weekProteins = new Set();
      for (let k = 1; k <= mondayIdx(n); k++) if (back[k] && back[k].main) weekProteins.add(protein(back[k].main));
      const prevIngs = new Set();
      if (back[1]) dishIds(back[1]).forEach((id) => D.meta.get(id).mainIng.forEach((i) => prevIngs.add(i)));
      const dc = daycareFor(ds);
      return {
        n, ds, month, season: seasonOf(month), back, fwd, soupDist, sideDist, count14,
        prevMain: back[1] ? back[1].main : null, nextMain: fwd[1] ? fwd[1].main : null,
        prevProtein: back[1] && back[1].main ? protein(back[1].main) : null,
        recentProteins, weekProteins, prevIngs,
        dcKeys: new Set((dc || []).map(nameKey)), dcProteins: daycareProteins(dc)
      };
    }

    function makeFilter(slot, ctx, meal, opts) {
      const maxTime = opts.mode === 'quick' ? (opts.maxTime || 30) : (opts.maxTime || null);
      const timed = slot === 'soup' || slot === 'main' || slot === 'side';
      const fridgeIds = opts.mode === 'fridge' ? fridgeActive() : null;
      const exclude = opts.exclude || null;
      return function passes(f, rx) {
        const m = D.meta.get(f.id);
        if (!isSafe(f.id)) return false;
        if (ctx.dcKeys.has(m.key)) return false;
        if (slot === 'side' && meal.sides.includes(f.id)) return false;
        if (slot === 'main' && (f.id === ctx.prevMain || f.id === ctx.nextMain)) return false;
        if (!rx.season && !m.seasons.has('all') && !m.seasons.has(ctx.season)) return false;
        if (slot === 'soup') {
          const d = ctx.soupDist.get(f.id);
          if (d !== undefined && d <= (rx.gap ? SOUP_GAP_RELAXED : SOUP_GAP)) return false;
        }
        if (slot === 'side' && !rx.gap) {
          const d = ctx.sideDist.get(f.id);
          if (d !== undefined && d <= SIDE_GAP) return false;
        }
        if (exclude && !rx.exclude && exclude.has(f.id)) return false;
        if (maxTime && timed && !rx.time && f.cookingTime > maxTime) return false;
        if (fridgeIds && !rx.fridge && (slot === 'soup' || slot === 'main') && !m.mainIng.some((id) => fridgeIds.has(id))) return false;
        return true;
      };
    }

    function scoreFood(f, slot, ctx, meal, opts, fridgeIds) {
      const m = D.meta.get(f.id);
      let s = prefScore(f.id) * (opts.mode === 'favorite' ? 2 : 1);
      const fa = fbAvg(f.id);
      if (fa !== null) s += fa;
      if (m.seasons.has(ctx.season)) s += 1;
      if (slot === 'main') {
        if (ctx.prevProtein && f.protein !== ctx.prevProtein) s += 1;
        if (ctx.recentProteins.has(f.protein)) s -= 1;
        if (f.protein !== 'none' && ctx.dcProteins.has(f.protein)) s -= 1;
        if ((f.protein === 'fish' || f.protein === 'egg' || f.protein === 'tofu') && !ctx.weekProteins.has(f.protein)) s += 1;
      }
      if (slot === 'side' && meal.sides.length) {
        const used = new Set();
        meal.sides.forEach((id) => D.foodById.get(id).colors.forEach((c) => used.add(c)));
        if (f.colors.some((c) => !used.has(c))) s += 0.5;
      }
      if (m.mainIng.some((id) => ctx.prevIngs.has(id))) s += 0.5;
      s -= 0.7 * (ctx.count14.get(f.id) || 0);
      if (fridgeIds && m.mainIng.length) {
        s += (3 * m.mainIng.filter((id) => fridgeIds.has(id)).length) / m.mainIng.length;
      }
      return s;
    }

    const RELAX = [
      ['exclude', () => '지금과 다른 후보가 부족해 같은 음식도 포함했어요'],
      ['season', (slot) => LABELS.slot[slot] + ' 제철 후보가 부족해 다른 계절 음식도 골랐어요'],
      ['fridge', () => '냉장고 재료로 만들 수 있는 음식이 없어 일반 음식으로 골랐어요'],
      ['time', (slot, opts) => (opts.mode === 'quick' ? (opts.maxTime || 30) : opts.maxTime) + '분 이내 ' + LABELS.slot[slot] + ' 후보가 없어 더 오래 걸리는 음식도 골랐어요'],
      ['gap', (slot) => (slot === 'soup' ? '국 후보가 부족해 간격을 4일로 줄였어요' : '반찬 후보가 부족해 최근 3일 안의 반찬도 골랐어요')]
    ];

    function pick(slot, ctx, meal, opts, rng, warnings) {
      const passes = makeFilter(slot, ctx, meal, opts);
      const pool = D.bySlot[slot];
      const rx = {};
      let list = pool.filter((f) => passes(f, rx));
      for (const [key, msg] of RELAX) {
        if (list.length) break;
        if (key === 'gap' && slot !== 'soup' && slot !== 'side') continue;
        if (key === 'exclude' && !opts.exclude) continue;
        if (key === 'fridge' && opts.mode !== 'fridge') continue;
        if (key === 'time' && !(opts.mode === 'quick' || opts.maxTime)) continue;
        rx[key] = true;
        list = pool.filter((f) => passes(f, rx));
        if (list.length) warnings.push(msg(slot, opts));
      }
      if (!list.length) {
        warnings.push(LABELS.slot[slot] + ' 후보가 없어요 (알레르기·먹지 못함·제외 재료 설정을 확인해 주세요)');
        return null;
      }
      if (opts.mode === 'random') return list[Math.floor(rng() * list.length)].id;
      const fridgeIds = opts.mode === 'fridge' ? fridgeActive() : null;
      const scored = list.map((f) => ({ id: f.id, s: scoreFood(f, slot, ctx, meal, opts, fridgeIds) }));
      scored.sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1));
      const top = scored.slice(0, TOP_N);
      const min = top[top.length - 1].s;
      const weights = top.map((x) => x.s - min + 1);
      const total = weights.reduce((a, b) => a + b, 0);
      let r = rng() * total;
      for (let i = 0; i < top.length; i++) { r -= weights[i]; if (r < 0) return top[i].id; }
      return top[top.length - 1].id;
    }

    function dayRng(ds, salt) { return makeRng(hashStr(seed + ':' + ds + ':' + salt)); }

    // slots: Set('soup','main','sides','rice','fruit'). base 식단의 나머지 슬롯은 유지.
    function composeDay(n, opts) {
      const ctx = buildCtx(n, opts);
      const base = opts.base || null;
      const meal = base
        ? { soup: base.soup, main: base.main, sides: base.sides.slice(), rice: base.rice, fruit: base.fruit, status: base.status, warnings: [], r: base.r || 0 }
        : { soup: null, main: null, sides: [], rice: null, fruit: null, status: 'planned', warnings: [], r: 0 };
      const slots = opts.slots;
      const rng = dayRng(ctx.ds, opts.salt !== undefined ? opts.salt : meal.r);
      const w = [];
      if (slots.has('soup')) meal.soup = pick('soup', ctx, meal, opts, rng, w);
      if (slots.has('main')) meal.main = pick('main', ctx, meal, opts, rng, w);
      if (slots.has('sides')) {
        meal.sides = [];
        for (let i = 0; i < profile.sideCount; i++) {
          const id = pick('side', ctx, meal, opts, rng, w);
          if (!id) break;
          meal.sides.push(id);
        }
      }
      if (slots.has('rice')) meal.rice = pick('rice', ctx, meal, opts, rng, w);
      if (slots.has('fruit')) meal.fruit = pick('fruit', ctx, meal, opts, rng, w);
      meal.warnings = Array.from(new Set(w));
      return meal;
    }
    const ALL_SLOTS = new Set(['soup', 'main', 'sides', 'rice', 'fruit']);

    // 한 슬롯만 다시 뽑기 (안전 강제·검증용). meal을 직접 고친다. 성공하면 true.
    function repickSlot(n, meal, slot, index) {
      const ctx = buildCtx(n, {});
      const w = [];
      const rng = dayRng(ctx.ds, 'fix:' + slot + ':' + index + ':' + (meal.r || 0));
      if (slot === 'side') {
        const rest = meal.sides.filter((_, i) => i !== index);
        const id = pick('side', ctx, { sides: rest }, {}, rng, w);
        if (id) meal.sides[index] = id; else meal.sides.splice(index, 1);
      } else {
        meal[slot] = pick(slot, ctx, meal, {}, rng, w);
      }
      meal.warnings = Array.from(new Set(meal.warnings.concat(w)));
      return w.length === 0;
    }

    // 하드 규칙 위반 목록 (뒤쪽 이력 기준)
    function violations(n, meal) {
      const out = [];
      const ds = fromDays(n);
      const dcKeys = new Set((daycareFor(ds) || []).map(nameKey));
      const bad = (id) => !isSafe(id) || dcKeys.has(D.meta.get(id).key);
      const back = [null];
      for (let k = 1; k <= SOUP_GAP; k++) back.push(getStored(n - k) || null);
      if (meal.soup && (bad(meal.soup) || back.some((m, k) => m && k >= 1 && m.soup === meal.soup))) out.push(['soup', 0]);
      if (meal.main && (bad(meal.main) || (back[1] && back[1].main === meal.main))) out.push(['main', 0]);
      meal.sides.forEach((id, i) => {
        const dup = meal.sides.indexOf(id) !== i;
        const recent = back.some((m, k) => m && k >= 1 && k <= SIDE_GAP && m.sides.includes(id));
        if (bad(id) || dup || recent) out.push(['side', i]);
      });
      if (meal.rice && bad(meal.rice)) out.push(['rice', 0]);
      if (meal.fruit && bad(meal.fruit)) out.push(['fruit', 0]);
      return out;
    }
    function fixViolations(n, meal) {
      const v = violations(n, meal);
      for (let i = v.length - 1; i >= 0; i--) repickSlot(n, meal, v[i][0], v[i][1]); // 반찬은 뒤 인덱스부터
      return v.length > 0;
    }

    function generateYear(y) {
      const obj = {};
      meals.set(y, obj);
      const start = toDays(y + '-01-01'), end = toDays(y + '-12-31');
      for (let n = start; n <= end; n++) obj[fromDays(n)] = composeDay(n, { slots: ALL_SLOTS });
      for (let n = start; n <= end; n++) fixViolations(n, obj[fromDays(n)]); // 생성 후 검증
      persistYear(y);
      persistYears();
    }

    // 오늘 이후 식단의 안전 위반(알레르기·never·제외 재료) 강제 수정 — locked 포함, 과거 제외
    function enforceSafety() {
      const tn = todayN();
      const fixed = [];
      const years = Array.from(meals.keys()).sort((a, b) => a - b);
      for (const y of years) {
        const obj = meals.get(y);
        let touched = false;
        for (const ds of Object.keys(obj).sort()) {
          const n = toDays(ds);
          if (n < tn) continue;
          const m = obj[ds];
          const unsafe = [];
          if (m.soup && !isSafe(m.soup)) unsafe.push(['soup', 0]);
          if (m.main && !isSafe(m.main)) unsafe.push(['main', 0]);
          m.sides.forEach((id, i) => { if (!isSafe(id)) unsafe.push(['side', i]); });
          if (m.rice && !isSafe(m.rice)) unsafe.push(['rice', 0]);
          if (m.fruit && !isSafe(m.fruit)) unsafe.push(['fruit', 0]);
          if (!unsafe.length) continue;
          for (let i = unsafe.length - 1; i >= 0; i--) repickSlot(n, m, unsafe[i][0], unsafe[i][1]);
          fixed.push(ds);
          touched = true;
        }
        if (touched) persistYear(y);
      }
      if (fixed.length) emit('meal-changed', { dates: fixed.slice() });
      return fixed;
    }
    function refreshableCount() {
      const tn = todayN();
      let c = 0;
      for (const obj of meals.values()) {
        for (const ds of Object.keys(obj)) {
          if (toDays(ds) >= tn && obj[ds].status === 'planned' && !hasFeedback(ds)) c++;
        }
      }
      return c;
    }

    // ── 화면용 변환 ──
    function toDaily(n) {
      const m = ensureDay(n);
      return { date: fromDays(n), soup: m.soup, main: m.main, sides: m.sides.slice(), rice: m.rice, fruit: m.fruit, status: effectiveStatus(n, m), warnings: m.warnings.slice() };
    }
    function expectedFor(id) {
      const p = prefOf(id);
      const fa = fbAvg(id);
      let score = 3 + (p ? { love: 1.5, like: 0.8, neutral: 0, dislike: -1.2, never: -2 }[p.rating] : 0) + (fa !== null ? fa * 0.6 : 0);
      score = round1(Math.min(5, Math.max(1, score)));
      const rating = p ? p.rating : score >= 4.3 ? 'love' : score >= 3.6 ? 'like' : score >= 2.5 ? 'neutral' : 'dislike';
      return { rating, score, label: EXPECT_LABEL[rating] };
    }
    function dishesOf(m) {
      const out = [];
      const add = (slot, index, id) => out.push({ slot, index, food: id ? clone(D.foodById.get(id)) : null, expected: id ? expectedFor(id) : null });
      add('soup', 0, m.soup);
      add('main', 0, m.main);
      m.sides.forEach((id, i) => add('side', i, id));
      add('rice', 0, m.rice);
      add('fruit', 0, m.fruit);
      return out;
    }
    function totalTimeOf(m) {
      const times = [m.soup, m.main].concat(m.sides).filter(Boolean).map((id) => D.foodById.get(id).cookingTime);
      if (!times.length) return 0;
      const max = Math.max.apply(null, times);
      const rest = times.reduce((a, b) => a + b, 0) - max;
      return Math.ceil((max + rest * 0.3) / 5 - 1e-9) * 5;
    }
    function emptyNutrition() { return { kcal: 0, protein: 0, carbs: 0, fat: 0, calcium: 0, iron: 0, fiber: 0, estimated: true }; }
    const NUT_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'calcium', 'iron', 'fiber'];
    function roundNut(x) {
      const o = { estimated: true };
      NUT_KEYS.forEach((k) => { o[k] = k === 'kcal' || k === 'calcium' ? Math.round(x[k]) : round1(x[k]); });
      return o;
    }
    function dayNutritionRaw(m) {
      const t = emptyNutrition();
      const veg = new Set(), colors = new Set();
      for (const id of dishIds(m)) {
        const f = D.foodById.get(id);
        NUT_KEYS.forEach((k) => { t[k] += f.nutrition[k]; });
        D.meta.get(id).vegIng.forEach((v) => veg.add(v));
        if (f.slot !== 'rice' && f.slot !== 'fruit') f.colors.forEach((c) => colors.add(c));
      }
      return { t, veg, colors };
    }
    function fridgeQty(id, unit) {
      const it = fridge.get(id);
      if (!it || it.quantity <= 0) return null;
      if (it.expiryDate && toDays(it.expiryDate) < todayN()) return null;
      return it.unit === unit ? it.quantity : Infinity; // 단위가 다르면 "있음"으로 본다
    }
    // 여러 날 재료 합산 (원시값). key = id|unit
    function sumIngredients(mealList, includeSeasonings) {
      const map = new Map();
      for (const m of mealList) {
        for (const id of dishIds(m)) {
          const rec = D.recipeById.get(id);
          const factor = profile.servings / rec.servings;
          for (const it of rec.ingredients) {
            const ing = D.ingById.get(it.ingredientId);
            if (!includeSeasonings && ing.category === 'seasoning') continue;
            const key = it.ingredientId + '|' + it.unit;
            if (!map.has(key)) map.set(key, { ingredientId: it.ingredientId, name: ing.name, category: ing.category, unit: it.unit, raw: 0 });
            map.get(key).raw += it.amount * factor;
          }
        }
      }
      return Array.from(map.values());
    }
    function sortIngItems(arr) {
      return arr.sort((a, b) => ING_CAT_ORDER.indexOf(a.category) - ING_CAT_ORDER.indexOf(b.category) || a.name.localeCompare(b.name, 'ko') || (a.unit < b.unit ? -1 : 1));
    }
    function buildView(n) {
      const m = ensureDay(n);
      const ds = fromDays(n);
      const tn = todayN();
      const nr = dayNutritionRaw(m);
      const ingredients = sortIngItems(sumIngredients([m], false)).map((x) => {
        const q = roundQty(x.raw, x.unit);
        const fq = fridgeQty(x.ingredientId, x.unit);
        return { ingredientId: x.ingredientId, name: x.name, quantity: q, unit: x.unit, inFridge: fq !== null && fq >= q };
      });
      const nutrition = roundNut(nr.t);
      nutrition.vegetableCount = nr.veg.size;
      nutrition.colorCount = nr.colors.size;
      return {
        date: ds, weekday: WEEKDAY[dowOf(n)], isToday: n === tn, isPast: n < tn, status: effectiveStatus(n, m),
        dishes: dishesOf(m), totalTime: totalTimeOf(m), nutrition, ingredients,
        needsShopping: ingredients.some((x) => !x.inFridge),
        daycareLunch: daycareFor(ds), hasFeedback: hasFeedback(ds), warnings: m.warnings.slice()
      };
    }
    function assertFuture(n) {
      if (n < todayN()) fail('PAST_DATE', '지난 날짜의 식단은 바꿀 수 없어요');
    }
    function storeChanged(n) {
      persistYear(+fromDays(n).slice(0, 4));
      emit('meal-changed', { dates: [fromDays(n)] });
    }
    function normSlot(slot) {
      const s = slot === 'sides' ? 'side' : slot;
      if (!SLOTS.includes(s)) fail('INVALID_INPUT', '알 수 없는 칸이에요: ' + slot);
      return s;
    }
    function getFoodOrFail(id) {
      const f = D.foodById.get(id);
      if (!f) fail('UNKNOWN_FOOD', '없는 음식이에요: ' + id);
      return f;
    }
    function assertSafeFood(f) {
      const reason = safeMap().get(f.id);
      if (reason === 'ALLERGEN') {
        const names = f.allergens.filter((a) => profile.allergens.includes(a)).map((a) => D.allergens.find((x) => x.code === a).name);
        fail('ALLERGEN_CONFLICT', profile.name + '의 알레르기 성분(' + names.join(', ') + ')이 들어 있어요');
      }
      if (reason === 'EXCLUDED') {
        const names = D.meta.get(f.id).allIng.filter((id) => profile.excludedIngredientIds.includes(id)).map((id) => D.ingById.get(id).name);
        fail('ALLERGEN_CONFLICT', '제외한 재료(' + Array.from(new Set(names)).join(', ') + ')가 들어 있어요');
      }
      if (reason === 'NEVER') fail('NEVER_FOOD', '"먹지 못함"으로 표시한 음식이에요');
    }
    function optObj(o) {
      if (o === undefined || o === null) return {};
      if (typeof o !== 'object') fail('INVALID_INPUT', '옵션 형식이 올바르지 않아요');
      return o;
    }
    function posInt(v, def, max, name) {
      if (v === undefined || v === null) return def;
      if (!Number.isInteger(v) || v < 1 || v > max) fail('INVALID_INPUT', name + '은(는) 1~' + max + ' 사이 정수여야 해요');
      return v;
    }
    const pubIng = (id) => clone(D.publicIng.get(id));
    function reasonFor(f, ctx) {
      const p = prefOf(f.id);
      if (p && p.rating === 'love') return '이안이가 매우 좋아하는 음식이에요';
      if (p && p.rating === 'like') return '좋아하는 음식이에요';
      if (D.meta.get(f.id).seasons.has(ctx.season)) return '지금 제철 음식이에요';
      const fi = fridgeActive();
      if (D.meta.get(f.id).mainIng.some((id) => fi.has(id))) return '냉장고 재료로 만들 수 있어요';
      if (D.meta.get(f.id).mainIng.some((id) => ctx.prevIngs.has(id))) return '어제 남은 재료를 활용해요';
      if (!ctx.count14.get(f.id)) return '최근 2주 동안 안 먹었어요';
      return '규칙에 맞는 대체 메뉴예요';
    }
    function fridgeView(it) {
      const ing = D.ingById.get(it.ingredientId);
      const tn = todayN();
      const daysLeft = it.expiryDate ? toDays(it.expiryDate) - tn : null;
      const state = daysLeft === null ? 'none' : daysLeft < 0 ? 'expired' : daysLeft <= 3 ? 'soon' : 'ok';
      return { ingredientId: it.ingredientId, name: ing.name, category: ing.category, quantity: it.quantity, unit: it.unit, expiryDate: it.expiryDate, daysLeft, state };
    }
    function checkRange(start, end) {
      const a = checkDate(start), b = checkDate(end);
      if (a > b) fail('INVALID_INPUT', '시작 날짜가 끝 날짜보다 늦어요');
      if (b - a > 400) fail('INVALID_INPUT', '기간은 최대 400일까지 고를 수 있어요');
      return [a, b];
    }

    // ───────── 공개 메서드 ─────────
    const kitchen = {
      // 카탈로그
      getFoods(filter) {
        const f = optObj(filter);
        const q = f.query ? nameKey(f.query).toLowerCase() : '';
        return D.foods.filter((x) => {
          if (f.slot && x.slot !== normSlot(f.slot)) return false;
          if (f.category && x.category !== f.category) return false;
          if (f.season && !(x.season.includes(f.season) || x.season.includes('all'))) return false;
          if (f.maxTime && x.cookingTime > f.maxTime) return false;
          if (q && !D.meta.get(x.id).search.includes(q)) return false;
          return true;
        }).map(clone);
      },
      getFood(id) { const f = D.foodById.get(id); return f ? clone(f) : null; },
      getRecipe(foodId, opts) {
        const rec = D.recipeById.get(foodId);
        if (!rec) return null;
        const o = optObj(opts);
        const out = clone(rec);
        if (o.servings !== undefined && o.servings !== null) {
          const s = Number(o.servings);
          if (!Number.isFinite(s) || s <= 0 || s > 20) fail('INVALID_INPUT', '인분은 0보다 크고 20 이하여야 해요');
          const factor = s / rec.servings;
          out.servings = s;
          out.ingredients.forEach((it) => {
            const v = it.amount * factor;
            it.amount = it.unit === 'g' || it.unit === 'ml' ? Math.max(1, Math.round(v)) : Math.max(0.25, Math.round(v * 4) / 4);
          });
        }
        return out;
      },
      getIngredients() { return Array.from(D.publicIng.values()).map(clone); },
      getAllergens() { return clone(D.allergens); },
      getCategories() { return clone(CATEGORIES); },
      getSeasonInfo(month) {
        if (!Number.isInteger(month) || month < 1 || month > 12) fail('INVALID_INPUT', '월은 1~12 사이여야 해요');
        const s = D.seasons.get(month) || { ingredientIds: [], highlights: [] };
        const ids = s.ingredientIds.slice();
        for (const ing of D.ingById.values()) if (ing.seasonMonths.includes(month) && !ids.includes(ing.id)) ids.push(ing.id);
        return { month, season: seasonOf(month), ingredients: ids.filter((id) => D.publicIng.has(id)).map(pubIng), highlights: clone(s.highlights) };
      },

      // 프로필 · 취향
      getProfile() { return clone(profile); },
      updateProfile(patch) {
        profile = sanitizeProfile(patch, profile);
        safeCache = null;
        persistProfile();
        emit('profile-changed', clone(profile));
        const fixedDates = enforceSafety();
        return { profile: clone(profile), fixedDates, refreshableCount: refreshableCount() };
      },
      getPreferences() { return Array.from(prefs.values()).map(clone); },
      getPreference(foodId) { const p = prefs.get(foodId); return p ? clone(p) : null; },
      setPreference(foodId, rating, memo) {
        getFoodOrFail(foodId);
        if (!RATINGS.includes(rating)) fail('INVALID_INPUT', '선호도 값이 올바르지 않아요');
        if (memo !== undefined && memo !== null && (typeof memo !== 'string' || memo.length > 200)) fail('INVALID_INPUT', '메모는 200자 이내 글자로 입력해 주세요');
        const prev = prefs.get(foodId);
        const p = { foodId, rating, memo: typeof memo === 'string' ? memo : prev ? prev.memo : '', updatedAt: new Date().toISOString() };
        prefs.set(foodId, p);
        safeCache = null;
        persistPrefs();
        emit('preferences-changed', { foodId });
        const fixedDates = enforceSafety();
        return { preference: clone(p), fixedDates, refreshableCount: refreshableCount() };
      },
      removePreference(foodId) {
        getFoodOrFail(foodId);
        if (prefs.delete(foodId)) {
          safeCache = null;
          persistPrefs();
          emit('preferences-changed', { foodId });
        }
        return { fixedDates: enforceSafety(), refreshableCount: refreshableCount() };
      },
      refreshFutureMeals() {
        const tn = todayN();
        const pending = new Set();
        for (const obj of meals.values()) {
          for (const ds of Object.keys(obj)) {
            const n = toDays(ds);
            if (n >= tn && obj[ds].status === 'planned' && !hasFeedback(ds)) pending.add(n);
          }
        }
        const order = Array.from(pending).sort((a, b) => a - b);
        const updated = [];
        const touchedYears = new Set();
        const isPending = (x) => pending.has(x);
        for (const n of order) {
          const old = getStored(n);
          const meal = composeDay(n, { slots: ALL_SLOTS, pending: isPending, salt: old.r || 0 });
          meal.r = old.r || 0;
          pending.delete(n);
          const ds = fromDays(n);
          meals.get(+ds.slice(0, 4))[ds] = meal;
          if (JSON.stringify(dishIds(old)) !== JSON.stringify(dishIds(meal))) updated.push(ds);
          touchedYears.add(+ds.slice(0, 4));
        }
        touchedYears.forEach(persistYear);
        if (updated.length) emit('meal-changed', { dates: updated.slice() });
        return { updatedDates: updated };
      },

      // 식단
      getMeal(date) { return toDaily(checkDate(date)); },
      getMealView(date) { return buildView(checkDate(date)); },
      getMonth(year, month) {
        if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR || !Number.isInteger(month) || month < 1 || month > 12) fail('INVALID_DATE', '연도나 월이 올바르지 않아요');
        const start = toDays(year + '-' + pad(month) + '-01');
        const out = [];
        for (let n = start; fromDays(n).slice(5, 7) === pad(month); n++) out.push(buildView(n));
        return out;
      },
      getWeek(date) {
        const n = checkDate(date);
        const mon = n - mondayIdx(n);
        const out = [];
        for (let k = 0; k < 7; k++) out.push(buildView(mon + k));
        return out;
      },
      regenerate(date, opts) {
        const n = checkDate(date);
        const o = optObj(opts);
        const mode = o.mode || 'all';
        if (!MODES.includes(mode)) fail('INVALID_INPUT', '알 수 없는 변경 방식이에요: ' + mode);
        if (o.maxTime !== undefined && o.maxTime !== null && !(Number.isFinite(o.maxTime) && o.maxTime > 0)) fail('INVALID_INPUT', '최대 조리 시간이 올바르지 않아요');
        assertFuture(n);
        const cur = ensureDay(n);
        const slots = mode === 'soup' ? new Set(['soup']) : mode === 'main' ? new Set(['main']) : mode === 'sides' ? new Set(['sides'])
          : mode === 'other' ? new Set(['soup', 'main', 'sides']) : ALL_SLOTS;
        const exclude = mode === 'other' ? new Set([cur.soup, cur.main].concat(cur.sides).filter(Boolean)) : null;
        const salt = (cur.r || 0) + 1;
        const meal = composeDay(n, { slots, base: cur, mode, maxTime: o.maxTime || null, exclude, salt });
        meal.status = 'locked';
        meal.r = salt;
        const ds = fromDays(n);
        meals.get(+ds.slice(0, 4))[ds] = meal;
        storeChanged(n);
        return buildView(n);
      },
      getAlternatives(date, slot, index, opts) {
        const n = checkDate(date);
        const s = normSlot(slot);
        const o = optObj(opts);
        const limit = posInt(o.limit, 6, 100, 'limit');
        const cur = ensureDay(n);
        const idx = index === undefined || index === null ? 0 : index;
        const work = { soup: cur.soup, main: cur.main, sides: cur.sides.slice(), rice: cur.rice, fruit: cur.fruit };
        let currentId;
        if (s === 'side') {
          if (!Number.isInteger(idx) || idx < 0 || idx > work.sides.length) fail('INVALID_INPUT', '반찬 위치가 올바르지 않아요');
          currentId = work.sides[idx] || null;
          work.sides.splice(idx, 1);
        } else { currentId = work[s]; work[s] = null; }
        const ctx = buildCtx(n, {});
        const passes = makeFilter(s, ctx, work, {});
        return D.bySlot[s].filter((f) => f.id !== currentId && passes(f, {}))
          .map((f) => ({ f, score: scoreFood(f, s, ctx, work, {}, null) }))
          .sort((a, b) => b.score - a.score || (a.f.id < b.f.id ? -1 : 1))
          .slice(0, limit)
          .map((x) => ({ food: clone(x.f), score: round2(x.score), reason: reasonFor(x.f, ctx) }));
      },
      replaceDish(date, slot, index, foodId) {
        const n = checkDate(date);
        const s = normSlot(slot);
        const f = getFoodOrFail(foodId);
        assertFuture(n);
        if (f.slot !== s) fail('INVALID_INPUT', '"' + f.name + '"은(는) ' + LABELS.slot[s] + ' 칸에 넣을 수 없어요');
        assertSafeFood(f);
        const m = ensureDay(n);
        if (s === 'side') {
          const idx = index === undefined || index === null ? 0 : index;
          const maxIdx = m.sides.length < profile.sideCount ? m.sides.length : m.sides.length - 1;
          if (!Number.isInteger(idx) || idx < 0 || idx > maxIdx) fail('INVALID_INPUT', '반찬 위치가 올바르지 않아요');
          if (m.sides.some((id, i) => id === foodId && i !== idx)) fail('INVALID_INPUT', '같은 날 이미 있는 반찬이에요');
          m.sides[idx] = foodId;
        } else {
          m[s] = foodId;
        }
        m.status = 'locked';
        storeChanged(n);
        return buildView(n);
      },
      setLocked(date, locked) {
        const n = checkDate(date);
        assertFuture(n);
        const m = ensureDay(n);
        m.status = locked ? 'locked' : 'planned';
        storeChanged(n);
        return buildView(n);
      },
      getRecentDuplicates(date, days) {
        const n = checkDate(date);
        const len = posInt(days, 14, 60, 'days');
        const map = new Map();
        for (let k = len - 1; k >= 0; k--) {
          const m = ensureDay(n - k);
          const ds = fromDays(n - k);
          [m.soup, m.main].concat(m.sides).filter(Boolean).forEach((id) => {
            if (!map.has(id)) map.set(id, []);
            map.get(id).push(ds);
          });
        }
        return Array.from(map.entries()).filter(([, d]) => d.length >= 2)
          .map(([id, d]) => ({ food: clone(D.foodById.get(id)), count: d.length, dates: d }))
          .sort((a, b) => b.count - a.count || a.food.name.localeCompare(b.food.name, 'ko'));
      },
      getDaycareLunch(date) { return daycareFor(fromDays(checkDate(date))); },
      setDaycareLunch(date, items) {
        const n = checkDate(date);
        const ds = fromDays(n);
        if (items !== null && (!Array.isArray(items) || items.some((x) => typeof x !== 'string'))) fail('INVALID_INPUT', '유치원 메뉴는 글자 목록이어야 해요');
        // null → 사용자 수정 취소(기본 데이터로 복귀), [] → 그날 점심 없음
        if (items === null) delete daycareOv[ds];
        else daycareOv[ds] = items.map((x) => x.trim()).filter(Boolean);
        const clean = daycareFor(ds) || [];
        persistDaycare();
        if (n >= todayN() && meals.has(+ds.slice(0, 4))) {
          const m = getStored(n);
          const keys = new Set(clean.map(nameKey));
          const hit = [];
          if (m.soup && keys.has(D.meta.get(m.soup).key)) hit.push(['soup', 0]);
          if (m.main && keys.has(D.meta.get(m.main).key)) hit.push(['main', 0]);
          m.sides.forEach((id, i) => { if (keys.has(D.meta.get(id).key)) hit.push(['side', i]); });
          if (m.rice && keys.has(D.meta.get(m.rice).key)) hit.push(['rice', 0]);
          if (m.fruit && keys.has(D.meta.get(m.fruit).key)) hit.push(['fruit', 0]);
          for (let i = hit.length - 1; i >= 0; i--) repickSlot(n, m, hit[i][0], hit[i][1]);
          if (hit.length) storeChanged(n);
        }
        return daycareFor(ds);
      },

      // 기록
      addFeedback(input) {
        const o = optObj(input);
        const n = checkDate(o.date);
        getFoodOrFail(o.foodId);
        if (!(o.eatingStatus in EATING)) fail('INVALID_INPUT', '식사 결과 값이 올바르지 않아요');
        if (o.rating !== undefined && o.rating !== null && !(Number.isInteger(o.rating) && o.rating >= 1 && o.rating <= 5)) fail('INVALID_INPUT', '별점은 1~5 사이여야 해요');
        if (o.memo !== undefined && o.memo !== null && (typeof o.memo !== 'string' || o.memo.length > 500)) fail('INVALID_INPUT', '메모는 500자 이내 글자로 입력해 주세요');
        if (n > todayN()) fail('INVALID_INPUT', '아직 오지 않은 날짜에는 기록할 수 없어요');
        const ds = fromDays(n);
        feedback = feedback.filter((x) => !(x.date === ds && x.foodId === o.foodId));
        const fb = { date: ds, foodId: o.foodId, eatingStatus: o.eatingStatus, rating: o.rating || null, memo: o.memo || '', createdAt: new Date().toISOString() };
        feedback.push(fb);
        fbCache = null;
        persistFeedback();
        emit('feedback-changed', { date: ds, foodId: o.foodId });
        return clone(fb);
      },
      getFeedback(filter) {
        const f = optObj(filter);
        return feedback.map((x, i) => [x, i])
          .filter(([x]) => (!f.date || x.date === f.date) && (!f.foodId || x.foodId === f.foodId))
          .sort((a, b) => (a[0].createdAt < b[0].createdAt ? 1 : a[0].createdAt > b[0].createdAt ? -1 : b[1] - a[1]))
          .map(([x]) => clone(x));
      },
      removeFeedback(date, foodId) {
        const ds = fromDays(checkDate(date));
        const before = feedback.length;
        feedback = feedback.filter((x) => !(x.date === ds && x.foodId === foodId));
        if (feedback.length !== before) {
          fbCache = null;
          persistFeedback();
          emit('feedback-changed', { date: ds, foodId });
        }
      },
      getTopFoods(limit) {
        const lim = posInt(limit, 10, 100, 'limit');
        const stats = fbStats();
        const out = [];
        for (const [id, s] of stats) {
          const p = prefOf(id);
          out.push({ food: clone(D.foodById.get(id)), score: round2(s.avg + prefScore(id) / 2), count: s.count, rating: p ? p.rating : null });
        }
        out.sort((a, b) => b.score - a.score || b.count - a.count || a.food.name.localeCompare(b.food.name, 'ko'));
        const seen = new Set(out.map((x) => x.food.id));
        const fill = (cands) => {
          for (const f of cands) {
            if (out.length >= lim) break;
            if (seen.has(f.id) || !isSafe(f.id)) continue;
            seen.add(f.id);
            const p = prefOf(f.id);
            out.push({ food: clone(f), score: round2(prefScore(f.id) / 2), count: 0, rating: p ? p.rating : null });
          }
        };
        const byPref = D.foods.filter((f) => prefs.has(f.id) && (prefs.get(f.id).rating === 'love' || prefs.get(f.id).rating === 'like'))
          .sort((a, b) => prefScore(b.id) - prefScore(a.id));
        fill(byPref);
        fill(D.foods.filter((f) => f.slot !== 'rice' && f.tags.includes('아이인기')));
        return out.slice(0, lim);
      },

      // 영양
      getDayNutrition(date) {
        const n = checkDate(date);
        const nr = dayNutritionRaw(ensureDay(n));
        const o = roundNut(nr.t);
        o.vegetableCount = nr.veg.size;
        o.colorCount = nr.colors.size;
        return o;
      },
      getWeekNutrition(date) {
        const n = checkDate(date);
        const mon = n - mondayIdx(n);
        const t = emptyNutrition();
        const veg = new Set(), colors = new Set(), proteins = new Set();
        for (let k = 0; k < 7; k++) {
          const m = ensureDay(mon + k);
          const nr = dayNutritionRaw(m);
          NUT_KEYS.forEach((key) => { t[key] += nr.t[key]; });
          nr.veg.forEach((v) => veg.add(v));
          nr.colors.forEach((c) => colors.add(c));
          [m.soup, m.main].concat(m.sides).filter(Boolean).forEach((id) => proteins.add(D.foodById.get(id).protein));
        }
        const avg = {};
        NUT_KEYS.forEach((k) => { avg[k] = t[k] / 7; });
        return { total: roundNut(t), dailyAverage: roundNut(avg), vegetableCount: veg.size, colorCount: colors.size, proteinKinds: PROTEINS.filter((p) => p !== 'none' && proteins.has(p)) };
      },

      // 장보기
      getShoppingList(start, end, opts) {
        const [a, b] = checkRange(start, end);
        const o = optObj(opts);
        const list = [];
        for (let n = a; n <= b; n++) list.push(ensureDay(n));
        return sortIngItems(sumIngredients(list, !!o.includeSeasonings)).map((x) => {
          const quantity = roundQty(x.raw, x.unit);
          const fq = fridgeQty(x.ingredientId, x.unit);
          const needed = fq === null ? quantity : fq === Infinity ? 0 : (x.raw - fq > 1e-9 ? roundQty(x.raw - fq, x.unit) : 0);
          return { ingredientId: x.ingredientId, name: x.name, category: x.category, quantity, unit: x.unit, inFridge: fq !== null, needed, purchased: purchased.has(x.ingredientId) };
        }).filter((x) => !o.onlyMissing || x.needed > 0);
      },
      setPurchased(ingredientId, value) {
        if (!D.ingById.has(ingredientId)) fail('INVALID_INPUT', '없는 재료예요: ' + ingredientId);
        if (value) purchased.add(ingredientId); else purchased.delete(ingredientId);
        persistPurchased();
        emit('shopping-changed', { ingredientId, purchased: !!value });
      },
      clearPurchased() {
        purchased.clear();
        persistPurchased();
        emit('shopping-changed', { cleared: true });
      },
      getShoppingText(start, end, opts) {
        const items = kitchen.getShoppingList(start, end, opts);
        const md = (s) => +s.slice(5, 7) + '/' + +s.slice(8, 10);
        const lines = ["🛒 Ian's Kitchen 장보기 (" + md(start) + ' ~ ' + md(end) + ')'];
        let cat = null;
        for (const it of items) {
          if (it.category !== cat) { cat = it.category; lines.push('', '[' + LABELS.ingredientCategory[cat] + ']'); }
          const box = it.purchased ? '☑' : '☐';
          let line = box + ' ' + it.name + ' ' + fmtQty(it.needed > 0 ? it.needed : it.quantity, it.unit);
          if (it.inFridge && it.needed > 0 && it.needed < it.quantity) line += ' (냉장고에 있는 양 제외, 총 ' + fmtQty(it.quantity, it.unit) + ')';
          else if (it.inFridge && it.needed === 0) line += ' (냉장고에 있음)';
          lines.push(line);
        }
        if (!items.length) lines.push('', '살 재료가 없어요.');
        return lines.join('\n');
      },

      // 냉장고
      getFridge() {
        return Array.from(fridge.values()).map(fridgeView)
          .sort((a, b) => (a.daysLeft === null) - (b.daysLeft === null) || (a.daysLeft !== null && a.daysLeft - b.daysLeft) || a.name.localeCompare(b.name, 'ko'));
      },
      addFridgeItem(input) {
        const o = optObj(input);
        const ing = D.ingById.get(o.ingredientId);
        if (!ing) fail('INVALID_INPUT', '없는 재료예요: ' + o.ingredientId);
        const q = Number(o.quantity);
        if (typeof o.quantity === 'boolean' || !Number.isFinite(q) || q <= 0) fail('INVALID_INPUT', '수량은 0보다 커야 해요');
        const unit = o.unit === undefined || o.unit === null || o.unit === '' ? ing.unit : String(o.unit);
        let exp = null;
        if (o.expiryDate) { checkDate(o.expiryDate); exp = o.expiryDate; }
        const prev = fridge.get(ing.id);
        let item;
        if (prev && prev.unit === unit) {
          const e = [prev.expiryDate, exp].filter(Boolean).sort()[0] || null; // 더 이른 유통기한
          item = { ingredientId: ing.id, quantity: round2(prev.quantity + q), unit, expiryDate: e };
        } else {
          item = { ingredientId: ing.id, quantity: q, unit, expiryDate: exp };
        }
        fridge.set(ing.id, item);
        persistFridge();
        emit('fridge-changed', { ingredientId: ing.id });
        return fridgeView(item);
      },
      updateFridgeItem(ingredientId, patch) {
        const prev = fridge.get(ingredientId);
        if (!prev) fail('INVALID_INPUT', '냉장고에 없는 재료예요');
        const p = optObj(patch);
        const item = Object.assign({}, prev);
        if (p.quantity !== undefined) {
          const q = Number(p.quantity);
          if (typeof p.quantity === 'boolean' || !Number.isFinite(q) || q < 0) fail('INVALID_INPUT', '수량은 0 이상이어야 해요');
          item.quantity = q;
        }
        if (p.unit !== undefined) {
          if (typeof p.unit !== 'string' || !p.unit) fail('INVALID_INPUT', '단위가 올바르지 않아요');
          item.unit = p.unit;
        }
        if (p.expiryDate !== undefined) {
          if (p.expiryDate === null || p.expiryDate === '') item.expiryDate = null;
          else { checkDate(p.expiryDate); item.expiryDate = p.expiryDate; }
        }
        fridge.set(ingredientId, item);
        persistFridge();
        emit('fridge-changed', { ingredientId });
        return fridgeView(item);
      },
      removeFridgeItem(ingredientId) {
        if (fridge.delete(ingredientId)) {
          persistFridge();
          emit('fridge-changed', { ingredientId });
        }
      },
      recommendFromFridge(opts) {
        const o = optObj(opts);
        const limit = posInt(o.limit, 8, 100, 'limit');
        const slot = o.slot ? normSlot(o.slot) : null;
        const have = fridgeActive();
        if (!have.size) return [];
        const out = [];
        for (const f of D.foods) {
          if (slot && f.slot !== slot) continue;
          if (!isSafe(f.id)) continue;
          const ids = Array.from(new Set(D.meta.get(f.id).mainIng));
          const matched = ids.filter((id) => have.has(id));
          if (!matched.length) continue;
          const missing = ids.filter((id) => !have.has(id));
          out.push({ f, matched, missing, score: round2(matched.length / ids.length) });
        }
        out.sort((a, b) => b.matched.length - a.matched.length || a.missing.length - b.missing.length || prefScore(b.f.id) - prefScore(a.f.id) || a.f.name.localeCompare(b.f.name, 'ko'));
        return out.slice(0, limit).map((x) => ({ food: clone(x.f), matched: x.matched.map(pubIng), missing: x.missing.map(pubIng), score: x.score }));
      },
      recommendLeftovers(date, opts) {
        const n = checkDate(date);
        const o = optObj(opts);
        const limit = posInt(o.limit, 4, 50, 'limit');
        const prev = ensureDay(n - 1);
        const cur = ensureDay(n);
        const have = fridgeActive();
        const srcFood = new Map(); // 재료 → 어제 쓴 음식 이름
        dishIds(prev).forEach((id) => D.meta.get(id).mainIng.forEach((i) => {
          if (LEFTOVER_CATS.includes(D.ingById.get(i).category) && !srcFood.has(i)) srcFood.set(i, D.foodById.get(id).name);
        }));
        const skip = new Set(dishIds(prev).concat(dishIds(cur)));
        const out = [];
        for (const f of D.foods) {
          if (f.slot === 'rice' || f.slot === 'fruit' || skip.has(f.id) || !isSafe(f.id)) continue;
          const from = Array.from(new Set(D.meta.get(f.id).mainIng.filter((i) => srcFood.has(i))));
          if (!from.length) continue;
          const score = from.reduce((s, i) => s + (have.has(i) ? 2 : 1), 0);
          const best = from.slice().sort((x, y) => (have.has(y) ? 1 : 0) - (have.has(x) ? 1 : 0))[0];
          const reason = have.has(best)
            ? '냉장고에 남은 ' + D.ingById.get(best).name + ' 활용 (어제 ' + srcFood.get(best) + ')'
            : '어제 ' + srcFood.get(best) + '에 쓴 ' + D.ingById.get(best).name + ' 활용';
          out.push({ f, from, score, reason });
        }
        out.sort((a, b) => b.score - a.score || prefScore(b.f.id) - prefScore(a.f.id) || a.f.name.localeCompare(b.f.name, 'ko'));
        return out.slice(0, limit).map((x) => ({ food: clone(x.f), fromIngredients: x.from.map(pubIng), reason: x.reason }));
      },

      // 백업 · 이벤트
      exportData() {
        const mealsOut = {};
        Array.from(meals.keys()).sort((a, b) => a - b).forEach((y) => { mealsOut[y] = meals.get(y); });
        return JSON.stringify({
          app: 'ians-kitchen', version: 1, exportedAt: new Date().toISOString(), seed,
          profile, preferences: Array.from(prefs.values()), feedback, fridge: Array.from(fridge.values()),
          purchased: Array.from(purchased).sort(), daycare: daycareOv, meals: mealsOut
        });
      },
      importData(json) {
        let o;
        try { o = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return { ok: false, error: '백업 파일을 읽을 수 없어요 (JSON 형식 오류)' }; }
        if (!o || typeof o !== 'object' || Array.isArray(o) || o.app !== 'ians-kitchen') return { ok: false, error: "Ian's Kitchen 백업 파일이 아니에요" };
        if (o.version !== 1) return { ok: false, error: '지원하지 않는 백업 버전이에요' };
        let next;
        try {
          const arr = (v, name) => { if (v === undefined) return []; if (!Array.isArray(v)) throw new Error(name + ' 형식 오류'); return v; };
          const np = o.profile ? sanitizeProfile(o.profile, DEFAULT_PROFILE) : clone(DEFAULT_PROFILE);
          const npref = new Map();
          arr(o.preferences, 'preferences').forEach((x) => { const s = sanitizePref(x); if (!s) throw new Error('선호도 항목 오류'); npref.set(s.foodId, s); });
          const nfb = arr(o.feedback, 'feedback').map((x) => { const s = sanitizeFeedback(x); if (!s) throw new Error('식사 기록 항목 오류'); return s; });
          const nfr = new Map();
          arr(o.fridge, 'fridge').forEach((x) => { const s = sanitizeFridge(x); if (!s) throw new Error('냉장고 항목 오류'); nfr.set(s.ingredientId, s); });
          const npur = new Set(arr(o.purchased, 'purchased').filter((id) => D.ingById.has(id)));
          let ndc = {};
          if (o.daycare !== undefined) {
            if (!o.daycare || typeof o.daycare !== 'object' || Array.isArray(o.daycare)) throw new Error('daycare 형식 오류');
            for (const ds of Object.keys(o.daycare)) {
              const v = o.daycare[ds];
              if (isNaN(toDays(ds)) || !Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new Error('유치원 메뉴 항목 오류');
              ndc[ds] = v.slice();
            }
          }
          const nmeals = new Map();
          if (o.meals !== undefined) {
            if (!o.meals || typeof o.meals !== 'object' || Array.isArray(o.meals)) throw new Error('meals 형식 오류');
            for (const y of Object.keys(o.meals)) {
              if (!/^\d{4}$/.test(y) || +y < MIN_YEAR || +y > MAX_YEAR) throw new Error('잘못된 연도 ' + y);
              nmeals.set(+y, sanitizeYear(+y, o.meals[y]));
            }
          }
          next = { np, npref, nfb, nfr, npur, ndc, nmeals };
        } catch (e) {
          return { ok: false, error: '백업 데이터 형식이 올바르지 않아요: ' + e.message };
        }
        const oldYears = Array.from(meals.keys());
        profile = next.np; prefs = next.npref; feedback = next.nfb; fridge = next.nfr; purchased = next.npur; daycareOv = next.ndc; meals = next.nmeals;
        invalidate();
        oldYears.filter((y) => !meals.has(y)).forEach((y) => unpersist('meals:' + y));
        persistProfile(); persistPrefs(); persistFeedback(); persistFridge(); persistPurchased(); persistDaycare();
        meals.forEach((_, y) => persistYear(y));
        persistYears();
        emit('data-imported', null);
        return { ok: true };
      },
      resetData() {
        const oldYears = Array.from(meals.keys());
        prefs = new Map(); feedback = []; fridge = new Map(); purchased = new Set(); daycareOv = {}; meals = new Map();
        invalidate();
        ['preferences', 'feedback', 'fridge', 'purchased', 'daycare', 'meal-years'].forEach(unpersist);
        oldYears.forEach((y) => unpersist('meals:' + y));
        emit('data-reset', null);
      },
      subscribe(listener) {
        if (typeof listener !== 'function') fail('INVALID_INPUT', 'listener는 함수여야 해요');
        listeners.add(listener);
        return function unsubscribe() { listeners.delete(listener); };
      }
    };
    return kitchen;
  }

  IK.createKitchen = createKitchen;
  IK.KitchenError = KitchenError;
  IK.LABELS = LABELS;
  IK.engine.createKitchen = createKitchen;
  if (typeof module !== 'undefined' && module.exports) module.exports = IK;
})(typeof globalThis !== 'undefined' ? globalThis : this);
