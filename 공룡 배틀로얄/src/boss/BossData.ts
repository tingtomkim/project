import { speciesById, type Species } from '../characters/DinosaurData';

export type Move = 'chase' | 'charge' | 'stomp' | 'venom' | 'leap' | 'gust' | 'guard' | 'rest';
/** level: 시작 레벨, grow: 몇 초마다 1레벨 자라는지, tint: 이기면 얻는 꾸미기 색 */
export interface BossDef { id: string; name: string; title: string; intro: string; tip: string; sp: Species; big: number; level: number; grow: number; speed: number; pattern: Move[]; tint: string }
const b = (id: string, base: string, name: string, title: string, colors: [number, number, number], scale: number, big: number, [level, grow, speed]: number[], pattern: Move[], tint: string, intro: string, tip: string): BossDef =>
  ({ id, name, title, intro, tip, big, level, grow, speed, pattern, tint, sp: { ...speciesById(base), name, colors, scale } });
/** 테마 10종을 한 바퀴 돌 때마다 순서대로 나타난다. 5마리를 모두 만나면 더 강해져 다시 등장 */
export const BOSSES: BossDef[] = [
  b('ignis', 'trex', '이그니스', '화산의 폭군', [0x3a1d1d, 0xff9a3c, 0xff4a1f], 1.75, 1.35, [44, 4.2, 0.96], ['chase', 'charge', 'rest', 'stomp', 'chase', 'guard', 'charge', 'rest'], 'lava', '땅이 갈라지고 뜨거운 숨결이 몰려온다!', '돌진이 끝나면 지쳐서 쉬어요. 그때 먹이를 모으세요.'),
  b('glacia', 'brachio', '글라시아', '빙하의 여왕', [0x7fd0f0, 0xffffff, 0x3f7fd0], 1.6, 1.45, [46, 4.0, 0.93], ['stomp', 'chase', 'gust', 'stomp', 'rest', 'guard', 'chase', 'rest'], 'ice', '얼어붙은 하늘에서 거대한 그림자가 내려온다!', '발 구르기 원 밖으로 나가면 느려지지 않아요.'),
  b('venom', 'dilo', '베노마', '늪의 그림자', [0x2f1f4f, 0xb6ff5a, 0x8f3fe0], 2.05, 1.25, [46, 4.0, 0.97], ['venom', 'chase', 'leap', 'venom', 'rest', 'chase', 'guard', 'rest'], 'toxic', '보랏빛 안개 속에서 두 눈이 번뜩인다!', '독 웅덩이 사이의 길을 미리 봐 두세요.'),
  b('titan', 'anky', '타이탄', '유적의 수호자', [0x8f8f7a, 0xffd23a, 0x4f4f44], 2.0, 1.5, [50, 3.3, 0.99], ['guard', 'charge', 'stomp', 'rest', 'charge', 'charge', 'rest', 'guard'], 'gold', '잠들어 있던 석상이 천천히 눈을 뜬다!', '웅크린 동안에는 부딪혀도 튕겨 나요. 자세가 풀릴 때를 노리세요.'),
  b('nova', 'spino', '노바', '별을 삼킨 왕', [0x1f1f5c, 0xc9b8ff, 0xff5fd0], 1.8, 1.4, [51, 3.6, 1.0], ['leap', 'charge', 'venom', 'rest', 'gust', 'chase', 'stomp', 'rest'], 'star', '밤하늘이 찢어지며 별의 왕이 깨어난다!', '모든 기술을 섞어 써요. 쉬는 순간을 놓치지 마세요.'),
];
/** cycle 번째(0부터) 바퀴의 보스 */
export function bossOf(cycle: number): BossDef { const d = BOSSES[cycle % BOSSES.length], n = Math.floor(cycle / BOSSES.length); return n ? { ...d, name: `${d.name} ${'★'.repeat(Math.min(5, n))}`, level: d.level + n * 2, grow: Math.max(3.1, d.grow - n * 0.2) } : d; }
/** 플레이어는 스킬을 쓸 수 있도록 성체로 시작한다 */
export const BOSS_START = 32;
