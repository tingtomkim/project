/** 게임 수치 모음: 난이도를 바꾸고 싶으면 여기만 고치면 됩니다 */
export const CFG = {
  total: 20, mapR: 58,  // 참가 공룡 수, 맵 반지름 (맵별 값은 아래 MAP_RULE)
  runMul: 1.42,         // 달리기 배속
  staDrain: 26, staRegen: 15,
  grabR: 4, grabCd: 3,  // E: 주변 먹이 획득
  hp: 100, zoneDmg: 9, hpRegen: 2.5, // 구역 밖에서 버티는 시간(체력이 아님). 충돌에는 쓰지 않는다
  bumpLock: 0.9,        // 같은 레벨 재충돌 방지 시간
  dropMin: 2, dropMax: 5,
  foodMax: 75, foodMin: 14, foodEvery: 1.3, // 식성별 안전구역 안 먹이 수, 생성 간격
  comboTime: 3, streakTime: 12,
  finalAt: 5, finalRate: 1.4, // 마지막 5마리: 안전구역 축소 속도 배율
  gravity: 24,
};
/** [경과 시간(초), 안전구역 크기] - 해당 시각에 정확히 그 크기가 된다 */
export const STAGES: [number, number][] = [[0, 1], [60, 0.8], [120, 0.6], [180, 0.4], [240, 0.2], [300, 0.05]];
export const SHRINK_TIME = 18;   // 축소에 걸리는 시간
export const OVERTIME = { wait: 8, shrink: 20 }; // 300초 뒤에도 안 끝나면 완전히 닫힌다

/** kids 유아용 · basic 보통 · special 아이템전. boss 는 모드가 아니라 맵 진행 중에 열리는 1대1 */
export type MapId = 'kids' | 'basic' | 'special' | 'boss';
export const MODES: MapId[] = ['kids', 'basic', 'special'];
/** 맵마다 다른 규칙: 경기를 시작할 때 CFG 에 덮어쓴다 */
export const MAP_RULE: Record<MapId, Pick<typeof CFG, 'total' | 'mapR' | 'finalAt' | 'zoneDmg' | 'foodMax' | 'foodMin'>> = {
  kids: { total: 7, mapR: 36, finalAt: 2, zoneDmg: 3, foodMax: 45, foodMin: 14 },
  basic: { total: 20, mapR: 58, finalAt: 5, zoneDmg: 9, foodMax: 75, foodMin: 14 },
  special: { total: 20, mapR: 58, finalAt: 5, zoneDmg: 9, foodMax: 75, foodMin: 14 },
  boss: { total: 2, mapR: 30, finalAt: 0, zoneDmg: 9, foodMax: 34, foodMin: 12 },
};
/** 유아용 맵: AI 는 느리고, 플레이어를 쫓지 않고, 먹이를 천천히 먹는다. 플레이어는 하트 3개 */
export const KIDS = { ai: { think: 3, speed: 0.72, hunt: 0 }, eatEvery: 2.6, hearts: 3, speed: 1.1, safe: 2.5 };
export type Difficulty = 'easy' | 'normal' | 'hard';
/** AI 반응 시간·속도·플레이어 추적 거리 배율 (승패 규칙은 항상 같다) */
export const DIFF: Record<Difficulty, { name: string; think: number; speed: number; hunt: number }> = {
  easy: { name: '쉬움', think: 2.2, speed: 0.9, hunt: 0.65 },
  normal: { name: '보통', think: 1.2, speed: 0.97, hunt: 1 },
  hard: { name: '어려움', think: 0.7, speed: 1, hunt: 1.25 },
};
/** 레벨별 몸 크기 배율 (커지지만 끝없이 커지지는 않는다) */
export const growth = (lv: number) => 0.7 + 1.6 * (1 - Math.exp(-(lv - 1) / 16));
/** 충돌 반지름: 종과 관계없이 레벨로만 정해 공정하게 */
export const bodyR = (lv: number) => 0.85 * Math.pow(growth(lv) / 0.7, 0.6);
