import type { Kind } from './traits';

/** 사건 종류. kinds: 이 사건에서 더 자주 나오는 단서 종류 */
export interface CaseType { id: string; title: string; item: string; icon: string; region: number; intro: string; kinds: Kind[] }
export const CASES: CaseType[] = [
  { id: 'egg', title: '사라진 공룡 알', item: '공룡 알', icon: '🥚', region: 5, intro: '둥지에서 소중한 공룡 알이 사라졌어요!', kinds: ['trace', 'look'] },
  { id: 'banana', title: '사라진 바나나', item: '황금 바나나', icon: '🍌', region: 1, intro: '정글의 황금 바나나 한 송이가 몽땅 사라졌어요!', kinds: ['act', 'look'] },
  { id: 'treasure', title: '마을 보물 도난', item: '마을 보물 왕관', icon: '👑', region: 0, intro: '광장에 있던 마을 보물 왕관이 없어졌어요!', kinds: ['look'] },
  { id: 'fossil', title: '연구소 화석 분실', item: '반짝 화석', icon: '🦴', region: 4, intro: '연구소의 반짝 화석이 감쪽같이 사라졌어요!', kinds: ['look', 'act'] },
  { id: 'snack', title: '사라진 공룡 간식', item: '공룡 간식 바구니', icon: '🧺', region: 7, intro: '먹이 창고의 간식 바구니가 텅 비었어요!', kinds: ['trace', 'act'] },
  { id: 'deco', title: '축제 장식 파손', item: '축제 장식', icon: '🎏', region: 0, intro: '내일 축제에 쓸 장식이 망가져 있어요!', kinds: ['look', 'trace'] },
  { id: 'steps', title: '공룡 발자국 미스터리', item: '수상한 발자국', icon: '👣', region: 3, intro: '협곡에 수상한 발자국이 잔뜩 찍혀 있어요!', kinds: ['trace'] },
  { id: 'doll', title: '사라진 공룡 인형', item: '아기 공룡 인형', icon: '🧸', region: 6, intro: '호숫가에서 아기 공룡의 인형이 사라졌어요!', kinds: ['look', 'act'] },
];
export const caseById = (id: string) => CASES.find(c => c.id === id) ?? CASES[0];
