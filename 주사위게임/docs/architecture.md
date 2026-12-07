# 구조
```
shared/   규칙. 화면·통신을 모르는 순수 코드라 브라우저와 서버가 같이 쓴다
  balance.ts 밸런스 숫자   map.ts 시드 맵 생성   engine.ts 턴 진행   types.ts 타입·통신 규격
client/   화면 (Three.js + React)
  characters/ 캐릭터 20종·성장 저장   maps/ 3D 판   obstacles/ 장애물 모델
  animations/ 주사위·효과   audio/ 소리 합성   game/ 연출·진행   net/ 온라인   ui/ 화면
server/   온라인 서버 (Node.js + ws). 방과 게임 상태를 메모리에 둔다
tests/    규칙·서버 테스트, 승률 시뮬레이션
```
**흐름**: `act(상태, 사람, 난수)` 가 상태를 바꾸고 사건 목록(`GameEvent[]`)을 낸다. 화면은 사건을 차례로 연출만 한다. 혼자 하기는 브라우저가, 온라인은 서버가 `act` 를 부른다. 그래서 온라인에서는 화면이 주사위나 위치를 바꿀 수 없다.

## 기술 선택
| 후보 | 판단 |
|---|---|
| **Three.js + TypeScript** | 채택. 설치 없이 PC·모바일 웹에서 되고 기존 공룡 모델을 그대로 쓴다. 나중에 Capacitor 로 앱 포장 가능 |
| Unity / Godot | 웹 빌드 용량이 크고 기존 모델을 다시 만들어야 함 |
| **Node.js + ws** | 채택. 규칙 코드를 브라우저와 공유. 턴제라 부담이 작음 |
| FastAPI | 규칙을 파이썬으로 한 번 더 써야 함 |
| Supabase / Firebase | 서버가 주사위를 정하려면 어차피 별도 함수가 필요 |

새 장애물 추가: `types.ts` 의 TileKind → `balance.ts` 가중치 → `engine.ts` 의 `land` → `client/obstacles/props.ts` 모델 → `Board.ts` 칸 색.
