export type SpeciesId = 'trex' | 'trike' | 'stego' | 'bronto' | 'ankylo' | 'pachy' | 'para' | 'raptor';
export type BodyPlan = 'biped' | 'quad';
export type Feature = 'backSpikes' | 'horns' | 'frill' | 'plates' | 'longNeck' | 'club' | 'armor' | 'dome' | 'crest' | 'sickle' | 'angry';

export interface CombatStats { damage: number; cooldown: number; range: number; speed: number }

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  role: 'hero' | 'ally' | 'enemy';
  desc: string;
  plan: BodyPlan;
  colors: { main: string; belly: string; accent: string };
  features: Feature[];
  /** 아군일 때 전투 능력치 */
  stats: CombatStats;
  /** 외부 GLB 모델 id (AssetManager 매니페스트). 없으면 직접 만든 모델 사용 */
  modelId?: string;
}

export const SPECIES: readonly SpeciesDef[] = [
  { id: 'trex', name: '렉스 대장', role: 'hero', desc: '정글을 지키는 초록 티라노사우루스. 큰 턱으로 앙! 물고, 적의 머리를 밟아 쿵! 누른다.', plan: 'biped',
    colors: { main: '#4caf50', belly: '#d9f2a6', accent: '#2e7d32' }, features: ['backSpikes'], stats: { damage: 34, cooldown: 0.45, range: 3.8, speed: 0 }, modelId: 'trex' },
  { id: 'trike', name: '트리케라톱스', role: 'ally', desc: '뿔 세 개로 힘껏 들이받는 용감한 친구. 한 방이 세다.', plan: 'quad',
    colors: { main: '#f2994a', belly: '#ffe1b8', accent: '#8d5a2b' }, features: ['horns', 'frill'], stats: { damage: 17, cooldown: 1.05, range: 1.9, speed: 13 } },
  { id: 'stego', name: '스테고사우루스', role: 'ally', desc: '등의 골판이 멋진 친구. 가시 꼬리를 휙휙 휘두른다.', plan: 'quad',
    colors: { main: '#5aa9e6', belly: '#d4ecff', accent: '#e85d75' }, features: ['plates'], stats: { damage: 13, cooldown: 0.85, range: 2.0, speed: 13 } },
  { id: 'bronto', name: '브라키오사우루스', role: 'ally', desc: '목이 아주 긴 친구. 멀리 있는 적도 꼬리로 철썩!', plan: 'quad',
    colors: { main: '#9b7fd1', belly: '#e9defc', accent: '#6c4fa3' }, features: ['longNeck'], stats: { damage: 12, cooldown: 0.95, range: 2.8, speed: 12 } },
  { id: 'ankylo', name: '안킬로사우루스', role: 'ally', desc: '갑옷 같은 등과 곤봉 꼬리를 가진 튼튼한 친구.', plan: 'quad',
    colors: { main: '#b08d57', belly: '#efe0c2', accent: '#6d5530' }, features: ['armor', 'club'], stats: { damage: 20, cooldown: 1.25, range: 1.8, speed: 11 } },
  { id: 'pachy', name: '파키케팔로사우루스', role: 'ally', desc: '단단한 돌머리로 박치기! 발이 아주 빠르다.', plan: 'biped',
    colors: { main: '#ef6f9a', belly: '#ffd9e6', accent: '#b0386a' }, features: ['dome'], stats: { damage: 11, cooldown: 0.6, range: 1.7, speed: 16 } },
  { id: 'para', name: '파라사우롤로푸스', role: 'ally', desc: '머리의 긴 볏으로 뿌우~ 소리를 내며 친구들을 응원한다.', plan: 'biped',
    colors: { main: '#ffd54f', belly: '#fff6d0', accent: '#e08a00' }, features: ['crest'], stats: { damage: 10, cooldown: 0.7, range: 2.0, speed: 15 } },
  { id: 'raptor', name: '악당 랩터', role: 'enemy', desc: '아기 공룡들을 가둔 말썽꾸러기. 무리를 지어 달려든다.', plan: 'biped',
    colors: { main: '#5e2a84', belly: '#b48ad0', accent: '#e53935' }, features: ['sickle', 'angry'], stats: { damage: 14, cooldown: 1.1, range: 1.5, speed: 2.2 } },
];

const byId = new Map(SPECIES.map(s => [s.id, s]));
export const speciesById = (id: SpeciesId): SpeciesDef => byId.get(id)!;
export const ALLY_SPECIES: readonly SpeciesId[] = SPECIES.filter(s => s.role === 'ally').map(s => s.id);
