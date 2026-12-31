/** 수집·보상 밸런스 수치. 30일 수집 시뮬레이션(tests/meta.ts)으로 맞춘 값 */
export const META = {
  merges: 4,                       // 공룡 알 → 아기 → 유치원 → 성체 → 공룡 획득: 2장씩 4번 = 공룡 알 카드 16장
  draw: { locked: 0.9 },           // 카드가 잠긴 공룡에서 나올 확률. 나머지는 이미 가진 공룡의 별 재료
  win: { cards: 1, gold: 40 }, play: { gold: 15, perKill: 2 }, weekend: 1, // 승리 카드 1장, 주말에는 이벤트 카드 +1
  theme: 3, boss: { cards: 10, wild: 8, gold: 500 }, // 머지가 4번(16장)이라 카드 보상은 예전 5번(32장) 때의 절반
  daily: { count: 5, cards: 3, gold: 30, allWild: 6 }, weekly: { cards: 5, wild: 3, gold: 100 },
  attend: [{ cards: 2 }, { gold: 100 }, { wild: 2 }, { cards: 3 }, { gold: 150 }, { wild: 3 }, { cards: 6 }] as { cards?: number; wild?: number; gold?: number }[],
  streak: { from: 3, max: 2 },     // 3일 연속부터 하루 1장씩 더 (최대 2장)
  shop: { gold: 80, perDay: 4 },   // 만능 카드 1장 값과 하루 한도
  recycle: 2,                      // 남는 같은 카드 2장 → 만능 카드 1장
  up: [55, 85, 170, 260],           // 능력치 1개 값: 1~100 / 101~200 / 201~300 / 301~400번째
  reroll: 300,                     // 스킬 무작위 변경 1번
  star: [0, 0, 100, 200, 400, 800], // 별 2~5 골드. 카드는 별+1 단계 1장 (4·8·16·32장 분량)
};
