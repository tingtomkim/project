// Game: 상태, 이벤트, 스냅샷 (interface 2~5절, game-rules 2~10절)
import { createRng, normalizeSeed } from './rng.js';
import { getStage, getAgeConfig } from './config.js';
import { getLayout } from './layouts.js';
import { BASE_DINO_IDS, DINO_IDS, ITEM_IDS, getTileType } from './tiles.js';
import { buildNeighbors, computeSelectable, findMatchPairs, generateBoard, pickPairTypes, shuffleBoard } from './board.js';
import { nextCombo, matchScore, penalty, timeBonus, calcStars } from './scoring.js';

const SNAPSHOT_VERSION = 1;
const nowOr = now => (typeof now === 'number' && Number.isFinite(now) ? now : Date.now());

function normalizeDinoIds(ids) {
  const set = new Set(BASE_DINO_IDS);
  if (Array.isArray(ids)) for (const id of ids) if (DINO_IDS.includes(id)) set.add(id);
  return DINO_IDS.filter(id => set.has(id));
}

function typePool(stageId, dinoIds) {
  if (stageId === 'kid-1') return [...BASE_DINO_IDS, 'egg', 'footprint'];
  return [...dinoIds, ...ITEM_IDS];
}

function normalizeTimeLimit(age, sec) {
  const opts = getAgeConfig(age).timeLimitOptionsSec;
  return age === 'adult' && opts.includes(sec) ? sec : 0;
}

class Game {
  constructor(stage, opts) {
    this.stage = stage;
    this.cfg = getAgeConfig(stage.age);
    this.unlockedDinoIds = opts.unlockedDinoIds;
    this.timeLimitSec = opts.timeLimitSec;
    this.listeners = new Set();
  }

  // ---- 내부 ----
  _reset(seed, now) {
    this.seed = seed;
    this.rng = createRng(seed);
    const layout = getLayout(this.stage.id);
    const types = pickPairTypes(typePool(this.stage.id, this.unlockedDinoIds), this.stage.pairs, this.rng);
    const board = generateBoard(layout, types, this.rng);
    this.tiles = board.map((t, i) => ({ id: `t${i}`, ...t }));
    this._indexTiles();
    this.status = 'playing';
    this.lostReason = null;
    this.selected = null;
    this.hintPair = null;
    this.score = 0; this.combo = 0; this.maxCombo = 0;
    this.moves = 0; this.mistakes = 0;
    this.hintsLeft = this.cfg.hints;
    this.shufflesLeft = this.cfg.shuffles;
    this.undosLeft = this.cfg.undos;
    this.history = [];
    this.elapsedMs = 0;
    this.lastNow = now;
    this.lastMatchElapsed = null;
    this.result = null;
  }

  _indexTiles() {
    this.nb = buildNeighbors(this.tiles);
    this.idToIndex = new Map(this.tiles.map((t, i) => [t.id, i]));
  }

  get _timeLimitMs() { return this.timeLimitSec > 0 ? this.timeLimitSec * 1000 : null; }

  _emit(events) {
    if (this.listeners.size) {
      for (const ev of events) {
        const state = this.getState();
        for (const fn of [...this.listeners]) {
          try { fn(ev, state); } catch (e) { /* 구독자 오류는 엔진을 멈추지 않는다 */ }
        }
      }
    }
    return events[0];
  }

  _advance(now) {
    if (this.status === 'playing') {
      this.elapsedMs += Math.max(0, now - this.lastNow);
    }
    this.lastNow = now;
  }

  // 조작 전에 공통으로 확인. 진행할 수 없으면 보낼 이벤트를 반환한다.
  _guard(action, now) {
    if (this.status !== 'playing') return { type: 'ignored', action };
    this._advance(now);
    const lim = this._timeLimitMs;
    if (lim !== null && this.elapsedMs >= lim) return this._lose('timeout');
    return null;
  }

  _lose(reason) {
    this.status = 'lost';
    this.lostReason = reason;
    this.selected = null;
    this.hintPair = null;
    return { type: 'lost', reason };
  }

  _remainingCount() {
    let c = 0;
    for (const t of this.tiles) if (!t.removed) c++;
    return c;
  }

  _changeScore(delta) {
    const before = this.score;
    this.score = Math.max(0, this.score + delta);
    return this.score - before;
  }

  _canUndo() {
    return this.history.length > 0 && (this.undosLeft === null || this.undosLeft > 0);
  }

  _matchedTypes() {
    const m = {};
    for (const h of this.history) m[h.type] = (m[h.type] || 0) + 1;
    return m;
  }

  // 보드가 바뀐 뒤: 승리, 막힘(자동 셔플 / stuck / noMoves 패배)
  _afterBoardChange(events) {
    if (this._remainingCount() === 0) {
      this.score += timeBonus(this.stage.age, this.stage.parTimeSec, this.elapsedMs);
      this.status = 'won';
      this.selected = null;
      this.hintPair = null;
      this.result = {
        stageId: this.stage.id, age: this.stage.age, score: this.score,
        stars: calcStars(this.stage.age, this.stage.pairs, this.mistakes, this.elapsedMs, this.stage.parTimeSec),
        timeMs: this.elapsedMs, moves: this.moves, mistakes: this.mistakes, maxCombo: this.maxCombo,
        matchedTypes: this._matchedTypes()
      };
      events.push({ type: 'won', result: structuredCloneSafe(this.result) });
      return events;
    }
    const sel = computeSelectable(this.tiles, this.nb);
    if (findMatchPairs(this.tiles, this.nb, sel).length > 0) return events;
    let selCount = 0;
    for (const v of sel) selCount += v;
    if (this.cfg.autoShuffle) {
      if (this._applyShuffle()) events.push({ type: 'shuffled', auto: true });
      else events.push({ type: 'stuck' }); // 평면 kid 보드에서는 생기지 않는다
      return events;
    }
    events.push({ type: 'stuck' });
    const canShuffle = (this.shufflesLeft === null || this.shufflesLeft > 0) && selCount >= 2;
    if (!canShuffle && !this._canUndo()) events.push(this._lose('noMoves'));
    return events;
  }

  _applyShuffle() {
    const res = shuffleBoard(this.tiles, this.nb, this.rng);
    if (!res) return false;
    res.types.forEach((type, i) => { this.tiles[i].type = type; });
    this.combo = 0;
    this.selected = null;
    this.hintPair = null;
    return true;
  }

  // ---- 공개 메서드 ----
  getState() {
    const sel = computeSelectable(this.tiles, this.nb);
    const pairs = findMatchPairs(this.tiles, this.nb, sel).length;
    const remaining = this._remainingCount();
    const lim = this._timeLimitMs;
    return {
      stageId: this.stage.id, age: this.stage.age, background: this.stage.background,
      status: this.status, lostReason: this.lostReason,
      cols: this.stage.cols, rows: this.stage.rows, layers: this.stage.layers,
      tiles: this.tiles.map((t, i) => ({
        id: t.id, type: t.type, x: t.x, y: t.y, z: t.z, removed: t.removed, selectable: sel[i] === 1
      })),
      selectedId: this.selected === null ? null : this.tiles[this.selected].id,
      hintPair: this.hintPair ? this.hintPair.map(i => this.tiles[i].id) : null,
      score: this.score, combo: this.combo, maxCombo: this.maxCombo,
      moves: this.moves, mistakes: this.mistakes,
      hintsLeft: this.hintsLeft, shufflesLeft: this.shufflesLeft, undosLeft: this.undosLeft,
      canUndo: this.status === 'playing' || this.status === 'paused' ? this._canUndo() : false,
      elapsedMs: this.elapsedMs,
      timeLimitMs: lim,
      remainingMs: lim === null ? null : Math.max(0, lim - this.elapsedMs),
      remainingPairs: remaining / 2,
      availableMatches: pairs,
      stuck: remaining > 0 && pairs === 0,
      result: this.result ? structuredCloneSafe(this.result) : null
    };
  }

  select(tileId, now) {
    now = nowOr(now);
    const g = this._guard('select', now);
    if (g) return this._emit([g]);
    const idx = this.idToIndex.get(tileId);
    if (idx === undefined || this.tiles[idx].removed) return this._emit([{ type: 'ignored', action: 'select' }]);
    const sel = computeSelectable(this.tiles, this.nb);
    if (!sel[idx]) return this._emit([{ type: 'blocked', tileId }]);

    if (this.selected === null) {
      this.selected = idx;
      this.hintPair = null;
      return this._emit([{ type: 'selected', tileId }]);
    }
    if (this.selected === idx) {
      this.selected = null;
      this.hintPair = null;
      return this._emit([{ type: 'deselected', tileId }]);
    }
    const other = this.selected;
    const a = this.tiles[other], b = this.tiles[idx];
    this.selected = null;
    this.hintPair = null;
    this.moves++;
    if (a.type !== b.type) {
      this.mistakes++;
      this.combo = 0;
      const d = this._changeScore(-penalty(this.stage.age, 'mistake'));
      return this._emit([{ type: 'mismatch', tileIds: [a.id, b.id], scoreDelta: d }]);
    }
    const prevCombo = this.combo;
    const prevLastMatch = this.lastMatchElapsed;
    this.combo = nextCombo(this.stage.age, this.combo, this.lastMatchElapsed, this.elapsedMs);
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.lastMatchElapsed = this.elapsedMs;
    const delta = this._changeScore(matchScore(this.stage.age, this.combo));
    a.removed = true; b.removed = true;
    this.history.push({ a: other, b: idx, type: a.type, scoreDelta: delta, prevCombo, prevLastMatch });
    const events = [{ type: 'matched', tileIds: [a.id, b.id], scoreDelta: delta, combo: this.combo }];
    return this._emit(this._afterBoardChange(events));
  }

  hint(now) {
    now = nowOr(now);
    const g = this._guard('hint', now);
    if (g) return this._emit([g]);
    if (this.hintsLeft === 0) return this._emit([{ type: 'fail', action: 'hint', reason: 'noneLeft' }]);
    const pairs = findMatchPairs(this.tiles, this.nb);
    if (pairs.length === 0) return this._emit([{ type: 'fail', action: 'hint', reason: 'noMoves' }]);
    if (this.hintsLeft !== null) this.hintsLeft--;
    this._changeScore(-penalty(this.stage.age, 'hint'));
    this.hintPair = [...pairs[0]];
    return this._emit([{ type: 'hint', tileIds: this.hintPair.map(i => this.tiles[i].id) }]);
  }

  shuffle(now) {
    now = nowOr(now);
    const g = this._guard('shuffle', now);
    if (g) return this._emit([g]);
    if (this.shufflesLeft === 0) return this._emit([{ type: 'fail', action: 'shuffle', reason: 'noneLeft' }]);
    if (!this._applyShuffle()) return this._emit([{ type: 'fail', action: 'shuffle', reason: 'noMoves' }]);
    if (this.shufflesLeft !== null) this.shufflesLeft--;
    this._changeScore(-penalty(this.stage.age, 'shuffle'));
    return this._emit(this._afterBoardChange([{ type: 'shuffled', auto: false }]));
  }

  undo(now) {
    now = nowOr(now);
    const g = this._guard('undo', now);
    if (g) return this._emit([g]);
    if (this.undosLeft === 0) return this._emit([{ type: 'fail', action: 'undo', reason: 'noneLeft' }]);
    if (this.history.length === 0) return this._emit([{ type: 'fail', action: 'undo', reason: 'noHistory' }]);
    const h = this.history.pop();
    const a = this.tiles[h.a], b = this.tiles[h.b];
    a.removed = false; b.removed = false;
    a.type = h.type; b.type = h.type;
    if (this.undosLeft !== null) this.undosLeft--;
    this.combo = 0;
    this.lastMatchElapsed = h.prevLastMatch;
    this.selected = null;
    this.hintPair = null;
    const d = this._changeScore(-h.scoreDelta - penalty(this.stage.age, 'undo'));
    return this._emit(this._afterBoardChange([{ type: 'undone', tileIds: [a.id, b.id], scoreDelta: d }]));
  }

  pause(now) {
    now = nowOr(now);
    if (this.status !== 'playing') return this._emit([{ type: 'ignored', action: 'pause' }]);
    this._advance(now);
    this.status = 'paused';
    return this._emit([{ type: 'paused' }]);
  }

  resume(now) {
    now = nowOr(now);
    if (this.status !== 'paused') return this._emit([{ type: 'ignored', action: 'resume' }]);
    this.lastNow = now;
    this.status = 'playing';
    return this._emit([{ type: 'resumed' }]);
  }

  tick(now) {
    now = nowOr(now);
    if (this.status !== 'playing') return null;
    const g = this._guard('tick', now);
    return g ? this._emit([g]) : null;
  }

  restart(now) {
    now = nowOr(now);
    this._reset(this.rng.uint32(), now);
    return this._emit([{ type: 'restarted' }]);
  }

  toSnapshot() {
    const ids = i => this.tiles[i].id;
    return {
      version: SNAPSHOT_VERSION,
      stageId: this.stage.id,
      unlockedDinoIds: [...this.unlockedDinoIds],
      timeLimitSec: this.timeLimitSec,
      seed: this.seed,
      rngState: this.rng.getState(),
      status: this.status,
      tiles: this.tiles.map(t => ({ id: t.id, type: t.type, x: t.x, y: t.y, z: t.z, removed: t.removed })),
      selectedId: this.selected === null ? null : ids(this.selected),
      hintPair: this.hintPair ? this.hintPair.map(ids) : null,
      score: this.score, combo: this.combo, maxCombo: this.maxCombo,
      moves: this.moves, mistakes: this.mistakes,
      hintsLeft: this.hintsLeft, shufflesLeft: this.shufflesLeft, undosLeft: this.undosLeft,
      history: this.history.map(h => ({
        tileIds: [ids(h.a), ids(h.b)], type: h.type, scoreDelta: h.scoreDelta,
        prevCombo: h.prevCombo, prevLastMatch: h.prevLastMatch
      })),
      elapsedMs: this.elapsedMs,
      lastMatchElapsed: this.lastMatchElapsed
    };
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }
}

function structuredCloneSafe(o) {
  return JSON.parse(JSON.stringify(o));
}

export function createGame(options = {}) {
  const stage = getStage(options.stageId);
  if (!stage) throw new TypeError(`unknown stageId: ${options.stageId}`);
  const game = new Game(stage, {
    unlockedDinoIds: normalizeDinoIds(options.unlockedDinoIds),
    timeLimitSec: normalizeTimeLimit(stage.age, options.timeLimitSec)
  });
  game._reset(normalizeSeed(options.seed), nowOr(options.now));
  return game;
}

// ---- 복원 ----
const isInt = v => Number.isInteger(v) && v >= 0;
const isNonNeg = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isCount = (v, max) => v === null ? max === null : (isInt(v) && max !== null && v <= max);

export function restoreGame(snapshot, opts = {}) {
  try {
    const s = snapshot;
    if (!s || typeof s !== 'object' || s.version !== SNAPSHOT_VERSION) return null;
    const stage = getStage(s.stageId);
    if (!stage) return null;
    if (s.status !== 'playing' && s.status !== 'paused') return null;
    const cfg = getAgeConfig(stage.age);
    const layout = getLayout(stage.id);
    if (!Array.isArray(s.tiles) || s.tiles.length !== layout.length) return null;
    const tiles = [];
    for (let i = 0; i < layout.length; i++) {
      const t = s.tiles[i], p = layout[i];
      if (!t || t.id !== `t${i}` || t.x !== p.x || t.y !== p.y || t.z !== p.z) return null;
      if (typeof t.removed !== 'boolean' || !getTileType(t.type)) return null;
      tiles.push({ id: t.id, x: p.x, y: p.y, z: p.z, type: t.type, removed: t.removed });
    }
    const removedCount = tiles.filter(t => t.removed).length;
    if (removedCount === tiles.length || removedCount % 2 !== 0) return null;
    for (const k of ['score', 'combo', 'maxCombo', 'moves', 'mistakes', 'rngState']) {
      if (!isInt(s[k])) return null;
    }
    if (!isNonNeg(s.elapsedMs)) return null;
    if (!isCount(s.hintsLeft, cfg.hints) || !isCount(s.shufflesLeft, cfg.shuffles) || !isCount(s.undosLeft, cfg.undos)) return null;
    if (!(s.lastMatchElapsed === null || isNonNeg(s.lastMatchElapsed))) return null;
    if (!Array.isArray(s.history)) return null;

    const game = new Game(stage, {
      unlockedDinoIds: normalizeDinoIds(s.unlockedDinoIds),
      timeLimitSec: normalizeTimeLimit(stage.age, s.timeLimitSec)
    });
    game.seed = normalizeSeed(s.seed);
    game.rng = createRng(0);
    game.rng.setState(s.rngState);
    game.tiles = tiles;
    game._indexTiles();
    const idx = id => {
      const i = game.idToIndex.get(id);
      if (i === undefined) throw new Error('bad id');
      return i;
    };
    game.history = s.history.map(h => {
      const [a, b] = h.tileIds.map(idx);
      if (!tiles[a].removed || !tiles[b].removed || !getTileType(h.type) || !Number.isFinite(h.scoreDelta)) throw new Error('bad history');
      return { a, b, type: h.type, scoreDelta: h.scoreDelta, prevCombo: h.prevCombo || 0, prevLastMatch: h.prevLastMatch ?? null };
    });
    game.status = 'paused';
    game.lostReason = null;
    game.selected = null;
    if (s.selectedId !== null && s.selectedId !== undefined) {
      const i = idx(s.selectedId);
      if (!tiles[i].removed) game.selected = i;
    }
    game.hintPair = Array.isArray(s.hintPair) && s.hintPair.length === 2 ? s.hintPair.map(idx) : null;
    if (game.hintPair && game.hintPair.some(i => tiles[i].removed)) game.hintPair = null;
    game.score = s.score; game.combo = s.combo; game.maxCombo = s.maxCombo;
    game.moves = s.moves; game.mistakes = s.mistakes;
    game.hintsLeft = s.hintsLeft; game.shufflesLeft = s.shufflesLeft; game.undosLeft = s.undosLeft;
    game.elapsedMs = s.elapsedMs;
    game.lastMatchElapsed = s.lastMatchElapsed;
    game.lastNow = nowOr(opts && opts.now);
    game.result = null;
    return game;
  } catch (e) {
    return null;
  }
}
