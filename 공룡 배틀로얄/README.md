# 공룡 배틀로얄 : DINOSAUR SURVIVAL ARENA

공룡 20마리가 먹이를 먹고 자라며, 좁아지는 안전구역에서 마지막 1마리가 될 때까지 겨루는 2.5D 게임.

- **실행**: `dist/index.html`을 브라우저로 열기 (파일 하나로 동작)
- **배포**: 저장소를 GitHub Pages에 올리면 `공룡 배틀로얄/dist/`에서 실행
- **개발**: `npm install` → `npm run dev`, 빌드는 `npm run build`
- **테스트**: `npm test` (규칙 검사 + 자동 경기 60판)

## 규칙
- 먹이 1개 = 레벨 +1 (황금 먹이는 +2). 육식은 고기, 초식은 식물만 먹는다.
- 부딪히면 **레벨이 높은 쪽이 승리**, 같으면 서로 튕긴다. 탈락하면 자기 식성의 먹이 2~5개를 떨어뜨린다.
- 안전구역 밖에서는 레벨과 상관없이 체력이 줄어든다.

- LV 10·20·30·40·50에 유아·형·어른·왕·신 공룡으로 변신한다 (`Skins.ts`).
- **유아용 맵(아기 공룡 동산)**: 공룡 7마리, 하트 3개, 느린 AI, 먹이 자동 줍기 (`GameConfig.ts`의 `MAP_RULE`, `KIDS`).

## 조작
| PC | 기능 | 모바일 |
|---|---|---|
| WASD | 이동 | 왼쪽 조이스틱 |
| Shift / Space | 달리기 / 돌진 | 달리기 / 돌진 버튼 |
| E | 주변 먹이 줍기 | 자동 |
| M / Esc | 지도 크게 / 일시정지 | 지도 누르기 / ❚❚ |

## 구조 (Three.js + TypeScript + Vite)
| 폴더 | 내용 |
|---|---|
| `src/game` | `GameConfig.ts` 수치·난이도, `World.ts` 경기 규칙 (화면과 분리) |
| `src/systems`, `src/items`, `src/ai` | 안전구역·충돌·이벤트, 먹이, AI 성격 5종 |
| `src/characters` | 공룡 20종 데이터·모델·애니메이션 |
| `src/maps` | 초원 / 모험 놀이터 배치와 3D |
| `src/scenes`, `src/ui`, `src/effects`, `src/audio`, `src/save` | 장면, 화면, 효과, 소리(합성), 저장 |
