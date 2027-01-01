import { WORLD1 } from '../config/edition';
import { SPECIES, type SpecialAnim, type Step, type Species } from '../characters/DinosaurData';

// ───────────────── 속성 ─────────────────
export type Element = 'fire' | 'ice' | 'thunder' | 'poison' | 'earth' | 'water' | 'wind' | 'dark' | 'light' | 'lava';
export type StatusId = 'burn' | 'slow' | 'shock' | 'poison' | 'stun' | 'knock' | 'haste' | 'weak' | 'cleanse' | 'burn2';
export interface ElementDef { name: string; icon: string; color: number; color2: number; css: string; status: StatusId; statusName: string; desc: string }
export const ELEMENTS: Record<Element, ElementDef> = {
  fire: { name: '화염', icon: '🔥', color: 0xff6a1f, color2: 0xffd23a, css: '#ff8a3a', status: 'burn', statusName: '화상', desc: '불꽃 폭발 · 화상 (지속 피해)' },
  ice: { name: '얼음', icon: '❄️', color: 0x8fe0ff, color2: 0xffffff, css: '#8fe0ff', status: 'slow', statusName: '빙결', desc: '얼음 결정 · 이동 속도 감소' },
  thunder: { name: '번개', icon: '⚡', color: 0xb07aff, color2: 0xfff27a, css: '#c79cff', status: 'shock', statusName: '감전', desc: '낙뢰 · 감전 (옆 적에게 번개가 튄다)' },
  poison: { name: '독', icon: '☠️', color: 0x7ad64a, color2: 0xc8ff7a, css: '#7ad64a', status: 'poison', statusName: '중독', desc: '독구름 · 중독 (긴 지속 피해)' },
  earth: { name: '대지', icon: '⛰️', color: 0xc8924a, color2: 0xf0d8a8, css: '#d8a060', status: 'stun', statusName: '기절', desc: '바위 파편 · 지면 균열 · 기절' },
  water: { name: '물', icon: '💧', color: 0x4aa3ff, color2: 0xc8f0ff, css: '#5fb2ff', status: 'knock', statusName: '밀쳐내기', desc: '파도 · 물보라 · 강한 넉백' },
  wind: { name: '바람', icon: '🌪️', color: 0xbff0d8, color2: 0xffffff, css: '#a8ecd0', status: 'haste', statusName: '신속', desc: '회오리 · 바람 칼날 · 내 공격 속도 증가' },
  dark: { name: '암흑', icon: '🌑', color: 0x6a3a9a, color2: 0x2a1a3a, css: '#a06ad8', status: 'weak', statusName: '약화', desc: '그림자 · 검은 안개 · 적 공격력 약화' },
  light: { name: '빛', icon: '✨', color: 0xffe27a, color2: 0xffffff, css: '#ffe27a', status: 'cleanse', statusName: '정화', desc: '황금빛 광선 · 정화 (맞힐 때마다 체력 회복)' },
  lava: { name: '용암', icon: '🌋', color: 0xff3a1a, color2: 0xffa02a, css: '#ff5a2a', status: 'burn2', statusName: '강한 화상', desc: '용암 분출 · 강한 화상' },
};
export const ELEMENT_IDS = Object.keys(ELEMENTS) as Element[];
/** 상성: 공격 속성 → 유리한 상대 속성 (×1.3, 반대면 ×0.8) */
const ADV: Record<Element, Element[]> = {
  water: ['fire', 'lava'], fire: ['ice', 'wind'], ice: ['wind', 'water'], wind: ['earth', 'poison'], earth: ['thunder', 'lava'],
  thunder: ['water', 'wind'], poison: ['earth', 'light'], lava: ['ice', 'earth'], light: ['dark'], dark: ['light'],
};
export function affinity(atk: Element, def: Element | undefined) {
  if (!def) return 1; if (ADV[atk].includes(def)) return 1.3; if (ADV[def].includes(atk) && atk !== def) return 0.8; return 1;
}
/** 공룡마다 고유 속성 (속성마다 최대 8종) */
const E_OF: Record<Element, string[]> = {
  fire: ['trex', 'carno', 'albert', 'majunga', 'torvo', 'cerato', 'dimorph', 'mutarex'],
  lava: ['giga', 'tarbo', 'acro', 'megalo', 'carcharo', 'concav', 'chimrex'],
  ice: ['cryolo', 'yutyr', 'pachyrhino', 'edmonto', 'troodon', 'elasmo', 'ophthal'],
  thunder: ['utah', 'deino', 'compy', 'microrap', 'guidra', 'baryo', 'stygi'],
  poison: ['dilo', 'micro', 'therizino', 'kentro', 'styraco', 'proto', 'camero'],
  earth: ['trike', 'anky', 'pachy', 'nodo', 'stego', 'brachio', 'argenti', 'trilo'],
  water: ['spino', 'mosa', 'plio', 'krono', 'lioplu', 'ichthyo', 'plesio', 'dunkle'],
  wind: ['ptera', 'quetzal', 'gallimimus', 'para', 'lambeo', 'corytho', 'maia', 'amarga'],
  dark: ['veloci', 'chimrap', 'sucho', 'diplomo', 'ammon', 'igua'],
  light: ['diplo', 'apato', 'mamenchi', 'camara', 'allo'],
};
export const elementOf = (id: string): Element | undefined => ELEMENT_IDS.find(e => E_OF[e].includes(id));

// ───────────────── 희귀도 ─────────────────
export const RARITIES = [
  { name: '일반', en: 'Common', css: '#c8c8c8', color: 0xd8d8d8 },
  { name: '고급', en: 'Uncommon', css: '#4f9dff', color: 0x3f8cff },
  { name: '희귀', en: 'Rare', css: '#ffd93a', color: 0xffd23a },
  { name: '영웅', en: 'Epic', css: '#b07aff', color: 0xa060ff },
  { name: '전설', en: 'Legendary', css: '#ff8a2a', color: 0xff7a1f },
  { name: '신화', en: 'Mythic', css: 'linear-gradient(90deg,#ff6b6b,#ffd23a,#6cc04a,#5fb2ff,#b07aff)', color: 0xff7ad8 },
];

/** 테두리용 단색 (신화는 무지개 대신 분홍) */
export const rarCol = (r: number) => r >= 5 ? '#ff7ad8' : RARITIES[r].css;

// ───────────────── 스킬 레벨 ─────────────────
export const MAX_SKILL_LV = 10;
/** Lv.1~10 공격력 배율 */
export const LV_MUL = [1, 1.1, 1.2, 1.35, 1.5, 1.65, 1.8, 2.0, 2.25, 2.5];
export const LV_NOTE = ['기본 효과', '공격력 증가', '이펙트 강화', '공격 범위 증가', '특수 효과 추가', '공격력 증가', '상태 이상 강화', '공격 범위 확대', '타격 효과 강화', '최종 스킬 진화'];
/** 범위 배율: Lv.4 +10%, Lv.8 +25% */
export const lvRange = (lv: number) => lv >= 8 ? 1.25 : lv >= 4 ? 1.1 : 1;
/** 이펙트 단계 0~5 (Lv.1~2 / 3~4 / 5~6 / 7~8 / 9 / 10) */
export const fxTier = (lv: number) => lv >= 10 ? 5 : lv >= 9 ? 4 : lv >= 7 ? 3 : lv >= 5 ? 2 : lv >= 3 ? 1 : 0;
/** 상태 이상: 기본 공격은 Lv.5부터, 특수·궁극기는 처음부터. Lv.7부터 1.5배 */
export const statusOn = (slot: number, lv: number) => slot > 1 || lv >= 5;
export const statusPow = (lv: number, evo: boolean) => (lv >= 7 ? 1.5 : 1) * (evo ? 1.3 : 1);
/** 재사용 대기시간: 레벨이 오를수록 조금씩 짧아진다 (Lv.10 -20%) */
export const lvCd = (lv: number) => 1 - (lv - 1) * 0.022;
/** 다단 히트: Lv.7부터 1타 추가 */
export const lvHits = (lv: number) => lv >= 7 ? 1 : 0;
/** 진화: 공격력 ×1.2 · 범위 ×1.15 */
export const EVO = { mul: 1.2, range: 1.15, dinoLv: 20, coins: 5000 };

export type SkillMat = 'sk1' | 'sk2' | 'sk3' | 'sk4' | 'evo';
export type Cost = { coins: number } & Partial<Record<SkillMat, number>>;
/** Lv → Lv+1 강화 비용: 코인 + 강화석 (높은 레벨은 고급·희귀·전설 강화석 추가) */
export function upgradeCost(lv: number): Cost {
  const c: Cost = { coins: 60 * lv * lv + 40, sk1: 2 + lv * 2 };
  if (lv >= 3) c.sk2 = lv - 2;
  if (lv >= 6) c.sk3 = lv - 5;
  if (lv >= 9) c.sk4 = 2;
  return c;
}
export const evolveCost = (): Cost => ({ coins: EVO.coins, evo: 1, sk4: 2 });

// ───────────────── 스킬 데이터 ─────────────────
export type SkillType = 'basic' | 'special' | 'ultimate';
export interface SkillDef {
  skillId: string; skillName: string; evoName: string; dinosaurId: string; skillType: SkillType; slot: 1 | 2 | 3;
  element: Element; rarity: number; maxLevel: number; unlockLevel: number;
  damageMultiplier: number; cooldown: number; attackRange: number; hitCount: number; criticalRate: number;
  statusEffect: StatusId; effectDuration: number;
  animationType: SpecialAnim | 'slash' | 'bite'; particleEffect: string; soundEffect: string; cameraEffect: 'none' | 'shake' | 'zoom' | 'cutin';
  icon: string; description: string;
  /** 동작 (특수·궁극기). 기본 공격은 비어 있고 휘두르기 동작을 쓴다 */
  steps: Step[]; dur: number;
}
export const UNLOCK = [1, 5, 10];
const BASIC_CD = 0.45, SPECIAL_CD = 8;

// 공룡별 이름을 정해 둔 스킬 (기획서). 나머지는 속성별 이름표에서 차례로 나눠 준다
const NAMED: Record<string, [string, string, string]> = {
  trex: ['타이탄 바이트', '블러드 크러셔', '아포칼립스 로어'],
  trike: ['트리플 혼 스트라이크', '스톤 브레이커 차지', '가이아 어스퀘이크'],
  veloci: ['섀도우 클로', '블리츠 러시', '팬텀 어쌔신'],
  spino: ['아쿠아 슬래시', '타이달 웨이브', '오션 카타스트로피'],
  anky: ['아이언 테일', '메탈 스매시', '인빈서블 포트리스'],
  ptera: ['윈드 커터', '스카이 다이브', '스톰 타이푼'],
};
const BASIC_NAMES: Record<Element, string[]> = {
  fire: ['플레임 팽', '버닝 클로', '파이어 스윕', '히트 바이트', '스코치 스트라이크', '블레이즈 테일', '이그니스 킥', '플레어 피크'],
  lava: ['마그마 팽', '몰튼 클로', '라바 스매시', '볼캐닉 바이트', '옵시디언 테일', '이럽션 킥', '클링커 크러시', '헬파이어 팽'],
  ice: ['프로스트 팽', '아이스 클로', '글레이셔 바이트', '스노우 테일', '크리스탈 킥', '블리자드 슬래시', '프리즈 피크', '툰드라 스윕'],
  thunder: ['볼트 클로', '스파크 바이트', '썬더 킥', '플래시 팽', '테슬라 테일', '라이트닝 슬래시', '스톰 피크', '쇼크 스윕'],
  poison: ['베놈 팽', '톡신 클로', '블라이트 바이트', '바이퍼 테일', '미아즈마 킥', '플레이그 슬래시', '니들 혼', '스팅 스윕'],
  earth: ['락 스매시', '스톤 혼', '어스 킥', '그래닛 테일', '테라 바이트', '보울더 차지', '퀘이크 스텀프', '샌드 스윕'],
  water: ['스플래시 바이트', '웨이브 클로', '리플 테일', '딥씨 팽', '코랄 킥', '해일 슬래시', '스트림 핀', '버블 스윕'],
  wind: ['게일 커터', '에어 슬래시', '브리즈 피크', '사이클론 킥', '제트 윙', '템페스트 클로', '스카이 스윕', '휘슬 테일'],
  dark: ['나이트 팽', '둠 클로', '이클립스 바이트', '쉐이드 테일', '팬텀 킥', '보이드 슬래시', '미드나잇 스윕', '레이스 피크'],
  light: ['루멘 테일', '홀리 킥', '래디언트 바이트', '샤인 스윕', '오로라 클로', '프리즘 혼', '헤일로 스트라이크', '선버스트 팽'],
};
const ULT_NAMES: Record<Element, string[]> = {
  fire: ['인페르노 노바', '피닉스 버스트', '솔라 플레어', '크림슨 메테오', '헬블레이즈', '파이어스톰 레퀴엠', '이그니션 오버드라이브', '블레이징 킹덤'],
  lava: ['칼데라 이럽션', '마그마 아마겟돈', '볼케이노 저지먼트', '몰튼 코어 붕괴', '라바 타이탄 폴', '헬게이트 오픈', '옵시디언 레인', '플레임 오브 가이아'],
  ice: ['앱솔루트 제로', '글레이셔 에이지', '블리자드 엠프레스', '프로즌 왈츠', '아이스본 레퀴엠', '다이아몬드 더스트', '노던 라이트 브레이크', '윈터 킹덤'],
  thunder: ['썬더 갓 해머', '기가볼트 저지먼트', '라이트닝 레퀴엠', '스톰 브링어', '플라즈마 노바', '천둥의 심판', '일렉트로 카니발', '볼트 테라'],
  poison: ['플레이그 킹덤', '베놈 레퀴엠', '톡식 레인', '데스 미스트', '바이퍼 킹 바이트', '블라이트 가든', '미아즈마 노바', '팬데믹 로어'],
  earth: ['테라 브레이크', '마운틴 크러시', '대지 분쇄', '그래비티 폴', '아스트라 퀘이크', '캐니언 메이커', '스톤 콜로서스', '월드 엔드 스텀프'],
  water: ['타이탄 해일', '리바이어던 로어', '메일스트롬', '딥 블루 저지먼트', '쓰나미 킹덤', '아쿠아 레퀴엠', '포세이돈 스피어', '블루 홀 붕괴'],
  wind: ['하늘 왕의 폭풍', '사이클론 레퀴엠', '제트스트림 노바', '템페스트 킹덤', '게일 오브 갓', '허리케인 아이', '에어 레이드', '스카이 브레이커'],
  dark: ['나이트메어 레퀴엠', '이클립스 노바', '어비스 게이트', '쉐도우 킹덤', '블랙홀 바이트', '보이드 저지먼트', '데스 왈츠', '미드나잇 헌트'],
  light: ['셀레스티얼 레이', '홀리 저지먼트', '선 킹 노바', '오로라 킹덤', '헤븐스 게이트', '프리즘 레퀴엠', '라이트 오브 가이아', '골든 던'],
};
const EVO_PRE: Record<Element, string> = { fire: '인페르노', lava: '볼케이노', ice: '앱솔루트', thunder: '기가볼트', poison: '팬데믹', earth: '가이아', water: '리바이어던', wind: '템페스트', dark: '어비스', light: '셀레스티얼' };

/** 궁극기 동작 틀: 특수 능력과 다른 모양을 고른다 */
type Ult = { anim: SpecialAnim; cam: 'zoom' | 'cutin'; steps: (r: number) => Step[]; note: string };
const arc = (at: number, range: number, arc: number, mul: number, kb: number, fx?: 'ring' | 'quake' | 'sonic', stun?: number): Step => ({ type: 'arc', at, range, arc, mul, kb, fx, stun });
const ALL = 7;
const ULTS: Record<string, Ult> = {
  nova: { anim: 'roar', cam: 'cutin', note: '포효 후 거대한 에너지 충격파 3연속', steps: r => [arc(0.3, r * 0.75, ALL, 2.2, 12, 'ring'), arc(0.55, r * 0.9, ALL, 2.2, 16, 'sonic'), arc(0.82, r * 1.1, ALL, 2.8, 24, 'ring', 1)] },
  meteor: { anim: 'leap', cam: 'cutin', note: '하늘 높이 뛰어올라 운석처럼 내리꽂기', steps: r => [{ type: 'dash', at: 0.08, to: 0.6, dist: 8, mul: 0, kb: 0, hop: 4.5 }, arc(0.66, r * 0.85, ALL, 4, 26, 'quake', 1.3), arc(0.82, r * 1.1, ALL, 1.6, 10, 'ring')] },
  storm: { anim: 'whirl', cam: 'cutin', note: '빙글빙글 돌며 폭풍처럼 다단 히트', steps: r => [...[0.15, 0.27, 0.39, 0.51, 0.63].map(t => arc(t, r * 0.7, ALL, 0.9, 5, 'ring')), arc(0.85, r, ALL, 2.6, 22, 'sonic', 0.8)] },
  rampage: { anim: 'charge', cam: 'cutin', note: '세 번 돌진해 모두 짓밟기', steps: r => [{ type: 'dash', at: 0.05, to: 0.3, dist: 8, mul: 1.6, kb: 10 }, { type: 'dash', at: 0.33, to: 0.58, dist: 8, mul: 1.6, kb: 10, side: 0.9 }, { type: 'dash', at: 0.6, to: 0.82, dist: 8, mul: 1.8, kb: 12, side: -0.9 }, arc(0.9, r * 0.8, ALL, 2.2, 20, 'quake', 1)] },
  quake: { anim: 'stomp', cam: 'cutin', note: '땅을 세 번 굴러 점점 커지는 지진', steps: r => [arc(0.25, r * 0.6, ALL, 1.6, 10, 'quake', 0.5), arc(0.5, r * 0.85, ALL, 1.9, 14, 'quake', 0.7), arc(0.78, r * 1.15, ALL, 2.6, 22, 'quake', 1.2)] },
  barrage: { anim: 'shoot', cam: 'cutin', note: '에너지 탄을 잔뜩 쏘고 마무리 폭발', steps: r => [{ type: 'shot', at: 0.25, n: 7, mul: 1.6 }, { type: 'shot', at: 0.45, n: 7, mul: 1.6 }, arc(0.8, r * 0.9, ALL, 2.2, 18, 'ring')] },
};
const ULT_FOR_ANIM: Record<SpecialAnim, string[]> = {
  roar: ['meteor', 'storm', 'quake'], flurry: ['nova', 'meteor', 'rampage'], whirl: ['nova', 'meteor', 'quake'], charge: ['nova', 'storm', 'meteor'],
  stomp: ['nova', 'meteor', 'storm'], shoot: ['nova', 'quake', 'storm'], leap: ['nova', 'storm', 'rampage'], neck: ['nova', 'quake', 'barrage'],
  tailslam: ['storm', 'nova', 'meteor'], sweep: ['meteor', 'nova', 'rampage'], headbutt: ['rampage', 'quake', 'nova'], punch: ['nova', 'meteor', 'storm'], bounce: ['quake', 'nova', 'rampage'],
};
/** 공룡 등급 → 스킬 희귀도 (강할수록 높다, 하이브리드·바다의 왕은 신화) */
export const dinoTier = (id: string) => tierOf(SPECIES.find(s => s.id === id)!);
function tierOf(s: Species) {
  if (['mutarex', 'chimrex', 'chimrap', 'mosa'].includes(s.id)) return 5;
  const p = s.hp / 40 + s.atk / 4 + s.def / 6;
  return p >= 13 ? 4 : p >= 11.5 ? 3 : p >= 10 ? 2 : p >= 8.5 ? 1 : 0;
}
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const BASIC_ANIM = (s: Species): 'slash' | 'bite' => s.plan === 'theropod' || s.plan === 'marine' ? 'bite' : 'slash';

function build(): SkillDef[] {
  const out: SkillDef[] = [], used: Record<Element, number> = Object.fromEntries(ELEMENT_IDS.map(e => [e, 0])) as Record<Element, number>;
  for (const s of SPECIES) {
    const el = elementOf(s.id) ?? 'earth', E = ELEMENTS[el], t = tierOf(s), named = NAMED[s.id], k = used[el]++;
    const bName = WORLD1 ? '공격' : named?.[0] ?? BASIC_NAMES[el][k % 8], sName = named?.[1] ?? s.special.name, uName = named?.[2] ?? ULT_NAMES[el][k % 8];
    const range = 7 + s.scale * 1.5;
    out.push({
      skillId: `${s.id}_1`, skillName: bName, evoName: `${EVO_PRE[el]} ${bName}`, dinosaurId: s.id, skillType: 'basic', slot: 1, element: el, rarity: t, maxLevel: MAX_SKILL_LV, unlockLevel: UNLOCK[0],
      damageMultiplier: 1 + t * 0.04, cooldown: BASIC_CD, attackRange: 1, hitCount: 1, criticalRate: s.crit, statusEffect: E.status, effectDuration: 2.5,
      animationType: BASIC_ANIM(s), particleEffect: `${el}-slash`, soundEffect: 'swing', cameraEffect: 'shake', icon: E.icon,
      description: `${E.name} 속성 기본 공격. 빠르게 휘둘러 ${E.desc.split(' · ')[0]} 궤적을 남겨요`, steps: [], dur: 0,
    });
    out.push({
      skillId: `${s.id}_2`, skillName: sName, evoName: `${sName} 오메가`, dinosaurId: s.id, skillType: 'special', slot: 2, element: el, rarity: Math.min(5, t + (t < 5 ? 1 : 0)), maxLevel: MAX_SKILL_LV, unlockLevel: UNLOCK[1],
      damageMultiplier: 1 + t * 0.04, cooldown: Math.max(6, Math.min(10, s.special.cd + 1)), attackRange: 1, hitCount: 1, criticalRate: s.crit, statusEffect: E.status, effectDuration: 3,
      animationType: s.special.anim, particleEffect: `${el}-burst`, soundEffect: s.special.anim === 'roar' ? 'roar' : 'swingBig', cameraEffect: 'zoom', icon: E.icon,
      description: `${s.special.desc} + ${E.statusName}`, steps: s.special.steps, dur: s.special.dur,
    });
    const opts = ULT_FOR_ANIM[s.special.anim], U = ULTS[opts[hash(s.id) % opts.length]];
    out.push({
      skillId: `${s.id}_3`, skillName: uName, evoName: `신화의 ${uName}`, dinosaurId: s.id, skillType: 'ultimate', slot: 3, element: el, rarity: Math.min(5, t + 1), maxLevel: MAX_SKILL_LV, unlockLevel: UNLOCK[2],
      damageMultiplier: 1 + t * 0.05, cooldown: 0, attackRange: range, hitCount: 3, criticalRate: s.crit + 0.1, statusEffect: E.status, effectDuration: 4,
      animationType: U.anim, particleEffect: `${el}-ultimate`, soundEffect: 'roar', cameraEffect: U.cam, icon: E.icon,
      description: `궁극기: ${U.note}. ${E.desc}`, steps: U.steps(range), dur: 1.25,
    });
  }
  return out;
}
export const SKILLS: SkillDef[] = build();
const byId = new Map(SKILLS.map(s => [s.skillId, s]));
export const skillById = (id: string) => byId.get(id);
export const skillsOf = (dino: string) => [1, 2, 3].map(i => byId.get(`${dino}_${i}`)!);
/** 레벨·진화를 반영한 공격력 배율 */
export const skillMul = (d: SkillDef, lv: number, evo: boolean) => d.damageMultiplier * LV_MUL[Math.max(0, Math.min(9, lv - 1))] * (evo ? EVO.mul : 1);
export const skillName = (d: SkillDef, evo: boolean) => evo ? d.evoName : d.skillName;
