export type Diet = 'carn' | 'herb';
export type Plan = 'theropod' | 'quad' | 'sauropod' | 'ornitho';
export interface Species {
  id: string; name: string; diet: Diet; plan: Plan; scale: number; colors: [number, number, number];
  spd: number; freq: number; bounce: number; sway: number; desc: string;
}
// 이름, 크기, [몸·배·무늬 색], 속도, [걸음 빠르기, 통통 튐, 좌우 흔들림], 설명
const sp = (id: string, name: string, diet: Diet, plan: Plan, scale: number, colors: [number, number, number], spd: number, [freq, bounce, sway]: number[], desc: string): Species =>
  ({ id, name, diet, plan, scale, colors, spd, freq, bounce, sway, desc });

export const SPECIES: Species[] = [
  sp('trex', '티라노사우루스', 'carn', 'theropod', 1.2, [0xb5562f, 0xf3cf9b, 0x6e2d1b], 6.5, [0.85, 0.14, 0.1], '공룡의 왕! 커다란 머리로 쿵쿵 걸어요'),
  sp('veloci', '벨로키랍토르', 'carn', 'theropod', 0.85, [0x1f9e93, 0xd8f5d0, 0xf28c28], 7.4, [1.35, 0.1, 0.04], '작고 재빠른 깃털 사냥꾼'),
  sp('spino', '스피노사우루스', 'carn', 'theropod', 1.2, [0x3f6fa8, 0xcfe3ea, 0xe8702a], 6.5, [0.88, 0.1, 0.12], '등에 멋진 돛이 달린 물가의 사냥꾼'),
  sp('carno', '카르노타우루스', 'carn', 'theropod', 1.1, [0xc93636, 0xf5c9a2, 0x3a1a1a], 7.1, [1.1, 0.12, 0.06], '두 뿔을 앞세워 달리는 빨간 질주왕'),
  sp('allo', '알로사우루스', 'carn', 'theropod', 1.1, [0xc9a03a, 0xfaf0c4, 0x7a4d1c], 6.8, [1.0, 0.12, 0.08], '끈질기게 먹이를 쫓는 사냥꾼'),
  sp('giga', '기가노토사우루스', 'carn', 'theropod', 1.32, [0x4d5785, 0xc3c9e0, 0xd94f4f], 6.3, [0.78, 0.16, 0.12], '티라노보다 거대한 남쪽의 거인'),
  sp('dilo', '딜로포사우루스', 'carn', 'theropod', 0.95, [0x57a84a, 0xeaf6b8, 0x9a3fb0], 7.0, [1.15, 0.12, 0.08], '머리 위 두 개의 볏이 멋져요'),
  sp('utah', '유타랍토르', 'carn', 'theropod', 1.0, [0x565660, 0xf4f0e6, 0x35b5d8], 7.3, [1.25, 0.14, 0.04], '랍토르 가운데 가장 큰 대장'),
  sp('deino', '데이노니쿠스', 'carn', 'theropod', 0.88, [0xe07b2c, 0xffe7bd, 0x4b2a7a], 7.3, [1.4, 0.12, 0.05], '무서운 발톱을 가진 영리한 공룡'),
  sp('tarbo', '타르보사우루스', 'carn', 'theropod', 1.24, [0x7a5a8c, 0xe4d3ea, 0x3b2748], 6.4, [0.82, 0.13, 0.1], '티라노의 사촌! 아시아의 폭군'),
  sp('trike', '트리케라톱스', 'herb', 'quad', 1.12, [0x6f9a4c, 0xe8e2b0, 0xd9713c], 6.7, [0.95, 0.07, 0.07], '세 개의 뿔과 커다란 목 방패'),
  sp('brachio', '브라키오사우루스', 'herb', 'sauropod', 1.15, [0x7fa8c4, 0xe9eef0, 0x4f6a80], 6.3, [0.65, 0.05, 0.06], '하늘까지 닿는 기다란 목'),
  sp('stego', '스테고사우루스', 'herb', 'quad', 1.1, [0x4d8f7a, 0xd9ecc9, 0xe86f51], 6.5, [0.85, 0.06, 0.1], '등의 골판과 가시 꼬리가 멋져요'),
  sp('anky', '안킬로사우루스', 'herb', 'quad', 1.02, [0x9c7a4a, 0xe9d6a6, 0x5a4026], 6.4, [1.0, 0.04, 0.14], '온몸이 단단한 갑옷! 꼬리는 곤봉'),
  sp('para', '파라사우롤로푸스', 'herb', 'ornitho', 1.08, [0xd98a5b, 0xfbe6c8, 0x2f7f9e], 7.0, [1.05, 0.14, 0.05], '나팔 같은 볏으로 빠앙 노래해요'),
  sp('apato', '아파토사우루스', 'herb', 'sauropod', 1.18, [0x8d78b5, 0xe3daf0, 0x4b3d66], 6.3, [0.62, 0.06, 0.09], '굵은 목의 느긋한 천둥 공룡'),
  sp('diplo', '디플로도쿠스', 'herb', 'sauropod', 1.08, [0xb7a04f, 0xf6edc5, 0x6b7a2f], 6.6, [0.72, 0.05, 0.05], '채찍처럼 긴 꼬리를 살랑살랑'),
  sp('igua', '이구아노돈', 'herb', 'ornitho', 1.12, [0x5d8a3a, 0xe3edb5, 0x8a5a2b], 6.8, [1.0, 0.12, 0.07], '엄지척! 뾰족한 엄지를 가졌어요'),
  sp('pachy', '파키케팔로사우루스', 'herb', 'ornitho', 0.95, [0xa8623a, 0xf2d9b0, 0x3f86b5], 7.1, [1.2, 0.18, 0.05], '돌처럼 단단한 박치기 머리'),
  sp('proto', '프로토케라톱스', 'herb', 'quad', 0.82, [0xd2b06a, 0xfaf0d0, 0x8c4a3a], 7.2, [1.35, 0.1, 0.06], '작고 부지런한 깡충 공룡'),
];
export const speciesById = (id: string) => SPECIES.find(s => s.id === id) ?? SPECIES[0];
export const DIET_NAME: Record<Diet, string> = { carn: '육식', herb: '초식' };
