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

export interface Theme { name: string; map: MapId; species: string[]; boss: string; bossName: string; color: string }
/** 50종 공룡이 모두 어딘가의 테마에 나온다 */
export const THEMES: Theme[] = [
  { name: '초원', map: 'grass', species: ['trike', 'para', 'igua', 'veloci', 'compy', 'maia', 'gallimimus'], boss: 'trike', bossName: '거대 트리케라톱스', color: '#6fbf4a' },
  { name: '꽃밭', map: 'grass', species: ['brachio', 'proto', 'pachy', 'micro', 'corytho', 'edmonto'], boss: 'brachio', bossName: '거대 브라키오사우루스', color: '#e58bb5' },
  { name: '정글', map: 'grass', species: ['stego', 'kentro', 'dilo', 'troodon', 'lambeo', 'cryolo'], boss: 'stego', bossName: '거대 스테고사우루스', color: '#2f8f4a' },
  { name: '사막', map: 'desert', species: ['spino', 'utah', 'pachy', 'baryo', 'sucho', 'dilo'], boss: 'spino', bossName: '거대 스피노사우루스', color: '#e0a94a' },
  { name: '협곡', map: 'desert', species: ['giga', 'carno', 'stygi', 'pachyrhino', 'majunga', 'concav'], boss: 'giga', bossName: '거대 기가노토사우루스', color: '#c27a3a' },
  { name: '오아시스', map: 'desert', species: ['diplo', 'mamenchi', 'amarga', 'styraco', 'cerato'], boss: 'diplo', bossName: '거대 디플로도쿠스', color: '#36b5a8' },
  { name: '화산', map: 'volcano', species: ['trex', 'allo', 'anky', 'nodo', 'albert', 'torvo'], boss: 'trex', bossName: '거대 티라노사우루스', color: '#d9482b' },
  { name: '용암 동굴', map: 'volcano', species: ['tarbo', 'deino', 'megalo', 'acro', 'therizino'], boss: 'tarbo', bossName: '거대 타르보사우루스', color: '#8a3a2a' },
  { name: '도시', map: 'city', species: ['soldier', 'soldier', 'soldier', 'apc', 'tank', 'heli', 'heli'], boss: 'megatank', bossName: '강철 대왕 전차', color: '#3f8ae0' },
  { name: '공룡 왕국', map: 'volcano', species: ['carcharo', 'yutyr', 'argenti', 'camara', 'apato'], boss: 'carcharo', bossName: '거대 카르카로돈토사우루스', color: '#a0527a' },
];
/** 지역마다 마지막에 나오는 ??? 보스 */
export const REGION_BOSS: { boss: string; name: string; map: MapId; species: string[] }[] = [
  { boss: 'yutyr', name: '전설의 유티라누스', map: 'volcano', species: ['trex', 'albert', 'torvo', 'allo'] },
  { boss: 'argenti', name: '대지의 왕 아르헨티노사우루스', map: 'grass', species: ['brachio', 'camara', 'mamenchi', 'diplo'] },
  { boss: 'carcharo', name: '바다 이빨 카르카로돈', map: 'desert', species: ['spino', 'baryo', 'sucho', 'giga'] },
  { boss: 'megatank', name: '강철 황제 전차', map: 'city', species: ['soldier', 'apc', 'tank', 'heli', 'heli'] },
  { boss: 'giga', name: '지옥의 기가노토사우루스', map: 'volcano', species: ['carcharo', 'acro', 'tarbo', 'megalo', 'yutyr'] },
];
export const themeName = (r: number, t: number) => [REGIONS[r].pre, THEMES[t].name].filter(Boolean).join(' ');
