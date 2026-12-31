/** 수집·보상 밸런스 수치. 30일 수집 시뮬레이션(tests/meta.ts)으로 맞춘 값 */
export const META = {
  merges: 5,                       // 2장씩 5번 = 기본 카드 32장 (바꾸지 않는다)
  explore: 4,                      // 한 번에 집중해서 찾는 잠금 공룡 수
  draw: { explore: 0.78, locked: 0.14 }, // 나머지는 이미 가진 공룡의 별 재료
  win: { cards: 1, gold: 40 }, play: { gold: 15, perKill: 2 }, weekend: 1, // 승리 카드 1장, 주말에는 이벤트 카드 +1
  theme: 6, boss: { cards: 20, wild: 15, gold: 500 },
  daily: { count: 5, cards: 6, gold: 30, allWild: 12 }, weekly: { cards: 10, wild: 6, gold: 100 },
  attend: [{ cards: 4 }, { gold: 100 }, { wild: 4 }, { cards: 6 }, { gold: 150 }, { wild: 6 }, { cards: 12 }] as { cards?: number; wild?: number; gold?: number }[],
  streak: { from: 3, max: 4 },     // 3일 연속부터 하루 1장씩 더 (최대 4장)
  shop: { gold: 40, perDay: 8 },   // 만능 카드 1장 값과 하루 한도
  recycle: 2,                      // 남는 같은 카드 2장 → 만능 카드 1장
  up: [55, 85, 170, 260],           // 능력치 1개 값: 1~100 / 101~200 / 201~300 / 301~400번째
  reroll: 300,                     // 스킬 무작위 변경 1번
  star: [0, 0, 100, 200, 400, 800], // 별 2~5 골드. 카드는 별+1 단계 1장 (4·8·16·32장 분량)
};
