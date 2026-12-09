import { speciesById, type Diet, type Species } from '../characters/DinosaurData';
import { shade } from '../core/geo';

/**
 * 용의자 공룡 데이터. 단서(traits.ts)는 이 값만 보고 판단한다.
 * 새 공룡은 아래 표에 한 줄 추가하면 된다 (모델은 characters/DinosaurRig 의 같은 id 를 쓴다).
 */
export type Back = 'none' | 'plates' | 'sail';
export type Tail = 'normal' | 'long' | 'club' | 'spikes';
export interface DinoInfo {
  id: string; name: string; short: string; diet: Diet;
  color: number; colorName: string;             // 몸 색 (단서 '몸 색깔')
  head: string; eyes: string; horn: boolean; back: Back; longNeck: boolean; tail: Tail;
  foot: 'big' | 'small'; toes: 3 | 4;            // 발자국 크기, 발가락 수 (4 = 둥근 발자국)
  size: 'big' | 'mid' | 'small'; fast: boolean; water: boolean;
  anim: string; desc: string; base: boolean;      // base: 보통 난이도까지 나오는 기본 8종
}
const d = (id: string, name: string, short: string, diet: Diet, color: number, colorName: string, head: string, horn: boolean, back: Back, longNeck: boolean, tail: Tail,
  foot: 'big' | 'small', toes: 3 | 4, size: DinoInfo['size'], fast: boolean, water: boolean, anim: string, desc: string, base = true): DinoInfo =>
  ({ id, name, short, diet, color, colorName, head, eyes: '동그랗고 큰 눈', horn, back, longNeck, tail, foot, toes, size, fast, water, anim, desc, base });

export const DINOS: DinoInfo[] = [
  d('trex', '티라노사우루스', '티라노', 'carn', 0x9a5a34, '갈색', '커다란 네모 머리', false, 'none', false, 'normal', 'big', 3, 'big', false, false, '쿵쿵 무겁게 걸어요', '큰 머리와 짧은 앞발을 가진 공룡의 왕'),
  d('veloci', '벨로키랍토르', '랍토르', 'carn', 0x1f9e93, '청록색', '작고 날렵한 머리', false, 'none', false, 'long', 'small', 3, 'small', true, false, '총총 재빠르게 달려요', '작고 날렵한 깃털 공룡. 아주 빨라요'),
  d('allo', '알로사우루스', '알로', 'carn', 0xe8822f, '주황색', '눈 위에 작은 볏', false, 'none', false, 'normal', 'big', 3, 'big', true, false, '성큼성큼 달려요', '큰 입과 날카로운 이빨을 가졌어요'),
  d('spino', '스피노사우루스', '스피노', 'carn', 0x3f6fa8, '파란색', '길쭉한 악어 주둥이', false, 'sail', false, 'normal', 'big', 3, 'big', false, true, '물가를 어슬렁 걸어요', '등에 커다란 돛이 있는 물가의 공룡'),
  d('trike', '트리케라톱스', '트리케', 'herb', 0x5f9e44, '초록색', '세 개의 뿔과 목 방패', true, 'none', false, 'normal', 'big', 4, 'big', false, false, '듬직하게 걸어요', '세 개의 뿔과 커다란 방패를 가졌어요'),
  d('stego', '스테고사우루스', '스테고', 'herb', 0xe2b93b, '노란색', '작고 낮은 머리', false, 'plates', false, 'spikes', 'big', 4, 'big', false, false, '느릿느릿 걸어요', '등에 판, 꼬리에 가시가 있어요'),
  d('anky', '안킬로사우루스', '안킬로', 'herb', 0x8a6cc0, '보라색', '납작한 갑옷 머리', false, 'none', false, 'club', 'small', 4, 'mid', false, false, '뒤뚱뒤뚱 걸어요', '단단한 갑옷과 곤봉 꼬리를 가졌어요'),
  d('brachio', '브라키오사우루스', '브라키오', 'herb', 0x9ccf4e, '연두색', '작고 둥근 머리', false, 'none', true, 'long', 'big', 4, 'big', false, true, '천천히 크게 걸어요', '아주 긴 목으로 높은 나뭇잎을 먹어요'),
  // 어려움 난이도에서 추가되는 공룡 (비슷한 특징으로 헷갈리게)
  d('carno', '카르노타우루스', '카르노', 'carn', 0xd23c3c, '빨간색', '두 개의 뿔', true, 'none', false, 'normal', 'big', 3, 'big', true, false, '씽씽 달려요', '뿔이 있는 육식공룡! 아주 빨라요', false),
  d('dilo', '딜로포사우루스', '딜로', 'carn', 0x5f9e44, '초록색', '머리 위 두 개의 볏', false, 'none', false, 'normal', 'small', 3, 'mid', false, true, '살랑살랑 걸어요', '머리에 멋진 볏이 두 개 있어요', false),
  d('deino', '데이노니쿠스', '데이노', 'carn', 0xe8822f, '주황색', '뾰족한 깃털 머리', false, 'none', false, 'long', 'small', 3, 'small', true, false, '폴짝폴짝 달려요', '큰 발톱을 가진 영리한 공룡', false),
  d('giga', '기가노토사우루스', '기가노', 'carn', 0x4d5785, '남색', '아주 큰 머리', false, 'none', false, 'normal', 'big', 3, 'big', false, false, '쿵쿵 걸어요', '티라노보다 더 커다란 공룡', false),
  d('para', '파라사우롤로푸스', '파라', 'herb', 0xf08fb0, '분홍색', '나팔 모양 볏', false, 'none', false, 'normal', 'big', 3, 'big', false, true, '노래하며 걸어요', '초식공룡이지만 발가락이 3개예요', false),
  d('pachy', '파키케팔로사우루스', '파키', 'herb', 0x9a5a34, '갈색', '돌처럼 단단한 둥근 머리', false, 'none', false, 'normal', 'small', 3, 'mid', true, false, '통통 뛰어다녀요', '박치기 대장! 두 발로 달려요', false),
  d('proto', '프로토케라톱스', '프로토', 'herb', 0xe2b93b, '노란색', '작은 목 방패', false, 'none', false, 'normal', 'small', 4, 'small', true, false, '깡충깡충 뛰어요', '작고 부지런한 공룡', false),
  d('diplo', '디플로도쿠스', '디플로', 'herb', 0x7fb8e0, '하늘색', '작고 길쭉한 머리', false, 'none', true, 'long', 'big', 4, 'big', false, false, '꼬리를 살랑살랑', '채찍처럼 긴 꼬리와 긴 목', false),
];
export const dinoById = (id: string) => DINOS.find(x => x.id === id)!;
export const BASE = DINOS.filter(x => x.base), EXTRA = DINOS.filter(x => !x.base);

/** 탐정 게임용 색으로 칠한 공룡 모델 정보 */
const cache = new Map<string, Species>();
export function speciesOf(id: string): Species {
  let s = cache.get(id);
  if (!s) {
    const b = speciesById(id), info = DINOS.find(x => x.id === id);
    s = info ? { ...b, colors: [info.color, shade(info.color, 0.62), shade(info.color, -0.38)] } : b;
    cache.set(id, s);
  }
  return s;
}
