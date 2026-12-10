# DINO SQUAD : WORLD DEFENSE (공룡 부대)

녹색 티라노 "렉스 대장"이 정글을 달리며 갇힌 아기 공룡을 구출해 부대를 만들고, 악당 랩터를 물리치는 2.5D 3D 러너 게임.

- **실행**: `dist/index.html`을 브라우저로 열기 (파일 하나로 동작)
- **배포**: 저장소를 GitHub Pages에 올리면 `공룡부대/dist/`에서 실행
- **개발**: `npm install` → `npm run dev`, 빌드는 `npm run build`
- **테스트**: 개발 서버 주소를 열고 콘솔에서 `(await import('/tests/smoke.js')).run()` (39개 항목, 끝나면 저장 데이터 복구)

## 조작
| PC | 기능 | 모바일 |
|---|---|---|
| Space / W / ↑ (길게 = 높이) | 점프 | 화면 아무 곳 터치 |
| J / F / → | 물기 공격 | 🦷 버튼 |
| (점프해서 머리 위로 떨어지기) | 밟기 공격 | 〃 |
| Esc / P | 일시정지 | ❚❚ 버튼 |

## 게임 흐름
정글 월드 2000m → 아기 공룡 10마리 구출(최대 10마리 동행, 그 이상은 보너스 골드) → 동료가 적을 자동으로 찾아 공격 → 결승 아치 도착 시 클리어. 골드로 강화(체력·물기·부대 훈련)를 산다.

## 구조 (Three.js + TypeScript + Vite)
| 폴더 | 내용 | 고치고 싶을 때 |
|---|---|---|
| `src/config/GameConfig.ts` | 속도·점프·피해·보상 등 모든 수치 | 난이도 |
| `src/core` | `Game`(렌더러·루프·상태 전환), `Run`(한 판의 모든 오브젝트), `Input`, `GameState`, `ObjectPool` | |
| `src/assets` | `AssetManager`(GLB 로딩·캐시·dispose), `GeoBuilder`(도형을 합쳐 메시 1개로) | GLB 교체 |
| `src/characters` | 공룡 8종 데이터, 직접 만든 3D 모델, 애니메이션 7종, `DinoActor`(AnimationMixer), `Player` | `SpeciesData.ts` |
| `src/squad` | 동료 `Ally`, `FormationManager`(대형·겹침 방지), `Squad`, `RescueSystem`(우리 구출) | |
| `src/enemies`, `src/combat` | 악당 랩터 AI, 전투 규칙(탐지·대상 선택·사거리·피해·보상) | `CombatSystem.ts` |
| `src/world` | 정글(하늘·안개·빛·땅), 시차 레이어 10개, 폭포, 장애물 3종, 레벨 배치표, 결승 아치 | `LevelDirector.ts` |
| `src/items`, `src/fx` | 코인·보석, 파티클, 떠오르는 숫자, 카메라 | |
| `src/ui`, `src/save`, `src/audio` | 메뉴·HUD·결과·도감·강화·설정, LocalStorage(버전 관리), 효과음 | |

## 3D 모델(GLB) 바꾸기
1. `public/models/trex.glb` 처럼 파일을 넣는다.
2. `src/assets/AssetManager.ts`의 `MODEL_MANIFEST`에 `{ id: 'trex', url: 'models/trex.glb', scale: 1, rotationY: Math.PI / 2 }` 추가.
3. 공룡의 `modelId`(SpeciesData)가 같은 id면 그 모델을 쓴다. 클립 이름에 idle/run/jump/fall/land/attack/hit 가 들어 있으면 자동 연결된다.
목록에 없거나 불러오기에 실패하면 직접 만든 모델로 자동 대체된다.
