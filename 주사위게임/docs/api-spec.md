# 통신 (WebSocket, JSON)
정확한 타입은 `shared/types.ts` 의 `ClientMsg`, `ServerMsg`.

| 화면 → 서버 | 뜻 |
|---|---|
| `create` / `join` | 방 만들기 / 4글자 코드로 입장 |
| `resume` | code + token 으로 재접속 |
| `char` `ready` `options` `start` | 대기실 (options·start 는 방장만) |
| `roll` | `turn` 번호와 함께. 차례와 턴이 모두 맞아야 처리 |
| `lobby` `leave` `ping` | 대기실로 / 나가기 / 연결 유지 |

| 서버 → 화면 | 뜻 |
|---|---|
| `welcome` | 내 id, 재접속 token, 방, 진행 중인 게임 |
| `room` / `game` | 대기실 변화 / 게임 시작 |
| `events` | 연출할 사건 + 최종 상태 |
| `error` | `gone`(방 없음) `none` `busy` `turn` 등 |

한 턴 제한 40초, 끊긴 사람은 약 6초 뒤 자동으로 굴린다(연출 시간 별도). 모두 끊긴 방은 10분 뒤 삭제. HTTP `GET /` 는 게임 화면, `GET /health` 는 상태 확인.
