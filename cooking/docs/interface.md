# 엔진 ↔ UI 인터페이스 (약속)

ENGINE은 이 문서대로 만들고, UI는 이 문서대로만 호출한다. 바꾸려면 보고서 "요청 사항"에 적는다.

## 1. 로딩 방식 (D1: ES Module 아님)
- 모든 엔진 파일은 일반 스크립트다. 형식:
```js
(function (root) {
  const IK = (root.IanKitchen = root.IanKitchen || { data: {}, engine: {} });
  // ... IK.data.foods = [...] 또는 IK.engine.xxx = ...
  if (typeof module !== 'undefined' && module.exports) module.exports = IK; // Node 테스트용
})(typeof globalThis !== 'undefined' ? globalThis : this);
```
- 엔진은 `window`, `document`, `localStorage`를 직접 쓰지 않는다.
- `index.html`(UI 담당)은 아래 순서로 로드한다. **ENGINE은 이 목록의 파일을 반드시 만들고, 추가 파일이 있으면 보고서에 로드 순서를 적는다.**
```html
<script src="src/engine/data/allergens.js"></script>
<script src="src/engine/data/ingredients.js"></script>
<script src="src/engine/data/foods.js"></script>
<script src="src/engine/data/recipes.js"></script>
<script src="src/engine/data/seasons.js"></script>
<script src="src/engine/data/daycare.js"></script>
<script src="src/engine/kitchen.js"></script>
<!-- 이후 src/ui/*.js, src/main.js -->
```
- 진입점: `IanKitchen.createKitchen(options)` 하나. `IanKitchen.KitchenError`, `IanKitchen.LABELS`도 노출.

## 2. createKitchen(options) → Kitchen
| 옵션 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| storage | `{getItem(k):string|null, setItem(k,v), removeItem(k)}` | 메모리 저장소 | UI는 `window.localStorage` 전달 |
| today | `() => 'YYYY-MM-DD'` | 시스템 현재 날짜(로컬) | 테스트 주입용 |
| seed | number | 20261201 | 식단 생성 시드 |
- storage 키는 모두 `ik:v1:` 접두사.
- 모든 메서드는 동기. 반환 객체는 복사본(UI가 수정해도 엔진 상태에 영향 없음).

## 3. 데이터 타입
```js
Allergen   { code: 1, name: '난류' }                // 1~19 (D7)
Ingredient { id: 'beef', name: '소고기', category: 'meat', unit: 'g', allergens: [16], seasonMonths: [] }
  // category: 'meat'|'seafood'|'vegetable'|'mushroom'|'egg_dairy'|'tofu_bean'|'grain'|'fruit'|'seasoning'|'etc'
Food {
  id: 'beef-seaweed-soup', name: '소고기 미역국', slot: 'soup',          // 'soup'|'main'|'side'|'rice'|'fruit'
  category: 'soup',     // 6-2의 13종: 'soup'|'meat'|'fish'|'egg'|'tofu'|'vegetable'|'stir_fry'|'braise'|'grill'|'noodle'|'rice'|'snack'|'fruit'
  emoji: '🥣', description: '부드러운 소고기와 미역을 푹 끓인 국',
  ingredients: [{ ingredientId: 'beef', amount: 100, unit: 'g' }],     // recipe.servings 기준
  tags: ['국물', '아이인기'], season: ['winter', 'all'],                 // 'spring'|'summer'|'autumn'|'winter'|'all'
  protein: 'beef',      // 'beef'|'pork'|'chicken'|'fish'|'egg'|'tofu'|'seafood'|'none'
  colors: ['green'],    // 'green'|'orange'|'white'|'red'|'purple'|'brown'
  cookingTime: 30, difficulty: 'easy',  // 'very_easy'|'easy'|'normal'|'hard'
  allergens: [16, 5],   // 재료에서 계산된 값
  nutrition: Nutrition  // 1인분
}
Recipe {
  id, foodId, servings: 2,
  ingredients: [{ ingredientId, name, amount, unit, note: '선택' }],
  steps: [{ order: 1, text: '미역을 찬물에 20분 불린다.', timerSec: 1200 }],  // timerSec 없으면 생략
  storageMethod: '냉장 2일', fridgeOk: true, freezerOk: true,
  childNotes: '소고기는 잘게 썰고 미지근하게 식혀 주세요.',
  substitutes: [{ from: '소고기', to: '닭가슴살' }],
  nutrition: Nutrition
}
Nutrition { kcal, protein, carbs, fat, calcium, iron, fiber, estimated: true }   // g / mg(칼슘·철분)
Profile {
  name: '이안', ageYears: 5, heightCm: 110, servings: 1, sideCount: 3,
  allergens: [], excludedIngredientIds: []
}
FoodPreference { foodId, rating, memo, updatedAt }   // rating: 'love'|'like'|'neutral'|'dislike'|'never'
DailyMeal { date, soup, main, sides: [foodId], rice, fruit, status, warnings: [] }   // 음식은 id, 없으면 null
  // status: 'planned'|'locked'|'done'
MealFeedback { date, foodId, eatingStatus, rating, memo, createdAt }
  // eatingStatus: 'ate_well'|'ate_little'|'not_eaten'|'again'|'different_recipe', rating: 1~5|null
ShoppingItem { ingredientId, name, category, quantity, unit, inFridge, needed, purchased }
RefrigeratorItem { ingredientId, name, category, quantity, unit, expiryDate, daysLeft, state }
  // state: 'ok'|'soon'(≤3일)|'expired'|'none'(유통기한 없음)
```

### MealView (화면용으로 펼친 식단)
```js
{
  date: '2026-12-01', weekday: '화', isToday: true, isPast: false, status: 'planned',
  dishes: [ { slot: 'soup', index: 0, food: Food, expected: { rating: 'love', score: 4.2, label: '매우 좋아할 것 같아요' } }, ... ],
           // 순서: soup, main, side×N, rice, fruit (null 슬롯은 food: null)
  totalTime: 45,                         // 분, 4절 계산식
  nutrition: Nutrition & { vegetableCount: 5, colorCount: 4 },
  ingredients: [{ ingredientId, name, quantity, unit, inFridge }],  // 양념 제외, servings 반영
  needsShopping: true,                   // 냉장고 부족 재료가 하나라도 있으면 true
  daycareLunch: ['기장밥', '홍게살순두부국', ...] | null,
  hasFeedback: false,
  warnings: []
}
```
- totalTime = 가장 긴 음식 시간 + 나머지 음식 시간 합 × 0.3, 5분 단위 올림 (밥·과일 제외).

## 4. Kitchen 메서드
### 카탈로그
| 메서드 | 반환 |
|---|---|
| `getFoods(filter?)` filter: `{ slot, category, season, maxTime, query }` | `Food[]` |
| `getFood(id)` | `Food` 또는 `null` |
| `getRecipe(foodId, { servings }?)` | `Recipe` (servings 주면 재료량 환산) 또는 `null` |
| `getIngredients()` / `getAllergens()` | `Ingredient[]` / `Allergen[]` |
| `getCategories()` | `[{ id, label }]` 13종 |
| `getSeasonInfo(month)` | `{ month, season, ingredients: [Ingredient], highlights: [{ name, emoji, text }] }` (12월: 시금치(섬초), 방어 포함) |

### 프로필 · 취향
| 메서드 | 반환 |
|---|---|
| `getProfile()` | `Profile` |
| `updateProfile(patch)` | `{ profile, fixedDates: [date], refreshableCount }` (2-5) |
| `getPreferences()` | `FoodPreference[]` |
| `getPreference(foodId)` | `FoodPreference` 또는 `null` |
| `setPreference(foodId, rating, memo?)` | `{ preference, fixedDates, refreshableCount }` |
| `removePreference(foodId)` | `{ fixedDates, refreshableCount }` |
| `refreshFutureMeals()` | `{ updatedDates: [date] }` — 오늘 이후 planned만 재생성 |

### 식단
| 메서드 | 반환 |
|---|---|
| `getMeal(date)` | `DailyMeal` (없으면 그 해 생성) |
| `getMealView(date)` | `MealView` |
| `getMonth(year, month)` month 1~12 | `MealView[]` (그 달 모든 날) |
| `getWeek(date)` | `MealView[7]` (그 날이 속한 월~일) |
| `regenerate(date, { mode, maxTime }?)` mode: `'all'|'soup'|'main'|'sides'|'other'|'favorite'|'fridge'|'quick'|'random'` | `MealView` — `other`: 국·메인·반찬 모두 지금과 다른 음식으로. `random`: 상위 5개 제한 없이 무작위. 결과는 `locked` |
| `getAlternatives(date, slot, index?, { limit = 6 }?)` | `[{ food, score, reason }]` 규칙 통과한 대체 후보 |
| `replaceDish(date, slot, index, foodId)` | `MealView` (locked) |
| `setLocked(date, locked)` | `MealView` |
| `getRecentDuplicates(date, days = 14)` | `[{ food, count, dates }]` count ≥ 2, count 내림차순 |
| `getDaycareLunch(date)` / `setDaycareLunch(date, items: string[])` | `string[]` 또는 `null` |

### 기록
| 메서드 | 반환 |
|---|---|
| `addFeedback({ date, foodId, eatingStatus, rating?, memo? })` | `MealFeedback` |
| `getFeedback({ date?, foodId? }?)` | `MealFeedback[]` 최신순 |
| `removeFeedback(date, foodId)` | `void` |
| `getTopFoods(limit = 10)` | `[{ food, score, count, rating }]` |

### 영양
| 메서드 | 반환 |
|---|---|
| `getDayNutrition(date)` | `Nutrition & { vegetableCount, colorCount }` |
| `getWeekNutrition(date)` | `{ total: Nutrition, dailyAverage: Nutrition, vegetableCount, colorCount, proteinKinds: ['beef',...] }` |

### 장보기 · 냉장고
| 메서드 | 반환 |
|---|---|
| `getShoppingList(start, end, { includeSeasonings = false, onlyMissing = false }?)` | `ShoppingItem[]` 카테고리→이름 순 |
| `setPurchased(ingredientId, purchased)` | `void` |
| `clearPurchased()` | `void` |
| `getShoppingText(start, end, options?)` | `string` (복사/공유용, 카테고리별 줄) |
| `getFridge()` | `RefrigeratorItem[]` 유통기한 임박순 |
| `addFridgeItem({ ingredientId, quantity, unit?, expiryDate? })` | `RefrigeratorItem` (같은 재료면 수량 합산) |
| `updateFridgeItem(ingredientId, patch)` / `removeFridgeItem(ingredientId)` | `RefrigeratorItem` / `void` |
| `recommendFromFridge({ slot?, limit = 8 }?)` | `[{ food, matched: [Ingredient], missing: [Ingredient], score }]` |
| `recommendLeftovers(date, { limit = 4 }?)` | `[{ food, fromIngredients: [Ingredient], reason }]` 전날 재료 활용 |

### 백업 · 이벤트
| 메서드 | 반환 |
|---|---|
| `exportData()` | `string` (JSON, `{ app: 'ians-kitchen', version: 1, exportedAt, ... }`) |
| `importData(json)` | `{ ok: true }` 또는 `{ ok: false, error: '메시지' }` |
| `resetData()` | `void` (취향·기록·냉장고·식단 초기화, 기본 데이터는 유지) |
| `subscribe(listener)` | `unsubscribe()` 함수 |
- 이벤트: `listener({ type, payload })`. type: `'meal-changed'`(payload: { dates }), `'preferences-changed'`, `'profile-changed'`, `'feedback-changed'`, `'shopping-changed'`, `'fridge-changed'`, `'data-imported'`, `'data-reset'`, `'storage-error'`.

## 5. 오류
```js
class KitchenError extends Error { code /* 'INVALID_DATE'|'UNKNOWN_FOOD'|'PAST_DATE'|'ALLERGEN_CONFLICT'|'NEVER_FOOD'|'INVALID_INPUT' */ }
```
UI는 `try/catch`로 받아 `err.message`(한국어)를 토스트로 보여 준다.

## 6. 화면 표시용 라벨 `IanKitchen.LABELS`
```js
{
  slot: { soup: '국/찌개', main: '메인 반찬', side: '반찬', rice: '밥', fruit: '과일' },
  rating: { love: '매우 좋아함', like: '좋아함', neutral: '보통', dislike: '싫어함', never: '먹지 못함' },
  eatingStatus: { ate_well: '잘 먹었어요', ate_little: '조금 먹었어요', not_eaten: '먹지 않았어요', again: '다시 만들어 주세요', different_recipe: '다른 조리법으로 해 주세요' },
  difficulty: { very_easy: '초간단', easy: '간편', normal: '일반', hard: '정성 요리' },
  season: { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울', all: '사계절' },
  protein: { beef: '소고기', pork: '돼지고기', chicken: '닭고기', fish: '생선', egg: '계란', tofu: '두부', seafood: '해산물', none: '채소' },
  ingredientCategory: { meat: '정육', seafood: '수산', vegetable: '채소', mushroom: '버섯', egg_dairy: '계란·유제품', tofu_bean: '두부·콩', grain: '곡류', fruit: '과일', seasoning: '양념', etc: '기타' },
  timeFilter: [{ max: 10, label: '초간단 10분' }, { max: 20, label: '간편 20분' }, { max: 30, label: '일반 30분' }, { max: null, label: '정성 요리 40분+' }]
}
```
