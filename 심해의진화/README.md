# ABYSS EVOLUTION – 심해의 진화

아기 고대 해양 생물을 키워 10번 진화시키는 2.5D 해양 생존·성장 게임입니다. (Three.js, 서버 없음)

## 바로 실행

`dist/index.html` 을 더블클릭하면 설치 없이 실행됩니다. 인터넷 연결도 필요 없습니다.

## 개발용 실행 (코드를 고칠 때)

1. [Node.js](https://nodejs.org) LTS를 설치합니다.
2. 이 폴더에서 `npm install` 을 한 번 실행합니다.
3. `npm run dev` → 화면에 나온 주소(예: http://localhost:5173)를 브라우저로 엽니다. 파일을 저장하면 바로 반영됩니다.
4. 다 고쳤으면 `npm run build` → `dist/index.html` 이 새로 만들어집니다.

같은 와이파이의 휴대폰에서는 `npm run dev` 에 나오는 Network 주소로 접속하면 됩니다.

## 조작

| | PC | 모바일 |
|---|---|---|
| 이동 | 방향키, WASD | 화면 왼쪽을 누른 채 밀기 |
| 대시 | 스페이스바 | 대시 버튼 |
| 물기 공격 | J 또는 X | 물기 버튼 |
| 잠시 멈춤 | Esc 또는 P | 오른쪽 위 버튼 |

작은 먹이는 입을 가까이 대면 저절로 먹습니다.

## 숫자 바꾸기 (코드를 몰라도 되는 부분)

| 바꾸고 싶은 것 | 파일 |
|---|---|
| 레벨별 필요 먹이 수 | `src/data/levels.js` 의 `FOOD_BANDS` |
| 속도, 체력, 산소, 콤보, 부활 횟수 | `src/data/config.js` |
| 물고기와 적의 크기, 세기, 먹을 수 있는 단계 | `src/data/fauna.js` |
| 플레이어 생물의 이름, 색, 목 길이, 지느러미 | `src/data/species.js` |
| 안내판 문구와 비교표 | `src/data/boards.js` |
| 해저 지형, 새 맵 | `src/data/maps.js` |

## 검사

- `npm test` : 레벨표, 75종, 저장 데이터 검사
- `npm run test:browser` : 실제 Chrome을 띄워 처음부터 최종 진화, 게임 오버, 모바일 터치까지 자동으로 눌러 봄
- `npm run dev` 실행 후 `/tests/lab.html?species=mosasaurus` : 한 종의 10단계 모습을 한눈에 보기

자세한 내용: [구조](docs/구조.md) · [개발 단계 기록](docs/개발단계.md) · [캐릭터 모델 교체](docs/캐릭터_모델_교체.md) · [Android 출시 준비](docs/Android_출시_준비.md)
