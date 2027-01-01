import type { MapId } from '../save/SaveManager';

/** 지역 5곳 × 테마 10종. 테마 하나 = 맵 레벨 5 (사냥 성공 5번), 지역 하나 = 맵 레벨 50 + 지역 보스(???) */
export const PER_THEME = 5;
export const PER_REGION = PER_THEME * 10;

export interface Region { name: string; pre: string; desc: string; coin: number; cap: number; color: string }
/** cap: 코인으로 살 수 있는 능력치 포인트 한도 (지역이 열릴수록 늘어난다) */
export const REGIONS: Region[] = [
  { name: '평화의 땅', pre: '', desc: '순한 공룡들이 사는 첫 사냥터', coin: 1, cap: 0, color: '#7ecb52' },
  { name: '야생의 땅', pre: '야생의', desc: '능력치 포인트를 사고 스킬을 바꿀 수 있어요', coin: 1.5, cap: 25, color: '#3f9a45' },
  { name: '위험한 땅', pre: '위험한', desc: '더 세진 공룡들이 기다려요', coin: 2, cap: 50, color: '#1f7d6a' },
  { name: '죽음의 땅', pre: '죽음의', desc: '강한 보스들이 가득한 곳', coin: 3, cap: 75, color: '#b9793a' },
  { name: '지옥의 땅', pre: '지옥의', desc: '불타는 땅, 가장 강한 공룡들', coin: 4, cap: 100, color: '#c2331f' },
];

/** hp·atk: 적 체력·공격력 배율. 사막·도시·빙하부터 적이 잘 안 죽고 세게 때려서 피하는 조작이 필요하고,
 *  화산부터는 무기·장비 강화, 별, 능력치, 펫을 챙겨야 권장 전투력을 넘는다 (tests/meta.ts 시뮬레이션) */
export interface Theme { name: string; map: MapId; species: string[]; boss: string; bossName: string; color: string; hp: number; atk: number }
/** 71종이 모두 어딘가의 테마에 나온다. 꽃밭부터 조금씩 세진다 */
export const THEMES: Theme[] = [
  { name: '초원', map: 'grass', species: ['trike', 'para', 'igua', 'veloci', 'compy', 'maia', 'gallimimus'], boss: 'trike', bossName: '거대 트리케라톱스', color: '#6fbf4a', hp: 1, atk: 1 },
  { name: '꽃밭', map: 'grass', species: ['brachio', 'proto', 'pachy', 'micro', 'corytho', 'lambeo', 'dimorph', 'microrap'], boss: 'brachio', bossName: '거대 브라키오사우루스', color: '#e58bb5', hp: 1.15, atk: 1.1 },
  { name: '정글', map: 'grass', species: ['stego', 'kentro', 'dilo', 'therizino', 'camara', 'concav', 'guidra', 'ptera'], boss: 'stego', bossName: '거대 스테고사우루스', color: '#2f8f4a', hp: 1.3, atk: 1.2 },
  { name: '사막', map: 'desert', species: ['spino', 'utah', 'baryo', 'sucho', 'stygi', 'majunga', 'quetzal'], boss: 'spino', bossName: '거대 스피노사우루스', color: '#e0a94a', hp: 1.5, atk: 1.35 },
  { name: '오아시스', map: 'desert', species: ['diplo', 'mamenchi', 'amarga', 'styraco', 'cerato', 'carno', 'plesio', 'ichthyo', 'trilo', 'ammon'], boss: 'diplo', bossName: '거대 디플로도쿠스', color: '#36b5a8', hp: 1.65, atk: 1.45 },
  { name: '도시', map: 'city', species: ['soldier', 'soldier', 'soldier', 'apc', 'tank', 'heli', 'heli'], boss: 'megatank', bossName: '강철 대왕 전차', color: '#3f8ae0', hp: 1.85, atk: 1.6 },
  { name: '빙하', map: 'ice', species: ['cryolo', 'yutyr', 'pachyrhino', 'edmonto', 'troodon', 'albert', 'elasmo', 'ophthal'], boss: 'yutyr', bossName: '거대 유티라누스', color: '#7fc8ee', hp: 2.15, atk: 1.8 },
  { name: '화산', map: 'volcano', species: ['trex', 'allo', 'anky', 'nodo', 'torvo', 'megalo', 'mutarex'], boss: 'trex', bossName: '거대 티라노사우루스', color: '#d9482b', hp: 2.8, atk: 2.2 },
  { name: '용암 동굴', map: 'volcano', species: ['tarbo', 'deino', 'acro', 'giga', 'chimrap', 'dunkle'], boss: 'tarbo', bossName: '거대 타르보사우루스', color: '#8a3a2a', hp: 3.2, atk: 2.45 },
  { name: '공룡 왕국', map: 'volcano', species: ['carcharo', 'argenti', 'apato', 'chimrex', 'mosa', 'plio', 'krono', 'lioplu', 'camero', 'diplomo'], boss: 'carcharo', bossName: '거대 카르카로돈토사우루스', color: '#a0527a', hp: 3.6, atk: 2.7 },
];
/** 지역이 오를수록 같은 테마도 더 세진다 */
export const REGION_MUL = [{ hp: 1, atk: 1 }, { hp: 1.35, atk: 1.25 }, { hp: 1.75, atk: 1.5 }, { hp: 2.2, atk: 1.8 }, { hp: 2.8, atk: 2.15 }];
/** 지역마다 마지막에 나오는 ??? 보스 */
export const REGION_BOSS: { boss: string; name: string; map: MapId; species: string[] }[] = [
  { boss: 'giga', name: '대왕 기가노토사우루스', map: 'volcano', species: ['trex', 'albert', 'torvo', 'allo'] },
  { boss: 'argenti', name: '대지의 왕 아르헨티노사우루스', map: 'grass', species: ['brachio', 'camara', 'mamenchi', 'diplo'] },
  { boss: 'mosa', name: '심해의 왕 모사사우루스', map: 'desert', species: ['plio', 'krono', 'lioplu', 'dunkle', 'elasmo'] },
  { boss: 'megatank', name: '강철 황제 전차', map: 'city', species: ['soldier', 'apc', 'tank', 'heli', 'heli'] },
  { boss: 'yutyr', name: '얼음 지옥의 유티라누스', map: 'ice', species: ['carcharo', 'acro', 'tarbo', 'megalo', 'cryolo'] },
];
/** 적 배율: 지역 보스는 그 지역 마지막 테마보다 조금 더 세다 */
export const foeMul = (r: number, t: number) => { const th = t < 0 ? { hp: THEMES[9].hp * 1.1, atk: THEMES[9].atk * 1.05 } : THEMES[t], R = REGION_MUL[r]; return { hp: th.hp * R.hp, atk: th.atk * R.atk }; };
/** 도시 테마가 열리면 펫을 쓸 수 있다 */
export const PET_THEME = 5;
export const themeName = (r: number, t: number) => [REGIONS[r].pre, THEMES[t].name].filter(Boolean).join(' ');
