import { REGIONS, START, isSpot, regionOf, spotTile, targets, wrap } from '../data/board';
import { DIFF, type Diff, type EventId } from '../data/config';
import { candidates, fits, makeCase, ri, shuffle, type CaseData, type Rng } from './CaseGen';

/** 한 판의 규칙 상태. 화면(BoardScene)은 이 값을 읽어 그리기만 한다. */
export type Status = 'unknown' | 'suspect' | 'not' | 'final';
export type Phase = 'roll' | 'move' | 'act' | 'over';
export type Card = { clue: number } | { ev: EventId };
export interface Player { dino: string; tile: number }
export interface Found { kind: 'clue'; clue: number; region: number; auto: number[] }
export interface Ev { kind: 'event'; ev: EventId; region: number; uid?: number }
export interface GameOpts { diff: Diff; detectives: string[]; auto: boolean; items: { reroll: boolean; hint: boolean }; avoid?: string[]; type?: string; theme?: string }

export class Game {
  c!: CaseData; diff!: Diff; turnsMax = 0; turn = 0; players: Player[] = []; cur = 0; phase: Phase = 'roll'; roll = 0;
  done: boolean[] = []; deck: Card[] = []; found: number[] = []; status: Status[] = []; auto = false; wrong = 0;
  result: 'win' | 'escape' | null = null; free = false; items = { reroll: false, hint: false }; theme = 'day'; history: (Found | Ev)[] = [];

  static create(o: GameOpts, r: Rng = Math.random) {
    const g = new Game(), cfg = DIFF[o.diff];
    g.c = makeCase(o.diff, r, o.avoid, o.type); g.diff = o.diff; g.turnsMax = cfg.turns; g.auto = o.auto; g.items = { ...o.items }; g.theme = o.theme ?? 'day';
    g.players = o.detectives.map(dino => ({ dino, tile: START }));
    g.done = Array(8).fill(false); g.status = g.c.suspects.map(() => 'unknown');
    // 단서 카드 K장 + 이벤트 카드 (첫 장은 항상 단서)
    const evs = shuffle<EventId>(['time', 'alibi', 'again'], r).slice(0, Math.min(2, 8 - cfg.clues));
    const rest = shuffle<Card>([...g.c.clues.slice(1).map((_, i) => ({ clue: i + 1 })), ...evs.map(ev => ({ ev }))], r);
    g.deck = [{ clue: 0 }, ...rest];
    return g;
  }
  get me() { return this.players[this.cur]; }
  get left() { return Math.max(0, this.turnsMax - this.turn); }
  get clueList() { return this.found.map(i => this.c.clues[i]); }
  /** 지금까지 모은 단서와 맞는 용의자 */
  get cands() { return candidates(this.c, this.clueList); }
  openSpot = (tile: number) => isSpot(tile) && !this.done[regionOf(tile)];

  rollDice(r: Rng = Math.random) { if (this.phase !== 'roll') return 0; this.roll = ri(r, 1, 6); this.phase = 'move'; return this.roll; }
  /** 황금 주사위: 한 번 다시 굴리기 */
  reroll(r: Rng = Math.random) { if (this.phase !== 'move' || !this.items.reroll) return 0; this.items.reroll = false; this.roll = ri(r, 1, 6); return this.roll; }
  options() { return this.phase === 'move' ? targets(this.me.tile, this.roll, this.openSpot) : []; }
  /** 이동: 지나가는 칸 목록을 돌려준다 */
  move(tile: number): number[] {
    const o = this.options().find(x => x.tile === tile); if (!o) return [];
    const path: number[] = []; for (let k = 1; k <= o.steps; k++) path.push(wrap(this.me.tile + o.dir * k));
    this.me.tile = tile;
    if (this.openSpot(tile)) this.phase = 'act'; else this.endTurn();
    return path;
  }
  /** 조사 지점에서 단서 카드를 한 장 뽑는다 */
  investigate(r: Rng = Math.random): Found | Ev | null {
    if (this.phase !== 'act') return null;
    const region = regionOf(this.me.tile); this.done[region] = true;
    const card = this.deck.shift(); let out: Found | Ev | null = null;
    if (card && 'clue' in card) {
      this.found.push(card.clue);
      const auto = this.auto ? this.applyAuto() : [];
      out = { kind: 'clue', clue: card.clue, region, auto };
    } else if (card) {
      out = { kind: 'event', ev: card.ev, region };
      if (card.ev === 'time') this.turnsMax += 2;
      if (card.ev === 'again') this.free = true;
      if (card.ev === 'alibi') out.uid = this.alibi(r);
    }
    if (out) this.history.push(out);
    this.endTurn();
    return out;
  }
  /** 단서와 맞지 않는 용의자를 '범인 아님'으로 (자동 제외) */
  applyAuto() {
    const ok = new Set(candidates(this.c, this.clueList)), out: number[] = [];
    this.status.forEach((s, i) => { if (!ok.has(i) && s !== 'not') { this.status[i] = 'not'; out.push(i); } });
    return out;
  }
  /** 범인이 아닌 공룡 하나를 알려준다 (알리바이 이벤트, 탐정 수첩) */
  alibi(r: Rng = Math.random) {
    const ok = new Set(candidates(this.c, this.clueList));
    let pool = this.c.suspects.map((_, i) => i).filter(i => i !== this.c.culprit && this.status[i] !== 'not');
    const strong = pool.filter(i => ok.has(i)); if (strong.length) pool = strong; // 아직 단서로 못 지운 공룡을 우선
    if (!pool.length) return undefined;
    const i = pool[Math.floor(r() * pool.length)]; this.status[i] = 'not'; return i;
  }
  useHint(r: Rng = Math.random) { if (!this.items.hint || this.phase === 'over') return undefined; this.items.hint = false; return this.alibi(r); }
  skip() { if (this.phase === 'act') this.endTurn(); }
  endTurn() {
    if (this.phase === 'over') return;
    if (this.free) this.free = false; else this.turn++;
    if (this.turn >= this.turnsMax) { this.phase = 'over'; this.result = 'escape'; return; }
    this.cur = (this.cur + 1) % this.players.length; this.phase = 'roll'; this.roll = 0;
  }
  /** 범인 지목. 틀리면 그 공룡은 범인 아님 + 1턴 */
  accuse(i: number): boolean {
    if (this.phase === 'over') return false;
    if (i === this.c.culprit) { this.status[i] = 'final'; this.phase = 'over'; this.result = 'win'; return true; }
    this.wrong++; this.status[i] = 'not'; this.turn++;
    if (this.turn >= this.turnsMax) { this.phase = 'over'; this.result = 'escape'; }
    return false;
  }
  setStatus(i: number, s: Status) { if (this.phase !== 'over') this.status[i] = s; }
  get stars() { return this.result !== 'win' ? 0 : this.wrong === 0 && this.left >= Math.ceil(this.turnsMax * 0.3) ? 3 : this.wrong <= 1 ? 2 : 1; }
  /** 용의자 i 가 찾은 단서마다 맞는지 */
  compare(i: number) { return this.found.map(k => fits(this.c.suspects[i], this.c.clues[k])); }
  regionName(r: number) { return REGIONS[r].name; }
  spotOf(r: number) { return spotTile(r); }

  toJSON() { const { openSpot, ...rest } = this; return rest; }
  static from(o: Record<string, unknown>) { const g = new Game(); Object.assign(g, o); g.openSpot = (t: number) => isSpot(t) && !g.done[regionOf(t)]; return g; }
}
