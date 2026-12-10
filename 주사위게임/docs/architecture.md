# 구조
```
shared/   규칙. 화면·통신을 모르는 순수 코드라 브라우저와 서버가 같이 쓴다
  balance.ts 밸런스 숫자   map.ts 시드 맵 생성   engine.ts 턴 진행   types.ts 타입·통신 규격
  room.ts   방 규칙(RoomCore): 입장·준비·시작·주사위·시간 초과. Firebase 방장 화면과 Node 서버가 같이 쓴다
client/   화면 (Three.js + React)
  characters/ 캐릭터 20종·성장 저장   maps/ 3D 판   obstacles/ 장애물 모델
  animations/ 주사위·효과   audio/ 소리 합성   game/ 연출·진행   ui/ 화면
  net/      firebase.ts 공용 연결·익명 로그인   Cloud.ts 방 목록·방(방장=심판)   seat.ts 이어하기
server/   같은 와이파이용 Node.js 서버 (선택, 테스트에서 RoomCore 검증에도 쓴다)
tests/    규칙·서버 테스트, 승률 시뮬레이션
```
**흐름**: `act(상태, 사람, 난수)` 가 상태를 바꾸고 사건 목록(`GameEvent[]`)을 낸다. 화면은 사건을 차례로 연출만 한다. 혼자 하기는 브라우저가, 온라인은 방장 화면의 RoomCore 가 `act` 를 부른다. 다른 사람은 요청만 보내고 결과를 받는다.

## 기술 선택
| 후보 | 판단 |
|---|---|
| **Three.js + TypeScript** | 채택. 설치 없이 PC·모바일 웹에서 되고 기존 공룡 모델을 그대로 쓴다. 나중에 Capacitor 로 앱 포장 가능 |
| Unity / Godot | 웹 빌드 용량이 크고 기존 모델을 다시 만들어야 함 |
| **Firebase Realtime Database** | 채택. GitHub Pages 에서 바로 연결, 잠들지 않음, 끊김 감지(onDisconnect). 놀이터의 여러 게임이 같이 씀 |
| Render + Node.js | 무료는 15분 뒤 잠들어 첫 접속이 느림 |
| Supabase | 무료는 1주일 안 쓰면 프로젝트가 멈춤 |

새 장애물 추가: `types.ts` 의 TileKind → `balance.ts` 가중치 → `engine.ts` 의 `land` → `client/obstacles/props.ts` 모델 → `Board.ts` 칸 색.
