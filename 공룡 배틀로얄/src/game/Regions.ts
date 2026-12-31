/** 난이도 지역 5곳. 여는 조건·골드·능력치 한도를 바꾸고 싶으면 여기만 고친다 */
export interface Region { name: string; desc: string; need: number; boss: number; gold: number; cap: number; foe: number; color: string }
/** need: 본편에서 이긴 횟수, boss: 이긴 보스 수, gold: 골드 배율, cap: 능력치를 모두 합쳐 찍을 수 있는 개수, foe: 상대가 찍은 능력치 평균 */
export const REGIONS: Region[] = [
  { name: '평화의 숲', desc: '순한 공룡들이 사는 첫 숲', need: 0, boss: 0, gold: 1, cap: 0, foe: 0, color: '#7ecb52' },
  { name: '야생의 숲', desc: '능력치를 찍고 더 강해져요', need: 20, boss: 0, gold: 1.5, cap: 100, foe: 45, color: '#3f9a45' },
  { name: '위험한 밀림', desc: '스킬을 바꿔 새 전략을 찾아요', need: 60, boss: 0, gold: 2, cap: 200, foe: 140, color: '#1f7d6a' },
  { name: '죽음의 계곡', desc: '보스를 이긴 공룡만 들어와요', need: 100, boss: 1, gold: 3, cap: 300, foe: 240, color: '#b9793a' },
  { name: '지옥의 세계', desc: '불타는 땅, 가장 강한 공룡들', need: 190, boss: 1, gold: 4, cap: 400, foe: 340, color: '#c2331f' },
];
/** 맵 레벨이 속한 지역 */
export const regionOf = (level: number) => { let r = 0; REGIONS.forEach((q, i) => { if (level > q.need) r = i; }); return r; };
/** 지역의 맵 레벨 범위 */
export const rangeOf = (r: number): [number, number] => [REGIONS[r].need + 1, REGIONS[r + 1]?.need ?? REGIONS[r].need + 100];

/** 골드로 찍는 능력치. 1개에 0.1씩 오른다 */
export interface Up { sta: number; cd: number; spd: number }
export type UpKey = keyof Up;
export const UP_STEP = 0.1;
export const NO_UP: Up = { sta: 0, cd: 0, spd: 0 };
export const upSum = (u: Up) => u.sta + u.cd + u.spd;
/** 상대가 찍은 능력치: 합계 n 개를 셋에 나눠 찍는다 */
export function rollUp(n: number, rnd = Math.random): Up { const w = [0, 1, 2].map(() => 0.6 + rnd()), s = n * (0.85 + rnd() * 0.3) / (w[0] + w[1] + w[2]); return { sta: Math.round(w[0] * s), cd: Math.round(w[1] * s), spd: Math.round(w[2] * s) }; }
