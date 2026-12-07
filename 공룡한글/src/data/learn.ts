/** 배우는 내용. 글자나 낱말을 늘리려면 여기만 고치면 된다. */
export type Lang = 'ko-KR' | 'en-US';
/** show: 화면 글자, say: 읽는 소리, eul: 뒤에 붙는 조사 */
export interface Item { show: string; say: string; lang: Lang; eul: string }
/** 세상에 실제로 있는 물체를 찾는 낱말. ids = objects.ts 의 id */
export interface Word { show: string; say: string; lang: Lang; eul: string; emoji: string; ko: string; unit: string; ids: string[] }
export interface Group { id: string; name: string; kind: 'letter' | 'word' | 'math' | 'count'; items: Item[]; words: Word[]; start: number }
export interface Course { map: string; groups: Group[] }

/** 받침이 있으면 '을', 없으면 '를' */
const eul = (s: string) => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '을' : '를'; };
const ko = (show: string, say = show): Item => ({ show, say, lang: 'ko-KR', eul: eul(say) });
const en = (show: string): Item => ({ show, say: show.toUpperCase(), lang: 'en-US', eul: 'LMNR'.includes(show.toUpperCase()) ? '을' : '를' });
const kw = (show: string, emoji: string, unit: string, ...ids: string[]): Word => ({ show, say: show, lang: 'ko-KR', eul: eul(show), emoji, ko: show, unit, ids });
const ew = (show: string, kor: string, emoji: string, ...ids: string[]): Word => ({ show, say: show, lang: 'en-US', eul: eul(kor), emoji, ko: kor, unit: '', ids });

const GA = [...'가나다라마바사아자차카타파하'].map(c => ko(c));
const JA = [['ㄱ', '기역'], ['ㄴ', '니은'], ['ㄷ', '디귿'], ['ㄹ', '리을'], ['ㅁ', '미음'], ['ㅂ', '비읍'], ['ㅅ', '시옷'], ['ㅇ', '이응'], ['ㅈ', '지읒'], ['ㅊ', '치읓'], ['ㅋ', '키읔'], ['ㅌ', '티읕'], ['ㅍ', '피읖'], ['ㅎ', '히읗']].map(([a, b]) => ko(a, b));
const NUM = ['일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십'].map((s, i) => ko(String(i + 1), s));
const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const WORDS = [kw('꽃', '🌸', '송이', 'flower'), kw('나무', '🌳', '그루', 'sapling', 'palm', 'tree', 'cherry', 'lolli', 'lollipop', 'bigtree2'), kw('양', '🐑', '마리', 'sheep'), kw('매', '🦅', '마리', 'hawk'), kw('코뿔소', '🦏', '마리', 'rhino'), kw('돼지', '🐷', '마리', 'pig'), kw('토끼', '🐰', '마리', 'rabbit'), kw('염소', '🐐', '마리', 'goat'), kw('버섯', '🍄', '송이', 'mushroom')];
const g = (id: string, name: string, kind: Group['kind'], items: Item[], words: Word[] = [], start = 7): Group => ({ id, name, kind, items, words, start });

export const COURSES: Course[] = [
  { map: 'hangul', groups: [g('ga', '가나다', 'letter', GA), g('ja', 'ㄱㄴㄷ', 'letter', JA), g('word', '낱말', 'word', [], WORDS)] },
  { map: 'number', groups: [g('num', '1 2 3', 'letter', NUM, [], 5), g('count', '세기', 'count', [], WORDS.filter(w => ['꽃', '양', '돼지', '토끼', '나무'].includes(w.show))), g('math', '더하기', 'math', NUM, [], 10)] },
  { map: 'abc', groups: [g('up', 'ABC', 'letter', AZ.map(en)), g('low', 'abc', 'letter', AZ.map(c => en(c.toLowerCase()))), g('eword', '단어', 'word', [], [ew('flower', '꽃', '🌸', 'flower'), ew('tree', '나무', '🌳', 'sapling', 'tree', 'bigtree2'), ew('sheep', '양', '🐑', 'sheep'), ew('pig', '돼지', '🐷', 'pig'), ew('rabbit', '토끼', '🐰', 'rabbit'), ew('goat', '염소', '🐐', 'goat'), ew('car', '자동차', '🚗', 'car'), ew('cow', '소', '🐮', 'cow')])] },
];
export const courseOf = (map: string) => COURSES.find(c => c.map === map) ?? COURSES[0];
export const COUNT_WORDS = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
export const PRAISE = ['참 잘했어요!', '최고예요!', '냠냠, 맛있다!', '우와, 대단해!', '정답이에요!'];
/** 빨 주 노 초 파 남 보 */
export const RAINBOW = [0xff4d4d, 0xff9a3c, 0xffe14a, 0x5ad469, 0x4aa8ff, 0x5b6cff, 0xb66bff];
export const MISSION = { tiles: 12, rainbowEvery: 4, arrowSec: 4, beamSec: 9, repeatSec: 11, rainbowSec: 14, xp: { find: .14, step: .05, rainbow: .2, word: .14, count: .17, math: .2 } };
