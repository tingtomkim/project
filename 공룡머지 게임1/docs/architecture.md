# 아키텍처

## 구조
```
index.html            UI 진입점
src/main.js           UI 부트스트랩 (엔진 import, 화면 전환)
src/ui/               화면, 렌더링, 입력 (DOM)
assets/               자체 제작 SVG (타일, 배경, 공룡)
src/engine/           순수 JS 로직 (DOM 없음)
  index.js            공개 API 재수출 (UI는 이 파일만 import)
  rng.js              시드 PRNG
  tiles.js            TILE_TYPES
  config.js           연령 설정, 스테이지 표
  layouts.js          스테이지별 좌표 목록
  board.js            선택 가능 판정, 풀 수 있는 보드 생성, 셔플, 매칭 가능 쌍 탐색
  scoring.js          점수, 콤보, 별점
  game.js             Game 클래스 (상태, 이벤트, 스냅샷)
  progress.js         진행도, 해금, 도감 (순수 함수)
  storage.js          LocalStorage 래퍼 (저장소를 주입받음)
tests/engine/         node --test
```
엔진 내부 파일 구성은 ENGINE이 바꿀 수 있다. 공개 API는 `docs/interface.md`가 기준이다.

## 원칙
1. 엔진은 DOM, `Date.now`, `Math.random`에 직접 의존하지 않는다. 시간(`now`)과 시드는 인자로 받고, 생략하면 기본값을 쓴다.
2. UI는 `src/engine/index.js`만 import한다.
3. 상태 변화는 `subscribe` 이벤트로 알린다. UI는 이벤트를 받으면 `getState()`로 다시 그리고, 스냅샷을 저장한다.
4. LocalStorage는 `createStorage(storageLike)`로 주입한다. 테스트에서는 메모리 객체를 쓴다.
5. 실행: `python -m http.server 8000`. 테스트: `node --test tests/engine/`.

## 데이터 흐름
사용자 입력 → UI → `game.select(id)` → 이벤트 → UI 다시 그리기와 `storage.saveGame(game.toSnapshot())`
클리어 → `recordClear(progress, result)` → `storage.saveProgress()` → 클리어 화면(해금 표시)
