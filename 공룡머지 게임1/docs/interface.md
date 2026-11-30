# 엔진 ↔ UI 인터페이스 (v1)

- UI는 `import { ... } from './engine/index.js'`(`src/main.js` 기준 경로)만 쓴다.
- 이 문서는 PM만 고친다. 바꿔야 할 내용은 보고서의 "요청 사항"에 적는다.
- 시간 인자 `now`는 ms 단위 숫자다. 생략하면 `Date.now()`를 쓴다.

## 1. 상수와 조회 함수
| 내보내기 | 형태 |
|---|---|
| `AGES` | `['kid','child','adult']` |
| `BACKGROUNDS` | `['forest','lake','volcano','ice','cave']` |
| `TILE_TYPES` | `TileType[]` (game-rules 12절 순서) |
| `getTileType(id)` | `TileType \| undefined` |
| `getAgeConfig(age)` | `AgeConfig` |
| `getStages(age)` | `Stage[]` (번호 순) |
| `getStage(stageId)` | `Stage \| undefined` |

```js
// TileType
{ id: 'trex', kind: 'dino', nameKo: '티라노사우루스', nameEn: 'T-Rex',
  descKo: '크고 힘센 육식 공룡이에요.', unlockStageId: null }   // item은 descKo: '', unlockStageId: null
// AgeConfig
{ age: 'child', labelKo: '초딩', hints: 3, shuffles: 3, undos: 3,   // null = 무제한
  autoShuffle: false, comboWindowMs: 5000, showScore: true,
  timeLimitOptionsSec: [0] }                                         // adult: [0, 300, 600], 0 = 없음
// Stage
{ id: 'child-4', age: 'child', number: 4, background: 'ice',
  tileCount: 36, pairs: 18, layers: 2, cols: 6, rows: 6,
  parTimeSec: 144, unlocksDinoId: null }                              // kid: parTimeSec null
```

## 2. 게임 생성
```js
const game = createGame({
  stageId: 'child-4',          // 필수
  unlockedDinoIds: [...],      // 선택. 기본은 기본 공룡 6종
  timeLimitSec: 0,             // 선택. adult만 적용, 그 외 무시
  seed: 12345,                 // 선택. 생략하면 무작위
  now                          // 선택
});
const game2 = restoreGame(snapshot, { now });   // status 'paused'로 복원. 잘못된 스냅샷이면 null
```

## 3. Game 메서드
| 메서드 | 반환 |
|---|---|
| `getState()` | `GameState` (매번 새 객체, 수정해도 엔진에 영향 없음) |
| `select(tileId, now?)` | `GameEvent` |
| `hint(now?)` | `GameEvent` (`hint` 또는 `fail`) |
| `shuffle(now?)` | `GameEvent` (`shuffled` 또는 `fail`) |
| `undo(now?)` | `GameEvent` (`undone` 또는 `fail`) |
| `pause(now?)` / `resume(now?)` | `GameEvent` (`paused` / `resumed` 또는 `ignored`) |
| `tick(now?)` | 경과 시간 갱신. 시간 초과면 `lost` 이벤트, 아니면 `null` |
| `restart(now?)` | 같은 스테이지, 새 시드로 다시 시작. `restarted` |
| `toSnapshot()` | JSON 직렬화 가능한 객체 |
| `subscribe(fn)` | 해지 함수 반환. `fn(event, state)` |

- 메서드가 반환하는 이벤트와 subscribe로 받는 이벤트는 같다(`ignored`, `fail`, `blocked`도 포함).
- 한 동작으로 여러 이벤트가 생기면 순서대로 보낸다. 예: `matched` → `stuck`, `matched` → `shuffled`(auto), `matched` → `won`. 메서드 반환값은 첫 이벤트다.

## 4. GameState
```js
{
  stageId: 'child-4', age: 'child', background: 'ice',
  status: 'playing',          // 'playing' | 'paused' | 'won' | 'lost'
  lostReason: null,           // null | 'noMoves' | 'timeout'
  cols: 6, rows: 6, layers: 2,
  tiles: [                    // 제거된 타일도 포함 (removed: true)
    { id: 't0', type: 'trex', x: 0, y: 0, z: 0, removed: false, selectable: true }
  ],
  selectedId: null,           // string | null
  hintPair: null,             // [id, id] | null
  score: 0, combo: 0, maxCombo: 0,
  moves: 0, mistakes: 0,
  hintsLeft: 3, shufflesLeft: 3, undosLeft: 3,   // null = 무제한
  canUndo: false,
  elapsedMs: 0,
  timeLimitMs: null,          // null | number
  remainingMs: null,          // null | number
  remainingPairs: 18,
  availableMatches: 5,        // 지금 매칭 가능한 쌍 수
  stuck: false,
  result: null                // 승리하면 ClearResult
}
// ClearResult
{ stageId, age, score, stars: 3, timeMs, moves, mistakes, maxCombo,
  matchedTypes: { trex: 4, egg: 2 } }   // 이번 판에서 매칭한 그림별 쌍 수 (되돌리기 반영)
```

## 5. GameEvent
모든 이벤트는 `{ type, ... }` 형태다.
| type | 추가 필드 |
|---|---|
| `selected` / `deselected` / `blocked` | `tileId` |
| `matched` | `tileIds: [a,b]`, `scoreDelta`, `combo` |
| `mismatch` | `tileIds: [a,b]`, `scoreDelta` |
| `hint` | `tileIds: [a,b]` |
| `shuffled` | `auto: boolean` |
| `undone` | `tileIds: [a,b]`, `scoreDelta` |
| `paused` / `resumed` / `restarted` | - |
| `stuck` | - |
| `won` | `result: ClearResult` |
| `lost` | `reason: 'noMoves' \| 'timeout'` |
| `fail` | `action: 'hint'\|'shuffle'\|'undo'`, `reason: 'noneLeft'\|'noMoves'\|'noHistory'` |
| `ignored` | `action` |

## 6. 진행도 (순수 함수)
```js
createDefaultProgress()            // → Progress
isStageUnlocked(progress, stageId) // → boolean
getUnlockedDinoIds(progress)       // → string[]
recordClear(progress, result)      // → { progress, newBest, newlyUnlockedDinoIds: [], nextStageId|null }
setSettings(progress, patch)       // → progress
// Progress (입력 객체는 바꾸지 않고 새 객체를 반환)
{ version: 1,
  stages: { 'child-1': { cleared: true, bestScore: 2300, bestStars: 3, bestTimeMs: 81234 } },
  dex: { trex: { unlocked: true, matchCount: 12 } },     // 공룡 12종 전부 키를 가짐
  settings: { lastAge: null, adultTimeLimitSec: 0 } }
```
- `newBest`는 이전 bestScore보다 높을 때, 또는 처음 클리어할 때 true다. bestStars와 bestTimeMs는 각각 최고 기록을 유지한다.
- `nextStageId`는 다음 스테이지 id다. 마지막 스테이지면 null이다.

## 7. 저장소
```js
const storage = createStorage(globalThis.localStorage);  // getItem/setItem/removeItem을 가진 객체
storage.loadProgress()   // → Progress (없거나 손상되면 기본값)
storage.saveProgress(p)
storage.saveGame(snapshot)
storage.loadGame()       // → snapshot | null
storage.clearGame()
storage.hasSavedGame()   // → boolean
```
- 키: `dinoMahjong.progress.v1`, `dinoMahjong.game.v1`
- 저장소 예외(용량 초과, 사생활 보호 모드)는 삼키고, 실패하면 false를 반환한다.

## 8. UI가 할 일 (참고)
- 이벤트마다 다시 그리고 `saveGame`을 호출한다. `won`이나 `lost`가 오면 `clearGame`을 호출한다.
- `won`이 오면 `recordClear` → `saveProgress`를 거쳐 클리어 화면에 해금 결과를 보여준다.
- 타이머를 보여주려면 약 250ms마다 `tick()`을 호출한다.
- 앱이 백그라운드로 가면(`visibilitychange`) `pause()`를 호출한다.
