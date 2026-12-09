import { CASES, caseById } from '../data/cases';
import { DIFF, type Diff } from '../data/config';
import { BASE, EXTRA, dinoById } from '../data/dinos';
import { ACC, TRAITS, signature, traitById, type Suspect } from '../data/traits';

/** 사건 생성: 범인 → 범인 기준의 참 단서만 만든다. 화면과 무관한 순수 로직 (tests/rules.ts 로 검증) */
export type Rng = () => number;
export interface Clue { trait: string; yes: boolean }
export interface CaseData { type: string; diff: Diff; suspects: Suspect[]; culprit: number; clues: Clue[] }

const NICKS = ['토토', '루루', '몽이', '콩이', '두리', '보리', '초코', '쿠키', '방울', '구름', '별이', '달이', '포포', '미미', '단비', '호두', '망고', '모모', '아리', '꼬미'];
export const ri = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
export function shuffle<T>(a: T[], r: Rng): T[] { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const pickW = <T>(a: T[], w: (x: T) => number, r: Rng) => { const ws = a.map(w), s = ws.reduce((p, q) => p + q, 0); let x = r() * s; for (let i = 0; i < a.length; i++) if ((x -= ws[i]) <= 0) return a[i]; return a[a.length - 1]; };

/** 단서 하나가 이 용의자와 맞는지 */
export const fits = (s: Suspect, c: Clue) => traitById(c.trait).test(s) === c.yes;
/** 단서들을 모두 만족하는 용의자 (번호) */
export const candidates = (cs: CaseData, clues: Clue[]) => cs.suspects.map((_, i) => i).filter(i => clues.every(c => fits(cs.suspects[i], c)));

function makeSuspects(diff: Diff, r: Rng): Suspect[] {
  const cfg = DIFF[diff], n = ri(r, cfg.suspects[0], cfg.suspects[1]);
  let ids: string[];
  if (diff === 'easy') { const b = shuffle(BASE, r); ids = [...b.filter(x => x.diet === 'carn').slice(0, 3), ...b.filter(x => x.diet === 'herb').slice(0, 3)].map(x => x.id); }
  else if (!cfg.extra) ids = BASE.map(x => x.id);
  else { // 어려움: 기본 8종 + 비슷한 공룡 + 같은 종류 두 마리 (소품으로 구분)
    const dup = Math.min(n - 8, ri(r, 2, 4)), distinct = n - dup;
    ids = [...BASE.map(x => x.id), ...shuffle(EXTRA, r).slice(0, distinct - 8).map(x => x.id)];
    const base = ids.slice(); for (let i = 0; i < dup; i++) ids.push(base[Math.floor(r() * base.length)]);
  }
  const nicks = shuffle(NICKS, r), roll = (s: Suspect) => {
    for (const a of ACC) s.acc[a.id] = r() < cfg.accP; s.mud = r() < 0.35; s.night = r() < 0.4;
  };
  const list = shuffle(ids, r).map((dino, uid): Suspect => ({ uid, dino, nick: nicks[uid], acc: { glasses: false, hat: false, scarf: false, bag: false }, mud: false, night: false }));
  for (const s of list) roll(s);
  // 모든 용의자는 특징이 서로 달라야 한다 (같으면 절대 구분할 수 없음)
  for (let k = 0; k < 200; k++) {
    const seen = new Set<string>(); let bad = false;
    for (const s of list) { const g = signature(s); if (seen.has(g)) { roll(s); bad = true; } seen.add(g); }
    if (!bad) break;
  }
  return list;
}

/**
 * 범인만 남기는 단서 묶음을 찾는다.
 * - 모두 범인에게 참, 같은 특징은 한 번만
 * - 단서 하나만으로는 범인이 정해지지 않음 (적어도 2마리 남음)
 * - 꼭 K개를 모두 모아야 범인 1마리가 남음 (하나라도 빼면 2마리 이상)
 */
function findClues(sus: Suspect[], culprit: number, K: number, diff: Diff, kinds: string[], r: Rng): Clue[] | null {
  const c = sus[culprit], n = sus.length;
  const pool = TRAITS.map(t => {
    const yes = t.test(c), elim = sus.map((s, i) => i).filter(i => i !== culprit && t.test(sus[i]) !== yes);
    return { t, yes, elim };
  }).filter(p => p.elim.length > 0 && p.elim.length <= n - 2);
  const weight = (p: typeof pool[0]) => (kinds.includes(p.t.kind) ? 2.5 : 1) * (diff === 'easy' ? (p.t.kind === 'look' ? 2 : 0.6) * (p.yes ? 1.6 : 1) : 1) * (p.t.id.startsWith('color:') ? 0.5 : 1);
  for (let tries = 0; tries < 250; tries++) {
    const chosen: typeof pool = [], cov = new Set<number>();
    while (cov.size < n - 1) {
      const opt = pool.filter(p => !chosen.includes(p) && p.elim.some(i => !cov.has(i)));
      if (!opt.length) break;
      const p = pickW(opt, weight, r); chosen.push(p); p.elim.forEach(i => cov.add(i));
    }
    if (cov.size < n - 1) continue;
    for (const p of shuffle(chosen, r)) { // 없어도 되는 단서는 뺀다
      const rest = chosen.filter(q => q !== p), cv = new Set(rest.flatMap(q => q.elim));
      if (cv.size === n - 1) chosen.splice(chosen.indexOf(p), 1);
    }
    if (chosen.length === K) return shuffle(chosen, r).map(p => ({ trait: p.t.id, yes: p.yes }));
  }
  return null;
}

/** avoid: 최근 범인 공룡(같은 공룡이 계속 범인이 되지 않도록) */
export function makeCase(diff: Diff, r: Rng = Math.random, avoid: string[] = [], typeId?: string): CaseData {
  const K = DIFF[diff].clues, type = typeId ? caseById(typeId) : CASES[Math.floor(r() * CASES.length)];
  for (let tries = 0; ; tries++) {
    const suspects = makeSuspects(diff, r);
    const diet = r() < 0.5 ? 'carn' : 'herb'; // 육식·초식은 반반 확률
    let pool = suspects.filter(s => dinoById(s.dino).diet === diet);
    const fresh = pool.filter(s => !avoid.includes(s.dino)); if (fresh.length) pool = fresh;
    const culprit = pool[Math.floor(r() * pool.length)].uid;
    const clues = findClues(suspects, culprit, K, diff, type.kinds, r);
    if (clues) return { type: type.id, diff, suspects, culprit, clues };
    if (tries > 500) throw new Error('사건을 만들 수 없어요');
  }
}
