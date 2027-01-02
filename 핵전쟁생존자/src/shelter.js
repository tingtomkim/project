// 벙커 생존 규칙 (화면과 무관). state 는 그대로 JSON 저장됩니다.
import { josa, ITEMS, DIFFS, ROLES, BUILDS, GEN, PUR, FARM, DRAIN, PLACES, RAD_MASK, RAD_FREE, GOALS, MAX_PEOPLE } from './data.js';
import { weighted, pick } from './world.js';

const clamp = v => Math.max(0, Math.min(100, v)), r1 = v => Math.round(v * 10) / 10;
const person = role => ({ role, name: ROLES[role].name, hp: 90, food: 80, water: 80, mind: 80, sick: false, hurt: false, job: 'rest', away: null });
export const JOBS = { rest: '휴식', farm: '농장', fix: '수리', power: '발전' };

export function newShelter(diffId, stash, roles) {
  const s = {
    v: 1, diff: diffId, day: 1, ration: 'full', over: null, asked: 0, tip: false, event: null, used: {},
    res: { water: 5, food: 5, power: 12, parts: 3, medkit: 0, meds: 0, mask: 0, light: 0, blanket: 0, radio: 0 },
    build: { gen: 1, pur: 0, farm: 0, bed: 0 }, broken: {}, people: [person('me'), ...roles.map(person)], log: [],
  };
  for (const id of stash) add(s, id);
  say(s, '벙커 문이 닫혔어요. 지상의 방사능이 사라질 때까지 버텨야 해요.');
  return s;
}
function add(s, id) { for (const [k, v] of Object.entries(ITEMS[id].give)) s.res[k] = r1(s.res[k] + v); }
function say(s, text, bad = false) { s.log.unshift({ day: s.day, text, bad }); if (s.log.length > 60) s.log.length = 60; }
export const radiation = s => Math.round(100 * 0.5 ** ((s.day - 1) / 15));
export const home = s => s.people.filter(p => !p.away);
const diffOf = s => DIFFS.find(d => d.id === s.diff);
const has = (s, role) => s.people.some(p => p.role === role && !p.away);

// 내일 예상 변화 (화면 표시와 실제 계산에 함께 사용)
export function forecast(s) {
  const d = diffOf(s), on = k => s.build[k] && !s.broken[k] ? s.build[k] : 0, n = j => home(s).filter(p => p.job === j).length;
  const make = GEN[on('gen')] + n('power') * 2, use = 1 + DRAIN[on('pur')] + DRAIN[on('farm')];
  const lit = s.res.power + make - use >= 0, eat = home(s).length * (s.ration === 'full' ? 1 : 0.5);
  return {
    lit, power: make - use, eat,
    water: lit ? PUR[on('pur')] * d.make : 0,
    food: lit ? FARM[on('farm')] * d.make * (n('farm') ? 1.3 : 0.75) : 0,
  };
}

export function nextDay(s, r = Math.random) {
  if (s.event || s.over) return;
  const f = forecast(s), R = s.res, here = home(s), d = diffOf(s);
  s.day++;
  // 전력
  R.power = r1(Math.max(0, Math.min(60, R.power + f.power)));
  if (!f.lit) { R.power = 0; say(s, R.light ? '전력이 떨어졌어요. 손전등 덕분에 견딜 만해요.' : '전력이 떨어져 깜깜해요. 정수기와 농장도 멈췄어요.', true); }
  // 먹고 마시기
  R.water = r1(R.water + f.water); R.food = r1(R.food + f.food);
  const gotW = Math.min(1, R.water / f.eat || 0), gotF = Math.min(1, R.food / f.eat || 0), full = s.ration === 'full';
  R.water = r1(Math.max(0, R.water - f.eat)); R.food = r1(Math.max(0, R.food - f.eat));
  if (here.length && gotW < 1) say(s, '물이 모자라요!', true);
  if (here.length && gotF < 1) say(s, '식량이 모자라요!', true);
  const bed = s.build.bed;
  for (const p of here) {
    const w = (full ? 1 : 0.5) * gotW, e = (full ? 1 : 0.5) * gotF;
    p.water = clamp(p.water + (w >= 0.5 ? (w - 0.7) * 33 : -24 + w * 35)); // 전부 +10, 절반 -6.5, 없으면 -24
    p.food = clamp(p.food + (e >= 0.5 ? (e - 0.7) * 27 : -14 + e * 17));  // 전부 +8, 절반 -5.5, 없으면 -14
    const rest = p.job === 'rest';
    p.mind = clamp(p.mind - 2.5 + (rest ? 4 + bed : 0) + (R.radio ? 1 : 0) + (has(s, 'family') ? 1 : 0) - (f.lit ? 0 : R.light ? 2 : 8) - (full ? 0 : 1));
    if (!p.water) p.hp -= 22; if (!p.food) p.hp -= 12; if (!p.mind) p.hp -= 5;
    if (p.sick) { p.hp -= 6; if (r() < (has(s, 'doctor') ? 0.35 : 0.1)) { p.sick = false; say(s, `${p.name}: 병이 나았어요.`); } }
    if (p.hurt) { p.hp -= 4; if (r() < (has(s, 'doctor') ? 0.3 : 0.12)) { p.hurt = false; say(s, `${p.name}: 상처가 아물었어요.`); } }
    if (!p.sick && !p.hurt && p.food > 40 && p.water > 40) p.hp += 2 + bed + (rest ? 3 : 0);
    if (!p.sick && r() < 0.012 + (p.hp < 40 ? 0.03 : 0) + (p.food < 30 || p.water < 30 ? 0.04 : 0)) { p.sick = true; say(s, `${p.name}: 열이 나고 아파요.`, true); }
    p.hp = clamp(p.hp);
  }
  // 수리, 고물 분해
  for (const p of here.filter(q => q.job === 'fix')) {
    const k = Object.keys(s.broken).find(q => s.broken[q]);
    if (k) { if (r() < (p.role === 'engineer' ? 1 : 0.6)) { delete s.broken[k]; say(s, `${p.name}: ${BUILDS[k].name} 수리 완료!`); } else say(s, `${p.name}: ${BUILDS[k].name} 수리가 아직 덜 끝났어요.`); }
    else if (r() < (p.role === 'engineer' ? 0.65 : 0.35)) { R.parts++; say(s, `${p.name}: 고물을 분해해 부품 1개를 얻었어요.`); }
  }
  // 탐험대
  for (const p of s.people.filter(q => q.away)) if (--p.away.left <= 0) comeBack(s, p, r);
  // 쓰러진 사람
  for (const p of s.people.filter(q => q.hp <= 0)) {
    if (p.role === 'me') { s.over = { win: false, text: `${s.day}일째, 체력이 다해 쓰러졌어요.` }; say(s, '더는 버틸 수 없었어요.', true); return; }
    say(s, `${p.name}: 끝내 일어나지 못했어요. 모두가 슬퍼해요.`, true);
    s.people = s.people.filter(q => q !== p); for (const q of s.people) q.mind = clamp(q.mind - 20);
  }
  if (GOALS.includes(s.day) && s.asked < s.day) { s.event = { id: 'goal' }; return; }
  if (r() < d.trouble + 0.12) startEvent(s, r);
}

function comeBack(s, p, r) {
  const pl = PLACES[p.away.place], rad = radiation(s), sol = p.role === 'soldier', d = diffOf(s);
  let n = Math.round((5 + r() * 4) * (0.6 + d.loot * 0.4)) + (sol ? 2 : 0) + (p.away.tip ? 4 : 0);
  const got = {}; while (n-- > 0) { const id = weighted(pl.loot, r); add(s, id); got[id] = (got[id] || 0) + 1; }
  say(s, `${p.name}: ${pl.name}에서 돌아왔어요. ` + Object.entries(got).map(([k, v]) => `${ITEMS[k].name} ${v}`).join(', '));
  if (r() < pl.risk * (sol ? 0.45 : 1)) { p.hurt = true; p.hp = clamp(p.hp - 15); say(s, `${p.name}: 탐험하다 다쳤어요.`, true); }
  const dose = rad * (p.away.mask ? 0.25 : 1); p.hp = clamp(p.hp - dose * 0.8);
  if (r() < dose / 60) { p.sick = true; say(s, `${p.name}: 방사능 때문에 몸이 아파요.`, true); }
  p.mind = clamp(p.mind + 8); if (p.away.mask) s.res.mask++; p.away = null;
}

// ---- 플레이어 행동 ----
export function canExplore(s, p) {
  const rad = radiation(s);
  if (p.away) return '이미 탐험 중이에요';
  if (p.hp < 40) return '체력이 40보다 낮아요';
  if (p.sick || p.hurt) return '먼저 치료가 필요해요';
  if (rad > RAD_MASK) return `방사능이 ${RAD_MASK}% 이하로 내려가야 해요`;
  if (rad > RAD_FREE && !s.res.mask) return '방독면이 필요해요';
  return '';
}
export function explore(s, p, place) {
  if (canExplore(s, p) || s.event || s.over) return false;
  const mask = s.res.mask > 0; if (mask) s.res.mask--;
  p.away = { place, left: PLACES[place].days, mask, tip: s.tip }; s.tip = false;
  say(s, `${p.name}: ${josa(PLACES[place].name, '으로', '로')} 탐험을 떠났어요.`); return true;
}
export function upgrade(s, k) {
  const c = BUILDS[k].cost[s.build[k]]; if (c === undefined || s.res.parts < c || s.over) return false;
  s.res.parts -= c; s.build[k]++; delete s.broken[k]; say(s, `${BUILDS[k].name} ${s.build[k]}단계 완성!`); return true;
}
export function treat(s, p, what) {
  if (p.away || s.over || s.res[what] < 1) return false;
  if (what === 'medkit') { if (!p.hurt && p.hp > 75) return false; p.hurt = false; p.hp = clamp(p.hp + 35); }
  else { if (!p.sick) return false; p.sick = false; p.hp = clamp(p.hp + 10); }
  s.res[what]--; say(s, `${p.name}: ${josa(ITEMS[what].name, '으로', '로')} 치료했어요.`); return true;
}

// ---- 사건 ----
const all = (s, k, v) => { for (const p of home(s)) p[k] = clamp(p[k] + v); };
const lose = (s, k, v) => { s.res[k] = r1(Math.max(0, s.res[k] - v)); };
const gain = (s, k, v) => { s.res[k] = r1(s.res[k] + v); };
export const EVENTS = {
  blackout: { icon: '🔌', title: '정전', text: () => '퍽! 전선이 타면서 전기가 나갔어요.', choices: [
    { label: '부품 1개로 고치기', need: s => s.res.parts >= 1, run: s => { lose(s, 'parts', 1); return '금방 불이 다시 들어왔어요.'; } },
    { label: '어둠 속에서 버티기', run: s => { lose(s, 'power', 6); all(s, 'mind', s.res.light ? -3 : -12); return s.res.light ? '손전등을 켜고 차분히 기다렸어요.' : '깜깜한 벙커에서 모두 겁에 질렸어요.'; } }] },
  broken: { icon: '🛠️', title: '벙커 고장', when: s => ['gen', 'pur', 'farm'].some(k => s.build[k] && !s.broken[k]),
    init: (s, r) => ({ k: pick(['gen', 'pur', 'farm'].filter(k => s.build[k] && !s.broken[k]), r) }),
    text: (s, e) => `${BUILDS[e.k].name}에서 연기가 나더니 멈췄어요.`, choices: [
      { label: '부품 2개로 바로 수리', need: s => s.res.parts >= 2, run: s => { lose(s, 'parts', 2); return '말끔히 고쳤어요.'; } },
      { label: '나중에 수리하기', run: (s, e) => { s.broken[e.k] = true; return `${josa(BUILDS[e.k].name, '이', '가')} 멈췄어요. 누군가 수리를 맡아야 해요.`; } }] },
  rats: { icon: '🐀', title: '식량 도둑', when: s => s.res.food >= 4, text: () => '창고에서 바스락! 쥐가 식량을 갉아 먹고 있어요.', choices: [
    { label: '직접 쫓아내기', run: (s, e, r) => { if (r() < 0.55) return '쥐를 모두 쫓아냈어요!'; lose(s, 'food', 3); return '놓쳤어요. 식량 3인분을 잃었어요.'; } },
    { label: '식량을 조금 내주기', run: s => { lose(s, 'food', 1.5); return '미끼로 유인해 피해를 줄였어요.'; } }] },
  leak: { icon: '💧', title: '물탱크 누수', when: s => s.res.water >= 4, text: () => '물탱크 틈으로 물이 새고 있어요.', choices: [
    { label: '부품 1개로 막기', need: s => s.res.parts >= 1, run: s => { lose(s, 'parts', 1); return '물을 지켰어요.'; } },
    { label: '천으로 감싸기', run: s => { const v = Math.min(6, r1(s.res.water * 0.3)); lose(s, 'water', v); return `물 ${v}인분이 새어 나갔어요.`; } }] },
  cold: { icon: '❄️', title: '핵겨울 한파', text: s => `기온이 뚝 떨어졌어요. 담요는 ${s.res.blanket}장, 벙커에는 ${home(s).length}명이 있어요.`, choices: [
    { label: '담요를 함께 덮기', run: (s, e, r) => { const cold = home(s).slice(Math.floor(s.res.blanket) * 2); for (const p of cold) { p.hp = clamp(p.hp - 10); if (r() < 0.35) p.sick = true; } return cold.length ? `담요가 모자라 ${cold.length}명이 추위에 떨었어요.` : '따뜻하게 밤을 보냈어요.'; } },
    { label: '전력 6으로 난방하기', need: s => s.res.power >= 6, run: s => { lose(s, 'power', 6); return '난방기를 켜서 모두 무사했어요.'; } }] },
  knock: { icon: '🚪', title: '문 두드리는 소리', when: s => s.day > 6, text: () => '"제발요, 물이랑 먹을 것 좀 나눠 주세요…" 밖에서 누군가 부탁해요.', choices: [
    { label: '물·식량 2인분 나누기', need: s => s.res.water >= 2 && s.res.food >= 2, run: (s, e, r) => { lose(s, 'water', 2); lose(s, 'food', 2); all(s, 'mind', 10); if (r() < 0.45) { gain(s, 'parts', 3); return '고맙다며 부품 3개를 두고 갔어요. 마음이 따뜻해졌어요.'; } return '몇 번이나 인사하고 떠났어요. 마음이 따뜻해졌어요.'; } },
    { label: '조용히 있기', run: s => { all(s, 'mind', -7); return '발소리가 멀어졌어요. 마음이 무거워요.'; } }] },
  join: { icon: '🙋', title: '새로운 생존자', when: s => s.day > 9 && s.people.length < MAX_PEOPLE && ['family', 'doctor', 'engineer', 'soldier'].some(k => !s.people.some(p => p.role === k) && !s.used[k]),
    init: (s, r) => { const k = pick(['family', 'doctor', 'engineer', 'soldier'].filter(q => !s.people.some(p => p.role === q) && !s.used[q]), r); s.used[k] = 1; return { k }; },
    text: (s, e) => `${josa(ROLES[e.k].job, '이', '가').replace(/^/, ROLES[e.k].name + ' ')} 함께 지내고 싶대요. ${ROLES[e.k].perk}.`, choices: [
      { label: '받아들이기', run: (s, e) => { const p = person(e.k); p.hp = 70; p.food = p.water = 55; s.people.push(p); return `${josa(p.name, '이', '가')} 함께하게 됐어요! 먹을 입도 하나 늘었어요.`; } },
      { label: '미안하지만 거절', run: s => { all(s, 'mind', -5); return '행운을 빌며 돌려보냈어요.'; } }] },
  radio: { icon: '📻', title: '라디오 방송', when: s => s.res.radio > 0, text: s => `"치직… 생존자 여러분, 지상 방사능은 ${radiation(s)}%입니다… 보급품 상자가 떨어졌습니다…"`, choices: [
    { label: '위치 적어 두기', run: s => { s.tip = true; all(s, 'mind', 6); return '다음 탐험에서 물품을 더 많이 찾을 수 있어요.'; } },
    { label: '노래 채널로 돌리기', run: s => { all(s, 'mind', 14); return '오랜만에 다 같이 노래를 불렀어요.'; } }] },
  fight: { icon: '💢', title: '말다툼', when: s => home(s).length > 1, text: () => '좁은 곳에서 오래 지내다 보니 다툼이 생겼어요.', choices: [
    { label: '특별식으로 화해하기', need: s => s.res.food >= 2, run: s => { lose(s, 'food', 2); all(s, 'mind', 9); return '맛있는 걸 나눠 먹고 화해했어요.'; } },
    { label: '각자 시간 갖기', run: s => { all(s, 'mind', -8); return '하루 종일 서먹했어요.'; } }] },
  dust: { icon: '☢️', title: '방사능 먼지', when: s => radiation(s) > 12, text: () => '환기구로 방사능 먼지가 들어오고 있어요!', choices: [
    { label: '방독면 쓰고 환기구 막기', need: s => s.res.mask >= 1, run: s => { all(s, 'hp', -2); return '방독면 덕분에 안전하게 막았어요.'; } },
    { label: '맨몸으로 막기', run: s => { all(s, 'hp', -12); return '모두 기침을 해요. 체력이 떨어졌어요.'; } }] },
  party: { icon: '🎂', title: '생일', text: () => '달력을 보니 오늘이 생일이에요!', choices: [
    { label: '식량 2인분으로 파티', need: s => s.res.food >= 2, run: s => { lose(s, 'food', 2); all(s, 'mind', 18); return '통조림 케이크에 촛불을 켰어요!'; } },
    { label: '노래만 부르기', run: s => { all(s, 'mind', 5); return '작게 축하 노래를 불렀어요.'; } }] },
  goal: { icon: '🏁', title: '생존 목표 달성!', text: s => `${s.day}일을 버텼어요. 방사능은 ${radiation(s)}%까지 내려갔어요.` + (s.day < 100 ? ' 지금 구조대를 따라 떠날까요, 더 버텨 볼까요?' : ' 이제 문을 열고 나갈 시간이에요.'), choices: [
    { label: '벙커 문 열고 나가기', run: s => { s.over = { win: true, text: ending(s) }; return ''; } },
    { label: '더 버티기', need: s => s.day < 100, run: s => { s.asked = s.day; return `다음 목표는 ${GOALS.find(g => g > s.day)}일이에요.`; } }] },
};
const BAD = ['blackout', 'broken', 'rats', 'leak', 'cold', 'dust', 'fight'], GOOD = ['knock', 'join', 'radio', 'party'];
function startEvent(s, r) {
  const d = diffOf(s), list = r() < d.trouble / (d.trouble + 0.12) ? BAD : GOOD;
  const ok = list.filter(k => k !== s.last && (!EVENTS[k].when || EVENTS[k].when(s))); if (!ok.length) return;
  const id = pick(ok, r); s.last = id; s.event = { id, ...(EVENTS[id].init ? EVENTS[id].init(s, r) : {}) };
}
export function choose(s, i, r = Math.random) {
  const e = s.event, E = e && EVENTS[e.id], c = E && E.choices[i]; if (!c || (c.need && !c.need(s))) return null;
  s.event = null; const msg = c.run(s, e, r); if (msg) say(s, `${E.title}: ${msg}`); return msg;
}
function ending(s) {
  const n = s.people.length, who = n > 1 ? `${n}명이 함께` : '혼자 힘으로';
  if (s.day >= 100) return `${who} 100일을 모두 버텨 냈어요. 새싹이 돋은 도시에서 새로운 마을이 시작돼요.`;
  if (s.day >= 60) return `${who} 60일을 버티고 구조대를 따라 안전 지대에 도착했어요.`;
  return `${who} 30일을 버티고 구조 헬기에 올랐어요. 벙커의 불빛이 멀어져요.`;
}
