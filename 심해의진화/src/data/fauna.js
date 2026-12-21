// 바다 생물. 크기(len), 먹을 수 있는 진화 단계(eat, 1~10), 먹이 값(food)을 여기서 조절합니다.
// from~to: 플레이어가 이 단계일 때 나타남 / school: 무리 크기 / w: 나타날 확률 비중 / deep: 바닥 근처
const fish = shape => ({ builder: 'fish', shape });

export const PREY = [
  { id: 'anchovy', name: '멸치', ...fish({ h: .13, w: .09, fork: .8 }), color: ['#8fb6cc', '#f2fbff', '#3f7fa8'], len: .42, food: 1, eat: 1, from: 1, to: 4, school: [9, 16], speed: 3, w: 4 },
  { id: 'shrimp', name: '새우', builder: 'shrimp', shape: {}, color: ['#ff9b7a', '#ffe2cf', '#e8553d'], len: .5, food: 1, eat: 1, from: 1, to: 5, school: [3, 6], speed: 2, w: 2, deep: 1 },
  { id: 'clown', name: '작은 열대어', ...fish({ h: .26, w: .15, fork: .25, pattern: 2 }), color: ['#ff9427', '#ffd58a', '#fffaf0'], len: .55, food: 1, eat: 1, from: 1, to: 5, school: [4, 8], speed: 2.6, w: 3 },
  { id: 'bluetang', name: '파란 열대어', ...fish({ h: .31, w: .12, fork: .35, pattern: 3 }), color: ['#2f7cf0', '#8fd2ff', '#ffd63b'], len: .6, food: 1, eat: 1, from: 1, to: 6, school: [4, 8], speed: 2.8, w: 2 },
  { id: 'sardine', name: '정어리', ...fish({ h: .17, w: .12, fork: .9, pattern: 1 }), color: ['#4f86b5', '#eef8ff', '#274f7a'], len: .68, food: 2, eat: 2, from: 1, to: 7, school: [8, 15], speed: 3.5, w: 4 },
  { id: 'squidling', name: '작은 오징어', builder: 'mollusk', shape: { kind: 'squid', tent: .8, eye: 1.2 }, color: ['#ffb3c4', '#fff0f2', '#e2678c'], len: .85, food: 3, eat: 2, from: 1, to: 6, school: [2, 5], speed: 3, w: 2 },
  { id: 'mackerel', name: '고등어', ...fish({ h: .19, w: .14, fork: 1, pattern: 5 }), color: ['#2f9c95', '#eefcf6', '#134a5c'], len: 1.1, food: 4, eat: 3, from: 2, to: 8, school: [6, 11], speed: 4.2, w: 4 },
  { id: 'snapper', name: '붉은 돔', ...fish({ h: .3, w: .17, fork: .5, pattern: 1 }), color: ['#f0606a', '#ffe3dc', '#b92f4c'], len: 1.5, food: 7, eat: 4, from: 3, to: 9, school: [4, 8], speed: 4, w: 3 },
  { id: 'tuna', name: '참치', ...fish({ h: .26, w: .2, fork: 1.5, pattern: 3 }), color: ['#3d5f9e', '#e8f1fb', '#ffd23e'], len: 2.1, food: 8, eat: 5, from: 4, to: 10, school: [4, 8], speed: 5.4, w: 4 },
  { id: 'mahi', name: '만새기', ...fish({ h: .27, w: .13, fork: 1.2, pattern: 1, sail: 1 }), color: ['#4cc25a', '#ffe95c', '#1f7fd0'], len: 2.5, food: 10, eat: 6, from: 5, to: 10, school: [3, 6], speed: 5.6, w: 3 },
  { id: 'sunfish', name: '개복치', ...fish({ h: .46, w: .16, fork: .05, tall: 1, pattern: 1 }), color: ['#93a9c9', '#eef3fa', '#d5deec'], len: 2.8, food: 15, eat: 7, from: 6, to: 10, school: [1, 3], speed: 2.6, w: 2 },
  { id: 'marlin', name: '청새치', ...fish({ h: .18, w: .13, fork: 1.6, bill: 1, sail: 1, pattern: 5 }), color: ['#2850b8', '#eaf2ff', '#7fc4ff'], len: 3.6, food: 15, eat: 8, from: 7, to: 10, school: [2, 4], speed: 6.4, w: 3 },
];

// 공격 생물. ai: 'crab' 바닥을 걸음 / 'chase' 쫓아옴 / 'lunge' 멈칫했다가 돌진
export const ENEMIES = [
  { id: 'crab', name: '게', builder: 'crab', shape: {}, color: ['#e8502f', '#ffc79a', '#a82a17'], len: 1.2, hp: 22, dmg: 8, speed: 2.2, sight: 5, food: 5, eat: 3, from: 1, to: 5, ai: 'crab' },
  { id: 'damsel', name: '까치돔', ...fish({ h: .36, w: .17, fork: .45, pattern: 2 }), color: ['#f4e27a', '#ffffff', '#26314f'], len: 1.25, hp: 24, dmg: 7, speed: 4.4, sight: 7, food: 5, eat: 3, from: 1, to: 4, ai: 'lunge' },
  { id: 'barracuda', name: '꼬치고기', ...fish({ h: .13, w: .1, fork: 1, pattern: 5, jaw: 1, long: 1 }), color: ['#7f9aa8', '#eef6f4', '#33505e'], len: 2.6, hp: 60, dmg: 13, speed: 6, sight: 10, food: 12, eat: 5, from: 2, to: 6, ai: 'lunge' },
  { id: 'redsquid', name: '공격적인 오징어', builder: 'mollusk', shape: { kind: 'squid', tent: 1.5, eye: 1.1 }, color: ['#d63a4d', '#ffb9a6', '#7b1234'], len: 2.9, hp: 90, dmg: 15, speed: 5.4, sight: 10, food: 18, eat: 6, from: 3, to: 7, ai: 'lunge' },
  { id: 'grouper', name: '거대 그루퍼', ...fish({ h: .33, w: .25, fork: .1, pattern: 6, jaw: 1 }), color: ['#7a6a4d', '#e9dcb8', '#3c3121'], len: 3.8, hp: 150, dmg: 18, speed: 5, sight: 11, food: 28, eat: 7, from: 4, to: 8, ai: 'chase' },
  { id: 'shark', name: '백상아리', ...fish({ h: .22, w: .18, fork: 1.2, shark: 1, jaw: 1 }), color: ['#6f8799', '#ffffff', '#46596a'], len: 5.2, hp: 240, dmg: 22, speed: 7, sight: 14, food: 28, eat: 8, from: 5, to: 10, ai: 'chase' },
  { id: 'hunter', name: '사나운 틸로사우루스', species: 'tylosaurus', stage: 6, color: ['#3c5560', '#d9d2bd', '#172a33'], len: 7, hp: 360, dmg: 26, speed: 7.6, sight: 15, food: 40, eat: 9, from: 7, to: 10, ai: 'chase' },
  { id: 'kraken', name: '심해 대왕오징어', builder: 'mollusk', shape: { kind: 'squid', tent: 2, eye: 1.4 }, color: ['#8a2f6b', '#f3a7c0', '#34103f'], len: 8, hp: 480, dmg: 28, speed: 7.2, sight: 15, food: 55, eat: 10, from: 8, to: 10, ai: 'lunge' },
  // eat: 11 → 통째로 먹을 수는 없고 물어서 쓰러뜨려야 함
  { id: 'tyrant', name: '폭군 크로노사우루스', species: 'kronosaurus', stage: 7, color: ['#8c2230', '#f0c9a8', '#3a0d1c'], len: 9.5, hp: 700, dmg: 34, speed: 8, sight: 17, food: 80, eat: 11, from: 9, to: 10, ai: 'chase' },
];
export const faunaById = id => PREY.find(x => x.id === id) || ENEMIES.find(x => x.id === id);
