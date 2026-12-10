# 배포
## 게임 화면: GitHub Pages
`dist/index.html` 이 저장소에 있으므로 push 하면 `.../주사위게임/dist/` 주소로 열린다.

## 온라인: Firebase (프로젝트 tingtomkim-games)
놀이터 공용. 설정값은 `client/net/firebase.ts`, 보안 규칙은 저장소의 `firebase/database.rules.json`.
규칙을 바꾸면 Firebase 콘솔 → Realtime Database → 규칙 에 붙여 넣고 게시한다.

데이터 위치 (`{게임}` = poop-dash)
| 경로 | 내용 | 쓰는 사람 |
|---|---|---|
| `lobby/{게임}/{코드}` | 방 목록 요약 (이름·인원·모드·마지막 신호) | 방장 |
| `rooms/{게임}/{코드}/host` | 방장 유저 id | 방장 (방장이 6초 넘게 사라지면 다음 사람) |
| `rooms/{게임}/{코드}/core` | 방·게임 상태 전체(JSON 문자열) + 메시지 번호 | 방장 |
| `rooms/{게임}/{코드}/out/{번호}` | 방장 → 모두 메시지 (room·game·events·error). 최근 80개만 둔다 | 방장 |
| `rooms/{게임}/{코드}/inbox/{키}` | 모두 → 방장 요청 (join·ready·roll...). 처리하면 지운다 | 본인 |
| `rooms/{게임}/{코드}/presence/{유저}` | 접속 중 표시. 창을 닫으면 Firebase 가 지운다 | 본인 |

무료(Spark) 한도: 동시 접속 100, 저장 1GB, 다운로드 월 10GB. 혼자 하기 화면은 Firebase 에 접속하지 않는다.

## 같은 와이파이 (선택)
`npm start` 로 Node 서버(`server/`)를 켤 수 있지만, 지금 화면은 Firebase 로만 접속한다.
