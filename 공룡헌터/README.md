# 공룡 헌터 월드 (Dinosaur Hunter World)

공룡 20종 중 하나를 골라 고기·당근 같은 재미있는 무기로 사냥하는 2.5D 액션 게임.

- **실행**: `dist/index.html`을 브라우저로 열기 (파일 하나로 동작)
- **배포**: 저장소를 GitHub Pages에 올리면 `공룡헌터/dist/`에서 실행
- **개발**: `npm install` → `npm run dev`, 빌드는 `npm run build`
- **테스트**: 개발 서버를 `http://localhost:5173/#test`로 열고 콘솔에서 `(await import('/tests/smoke.js')).run()` (그 주소의 저장 기록을 초기화함)

## 조작
| PC | 기능 | 모바일 |
|---|---|---|
| WASD / Shift | 이동 / 달리기 | 왼쪽 조이스틱 (끝까지 밀면 달리기) |
| 마우스 왼쪽 / 오른쪽 | 일반 / 강한 공격 | 공격 / 강하게 버튼 |
| Space / Q | 회전 공격 / 특수 능력 | 회전 / ⭐ 버튼 |
| E / I / Esc | 줍기 / 가방 / 일시정지 | ✋ / 🎒 / ❚❚ 버튼 |

## 구조 (Three.js + TypeScript + Vite)
| 폴더 | 내용 | 고치고 싶을 때 |
|---|---|---|
| `src/config` | 공격 3종·사냥 수 등 기본 수치 | 난이도 |
| `src/characters` | 공룡 능력치·모델·애니메이션·플레이어 | `DinosaurData.ts` |
| `src/weapons`, `src/items` | 무기 20종, 재료, 드롭, 제작·강화 | `WeaponData.ts`, `DropSystem.ts` |
| `src/combat` | 피해·넉백·콤보·이펙트 | |
| `src/monsters` | 적 AI, 보스, 동물 | `BossMonster.ts` |
| `src/maps` | 초원·사막·화산 | |
| `src/ui`, `src/scenes`, `src/audio`, `src/save` | 화면, 장면, 소리, 저장 | |
