/** 난이도. 숫자를 바꾸면 바로 반영된다 (tests/rules.ts 로 승률 확인) */
export type Diff = 'easy' | 'normal' | 'hard';
export interface DiffCfg { name: string; suspects: [number, number]; clues: number; turns: number; auto: boolean; extra: boolean; accP: number; desc: string }
export const DIFF: Record<Diff, DiffCfg> = {
  easy: { name: '쉬움', suspects: [6, 6], clues: 3, turns: 14, auto: true, extra: false, accP: 0.3, desc: '용의자 6마리 · 단서 3개 · 턴 넉넉' },
  normal: { name: '보통', suspects: [8, 8], clues: 4, turns: 12, auto: false, extra: false, accP: 0.35, desc: '용의자 8마리 · 단서 4개' },
  hard: { name: '어려움', suspects: [12, 16], clues: 5, turns: 11, auto: false, extra: true, accP: 0.4, desc: '용의자 12~16마리 · 단서 5개 · 닮은 공룡' },
};

/** 조사 지점에서 나오는 이벤트 */
export type EventId = 'time' | 'alibi' | 'again';
export const EVENTS: Record<EventId, { icon: string; title: string; text: string }> = {
  time: { icon: '⏳', title: '친구가 도와줬어요!', text: '친구 공룡이 범인의 길을 막았어요. 남은 턴 +2' },
  alibi: { icon: '📸', title: '알리바이 사진!', text: '사진 속 공룡은 그 시간에 다른 곳에 있었어요. 범인이 아니에요!' },
  again: { icon: '🍀', title: '행운의 클로버!', text: '한 번 더 주사위를 굴릴 수 있어요. (턴이 줄지 않아요)' },
};
export const SHOP = {
  reroll: { icon: '🎲', name: '황금 주사위', desc: '한 판에 한 번, 주사위를 다시 굴려요', price: 30 },
  hint: { icon: '📒', name: '탐정 수첩', desc: '한 판에 한 번, 범인이 아닌 공룡 1마리를 알려줘요', price: 40 },
};
export const HATS = [
  { id: 'brown', name: '클래식 갈색', color: 0x8a5a2e, price: 0 }, { id: 'red', name: '빨간 체크', color: 0xd8433a, price: 20 },
  { id: 'blue', name: '파란 바다', color: 0x2f7fd0, price: 20 }, { id: 'pink', name: '분홍 리본', color: 0xf07fb0, price: 25 }, { id: 'gold', name: '황금 탐정', color: 0xf0b92a, price: 60 },
];
/** 탐정 캐릭터: 해결한 사건 수로 열린다 */
export const DETECTIVES = [{ id: 'pachy', need: 0 }, { id: 'proto', need: 1 }, { id: 'para', need: 3 }, { id: 'igua', need: 5 }, { id: 'utah', need: 8 }];
export const THEMES = [{ id: 'day', name: '햇살 마을', need: 0 }, { id: 'sunset', name: '노을 축제 마을', need: 3 }];
