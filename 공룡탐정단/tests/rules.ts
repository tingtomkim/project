/** 규칙 자동 테스트: npm test  (화면 없이 사건 생성·단서 논리·게임 진행을 검사) */
import { TILES, isSpot, regionOf, wrap } from '../src/data/board';
import { DIFF, type Diff } from '../src/data/config';
import { dinoById } from '../src/data/dinos';
import { TRAITS, signature, traitById } from '../src/data/traits';
import { candidates, fits, makeCase } from '../src/game/CaseGen';
import { Game } from '../src/game/Game';

let fail = 0;
const ok = (name: string, v: boolean, info: unknown = '') => { if (!v) fail++; console.log(v ? 'PASS' : 'FAIL', name, info === '' ? '' : JSON.stringify(info)); };
/** 재현 가능한 난수 */
const seeded = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

ok('특징 id 가 겹치지 않음', new Set(TRAITS.map(t => t.id)).size === TRAITS.length);

// ── 사건 생성 논리 검사 ──
for (const diff of ['easy', 'normal', 'hard'] as Diff[]) {
  const N = 4000, cfg = DIFF[diff], r = seeded(7 + diff.length);
  let bad: Record<string, number> = { 참아님: 0, 유일하지않음: 0, 한단서로확정: 0, 빠져도확정: 0, 중복단서: 0, 같은특징용의자: 0, 수: 0 };
  const diet = { carn: 0, herb: 0 }, who = new Map<string, number>(); let repeat = 0, prev = '', sizes = new Set<number>(), dups = 0;
  for (let k = 0; k < N; k++) {
    const c = makeCase(diff, r, prev ? [prev] : []), cul = c.suspects[c.culprit], n = c.suspects.length;
    sizes.add(n); if (new Set(c.suspects.map(s => s.dino)).size < n) dups++;
    if (n < cfg.suspects[0] || n > cfg.suspects[1] || c.clues.length !== cfg.clues) bad.수++;
    if (!c.clues.every(cl => fits(cul, cl))) bad.참아님++;
    const all = candidates(c, c.clues); if (all.length !== 1 || all[0] !== c.culprit) bad.유일하지않음++;
    if (c.clues.some(cl => candidates(c, [cl]).length < 2)) bad.한단서로확정++;
    if (c.clues.some((_, i) => candidates(c, c.clues.filter((__, j) => j !== i)).length < 2)) bad.빠져도확정++;
    if (new Set(c.clues.map(x => x.trait)).size !== c.clues.length) bad.중복단서++;
    if (new Set(c.suspects.map(signature)).size !== n) bad.같은특징용의자++;
    diet[dinoById(cul.dino).diet]++; who.set(cul.dino, (who.get(cul.dino) ?? 0) + 1); if (cul.dino === prev) repeat++; prev = cul.dino;
  }
  ok(`${diff}: 사건 ${N}개 논리 오류 없음`, Object.values(bad).every(v => v === 0), bad);
  ok(`${diff}: 육식·초식 모두 범인 (육식 ${diet.carn} / 초식 ${diet.herb})`, Math.abs(diet.carn - diet.herb) < N * 0.06);
  ok(`${diff}: 범인 공룡 ${who.size}종, 같은 공룡 연속 ${repeat}번`, who.size >= (diff === 'easy' ? 8 : diff === 'normal' ? 8 : 14) && repeat === 0);
  if (diff === 'hard') ok(`hard: 용의자 수 ${[...sizes].sort().join(',')} · 닮은(같은 종류) 공룡 포함 ${dups}/${N}`, sizes.has(12) && sizes.has(16) && dups === N);
}
{ // 단서 문장이 범인 특징과 같은지 (예시: 트리케라톱스면 "뿔이 있어요")
  const c = makeCase('normal', seeded(3)); const s = c.suspects[c.culprit];
  ok('단서 문장 = 범인 특징', c.clues.every(cl => (traitById(cl.trait).test(s) ? traitById(cl.trait).yes : traitById(cl.trait).no) === (cl.yes ? traitById(cl.trait).yes : traitById(cl.trait).no)));
}

// ── 게임 진행 (봇이 플레이) ──
const dist = (a: number, b: number) => { const d = Math.abs(a - b) % TILES; return Math.min(d, TILES - d); };
function bot(g: Game, r: () => number, smart = true) {
  for (let guard = 0; guard < 400 && g.phase !== 'over'; guard++) {
    const cands = g.cands.filter(i => g.status[i] !== 'not');
    if (cands.length === 1) { g.accuse(cands[0]); continue; }
    if (g.phase === 'roll') g.rollDice(r);
    else if (g.phase === 'move') {
      const opts = g.options(), open = [0, 1, 2, 3, 4, 5, 6, 7].filter(k => !g.done[k]).map(k => k * 4 + 2);
      const score = (t: number) => open.length ? Math.min(...open.map(o => dist(t, o))) : 0;
      const pick = smart ? opts.sort((a, b) => score(a.tile) - score(b.tile))[0] : opts[Math.floor(r() * opts.length)];
      g.move(pick.tile);
    } else if (g.phase === 'act') g.investigate(r);
  }
}
for (const diff of ['easy', 'normal', 'hard'] as Diff[]) for (const n of [1, 2]) {
  let win = 0, used = 0, N = 3000; const r = seeded(99 + n);
  for (let k = 0; k < N; k++) { const g = Game.create({ diff, detectives: Array(n).fill('pachy'), auto: true, items: { reroll: false, hint: false } }, r); bot(g, r); if (g.result === 'win') { win++; used += g.turn; } }
  ok(`${diff} 탐정 ${n}명 봇: 승률 ${(win / N * 100).toFixed(1)}% · 평균 ${(used / win).toFixed(1)}턴 / ${DIFF[diff].turns}턴`, win / N > (diff === 'easy' ? 0.93 : diff === 'normal' ? 0.85 : 0.72));
}

// ── 세부 규칙 ──
{
  const r = seeded(5), g = Game.create({ diff: 'normal', detectives: ['pachy'], auto: false, items: { reroll: true, hint: true } }, r);
  ok('시작: 주사위 단계, 턴 0', g.phase === 'roll' && g.turn === 0 && g.left === DIFF.normal.turns);
  const n = g.rollDice(r); ok('주사위 1~6', n >= 1 && n <= 6 && g.phase === 'move');
  const opts = g.options(); ok('이동 가능 칸: 양쪽 방향', opts.some(o => o.dir === 1) && opts.some(o => o.dir === -1) && opts.every(o => o.steps <= n));
  ok('이동 칸 표시는 주사위 수와 같거나, 가는 길의 조사 지점', opts.every(o => o.steps === n || isSpot(o.tile)));
  const rr = g.reroll(r); ok('황금 주사위: 한 번만', rr >= 1 && g.reroll(r) === 0);
  const t = g.options()[0].tile, path = g.move(t); ok('이동 경로 끝 = 목적지', path[path.length - 1] === t);
  ok('이동하면 턴이 줄거나 조사 단계', g.phase === 'act' ? g.turn === 0 : g.turn === 1);
  // 조사: 첫 카드는 단서, 자동 제외 꺼짐 → 상태는 그대로
  g.phase = 'act'; g.me.tile = 2; const f = g.investigate(r);
  ok('첫 조사 = 단서 카드, 자동 제외 OFF 면 상태 그대로', !!f && f.kind === 'clue' && g.status.every(s => s === 'unknown') && g.done[regionOf(2)]);
  g.phase = 'move'; g.roll = 4; g.me.tile = 0; ok('조사한 지점에서는 멈추지 않음', !g.options().some(o => o.tile === 2));
  const wrong = g.c.suspects.findIndex((_, i) => i !== g.c.culprit), before = g.turn; g.phase = 'roll';
  ok('틀린 지목: 계속 진행, 1턴 감소, 그 공룡은 범인 아님', g.accuse(wrong) === false && g.phase !== 'over' && g.turn === before + 1 && g.status[wrong] === 'not');
  const h = g.useHint(r); ok('탐정 수첩: 범인이 아닌 공룡', h !== undefined && h !== g.c.culprit && g.useHint(r) === undefined);
  ok('맞는 지목: 승리', g.accuse(g.c.culprit) && g.result === 'win' && g.stars >= 1);
  const s = JSON.parse(JSON.stringify(g)), g2 = Game.from(s); ok('저장 → 불러오기', g2.c.culprit === g.c.culprit && g2.found.length === g.found.length && g2.openSpot(wrap(10)) === !g.done[2]);
}
{
  const r = seeded(8), g = Game.create({ diff: 'easy', detectives: ['pachy'], auto: true, items: { reroll: false, hint: false } }, r);
  g.phase = 'act'; g.me.tile = 2; const f = g.investigate(r) as { auto: number[] };
  ok('자동 제외: 단서와 맞지 않는 공룡만 제외', f.auto.length > 0 && f.auto.every(i => !candidates(g.c, g.clueList).includes(i)) && g.status[g.c.culprit] !== 'not');
  for (let i = 0; i < 50 && g.phase !== 'over'; i++) g.endTurn();
  ok('턴을 다 쓰면 범인 도망 (패배)', g.result === 'escape' && g.left === 0 && !g.accuse(g.c.culprit));
}
{
  const r = seeded(11), g = Game.create({ diff: 'normal', detectives: ['pachy'], auto: true, items: { reroll: false, hint: false } }, r);
  const evs: string[] = []; g.deck.forEach(c => 'ev' in c && evs.push(c.ev));
  ok('카드 = 단서 4장 + 이벤트 2장, 첫 장은 단서', g.deck.length === 6 && 'clue' in g.deck[0] && evs.length === 2);
  g.deck = [{ ev: 'time' }, { ev: 'again' }, { ev: 'alibi' }, ...g.deck];
  const max = g.turnsMax; g.phase = 'act'; g.me.tile = 2; g.investigate(r); ok('이벤트 ⏳: 턴 +2', g.turnsMax === max + 2 && g.turn === 1);
  g.phase = 'act'; g.me.tile = 6; g.investigate(r); g.phase = 'roll'; g.rollDice(r); g.move(g.options()[0].tile);
  ok('이벤트 🍀: 다음 이동은 턴이 줄지 않음', g.turn <= 2);
  g.phase = 'act'; g.me.tile = 10; const e = g.investigate(r) as { uid: number }; ok('이벤트 📸: 범인이 아닌 공룡 1마리', e.uid !== undefined && e.uid !== g.c.culprit && g.status[e.uid] === 'not');
}
{ const seen = new Set<string>(); for (let i = 0; i < 30; i++) { const g = Game.create({ diff: 'normal', detectives: ['pachy'], auto: true, items: { reroll: false, hint: false } }); seen.add(g.c.type + g.c.culprit + g.c.clues.map(c => c.trait).join()); }
  ok(`다시 시작하면 새 사건 (30판 중 ${seen.size}가지)`, seen.size >= 28); }
console.log(fail ? `\n실패 ${fail}개` : '\n모두 통과'); if (fail) process.exit(1);
