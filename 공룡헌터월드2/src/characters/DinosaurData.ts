export type Diet = 'carn' | 'herb';
export type Plan = 'theropod' | 'quad' | 'sauropod' | 'ornitho' | 'flyer' | 'marine' | 'shell' | 'bug' | 'soldier' | 'car' | 'tank' | 'heli';
/** 사는 곳: 하늘(익룡) · 바다(해양 파충류·고생물). 없으면 땅 */
export type Habitat = 'land' | 'sky' | 'sea';
export type SpecialAnim = 'roar' | 'flurry' | 'whirl' | 'charge' | 'stomp' | 'shoot' | 'leap' | 'neck' | 'tailslam' | 'sweep' | 'headbutt' | 'punch' | 'bounce';

/** 특수 능력의 한 동작. at/to 는 전체 동작 시간 대비 0~1 */
export type Step =
  | { type: 'arc'; at: number; range: number; arc: number; mul: number; kb: number; stun?: number; fx?: 'ring' | 'quake' | 'sonic' }
  | { type: 'dash'; at: number; to: number; dist: number; mul: number; kb: number; stun?: number; side?: number; hop?: number }
  | { type: 'shot'; at: number; n: number; mul: number }
  | { type: 'buff'; at: number; atk?: number; def?: number; time: number; heal?: number }
  /** 여러 지점 연속 폭발: 패턴대로 n곳을 gap초 간격으로 터뜨린다. kb < 0 이면 폭발 중심으로 빨아들인다 */
  | { type: 'blast'; at: number; pat: BlastPat; n: number; gap: number; dist: number; r: number; mul: number; kb: number; stun?: number; fx?: 'pillar' | 'ring' | 'quake' };
export type BlastPat = 'line' | 'ring' | 'rain' | 'cross' | 'spiral' | 'fan' | 'near' | 'front';
export interface Special { name: string; desc: string; cd: number; dur: number; anim: SpecialAnim; steps: Step[] }
export interface Species {
  id: string; name: string; diet: Diet; plan: Plan; scale: number; colors: [number, number, number];
  hp: number; atk: number; def: number; spd: number;
  aspd: number; reach: number; kb: number; crit: number;
  special: Special; unit?: boolean; look?: string; // look: 모양을 빌려 오는 공룡 (뿔·돛 같은 특징)
  habitat?: Habitat;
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
const lk = (s: Species, look: string): Species => ({ ...s, look });
const flu = (ts: number[], range: number, a: number, mul: number, kb: number) => ts.map(t => arc(t, range, a, mul, kb));
SPECIES.push(
  // ── 육식 15종 추가 (모두 25종) ──
  lk(sp('albert', '알베르토사우루스', 'carn', 'theropod', 1.1, [0xb86a3a, 0xf6dfb8, 0x5a2a1a], [145, 15, 6, 6.2], [1.1, 1.0, 1.1, 0.12],
    { name: '추격 물기', desc: '두 번 연달아 돌진하며 물어요', cd: 6.5, dur: 0.9, anim: 'charge', steps: [dash(0.1, 0.4, 6, 1.5, 8), dash(0.5, 0.85, 6, 1.8, 14)] }), 'tarbo'),
  lk(sp('cerato', '케라토사우루스', 'carn', 'theropod', 1.0, [0x8a6a4a, 0xf0e0c0, 0xe04a2a], [130, 14, 6, 6.1], [1.1, 1.0, 1.0, 0.12],
    { name: '코뿔 찌르기', desc: '코뿔로 찔러 기절시키고 한 번 더 할퀴어요', cd: 6, dur: 0.85, anim: 'headbutt', steps: [dash(0.2, 0.6, 5, 2.2, 12, { stun: 1 }), arc(0.68, 3.5, 1.6, 1.2, 8)] }), 'carno'),
  lk(sp('baryo', '바리오닉스', 'carn', 'theropod', 1.05, [0x3a8a7a, 0xd8f0e0, 0x2a5a8a], [135, 14, 6, 5.8], [1.1, 1.15, 0.9, 0.12],
    { name: '물고기 낚아채기', desc: '물방울을 쏘고 물고기를 먹어 체력을 채워요', cd: 7.5, dur: 0.9, anim: 'shoot', steps: [{ type: 'shot', at: 0.3, n: 5, mul: 0.9 }, { type: 'buff', at: 0.65, time: 1, heal: 0.12 }] }), 'spino'),
  lk(sp('sucho', '수코미무스', 'carn', 'theropod', 1.1, [0x6a8a3a, 0xeef0c8, 0xd08a2a], [140, 14, 6, 5.7], [1.15, 1.2, 0.9, 0.11],
    { name: '악어 턱 연타', desc: '긴 턱으로 딱딱딱딱 네 번 물어요', cd: 7, dur: 0.9, anim: 'flurry', steps: flu([0.15, 0.35, 0.55, 0.8], 4, 1.6, 0.85, 5) }), 'spino'),
  lk(sp('megalo', '메갈로사우루스', 'carn', 'theropod', 1.15, [0x7a4a2a, 0xe8c8a0, 0xc03a2a], [160, 16, 7, 5.2], [0.95, 1.05, 1.2, 0.1],
    { name: '거인의 짓밟기', desc: '쿵! 쿵! 두 번 크게 짓밟아요', cd: 8, dur: 1.1, anim: 'stomp', steps: [arc(0.35, 5, ALL, 1.6, 10, 'quake'), arc(0.8, 5, ALL, 1.6, 10, 'quake')] }), 'allo'),
  lk(sp('torvo', '토르보사우루스', 'carn', 'theropod', 1.2, [0x5a3a3a, 0xd8b8a8, 0xff8a3a], [165, 17, 7, 5.1], [0.9, 1.05, 1.3, 0.1],
    { name: '분노의 연속 돌진', desc: '화가 나서 힘이 세지고 두 번 돌진해요', cd: 8, dur: 1.0, anim: 'charge', steps: [{ type: 'buff', at: 0.05, atk: 1.2, time: 4 }, dash(0.1, 0.45, 7, 1.6, 10), dash(0.5, 0.92, 8, 2.2, 18)] }), 'giga'),
  lk(sp('cryolo', '크리올로포사우루스', 'carn', 'theropod', 1.0, [0xdfeaf2, 0xffffff, 0x3a8ad8], [125, 13, 5, 6.2], [1.15, 1.0, 0.9, 0.13],
    { name: '얼음 볏 포효', desc: '차가운 포효로 적을 오래 꽁꽁 얼려요', cd: 9, dur: 0.9, anim: 'roar', steps: [arc(0.4, 5.5, ALL, 1.2, 8, 'sonic', 1.6)] }), 'dilo'),
  lk(sp('micro', '미크로랍토르', 'carn', 'theropod', 0.75, [0x2a3a6a, 0x9ab8ff, 0x4ad0ff], [100, 12, 3, 7.6], [1.45, 0.9, 0.7, 0.18],
    { name: '네 날개 활강', desc: '날개를 펴고 멀리 날아가 내려앉아요', cd: 6, dur: 0.9, anim: 'leap', steps: [dash(0.1, 0.7, 10, 0, 0, { hop: 2.5 }), arc(0.74, 3.5, ALL, 2.2, 10)] }), 'veloci'),
  lk(sp('troodon', '트루오돈', 'carn', 'theropod', 0.85, [0x8a7a4a, 0xfff0c0, 0x3ab5a0], [108, 13, 4, 7.1], [1.35, 0.95, 0.8, 0.17],
    { name: '영리한 기습', desc: '좌우로 속인 뒤 기절 공격을 해요', cd: 7, dur: 1.0, anim: 'bounce', steps: [dash(0.05, 0.3, 4, 1.0, 3, { side: 0.9 }), dash(0.35, 0.6, 4, 1.0, 3, { side: -0.9 }), arc(0.8, 3.8, 2.2, 1.8, 10, undefined, 1)] }), 'deino'),
  lk(sp('compy', '콤프소그나투스', 'carn', 'theropod', 0.7, [0x7aa84a, 0xf0f8c8, 0xf0a02a], [95, 11, 3, 7.8], [1.5, 0.9, 0.6, 0.2],
    { name: '떼거리 콕콕', desc: '작지만 여덟 번 콕콕콕 쪼아요', cd: 5.5, dur: 0.95, anim: 'flurry', steps: flu([0.08, 0.19, 0.3, 0.41, 0.52, 0.63, 0.74, 0.86], 3, 2.6, 0.45, 2) }), 'veloci'),
  lk(sp('majunga', '마준가사우루스', 'carn', 'theropod', 1.05, [0xa83a5a, 0xf8d0d8, 0x3a1a2a], [140, 15, 7, 5.9], [1.05, 1.0, 1.2, 0.11],
    { name: '단단 머리 강타', desc: '몸을 단단히 하고 머리로 세게 받아요', cd: 6.5, dur: 0.8, anim: 'headbutt', steps: [{ type: 'buff', at: 0.05, def: 1.4, time: 3 }, dash(0.25, 0.7, 5, 2.6, 16, { stun: 1.4 })] }), 'carno'),
  lk(sp('acro', '아크로칸토사우루스', 'carn', 'theropod', 1.2, [0x8a5a2a, 0xf0d8a8, 0xd8382a], [160, 16, 8, 5.2], [0.95, 1.05, 1.1, 0.1],
    { name: '등가시 회전베기', desc: '등가시를 세우고 세 바퀴 빙글빙글 돌아요', cd: 8.5, dur: 1.1, anim: 'whirl', steps: [arc(0.25, 5, ALL, 0.9, 4, 'ring'), arc(0.5, 5, ALL, 0.9, 4, 'ring'), arc(0.8, 5.5, ALL, 1.3, 12, 'ring')] }), 'giga'),
  lk(sp('yutyr', '유티라누스', 'carn', 'theropod', 1.25, [0xd8d0c0, 0xffffff, 0xd84a2a], [175, 17, 8, 5.0], [0.9, 1.05, 1.3, 0.11],
    { name: '눈보라 포효', desc: '힘이 세지고 눈보라 포효로 날려 버려요', cd: 10, dur: 1.0, anim: 'roar', steps: [{ type: 'buff', at: 0.2, atk: 1.3, time: 6 }, arc(0.45, 7, ALL, 1.4, 14, 'sonic', 0.8)] }), 'trex'),
  lk(sp('concav', '콘카베나토르', 'carn', 'theropod', 1.0, [0x4a6a3a, 0xd8e8b0, 0xffd23a], [130, 14, 6, 6.4], [1.15, 1.0, 1.2, 0.12],
    { name: '혹등 몸통박치기', desc: '멀리 돌진한 뒤 혹등으로 주변을 튕겨내요', cd: 6.5, dur: 0.95, anim: 'charge', steps: [dash(0.2, 0.8, 9, 2.0, 16), arc(0.85, 3.5, ALL, 1.0, 10, 'ring')] }), 'allo'),
  lk(sp('carcharo', '카르카로돈토사우루스', 'carn', 'theropod', 1.3, [0x6a7a8a, 0xe0e8f0, 0xb83a3a], [180, 18, 8, 4.8], [0.85, 1.1, 1.3, 0.1],
    { name: '상어 이빨 분쇄', desc: '두 번 물고 땅을 쾅 내려찍어요', cd: 9.5, dur: 1.2, anim: 'stomp', steps: [arc(0.3, 3.8, 1.8, 1.5, 6), arc(0.55, 3.8, 1.8, 1.5, 6), arc(0.85, 6, ALL, 2.2, 18, 'quake', 0.6)] }), 'giga'),
  // ── 초식 15종 추가 (모두 25종) ──
  lk(sp('styraco', '스티라코사우루스', 'herb', 'quad', 1.08, [0xb87a3a, 0xf0e0b0, 0x7a3a2a], [170, 14, 12, 5.4], [0.95, 1.0, 1.3, 0.08],
    { name: '가시 왕관 돌격', desc: '길게 돌진하고 가시 왕관으로 주변을 튕겨요', cd: 7, dur: 1.0, anim: 'charge', steps: [dash(0.15, 0.85, 12, 2.0, 14), arc(0.9, 3.5, ALL, 1.2, 12, 'ring')] }), 'trike'),
  lk(sp('pachyrhino', '파키리노사우루스', 'herb', 'quad', 1.0, [0x7a8a6a, 0xe8e8c8, 0x5a4a3a], [165, 13, 13, 5.5], [1.0, 0.95, 1.4, 0.08],
    { name: '바위 코 들이받기', desc: '몸이 단단해지고 바위 코로 크게 받아요', cd: 6.5, dur: 0.85, anim: 'headbutt', steps: [{ type: 'buff', at: 0.05, def: 1.5, time: 4 }, dash(0.3, 0.7, 5, 3.0, 20, { stun: 1.2 })] }), 'proto'),
  lk(sp('kentro', '켄트로사우루스', 'herb', 'quad', 1.0, [0xc08a3a, 0xf8e8b8, 0x3a2a1a], [160, 14, 12, 5.0], [0.95, 1.1, 1.1, 0.09],
    { name: '가시 꼬리 난타', desc: '가시 꼬리로 세 번 연달아 내려쳐요', cd: 8, dur: 1.1, anim: 'tailslam', steps: [arc(0.35, 5, 3, 1.2, 6), arc(0.58, 5, 3, 1.2, 6), arc(0.8, 5.5, 3, 1.8, 14, 'quake')] }), 'stego'),
  lk(sp('nodo', '노도사우루스', 'herb', 'quad', 1.0, [0x6a6a5a, 0xd8d8c0, 0x9a8a6a], [195, 12, 19, 4.5], [0.85, 1.0, 1.2, 0.05],
    { name: '철갑 구르기', desc: '철갑처럼 단단해져 데굴데굴 세 번 부딪쳐요', cd: 8, dur: 1.0, anim: 'bounce', steps: [{ type: 'buff', at: 0.02, def: 2.2, time: 4 }, ...[0, 1, 2].map(i => dash(0.08 + i * 0.3, 0.32 + i * 0.3, 4, 1.2, i === 2 ? 14 : 6, { hop: 0.5 }))] }), 'anky'),
  lk(sp('edmonto', '에드몬토사우루스', 'herb', 'ornitho', 1.12, [0x5a7a5a, 0xe0f0d0, 0xd8a83a], [165, 13, 10, 5.8], [1.05, 1.0, 1.1, 0.09],
    { name: '무리 부르기', desc: '친구들을 불러 체력을 많이 채우고 단단해져요', cd: 11, dur: 0.9, anim: 'roar', steps: [{ type: 'buff', at: 0.3, def: 1.3, time: 5, heal: 0.25 }, arc(0.5, 4.5, ALL, 0.9, 12, 'ring')] }), 'igua'),
  lk(sp('corytho', '코리토사우루스', 'herb', 'ornitho', 1.05, [0x3a7ab8, 0xd8ecff, 0xff7a3a], [150, 13, 9, 6.0], [1.1, 1.05, 1.0, 0.1],
    { name: '헬멧 볏 음파', desc: '아주 멀리까지 닿는 좁은 음파를 쏴요', cd: 7, dur: 0.9, anim: 'neck', steps: [arc(0.55, 10, 0.8, 2.1, 10, 'sonic')] }), 'para'),
  lk(sp('lambeo', '람베오사우루스', 'herb', 'ornitho', 1.08, [0xb85a8a, 0xffe0f0, 0x5a3a8a], [155, 13, 9, 5.9], [1.05, 1.05, 1.0, 0.1],
    { name: '도끼 볏 회오리', desc: '빙글 돌며 음파를 두 번 퍼뜨려요', cd: 8.5, dur: 1.0, anim: 'whirl', steps: [arc(0.3, 6, ALL, 1.0, 6, 'sonic'), arc(0.7, 7, ALL, 1.2, 12, 'sonic')] }), 'para'),
  lk(sp('maia', '마이아사우라', 'herb', 'ornitho', 1.05, [0x8ab05a, 0xf8f8d0, 0xe07aa8], [160, 13, 10, 5.7], [1.1, 1.0, 1.0, 0.1],
    { name: '엄마의 보살핌', desc: '체력을 크게 채우고 앞발로 두 번 밀쳐요', cd: 10, dur: 1.0, anim: 'punch', steps: [{ type: 'buff', at: 0.1, time: 1, heal: 0.3 }, arc(0.5, 4, 2, 1.4, 10), arc(0.8, 4, 2, 1.4, 12)] }), 'igua'),
  lk(sp('stygi', '스티기몰로크', 'herb', 'ornitho', 0.95, [0x3a3a5a, 0xc8c8e8, 0xa83ad8], [140, 14, 11, 6.3], [1.15, 0.95, 1.2, 0.11],
    { name: '가시 왕관 박치기', desc: '두 번 박치기하고 마지막엔 어질어질!', cd: 7, dur: 0.95, anim: 'headbutt', steps: [dash(0.2, 0.5, 5, 2.0, 10), dash(0.6, 0.9, 4, 2.4, 16, { stun: 1.5 })] }), 'pachy'),
  lk(sp('argenti', '아르헨티노사우루스', 'herb', 'sauropod', 1.35, [0x8a7a6a, 0xe8e0d0, 0x5a4a3a], [235, 14, 13, 4.2], [0.78, 1.25, 1.5, 0.05],
    { name: '대지 흔들기', desc: '가장 큰 공룡! 세 번 점점 크게 땅을 흔들어요', cd: 11, dur: 1.4, anim: 'stomp', steps: [arc(0.3, 6, ALL, 1.2, 8, 'quake'), arc(0.6, 8, ALL, 1.3, 10, 'quake'), arc(0.9, 10, ALL, 1.6, 16, 'quake', 1)] }), 'apato'),
  lk(sp('mamenchi', '마멘키사우루스', 'herb', 'sauropod', 1.15, [0x6a9a8a, 0xe0f8f0, 0x3a6a5a], [190, 13, 10, 4.8], [0.9, 1.45, 1.0, 0.07],
    { name: '초장거리 목 채찍', desc: '세상에서 제일 긴 목으로 아주 멀리 때려요', cd: 7.5, dur: 0.95, anim: 'neck', steps: [arc(0.6, 11, 0.9, 2.4, 14, 'quake')] }), 'diplo'),
  lk(sp('camara', '카마라사우루스', 'herb', 'sauropod', 1.15, [0xa89a5a, 0xf8f0d0, 0x6a5a2a], [200, 13, 11, 4.6], [0.88, 1.25, 1.2, 0.06],
    { name: '둥근 머리 찍기', desc: '머리로 두 번 쿵쿵 찍어 기절시켜요', cd: 8, dur: 1.0, anim: 'neck', steps: [arc(0.45, 6, 1.6, 1.4, 8, 'quake'), arc(0.8, 7, 1.6, 1.9, 14, 'quake', 0.8)] }), 'brachio'),
  lk(sp('amarga', '아마르가사우루스', 'herb', 'sauropod', 1.05, [0xc86a4a, 0xffe0d0, 0x3a2a2a], [180, 13, 12, 5.0], [0.95, 1.2, 1.2, 0.08],
    { name: '쌍가시 방패', desc: '목 가시로 몸을 지키고 꼬리로 크게 쓸어요', cd: 9, dur: 1.0, anim: 'sweep', steps: [{ type: 'buff', at: 0.05, def: 2, time: 5 }, arc(0.55, 6.5, 4.8, 1.5, 14, 'ring')] }), 'diplo'),
  lk(sp('therizino', '테리지노사우루스', 'herb', 'ornitho', 1.15, [0x6a5a8a, 0xe8e0f8, 0xf0f0f0], [160, 16, 9, 5.5], [1.2, 1.15, 0.9, 0.13],
    { name: '낫 발톱 난무', desc: '긴 낫 발톱으로 다섯 번 베어요', cd: 7, dur: 1.0, anim: 'flurry', steps: flu([0.12, 0.3, 0.48, 0.66, 0.86], 4.2, 2.2, 0.8, 4) }), 'igua'),
  lk(sp('gallimimus', '갈리미무스', 'herb', 'ornitho', 0.9, [0xd8a83a, 0xfff8d8, 0x8a5a2a], [125, 12, 7, 7.6], [1.3, 0.95, 0.9, 0.14],
    { name: '질풍 달리기', desc: '바람처럼 아주 멀리 달려 부딪쳐요', cd: 5.5, dur: 0.8, anim: 'charge', steps: [dash(0.05, 0.95, 16, 1.4, 10)] }), 'igua'),
);
// ── 하늘 5종 · 바다 13종 · 하이브리드 3종 (모두 71종) ──
const hab = (s: Species, h: Habitat, look?: string) => ({ ...s, habitat: h, look: look ?? s.look });
SPECIES.push(
  // 하늘: 익룡
  hab(sp('ptera', '프테라노돈', 'carn', 'flyer', 1.0, [0x7a9ab8, 0xf2ead8, 0xe0552b], [110, 14, 4, 7.2], [1.2, 1.15, 0.9, 0.16],
    { name: '급강하 쪼기', desc: '하늘로 솟았다가 내리꽂혀요', cd: 6.5, dur: 0.95, anim: 'leap', steps: [dash(0.1, 0.6, 8, 0, 0, { hop: 3.2 }), arc(0.65, 4.2, ALL, 2.4, 14, 'quake', 0.6)] }), 'sky'),
  hab(sp('quetzal', '케찰코아툴루스', 'carn', 'flyer', 1.3, [0xe0e0d0, 0xffffff, 0xd9452f], [150, 17, 6, 6.2], [0.9, 1.35, 1.2, 0.12],
    { name: '거인의 날갯짓', desc: '거대한 날개로 폭풍을 일으켜요', cd: 8, dur: 1.0, anim: 'whirl', steps: [.2, .45, .7].map(t => arc(t, 5.5, ALL, 1.1, 12, 'ring')) }), 'sky'),
  hab(sp('guidra', '귀도라코', 'carn', 'flyer', 0.85, [0x3a4a7a, 0xd8e0f0, 0xffc42e], [95, 13, 3, 7.8], [1.4, 1.05, 0.7, 0.2],
    { name: '송곳니 회오리', desc: '날카로운 이빨로 빙글빙글 물어요', cd: 6, dur: 0.9, anim: 'flurry', steps: [.15, .3, .45, .6, .75].map(t => arc(t, 3.4, 3, 0.75, 4)) }), 'sky'),
  hab(sp('microrap', '미크로랍토르', 'carn', 'flyer', 0.7, [0x2a2a4a, 0x6ad0ff, 0x4a8aff], [85, 11, 3, 8.2], [1.6, 0.9, 0.6, 0.24],
    { name: '네 날개 질주', desc: '네 날개로 미끄러지듯 여러 번 할퀴어요', cd: 5.5, dur: 0.9, anim: 'charge', steps: [dash(0.05, 0.35, 6, 0.9, 5), dash(0.4, 0.7, 6, 0.9, 5, { side: 0.6 }), dash(0.72, 0.95, 5, 1.2, 9, { side: -0.6 })] }), 'sky'),
  hab(sp('dimorph', '디모르포돈', 'carn', 'flyer', 0.8, [0xd8a03a, 0xfff0c0, 0x8a2a1a], [100, 13, 4, 7.4], [1.3, 1.0, 0.8, 0.18],
    { name: '부리 연타', desc: '커다란 부리로 콕콕콕 쪼아요', cd: 6, dur: 0.85, anim: 'headbutt', steps: [.2, .4, .6, .8].map(t => arc(t, 3.2, 1.6, 0.9, 5)) }), 'sky'),
  // 바다: 해양 파충류
  hab(sp('mosa', '모사사우루스', 'carn', 'marine', 1.35, [0x3a6a8a, 0xd8eef8, 0x1a3a5a], [185, 19, 8, 5.2], [0.85, 1.2, 1.5, 0.12],
    { name: '심해의 턱', desc: '바다처럼 거대한 턱으로 덮쳐 물어요', cd: 8, dur: 1.0, anim: 'leap', steps: [dash(0.1, 0.55, 7, 0, 0, { hop: 2.4 }), arc(0.6, 5, ALL, 2.6, 18, 'quake', 0.8)] }), 'sea'),
  hab(sp('krono', '크로노사우루스', 'carn', 'marine', 1.2, [0x4a5a3a, 0xe8e8c8, 0x2a3a2a], [170, 18, 9, 5.0], [0.9, 1.1, 1.4, 0.11],
    { name: '바위 깨는 턱', desc: '돌진해서 단단한 턱으로 기절시켜요', cd: 7, dur: 0.9, anim: 'charge', steps: [dash(0.1, 0.55, 8, 2.2, 14, { stun: 1.1 })] }), 'sea'),
  hab(sp('lioplu', '리오플레우로돈', 'carn', 'marine', 1.25, [0x2a4a6a, 0xc8d8e8, 0x8a2a2a], [175, 18, 8, 5.1], [0.9, 1.15, 1.4, 0.12],
    { name: '소용돌이 물기', desc: '몸을 비틀어 소용돌이를 만들어요', cd: 7.5, dur: 1.0, anim: 'whirl', steps: [.25, .5, .75].map(t => arc(t, 4.5, ALL, 1.2, 10, 'ring')) }), 'sea'),
  hab(sp('elasmo', '엘라스모사우루스', 'carn', 'marine', 1.15, [0x5a8aa8, 0xeaf6ff, 0x2a5a7a], [140, 15, 6, 5.6], [1.0, 1.5, 1.0, 0.14],
    { name: '긴 목 채찍', desc: '아주 긴 목을 휘둘러 멀리까지 때려요', cd: 6.5, dur: 0.9, anim: 'neck', steps: [arc(0.35, 6.5, 2.6, 1.6, 12), arc(0.65, 6.5, 2.6, 1.6, 12)] }), 'sea'),
  hab(sp('ichthyo', '이크티오사우루스', 'carn', 'marine', 0.95, [0x4a7aa8, 0xf0f8ff, 0x1a4a7a], [115, 13, 5, 7.6], [1.3, 1.0, 0.9, 0.18],
    { name: '물살 돌진', desc: '돌고래처럼 빠르게 헤엄쳐 부딪쳐요', cd: 5.5, dur: 0.8, anim: 'charge', steps: [dash(0.05, 0.9, 14, 1.5, 10)] }), 'sea'),
  hab(sp('ophthal', '옵탈모사우루스', 'carn', 'marine', 0.9, [0x6a7ab8, 0xf0f0ff, 0xffc42e], [110, 12, 5, 7.4], [1.3, 1.0, 0.8, 0.2],
    { name: '큰 눈 물대포', desc: '커다란 눈으로 노려 물대포를 쏴요', cd: 6, dur: 0.8, anim: 'shoot', steps: [{ type: 'shot', at: 0.4, n: 5, mul: 1.2 }] }), 'sea'),
  hab(sp('plesio', '플레시오사우루스', 'carn', 'marine', 1.05, [0x4a9a9a, 0xe8fff8, 0x2a6a6a], [130, 14, 6, 6.0], [1.1, 1.35, 1.0, 0.14],
    { name: '지느러미 파도', desc: '네 지느러미로 파도를 일으켜요', cd: 7, dur: 0.95, anim: 'stomp', steps: [arc(0.35, 5, ALL, 1.4, 14, 'sonic'), arc(0.7, 5.5, ALL, 1.4, 16, 'ring')] }), 'sea'),
  hab(sp('plio', '플리오사우루스', 'carn', 'marine', 1.3, [0x3a4a5a, 0xd8d8d0, 0x6a2a1a], [190, 19, 9, 4.9], [0.85, 1.15, 1.5, 0.11],
    { name: '바다의 폭군', desc: '포효하고 거대한 턱으로 짓눌러요', cd: 8.5, dur: 1.0, anim: 'roar', steps: [{ type: 'buff', at: 0.2, atk: 1.3, time: 6 }, arc(0.5, 5.5, ALL, 1.9, 16, 'ring', 0.8)] }), 'sea'),
  // 바다: 고생물 (물고기 · 연체동물 · 절지동물)
  hab(sp('dunkle', '둔클레오스테우스', 'carn', 'marine', 1.15, [0x6a6a6a, 0xd8d0c0, 0x3a3a3a], [180, 18, 12, 4.8], [0.9, 1.0, 1.4, 0.12],
    { name: '갑옷 턱 단두대', desc: '갑옷 같은 턱으로 콱 물어 기절시켜요', cd: 7, dur: 0.85, anim: 'headbutt', steps: [dash(0.15, 0.5, 5, 2.4, 14, { stun: 1.2 })] }), 'sea'),
  hab(sp('ammon', '암모나이트', 'carn', 'shell', 0.8, [0xe8b878, 0xfff0d8, 0x9a5a2a], [120, 11, 12, 5.0], [1.2, 1.0, 0.8, 0.14],
    { name: '나선 껍데기 구르기', desc: '껍데기 속에 숨어 데굴데굴 굴러요', cd: 6, dur: 0.9, anim: 'bounce', steps: [{ type: 'buff', at: 0.05, def: 1.6, time: 4 }, dash(0.1, 0.9, 10, 1.4, 12)] }), 'sea'),
  hab(sp('camero', '카메로케라스', 'carn', 'shell', 1.1, [0xc8a878, 0xf8f0e0, 0x6a4a2a], [155, 15, 10, 4.6], [0.9, 1.3, 1.1, 0.12],
    { name: '촉수 창', desc: '긴 껍데기를 창처럼 찌르고 촉수로 휘감아요', cd: 7, dur: 0.95, anim: 'sweep', steps: [arc(0.3, 6, 1.0, 2.2, 10), arc(0.7, 4, ALL, 1.0, 6, 'ring', 0.8)] }), 'sea'),
  hab(sp('trilo', '삼엽충', 'herb', 'bug', 0.7, [0x8a7a5a, 0xd8c8a0, 0x4a3a2a], [110, 10, 14, 5.4], [1.3, 0.9, 0.7, 0.14],
    { name: '동글동글 방패', desc: '몸을 둥글게 말아 단단해지고 튕겨 나가요', cd: 6, dur: 0.8, anim: 'bounce', steps: [{ type: 'buff', at: 0.05, def: 2, time: 5 }, dash(0.2, 0.8, 7, 1.2, 14)] }), 'sea'),
  hab(sp('diplomo', '디플로모케라스', 'carn', 'shell', 0.95, [0xd8c8a8, 0xffffff, 0x8a6a4a], [135, 13, 10, 5.0], [1.0, 1.15, 1.0, 0.14],
    { name: '클립 껍데기 휘두르기', desc: '구부러진 껍데기로 두 번 후려쳐요', cd: 6.5, dur: 0.9, anim: 'tailslam', steps: [arc(0.35, 4.5, 3, 1.5, 12), arc(0.7, 4.5, 3, 1.5, 12, 'quake')] }), 'sea'),
  // 하이브리드: 이 게임만의 연구소 공룡
  hab(sp('mutarex', '돌연변이 렉스', 'carn', 'theropod', 1.3, [0x5a4a5a, 0xc8b8c8, 0xd94a8a], [200, 20, 10, 5.0], [0.85, 1.1, 1.6, 0.13],
    { name: '뒤틀린 포효', desc: '여러 팔로 할퀴고 포효로 날려요', cd: 9, dur: 1.0, anim: 'roar', steps: [arc(0.25, 4, 3, 1.2, 8), arc(0.55, 6.5, ALL, 1.8, 18, 'ring', 1)] }), 'land', 'trex'),
  hab(sp('chimrex', '키메라 렉스', 'carn', 'theropod', 1.35, [0xf0f0e8, 0xffffff, 0x8a8a8a], [210, 21, 10, 5.2], [0.85, 1.1, 1.6, 0.14],
    { name: '위장 기습', desc: '몸 색을 바꿔 숨었다가 덮쳐요', cd: 9, dur: 1.0, anim: 'leap', steps: [{ type: 'buff', at: 0.05, atk: 1.4, time: 5 }, dash(0.15, 0.6, 7, 0, 0, { hop: 2 }), arc(0.65, 5, ALL, 2.2, 16, 'quake', 0.8)] }), 'land', 'giga'),
  hab(sp('chimrap', '키메라 랩터', 'carn', 'theropod', 1.0, [0x1a1a22, 0x3a3a4a, 0xffc42e], [150, 17, 6, 7.2], [1.3, 1.05, 1.0, 0.2],
    { name: '어둠 사냥', desc: '어둠 속에서 번개처럼 여러 번 덮쳐요', cd: 7, dur: 1.0, anim: 'flurry', steps: [dash(0.05, 0.3, 6, 1.0, 6), ...[.4, .52, .64, .76, .88].map(t => arc(t, 3.5, 2.6, 0.8, 5))] }), 'land', 'utah'),
);
export const HABITAT_NAME: Record<Habitat, string> = { land: '땅', sky: '하늘', sea: '바다' };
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
