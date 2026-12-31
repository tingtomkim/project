/** 공룡 50종 데이터. 능력치·생김새·성장 특성을 여기서만 고친다 (스킬은 skills/SkillData.ts) */
export type Diet = 'carn' | 'herb';
export type Plan = 'theropod' | 'quad' | 'sauropod' | 'ornitho';
export type Rarity = 'common' | 'rare' | 'epic' | 'legend';
/** 별 2개부터 자라는 특성: 속도 · 회전 · 물길 · 줍기 범위 · 오래 달리기 · 밀림 저항 · 숨 고르기 · 눈에 덜 띄기 */
export type Trait = 'swift' | 'turn' | 'swim' | 'reach' | 'endure' | 'solid' | 'breath' | 'sly';
/** 신 공룡(LV50)의 궁극 생존 패시브 */
export type Ult = 'instinct' | 'sense' | 'lungs' | 'glide' | 'haste' | 'sure' | 'calm' | 'nose';
/** like: 기존 모델의 세부 모양 재사용, f: 추가 부위, 숫자는 머리·주둥이·몸통·꼬리 배율 */
export interface Look { like?: string; f?: string[]; hs?: number; sn?: number; w?: number; neck?: number; tail?: number }
export interface Species {
  id: string; name: string; diet: Diet; plan: Plan; scale: number; colors: [number, number, number];
  freq: number; bounce: number; sway: number; rarity: Rarity;
  sta: number; cd: number; trait: Trait; ult: Ult; desc: string; look: Look;
}
const K = { c: 'common', r: 'rare', e: 'epic', l: 'legend' } as const;
// 이름, 크기, [몸·배·무늬 색], [걸음 빠르기, 통통 튐, 좌우 흔들림], 카드 등급, [스테미나, 쿨타임 배율], 특성, 궁극 패시브, 설명, 생김새
const sp = (id: string, name: string, diet: Diet, plan: Plan, scale: number, colors: [number, number, number], [freq, bounce, sway]: number[], r: keyof typeof K, [sta, cd]: number[], trait: Trait, ult: Ult, desc: string, look: Look = {}): Species =>
  ({ id, name, diet, plan, scale, colors, freq, bounce, sway, rarity: K[r], sta, cd, trait, ult, desc, look });

export const SPECIES: Species[] = [
  // ── 육식 25 ──
  sp('trex', '티라노사우루스', 'carn', 'theropod', 1.2, [0xb5562f, 0xf3cf9b, 0x6e2d1b], [0.85, 0.14, 0.1], 'l', [140, 1.36], 'solid', 'sense', '공룡의 왕! 지치지 않고 쿵쿵 오래 달려요'),
  sp('veloci', '벨로시랩터', 'carn', 'theropod', 0.85, [0x1f9e93, 0xd8f5d0, 0xf28c28], [1.35, 0.1, 0.04], 'r', [84, 0.84], 'turn', 'instinct', '작고 재빠른 깃털 사냥꾼'),
  sp('spino', '스피노사우루스', 'carn', 'theropod', 1.2, [0x3f6fa8, 0xcfe3ea, 0xe8702a], [0.88, 0.1, 0.12], 'l', [126, 1.24], 'swim', 'sure', '등에 멋진 돛이 달린 물가의 사냥꾼'),
  sp('carno', '카르노타우루스', 'carn', 'theropod', 1.1, [0xc93636, 0xf5c9a2, 0x3a1a1a], [1.1, 0.12, 0.06], 'e', [118, 1.17], 'swift', 'lungs', '두 뿔을 앞세워 달리는 빨간 질주왕'),
  sp('allo', '알로사우루스', 'carn', 'theropod', 1.1, [0xc9a03a, 0xfaf0c4, 0x7a4d1c], [1.0, 0.12, 0.08], 'r', [112, 1.1], 'breath', 'lungs', '끈질기게 먹이를 쫓는 사냥꾼'),
  sp('giga', '기가노토사우루스', 'carn', 'theropod', 1.32, [0x4d5785, 0xc3c9e0, 0xd94f4f], [0.78, 0.16, 0.12], 'l', [136, 1.33], 'endure', 'calm', '티라노보다 거대한 남쪽의 거인'),
  sp('dilo', '딜로포사우루스', 'carn', 'theropod', 0.95, [0x57a84a, 0xeaf6b8, 0x9a3fb0], [1.15, 0.12, 0.08], 'r', [90, 0.92], 'sly', 'haste', '머리 위 두 개의 볏이 멋져요'),
  sp('utah', '유타랍토르', 'carn', 'theropod', 1.0, [0x565660, 0xf4f0e6, 0x35b5d8], [1.25, 0.14, 0.04], 'e', [98, 0.97], 'turn', 'instinct', '랍토르 가운데 가장 큰 대장'),
  sp('deino', '데이노니쿠스', 'carn', 'theropod', 0.88, [0xe07b2c, 0xffe7bd, 0x4b2a7a], [1.4, 0.12, 0.05], 'r', [87, 0.88], 'sly', 'instinct', '무서운 발톱을 가진 영리한 공룡'),
  sp('tarbo', '타르보사우루스', 'carn', 'theropod', 1.24, [0x7a5a8c, 0xe4d3ea, 0x3b2748], [0.82, 0.13, 0.1], 'e', [132, 1.3], 'solid', 'sense', '티라노의 사촌! 아시아의 폭군'),
  sp('compy', '콤프소그나투스', 'carn', 'theropod', 0.66, [0x9bc53d, 0xf7f7d0, 0x4f772d], [1.7, 0.18, 0.04], 'c', [74, 0.75], 'sly', 'nose', '닭만큼 작지만 눈치는 100단', { hs: 0.88, sn: 0.4, w: 0.6, f: ['bigEyes', 'stripes', 'ringTail'] }),
  sp('cerato', '케라토사우루스', 'carn', 'theropod', 1.05, [0xd1603d, 0xf7dcb4, 0x2f3e46], [1.05, 0.13, 0.08], 'r', [106, 1.04], 'solid', 'sure', '코 위에 큼직한 뿔 하나!', { hs: 1.08, f: ['noseHorn', 'browHorn', 'ridge'] }),
  sp('megalo', '메갈로사우루스', 'carn', 'theropod', 1.12, [0x6b705c, 0xddd8c4, 0xa5512b], [0.95, 0.12, 0.1], 'c', [115, 1.12], 'endure', 'glide', '세상에서 가장 먼저 이름을 얻은 공룡', { hs: 1.16, sn: 0.56, f: ['bands', 'chin'] }),
  sp('bary', '바리오닉스', 'carn', 'theropod', 1.08, [0x2a7f8e, 0xe0f2e9, 0xf2b134], [0.98, 0.1, 0.1], 'r', [109, 1.08], 'swim', 'sure', '커다란 엄지 발톱으로 물고기를 척척', { hs: 0.9, sn: 0.95, f: ['bigThumb', 'noseCrest', 'spots'] }),
  sp('sucho', '수코미무스', 'carn', 'theropod', 1.16, [0x8a9a5b, 0xf1ecc3, 0x3b5d50], [0.9, 0.1, 0.12], 'r', [120, 1.19], 'swim', 'glide', '악어를 닮은 긴 주둥이의 낚시왕', { hs: 0.92, sn: 1.05, f: ['lowSail', 'bigThumb'] }),
  sp('acro', '아크로칸토사우루스', 'carn', 'theropod', 1.24, [0x9c4a1a, 0xf2d0a4, 0xf0a202], [0.84, 0.13, 0.1], 'e', [129, 1.27], 'endure', 'calm', '목부터 꼬리까지 등줄기가 우뚝', { hs: 1.16, sn: 0.55, f: ['tallRidge', 'neckRidge'] }),
  sp('mapu', '마푸사우루스', 'carn', 'theropod', 1.22, [0x4a6fa5, 0xe8dab2, 0xdd6e42], [0.86, 0.14, 0.1], 'e', [123, 1.21], 'breath', 'nose', '무리를 지어 다니던 커다란 사냥꾼', { hs: 1.14, sn: 0.6, f: ['spots', 'cheekFrill', 'ridge'] }),
  sp('albert', '알베르토사우루스', 'carn', 'theropod', 1.12, [0x3e8e7e, 0xf0f3bd, 0xd1495b], [1.02, 0.13, 0.07], 'r', [117, 1.15], 'swift', 'lungs', '날씬한 다리로 달리는 티라노의 친척', { hs: 1.12, f: ['browRed', 'bands'] }),
  sp('daspl', '다스플레토사우루스', 'carn', 'theropod', 1.16, [0x5f0f40, 0xf3c5c5, 0xfb8b24], [0.9, 0.13, 0.09], 'e', [127, 1.25], 'solid', 'instinct', '이름부터 무시무시한 도마뱀', { hs: 1.24, sn: 0.46, f: ['browHorn', 'stripes', 'chin'] }),
  sp('ovi', '오비랍토르', 'carn', 'theropod', 0.86, [0xe5989b, 0xfff1e6, 0x355070], [1.3, 0.14, 0.05], 'c', [82, 0.81], 'reach', 'nose', '알을 소중히 품는 앵무새 부리 공룡', { hs: 0.9, sn: 0.26, w: 0.72, f: ['beak', 'casque', 'armFeather', 'tailFan'] }),
  sp('galli', '갈리미무스', 'carn', 'theropod', 1.04, [0xd4a373, 0xfefae0, 0x588157], [1.45, 0.12, 0.04], 'c', [110, 1.06], 'swift', 'lungs', '타조처럼 달리는 잡식 공룡 (게임에서는 고기를 먹어요)', { hs: 0.76, sn: 0.42, w: 0.72, f: ['beak', 'bigEyes', 'armFeather', 'tailFeather'] }),
  sp('eotyr', '에오티라누스', 'carn', 'theropod', 0.98, [0x457b9d, 0xf1faee, 0xe63946], [1.15, 0.12, 0.06], 'c', [94, 0.95], 'turn', 'sense', '티라노 가문의 날렵한 조상', { hs: 1.0, sn: 0.52, w: 0.76, f: ['backFeather', 'browRed'] }),
  sp('sino', '시노사우롭테릭스', 'carn', 'theropod', 0.7, [0xc8553d, 0xfff0d9, 0xf28f3b], [1.6, 0.16, 0.05], 'c', [77, 0.78], 'sly', 'haste', '줄무늬 꼬리를 살랑이는 첫 깃털 공룡', { hs: 0.86, sn: 0.4, w: 0.62, f: ['ringTail', 'backFeather', 'mask'] }),
  sp('dilong', '딜롱', 'carn', 'theropod', 0.78, [0x9d8df1, 0xf2f0ff, 0xf7b32b], [1.45, 0.16, 0.05], 'r', [80, 0.8], 'breath', 'haste', '깃털 옷을 입은 꼬마 황제', { hs: 0.95, sn: 0.44, w: 0.7, f: ['headFeather', 'armFeather', 'spots'] }),
  sp('majun', '마준가사우루스', 'carn', 'theropod', 1.08, [0x7f5539, 0xede0d4, 0x9c6644], [0.96, 0.11, 0.1], 'r', [103, 1.02], 'endure', 'glide', '이마에 뭉툭한 뿔이 하나 솟았어요', { hs: 1.1, sn: 0.36, f: ['domeHorn', 'bumps', 'bands'] }),
  // ── 초식 25 ──
  sp('trike', '트리케라톱스', 'herb', 'quad', 1.12, [0x6f9a4c, 0xe8e2b0, 0xd9713c], [0.95, 0.07, 0.07], 'l', [70, 0.7], 'solid', 'instinct', '세 개의 뿔과 커다란 목 방패'),
  sp('stego', '스테고사우루스', 'herb', 'quad', 1.1, [0x4d8f7a, 0xd9ecc9, 0xe86f51], [0.85, 0.06, 0.1], 'e', [79, 0.79], 'endure', 'sense', '등의 골판과 가시 꼬리가 멋져요'),
  sp('brachio', '브라키오사우루스', 'herb', 'sauropod', 1.15, [0x7fa8c4, 0xe9eef0, 0x4f6a80], [0.65, 0.05, 0.06], 'l', [134, 1.31], 'reach', 'sense', '하늘까지 닿는 기다란 목'),
  sp('anky', '안킬로사우루스', 'herb', 'quad', 1.02, [0x9c7a4a, 0xe9d6a6, 0x5a4026], [1.0, 0.04, 0.14], 'e', [72, 0.73], 'solid', 'calm', '온몸이 단단한 갑옷! 꼬리는 곤봉'),
  sp('pachy', '파키케팔로사우루스', 'herb', 'ornitho', 0.95, [0xa8623a, 0xf2d9b0, 0x3f86b5], [1.2, 0.18, 0.05], 'r', [100, 1.0], 'solid', 'haste', '돌처럼 단단한 박치기 머리'),
  sp('para', '파라사우롤로푸스', 'herb', 'ornitho', 1.08, [0xd98a5b, 0xfbe6c8, 0x2f7f9e], [1.05, 0.14, 0.05], 'e', [107, 1.05], 'breath', 'lungs', '나팔 같은 볏으로 빠앙 노래해요'),
  sp('igua', '이구아노돈', 'herb', 'ornitho', 1.12, [0x5d8a3a, 0xe3edb5, 0x8a5a2b], [1.0, 0.12, 0.07], 'r', [105, 1.03], 'reach', 'nose', '엄지척! 뾰족한 엄지를 가졌어요'),
  sp('apato', '아파토사우루스', 'herb', 'sauropod', 1.18, [0x8d78b5, 0xe3daf0, 0x4b3d66], [0.62, 0.06, 0.09], 'e', [130, 1.28], 'endure', 'calm', '굵은 목의 느긋한 천둥 공룡'),
  sp('diplo', '디플로도쿠스', 'herb', 'sauropod', 1.08, [0xb7a04f, 0xf6edc5, 0x6b7a2f], [0.72, 0.05, 0.05], 'r', [124, 1.22], 'turn', 'glide', '채찍처럼 긴 꼬리를 살랑살랑'),
  sp('kentro', '켄트로사우루스', 'herb', 'quad', 0.94, [0xb08968, 0xf5ebe0, 0x7f4f24], [1.05, 0.07, 0.09], 'r', [76, 0.77], 'solid', 'instinct', '등은 골판, 꼬리는 온통 가시', { hs: 0.74, f: ['kentroPlates', 'shoulderSpike', 'tailSpikes'] }),
  sp('proto', '프로토케라톱스', 'herb', 'quad', 0.82, [0xd2b06a, 0xfaf0d0, 0x8c4a3a], [1.35, 0.1, 0.06], 'c', [88, 0.89], 'breath', 'nose', '작고 부지런한 깡충 공룡'),
  sp('styra', '스티라코사우루스', 'herb', 'quad', 1.04, [0xc1666b, 0xf4e9cd, 0x48639c], [1.0, 0.08, 0.07], 'e', [75, 0.76], 'turn', 'sure', '목 방패에 왕관처럼 긴 가시가 뾰족', { hs: 1.1, f: ['styraFrill', 'bigNoseHorn'] }),
  sp('edmon', '에드몬토사우루스', 'herb', 'ornitho', 1.14, [0x8c6a4f, 0xf0e2c8, 0xc0392b], [0.98, 0.11, 0.07], 'c', [116, 1.14], 'breath', 'lungs', '오리 주둥이와 말랑한 닭 볏', { hs: 0.98, sn: 0.6, f: ['duckBill', 'comb', 'bands'] }),
  sp('cory', '코리토사우루스', 'herb', 'ornitho', 1.08, [0x4f9d69, 0xeaf4d3, 0xe4572e], [1.04, 0.13, 0.06], 'r', [104, 1.01], 'swim', 'glide', '반달 투구를 쓴 멋쟁이', { f: ['helmet', 'spots'] }),
  sp('dryo', '드리오사우루스', 'herb', 'ornitho', 0.8, [0x74a57f, 0xf1f7ed, 0x9e829c], [1.5, 0.16, 0.04], 'c', [93, 0.94], 'swift', 'haste', '숲속을 누비는 날쌘 꼬마', { hs: 0.84, sn: 0.36, w: 0.72, f: ['stripes', 'tailRidge'] }),
  sp('maia', '마이아사우라', 'herb', 'ornitho', 1.1, [0xe09f3e, 0xfff3b0, 0x9e2a2b], [0.96, 0.11, 0.07], 'r', [111, 1.09], 'reach', 'calm', '아기를 정성껏 돌보는 착한 엄마 공룡', { f: ['duckBill', 'smallCrest', 'spots', 'neckBand'] }),
  sp('pachyr', '파키리노사우루스', 'herb', 'quad', 1.08, [0x5c677d, 0xe0e1dd, 0xf77f00], [0.92, 0.07, 0.08], 'r', [78, 0.82], 'solid', 'calm', '코 위에 울퉁불퉁 단단한 혹', { hs: 1.14, f: ['pachyrFrill', 'noseBoss'] }),
  sp('salta', '살타사우루스', 'herb', 'sauropod', 0.98, [0x6a994e, 0xf2e8cf, 0xbc4749], [0.8, 0.06, 0.08], 'c', [119, 1.18], 'solid', 'sure', '갑옷 단추를 두른 목 긴 공룡', { neck: 4, w: 1.2, f: ['osteo'] }),
  sp('nodo', '노도사우루스', 'herb', 'quad', 0.98, [0x7d8597, 0xe2eafc, 0x33415c], [1.0, 0.04, 0.12], 'c', [81, 0.83], 'endure', 'sure', '곤봉 대신 온몸이 매끈한 방패', { like: 'flat', f: ['nodoBands', 'shoulderSpike'] }),
  sp('camara', '카마라사우루스', 'herb', 'sauropod', 1.12, [0xcb997e, 0xffe8d6, 0x6b705c], [0.66, 0.06, 0.08], 'c', [128, 1.26], 'breath', 'lungs', '뭉툭한 얼굴의 튼튼한 대식가', { neck: 4, w: 1.28, f: ['blunt', 'backBands'] }),
  sp('euo', '유오플로케팔루스', 'herb', 'quad', 1.04, [0x606c38, 0xfefae0, 0xbc6c25], [0.98, 0.04, 0.14], 'r', [73, 0.74], 'solid', 'instinct', '눈꺼풀까지 갑옷인 단단한 친구', { like: 'flat', f: ['club', 'eyelid', 'backSpikes'] }),
  sp('hypsi', '힙실로포돈', 'herb', 'ornitho', 0.7, [0x43aa8b, 0xf9f7e8, 0xf9c74f], [1.7, 0.18, 0.04], 'c', [86, 0.86], 'swift', 'nose', '눈이 똘망똘망한 달리기 꼬마', { hs: 0.86, sn: 0.32, w: 0.66, f: ['bigEyes', 'backFeather', 'spots'] }),
  sp('penta', '펜타케라톱스', 'herb', 'quad', 1.16, [0xa44a3f, 0xf6e0b5, 0x3d5a80], [0.88, 0.07, 0.08], 'l', [71, 0.71], 'endure', 'sense', '뿔이 다섯! 가장 큰 목 방패의 주인', { hs: 1.16, f: ['pentaFrill', 'browHorns', 'cheekHorn', 'noseHornQ'] }),
  sp('theri', '테리지노사우루스', 'herb', 'ornitho', 1.2, [0x6d597a, 0xeaddf0, 0xe56b6f], [0.82, 0.1, 0.1], 'l', [96, 0.98], 'reach', 'instinct', '1미터 발톱으로 나뭇잎을 모으는 초식 공룡', { hs: 0.72, sn: 0.36, w: 1.06, f: ['longClaws', 'backFeather', 'tailFan'] }),
  sp('ourano', '오우라노사우루스', 'herb', 'ornitho', 1.1, [0xe9b44c, 0xfdf5d3, 0x9b2915], [0.94, 0.11, 0.08], 'e', [113, 1.11], 'swim', 'glide', '등에 넓은 돛을 단 사막의 멋쟁이', { sn: 0.58, f: ['bigSail', 'duckBill'] }),
];
export const speciesById = (id: string) => SPECIES.find(s => s.id === id) ?? SPECIES[0];
export const DIET_NAME: Record<Diet, string> = { carn: '육식', herb: '초식' };
export const RARITY: Record<Rarity, { name: string; weight: number; css: string }> = {
  common: { name: '일반', weight: 1, css: '#7fae6a' }, rare: { name: '희귀', weight: 0.9, css: '#3f9ad6' }, epic: { name: '영웅', weight: 0.8, css: '#a55fd8' }, legend: { name: '전설', weight: 0.7, css: '#f0a31a' },
};
export const TRAIT: Record<Trait, string> = { swift: '달리기 속도', turn: '방향 전환', swim: '물길 이동', reach: '먹이 줍는 범위', endure: '오래 달리기', solid: '밀림 저항', breath: '스테미나 회복', sly: '눈에 덜 띄기' };
export const ULT: Record<Ult, { name: string; desc: string }> = {
  instinct: { name: '생존 본능', desc: '경기마다 한 번, 질 뻔한 충돌을 옆으로 튕겨 피해요' }, sense: { name: '위험 감지', desc: '나보다 강한 공룡의 방향이 멀리서도 보여요' },
  lungs: { name: '무한 폐활량', desc: '달릴 때 스테미나가 40% 덜 줄어요' }, glide: { name: '안식처의 바람', desc: '빨간 선 가까이에서 안쪽으로 달리면 12% 빨라져요' },
  haste: { name: '빠른 회복', desc: '스킬 쿨타임이 25% 빨리 돌아요' }, sure: { name: '거침없는 발', desc: '물·진흙·독액에도 느려지지 않아요' },
  calm: { name: '흔들림 없는 몸', desc: '밀려남·미끄러짐·기절이 크게 줄어요' }, nose: { name: '황금 후각', desc: '먹이를 줍는 범위가 넓어져요' },
};
