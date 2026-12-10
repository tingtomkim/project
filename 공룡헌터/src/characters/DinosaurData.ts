export type Diet = 'carn' | 'herb';
export type Plan = 'theropod' | 'quad' | 'sauropod' | 'ornitho' | 'soldier' | 'car' | 'tank' | 'heli';
export type SpecialAnim = 'roar' | 'flurry' | 'whirl' | 'charge' | 'stomp' | 'shoot' | 'leap' | 'neck' | 'tailslam' | 'sweep' | 'headbutt' | 'punch' | 'bounce';

/** 특수 능력의 한 동작. at/to 는 전체 동작 시간 대비 0~1 */
export type Step =
  | { type: 'arc'; at: number; range: number; arc: number; mul: number; kb: number; stun?: number; fx?: 'ring' | 'quake' | 'sonic' }
  | { type: 'dash'; at: number; to: number; dist: number; mul: number; kb: number; stun?: number; side?: number; hop?: number }
  | { type: 'shot'; at: number; n: number; mul: number }
  | { type: 'buff'; at: number; atk?: number; def?: number; time: number; heal?: number };
export interface Special { name: string; desc: string; cd: number; dur: number; anim: SpecialAnim; steps: Step[] }
export interface Species {
  id: string; name: string; diet: Diet; plan: Plan; scale: number; colors: [number, number, number];
  hp: number; atk: number; def: number; spd: number;
  aspd: number; reach: number; kb: number; crit: number;
  special: Special; unit?: boolean;
}
const ALL = 7;
const sp = (id: string, name: string, diet: Diet, plan: Plan, scale: number, colors: [number, number, number],
  [hp, atk, def, spd]: number[], [aspd, reach, kb, crit]: number[], special: Special): Species =>
  ({ id, name, diet, plan, scale, colors, hp, atk, def, spd, aspd, reach, kb, crit, special });
const arc = (at: number, range: number, a: number, mul: number, kb: number, fx?: 'ring' | 'quake' | 'sonic', stun?: number): Step => ({ type: 'arc', at, range, arc: a, mul, kb, fx, stun });
const dash = (at: number, to: number, dist: number, mul: number, kb: number, o: { stun?: number; side?: number; hop?: number } = {}): Step => ({ type: 'dash', at, to, dist, mul, kb, ...o });

export const SPECIES: Species[] = [
  // ── 육식 10종 ──  [체력, 공격, 방어, 속도]  [공격속도, 사거리, 넉백, 크리티컬]
  sp('trex', '티라노사우루스', 'carn', 'theropod', 1.2, [0xb5562f, 0xf3cf9b, 0x6e2d1b], [165, 18, 8, 5.0], [0.9, 1.05, 1.4, 0.1],
    { name: '왕의 포효', desc: '우렁찬 포효로 주변 적을 모두 날려요', cd: 9, dur: 1.0, anim: 'roar', steps: [arc(0.4, 6.5, ALL, 1.7, 18, 'ring', 1)] }),
  sp('veloci', '벨로키랍토르', 'carn', 'theropod', 0.85, [0x1f9e93, 0xd8f5d0, 0xf28c28], [105, 12, 3, 7.4], [1.4, 0.95, 0.7, 0.18],
    { name: '번개 할퀴기', desc: '눈 깜짝할 사이에 6번 할퀴어요', cd: 7, dur: 0.9, anim: 'flurry', steps: [.12, .26, .4, .54, .68, .86].map(t => arc(t, 3.4, 2.4, 0.7, 4)) }),
  sp('spino', '스피노사우루스', 'carn', 'theropod', 1.2, [0x3f6fa8, 0xcfe3ea, 0xe8702a], [155, 15, 7, 5.2], [0.95, 1.35, 1.0, 0.1],
    { name: '돛 회오리', desc: '큰 돛으로 회오리를 일으켜 넓게 공격해요', cd: 8, dur: 1.0, anim: 'whirl', steps: [arc(0.3, 6.5, ALL, 1.1, 5, 'ring'), arc(0.75, 6.5, ALL, 1.4, 13, 'ring')] }),
  sp('carno', '카르노타우루스', 'carn', 'theropod', 1.1, [0xc93636, 0xf5c9a2, 0x3a1a1a], [135, 15, 6, 6.3], [1.05, 1.0, 1.1, 0.1],
    { name: '뿔 돌진', desc: '두 뿔을 앞세워 쭉 돌진해요', cd: 6, dur: 0.75, anim: 'charge', steps: [dash(0.2, 0.9, 10, 2.5, 16)] }),
  sp('allo', '알로사우루스', 'carn', 'theropod', 1.1, [0xc9a03a, 0xfaf0c4, 0x7a4d1c], [145, 15, 7, 5.8], [1.1, 1.05, 1.0, 0.12],
    { name: '사냥꾼의 함성', desc: '공격력이 오르고 체력도 조금 회복해요', cd: 13, dur: 0.8, anim: 'roar', steps: [{ type: 'buff', at: 0.3, atk: 1.45, time: 8, heal: 0.12 }, arc(0.4, 4.5, ALL, 1, 10, 'ring')] }),
  sp('giga', '기가노토사우루스', 'carn', 'theropod', 1.32, [0x4d5785, 0xc3c9e0, 0xd94f4f], [185, 18, 9, 4.6], [0.82, 1.15, 1.3, 0.08],
    { name: '대지 분쇄', desc: '쿵쿵쿵! 점점 커지는 지진을 일으켜요', cd: 10, dur: 1.4, anim: 'stomp', steps: [arc(0.22, 4, ALL, 1.1, 5, 'quake'), arc(0.54, 6, ALL, 1.1, 6, 'quake'), arc(0.87, 8, ALL, 1.5, 15, 'quake')] }),
  sp('dilo', '딜로포사우루스', 'carn', 'theropod', 0.95, [0x57a84a, 0xeaf6b8, 0x9a3fb0], [115, 13, 4, 6.3], [1.15, 1.0, 0.9, 0.14],
    { name: '초록 거품', desc: '미끌미끌 초록 거품으로 적을 어지럽혀요', cd: 7, dur: 0.8, anim: 'shoot', steps: [{ type: 'shot', at: 0.3, n: 3, mul: 1.0 }, { type: 'shot', at: 0.6, n: 4, mul: 1.0 }] }),
  sp('utah', '유타랍토르', 'carn', 'theropod', 1.0, [0x565660, 0xf4f0e6, 0x35b5d8], [125, 14, 5, 7.0], [1.25, 1.0, 0.9, 0.15],
    { name: '도약 급습', desc: '높이 뛰어올라 적을 덮쳐요', cd: 6.5, dur: 0.85, anim: 'leap', steps: [dash(0.15, 0.75, 8, 0, 0, { hop: 3 }), arc(0.78, 4, ALL, 2.6, 13, 'quake')] }),
  sp('deino', '데이노니쿠스', 'carn', 'theropod', 0.88, [0xe07b2c, 0xffe7bd, 0x4b2a7a], [110, 13, 4, 7.2], [1.45, 0.95, 0.7, 0.16],
    { name: '그림자 연타', desc: '지그재그로 파고들며 3번 공격해요', cd: 7, dur: 0.95, anim: 'bounce', steps: [dash(0.08, 0.33, 4.5, 1.1, 4, { side: 0.6 }), dash(0.38, 0.63, 4.5, 1.1, 4, { side: -0.6 }), dash(0.68, 0.95, 5, 1.4, 11)] }),
  sp('tarbo', '타르보사우루스', 'carn', 'theropod', 1.24, [0x7a5a8c, 0xe4d3ea, 0x3b2748], [165, 18, 8, 4.9], [0.85, 1.05, 1.3, 0.12],
    { name: '유성 내려찍기', desc: '하늘 높이 뛰어 유성처럼 쾅 내려찍어요', cd: 9, dur: 1.2, anim: 'leap', steps: [dash(0.15, 0.72, 3.5, 0, 0, { hop: 6 }), arc(0.75, 5.2, ALL, 3.2, 18, 'quake', 0.8)] }),
  // ── 초식 10종 ──
  sp('trike', '트리케라톱스', 'herb', 'quad', 1.12, [0x6f9a4c, 0xe8e2b0, 0xd9713c], [180, 14, 13, 5.3], [0.95, 1.0, 1.3, 0.07],
    { name: '세 뿔 돌진', desc: '세 개의 뿔로 적들을 밀어붙여요', cd: 6.5, dur: 0.9, anim: 'charge', steps: [{ type: 'buff', at: 0.05, def: 1.6, time: 3 }, dash(0.2, 0.92, 11, 2.3, 18)] }),
  sp('brachio', '브라키오사우루스', 'herb', 'sauropod', 1.2, [0x7fa8c4, 0xe9eef0, 0x4f6a80], [210, 13, 11, 4.6], [0.85, 1.3, 1.1, 0.06],
    { name: '긴 목 내려치기', desc: '기다란 목으로 멀리 있는 적을 쾅!', cd: 7, dur: 0.95, anim: 'neck', steps: [arc(0.6, 8.5, 1.2, 2.7, 14, 'quake', 0.6)] }),
  sp('stego', '스테고사우루스', 'herb', 'quad', 1.1, [0x4d8f7a, 0xd9ecc9, 0xe86f51], [175, 14, 13, 4.8], [0.9, 1.1, 1.1, 0.08],
    { name: '가시 꼬리 내려치기', desc: '뒤로 휙 돌아 가시 꼬리로 내려쳐요', cd: 7, dur: 0.95, anim: 'tailslam', steps: [arc(0.58, 5.5, 3, 2.8, 14, 'quake')] }),
  sp('anky', '안킬로사우루스', 'herb', 'quad', 1.02, [0x9c7a4a, 0xe9d6a6, 0x5a4026], [190, 13, 18, 4.6], [0.88, 1.0, 1.3, 0.06],
    { name: '곤봉 꼬리 회전', desc: '꼬리 곤봉으로 기절시키고 단단해져요', cd: 9, dur: 1.0, anim: 'whirl', steps: [{ type: 'buff', at: 0.05, def: 2, time: 6 }, arc(0.5, 5, ALL, 2.2, 15, 'ring', 1.6)] }),
  sp('para', '파라사우롤로푸스', 'herb', 'ornitho', 1.08, [0xd98a5b, 0xfbe6c8, 0x2f7f9e], [150, 13, 9, 6.0], [1.1, 1.05, 1.0, 0.1],
    { name: '나팔 박치기', desc: '빠아앙! 소리 폭탄을 쏘며 박치기해요', cd: 7.5, dur: 0.85, anim: 'headbutt', steps: [dash(0.2, 0.5, 4, 1.3, 8), arc(0.55, 7.5, 1.6, 1.5, 12, 'sonic', 0.8)] }),
  sp('apato', '아파토사우루스', 'herb', 'sauropod', 1.22, [0x8d78b5, 0xe3daf0, 0x4b3d66], [220, 14, 12, 4.4], [0.8, 1.2, 1.4, 0.05],
    { name: '거대 꼬리 휘두르기', desc: '굵은 꼬리로 주변을 크게 쓸어버려요', cd: 8, dur: 1.0, anim: 'sweep', steps: [arc(0.5, 6.8, 4.8, 2.2, 20, 'ring')] }),
  sp('diplo', '디플로도쿠스', 'herb', 'sauropod', 1.12, [0xb7a04f, 0xf6edc5, 0x6b7a2f], [185, 13, 9, 5.0], [0.95, 1.4, 0.9, 0.09],
    { name: '초음속 꼬리 채찍', desc: '꼬리를 채찍처럼 휘둘러 아주 넓게 공격해요', cd: 8, dur: 1.1, anim: 'sweep', steps: [arc(0.35, 9, 3.6, 1.2, 6, 'sonic'), arc(0.72, 9, 3.6, 1.4, 12, 'sonic')] }),
  sp('igua', '이구아노돈', 'herb', 'ornitho', 1.12, [0x5d8a3a, 0xe3edb5, 0x8a5a2b], [160, 16, 9, 5.6], [1.15, 1.0, 1.1, 0.1],
    { name: '엄지척 펀치', desc: '엄지 가시 앞발로 다다다닥 펀치!', cd: 7, dur: 1.0, anim: 'punch', steps: [arc(.15, 3.8, 2, .9, 3), arc(.33, 3.8, 2, .9, 3), arc(.51, 3.8, 2, .9, 3), arc(0.82, 4.5, 2.2, 2, 18, 'quake', 0.6)] }),
  sp('pachy', '파키케팔로사우루스', 'herb', 'ornitho', 0.95, [0xa8623a, 0xf2d9b0, 0x3f86b5], [145, 14, 11, 6.2], [1.15, 0.95, 1.2, 0.1],
    { name: '박치기 폭탄', desc: '단단한 머리로 쾅! 맞으면 어질어질', cd: 6, dur: 0.75, anim: 'headbutt', steps: [dash(0.28, 0.75, 6, 3.2, 18, { stun: 2 })] }),
  sp('proto', '프로토케라톱스', 'herb', 'quad', 0.82, [0xd2b06a, 0xfaf0d0, 0x8c4a3a], [130, 12, 10, 6.8], [1.3, 0.95, 0.9, 0.14],
    { name: '깡충 몸통박치기', desc: '깡충깡충 뛰며 4번 부딪쳐요', cd: 6.5, dur: 1.1, anim: 'bounce', steps: [0, 1, 2, 3].map(i => dash(0.05 + i * 0.23, 0.23 + i * 0.23, 3.4, 0.9, i === 3 ? 12 : 4, { side: [0, 0.5, -0.5, 0][i], hop: 0.8 })) }),
];
/** 도시 맵의 적 (공룡이 아니라 고를 수 없다) */
const none: Special = { name: '', desc: '', cd: 99, dur: 1, anim: 'roar', steps: [] };
const unit = (id: string, name: string, plan: Plan, scale: number, colors: [number, number, number], st: number[], kb: number): Species => ({ ...sp(id, name, 'carn', plan, scale, colors, st, [1, 1, kb, 0.05], none), unit: true });
export const UNITS: Species[] = [
  unit('soldier', '군인', 'soldier', 0.95, [0x6b8a3a, 0xf2c9a0, 0x4a5a2a], [95, 11, 4, 5.4], 0.8),
  unit('apc', '장갑차', 'car', 1.0, [0x7a8a5a, 0xd9d0a0, 0xffc42e], [165, 14, 12, 6.4], 1.3),
  unit('tank', '탱크', 'tank', 1.0, [0x6b7a45, 0x4a5530, 0xd9452f], [210, 17, 16, 3.4], 1.2),
  unit('heli', '헬리콥터', 'heli', 1.0, [0x5a7a8a, 0x3a4a55, 0xffc42e], [120, 13, 6, 5.6], 0.9),
  unit('megatank', '강철 대왕 전차', 'tank', 1.0, [0x4a4f5a, 0xffc42e, 0xd9452f], [230, 19, 14, 4.2], 1.5),
];
export const speciesById = (id: string) => SPECIES.find(s => s.id === id) ?? UNITS.find(s => s.id === id) ?? SPECIES[0];
export const DIET_NAME: Record<Diet, string> = { carn: '육식', herb: '초식' };
