// 게임 숫자는 모두 여기서 바꿉니다.

// 받침에 맞는 조사 붙이기: josa('생수', '을', '를') → 생수를
export const josa = (w, a, b) => { const k = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return w + (k > 0 && !(a === '으로' && k === 8) ? a : b); };

// size: 배낭에서 차지하는 칸 / give: 벙커에 들어갈 때 바뀌는 자원
export const ITEMS = {
  water:   { name: '생수',     icon: '💧', size: 2, must: '필수', use: '식수 3인분',        give: { water: 3 } },
  can:     { name: '통조림',   icon: '🥫', size: 1, must: '필수', use: '식량 2인분',        give: { food: 2 } },
  medkit:  { name: '구급상자', icon: '🧰', size: 2, must: '필수', use: '부상 치료',         give: { medkit: 1 } },
  mask:    { name: '방독면',   icon: '😷', size: 2, must: '높음', use: '방사능이 남아도 탐험 가능', give: { mask: 1 } },
  light:   { name: '손전등',   icon: '🔦', size: 1, must: '높음', use: '정전 대비',         give: { light: 1 } },
  cell:    { name: '건전지',   icon: '🔋', size: 1, must: '높음', use: '전력 3',            give: { power: 3 } },
  blanket: { name: '담요',     icon: '🧣', size: 2, must: '보통', use: '추위 대비',         give: { blanket: 1 } },
  radio:   { name: '라디오',   icon: '📻', size: 2, must: '높음', use: '외부 정보, 마음 안정', give: { radio: 1 } },
  meds:    { name: '의약품',   icon: '💊', size: 1, must: '높음', use: '질병 치료',         give: { meds: 1 } },
  battery: { name: '배터리',   icon: '⚡', size: 3, must: '보통', use: '비상 전력 10',      give: { power: 10 } },
  parts:   { name: '부품',     icon: '⚙️', size: 2, must: '보통', use: '벙커 시설 만들기',  give: { parts: 2 } },
  pack:    { name: '군용 배낭', icon: '🎒', size: 0, must: '보통', use: '배낭 공간 +8',     give: {} },
};
export const ESSENTIAL = ['water', 'can', 'medkit', 'mask', 'light', 'cell', 'blanket', 'radio', 'meds', 'battery'];
export const BAG_SIZE = 20, PACK_BONUS = 8;

// loot: 물품 양 / rivals: 경쟁 생존자 / raiders: 약탈자 / shell: 포탄 간격(초, 0이면 없음) / wreck: 길 위 장애물 수
// eat: 벙커에서 시설 생산량 배율 / trouble: 벙커 나쁜 일 확률
export const DIFFS = [
  { id: 'peace',  name: '평화', min: 30, desc: '물품이 풍부해요',            loot: 1.7, rivals: 2, raiders: 0, shell: 0,  wreck: 10, make: 1.25, trouble: 0.22 },
  { id: 'normal', name: '보통', min: 20, desc: '일반적인 생존',              loot: 1.25, rivals: 3, raiders: 1, shell: 0,  wreck: 18, make: 1.1, trouble: 0.3 },
  { id: 'danger', name: '위험', min: 15, desc: '물품이 부족해요',            loot: 0.85, rivals: 4, raiders: 2, shell: 26, wreck: 26, make: 0.92, trouble: 0.4 },
  { id: 'hell',   name: '지옥', min: 10, desc: '쏟아지는 포탄과 장애물',     loot: 0.8, rivals: 5, raiders: 3, shell: 9,  wreck: 42, make: 0.8, trouble: 0.52 },
  { id: 'doom',   name: '종말', min: 5,  desc: '극한의 생존 도전',           loot: 0.8, rivals: 6, raiders: 4, shell: 6,  wreck: 46, make: 0.65, trouble: 0.62 },
];

// 건물별 물품 확률 [물품, 비중]
export const LOOT = {
  mart:  { n: 1.9, t: [['water', 9], ['can', 10], ['cell', 3], ['light', 1], ['blanket', 1]] },
  pharm: { n: 1.7, t: [['meds', 8], ['medkit', 6], ['water', 2], ['mask', 1]] },
  house: { n: 1.2, t: [['can', 5], ['water', 5], ['blanket', 3], ['cell', 2], ['light', 2], ['radio', 1.5], ['meds', 1], ['parts', 1]] },
  army:  { n: 1.6, t: [['mask', 5], ['battery', 5], ['medkit', 3], ['can', 4], ['radio', 2], ['parts', 3], ['light', 2]] },
  tool:  { n: 1.7, t: [['parts', 9], ['cell', 3], ['battery', 3], ['light', 2]] },
};
export const BNAME = { mart: '마트', pharm: '약국', house: '주택', army: '군수품 창고', tool: '철물점' };

export const ROLES = {
  me:       { name: '나',     job: '생존자', perk: '',                         shirt: 0x2f6f8f, hair: 0x3a2a20 },
  family:   { name: '하나',   job: '가족',   perk: '모두의 마음이 매일 조금 편해져요', shirt: 0xe7a13a, hair: 0x5a3420 },
  doctor:   { name: '윤 박사', job: '의사',  perk: '아픈 사람이 빨리 나아요',      shirt: 0xf2f2ee, hair: 0x22222a },
  engineer: { name: '강 기사', job: '기술자', perk: '수리와 고물 분해를 잘해요',    shirt: 0xd9622b, hair: 0x2a2320 },
  soldier:  { name: '박 중사', job: '군인',  perk: '탐험에서 덜 다치고 더 많이 가져와요', shirt: 0x5d6b3c, hair: 0x1d1d1d },
};
export const MAX_PEOPLE = 5;

// 벙커 시설: cost = 단계별 부품
export const BUILDS = {
  gen:  { name: '발전기', icon: '🔌', cost: [4, 7, 10], desc: ['전력 생산 없음', '하루 전력 +3', '하루 전력 +5', '하루 전력 +8'] },
  pur:  { name: '정수기', icon: '🚰', cost: [3, 6, 9],  desc: ['물 생산 없음', '하루 물 +1.2 (전력 1)', '하루 물 +2.4 (전력 1.5)', '하루 물 +4 (전력 2)'] },
  farm: { name: '농장',   icon: '🌱', cost: [3, 6, 9],  desc: ['식량 생산 없음', '하루 식량 +1 (전력 1)', '하루 식량 +2 (전력 1.5)', '하루 식량 +3.4 (전력 2)'] },
  bed:  { name: '침대',   icon: '🛏️', cost: [2, 4, 6],  desc: ['바닥에서 자요', '체력·마음 회복 조금', '체력·마음 회복 보통', '체력·마음 회복 많이'] },
};
export const GEN = [0, 3, 5, 8], PUR = [0, 1.2, 2.4, 4], FARM = [0, 1, 2, 3.4], DRAIN = [0, 1, 1.5, 2];

export const PLACES = {
  mart:  { name: '마트',       icon: '🛒', days: 2, risk: 0.16, loot: [['water', 6], ['can', 7], ['cell', 2]] },
  pharm: { name: '약국',       icon: '💊', days: 2, risk: 0.16, loot: [['meds', 5], ['medkit', 4], ['water', 2]] },
  tool:  { name: '철물점',     icon: '🔧', days: 2, risk: 0.2,  loot: [['parts', 8], ['cell', 2], ['battery', 1]] },
  army:  { name: '군수품 창고', icon: '🎖️', days: 3, risk: 0.32, loot: [['battery', 3], ['can', 4], ['medkit', 2], ['mask', 2], ['parts', 4], ['water', 3]] },
};
export const RAD_MASK = 55, RAD_FREE = 18; // 방독면이 있으면 55% 이하, 없으면 18% 이하에서 탐험
export const GOALS = [30, 60, 100];
