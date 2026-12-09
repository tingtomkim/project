import { DINOS, dinoById } from './dinos';

/** 용의자 한 마리: 공룡 종류 + 이번 사건에서 붙는 소품·습관 */
export type AccId = 'glasses' | 'hat' | 'scarf' | 'bag';
export interface Suspect { uid: number; dino: string; nick: string; acc: Record<AccId, boolean>; mud: boolean; night: boolean }
export const ACC: { id: AccId; icon: string; name: string }[] = [
  { id: 'glasses', icon: '👓', name: '안경' }, { id: 'hat', icon: '👒', name: '모자' }, { id: 'scarf', icon: '🧣', name: '목도리' }, { id: 'bag', icon: '🎒', name: '가방' },
];

/**
 * 단서가 될 수 있는 특징. test(s) 가 범인에게 true 면 "있어요" 단서, false 면 "없어요" 단서가 된다.
 * yes/no : 해독기 결과 문장, findYes/findNo : 조사 지점에서 찾은 흔적 이야기
 */
export type Kind = 'look' | 'trace' | 'act';
export interface Trait {
  id: string; kind: Kind; icon: string; name: string; q: string;
  test(s: Suspect): boolean; yes: string; no: string; findYes: string; findNo: string;
}
const T = (id: string, kind: Kind, icon: string, name: string, q: string, test: (s: Suspect) => boolean, yes: string, no: string, findYes: string, findNo: string): Trait =>
  ({ id, kind, icon, name, q, test, yes, no, findYes, findNo });
const I = (s: Suspect) => dinoById(s.dino);

const BASE_TRAITS: Trait[] = [
  T('carn', 'look', '🍖', '육식공룡', '범인은 육식공룡일까?', s => I(s).diet === 'carn', '범인은 육식공룡이에요!', '범인은 초식공룡이에요!', '먹다 남은 고기 조각이 떨어져 있어요.', '먹다 남은 나뭇잎이 떨어져 있어요.'),
  T('horn', 'look', '🦄', '뿔', '범인에게 뿔이 있을까?', s => I(s).horn, '범인은 뿔이 있는 공룡이에요!', '범인은 뿔이 없는 공룡이에요!', '나무에 뿔로 긁힌 자국이 있어요.', '목격자가 말했어요. "머리에 뿔은 없었어!"'),
  T('back', 'look', '🪁', '등 장식(판·돛)', '범인의 등에 판이나 돛이 있을까?', s => I(s).back !== 'none', '범인은 등에 판이나 돛이 있어요!', '범인은 등에 커다란 판이나 돛이 없어요!', '높은 덤불 윗부분이 뾰족하게 부러져 있어요.', '낮은 나뭇가지 아래로 쏙 지나간 흔적이에요.'),
  T('neck', 'look', '🦒', '긴 목', '범인은 목이 길까?', s => I(s).longNeck, '범인은 목이 아주 긴 공룡이에요!', '범인은 목이 길지 않아요!', '높은 나무 꼭대기의 열매가 사라졌어요.', '높은 곳의 열매는 그대로 있어요.'),
  T('tailw', 'look', '🔨', '꼬리 곤봉·가시', '범인의 꼬리 끝에 곤봉이나 가시가 있을까?', s => ['club', 'spikes'].includes(I(s).tail), '범인은 꼬리 끝에 곤봉이나 가시가 있어요!', '범인의 꼬리 끝에는 곤봉이나 가시가 없어요!', '바위에 꼬리로 쾅 친 자국이 있어요.', '꼬리가 지나간 자국이 매끈해요.'),
  T('tailL', 'trace', '〰️', '아주 긴 꼬리', '범인의 꼬리가 아주 길까?', s => I(s).tail === 'long', '범인은 꼬리가 아주 길어요!', '범인의 꼬리는 아주 길지는 않아요!', '땅에 기다랗게 끌린 꼬리 자국이 있어요.', '꼬리 자국이 짧게 끝나요.'),
  T('bigfoot', 'trace', '🐾', '큰 발자국', '범인의 발자국은 클까?', s => I(s).foot === 'big', '범인은 발자국이 아주 커요!', '범인은 발자국이 작아요!', '엄청 큰 발자국을 찾았어요!', '작고 귀여운 발자국을 찾았어요.'),
  T('toes3', 'trace', '🦶', '발가락 3개', '범인의 발자국은 발가락이 3개일까?', s => I(s).toes === 3, '범인은 발가락이 3개인 발자국을 남겼어요!', '범인의 발자국은 발가락 3개가 아닌 둥근 모양이에요!', '뾰족한 발가락 3개짜리 발자국이에요.', '동글동글한 발자국이에요.'),
  T('fast', 'act', '⚡', '빠른 공룡', '범인은 빠른 공룡일까?', s => I(s).fast, '범인은 아주 빠른 공룡이에요!', '범인은 느긋하게 걷는 공룡이에요!', '발자국 사이가 아주 멀어요. 달려갔나 봐요!', '발자국이 촘촘해요. 천천히 걸었어요.'),
  T('water', 'act', '💧', '물을 좋아해요', '범인은 물을 좋아할까?', s => I(s).water, '범인은 물을 좋아하는 공룡이에요!', '범인은 물을 좋아하지 않아요!', '물가에 젖은 발자국이 있어요.', '물가에는 아무 흔적이 없어요.'),
  T('mud', 'trace', '🟤', '진흙 묻은 발', '범인의 발에 진흙이 묻어 있을까?', s => s.mud, '범인의 발에는 진흙이 묻어 있어요!', '범인의 발은 깨끗해요!', '진흙 발자국이 길게 이어져 있어요.', '길이 깨끗해요. 진흙 자국은 없어요.'),
  T('night', 'act', '🌙', '밤에 활동', '범인은 밤에 돌아다닐까?', s => s.night, '범인은 밤에 돌아다니는 공룡이에요!', '범인은 밤에는 꿀잠을 자는 공룡이에요!', '밤에 켜 둔 등불 옆에 흔적이 있어요.', '밤새 지킨 경비 공룡이 아무도 못 봤대요.'),
  ...ACC.map(a => T(a.id, 'look', a.icon, a.name, `범인은 ${a.name}${a.id === 'bag' ? '을 멨을' : a.id === 'scarf' ? '를 했을' : '을 썼을'}까?`, s => s.acc[a.id],
    `범인은 ${a.name}${a.id === 'bag' ? '을 멨어요' : a.id === 'scarf' ? '를 했어요' : '을 썼어요'}!`, `범인은 ${a.name}${a.id === 'bag' ? '을 메지 않았어요' : a.id === 'scarf' ? '를 하지 않았어요' : '을 쓰지 않았어요'}!`,
    { glasses: '동그란 안경알 하나가 떨어져 있어요.', hat: '나뭇가지에 모자 끈이 걸려 있어요.', scarf: '덤불에 목도리 실이 걸려 있어요.', bag: '바닥에 가방에서 떨어진 단추가 있어요.' }[a.id],
    `목격자가 말했어요. "${a.name}${a.id === 'scarf' ? '는' : '은'} 없었어!"`)),
];
/** 몸 색 단서는 공룡 색마다 하나씩 */
const COLORS = [...new Map(DINOS.map(x => [x.colorName, x.color])).entries()];
const COLOR_TRAITS: Trait[] = COLORS.map(([n, c]) => T('color:' + n, 'look', '🎨', `${n} 몸`, `범인의 몸은 ${n}일까?`, s => dinoById(s.dino).colorName === n,
  `범인의 몸은 ${n}이에요!`, `범인의 몸은 ${n}이 아니에요!`, `${n} 비늘 조각을 찾았어요.`, `목격자가 말했어요. "${n} 공룡은 아니었어!"`));
export const colorHex = (n: string) => '#' + (COLORS.find(x => x[0] === n)?.[1] ?? 0).toString(16).padStart(6, '0');
export const TRAITS = [...BASE_TRAITS, ...COLOR_TRAITS];
export const traitById = (id: string) => TRAITS.find(t => t.id === id)!;

/** 카드에 보여 줄 특징 아이콘 (가진 것만) */
export function badges(s: Suspect) { return BASE_TRAITS.filter(t => t.id !== 'carn' && t.test(s)); }
export const signature = (s: Suspect) => TRAITS.map(t => +t.test(s)).join('');
