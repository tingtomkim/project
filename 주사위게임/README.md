# 똥 참기 대작전!
주사위를 굴려 화장실(또는 무인도)까지 가는 2.5D 파티 게임. 혼자, 컴퓨터 친구와, 또는 온라인 2~4명이 합니다.

바로 하기: https://tingtomkim.github.io/project/주사위게임/dist/

## 바로 실행 (혼자 하기)
`dist/index.html` 을 더블클릭하면 됩니다. 설치도 서버도 필요 없습니다.

## 친구와 온라인으로
**👫 친구와 함께하기** → 이름·캐릭터 → 방 목록에서 들어가기 (없으면 방 만들기) → 대기실 → 게임 시작.
서버를 켤 필요가 없습니다. 놀이터 공용 Firebase(Realtime Database + 익명 로그인)에 연결하고, 방장 화면이 심판을 맡습니다.
자세한 흐름은 [docs/deployment.md](docs/deployment.md), 보안 규칙은 `../firebase/database.rules.json`.

## 개발
| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 화면 개발 서버 (온라인은 Firebase 로 바로 연결) |
| `npm run build` | `dist/index.html` 한 파일로 빌드 |
| `npm test` | 규칙·서버 자동 테스트 |
| `npm run balance` | 난이도별 승률 시뮬레이션 |

밸런스는 `shared/balance.ts` 의 숫자만 바꾸면 됩니다. (바꾼 뒤 빌드)

## 문서
[구조](docs/architecture.md) · [게임 규칙](docs/game-rules.md) · [통신](docs/api-spec.md) · [배포](docs/deployment.md)

글꼴: Jua (SIL Open Font License). 캐릭터 모델은 `공룡빌드` 에서 복사했습니다.
