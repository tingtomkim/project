// 앱 진입점: 화면 전환과 엔진 연동 (interface 8절)
import {
  AGES, TILE_TYPES, getTileType, getAgeConfig, getStages, getStage,
  createGame, restoreGame,
  isStageUnlocked, getUnlockedDinoIds, recordClear, setSettings,
  createStorage
} from './engine/index.js';
import { h } from './ui/dom.js';
import { GameView, toast } from './ui/game-screen.js';
import {
  titleScreen, ageScreen, stageScreen, clearScreen, failScreen, dexScreen, pauseOverlay, confetti
} from './ui/screens.js';

const storage = createStorage(globalThis.localStorage);
let progress = storage.loadProgress();

const appEl = document.getElementById('app');
const bgEl = document.getElementById('bg');
const typeName = id => (getTileType(id) || {}).nameKo || id;

// 진행 중인 게임
let cur = null; // { game, view, stage, cfg, unsub, timer, overlay, ended }

function show(screen, { bg = 'forest', age = null } = {}) {
  appEl.textContent = '';
  appEl.append(screen);
  bgEl.className = bg;
  document.body.classList.toggle('kid-mode', age === 'kid');
  const first = screen.querySelector('button:not([disabled])');
  if (first && !screen.classList.contains('game')) first.focus({ preventScroll: true });
}

function saveProgress() { storage.saveProgress(progress); }

// ── 메뉴 화면 ──
function goTitle() {
  detachGame();
  show(titleScreen({
    hasSaved: storage.hasSavedGame(),
    onStart: goAge,
    onContinue: continueGame,
    onDex: goDex
  }));
}

function goAge() {
  detachGame();
  show(ageScreen({
    ages: AGES,
    getAgeConfig,
    lastAge: progress.settings.lastAge,
    adultTimeLimitSec: progress.settings.adultTimeLimitSec,
    onTimeLimit: sec => { progress = setSettings(progress, { adultTimeLimitSec: sec }); saveProgress(); },
    onPick: age => { progress = setSettings(progress, { lastAge: age }); saveProgress(); goStages(age); },
    onBack: goTitle
  }));
}

function goStages(age) {
  detachGame();
  const cfg = getAgeConfig(age);
  show(stageScreen({
    age,
    ageLabel: cfg.labelKo,
    stages: getStages(age),
    isUnlocked: id => isStageUnlocked(progress, id),
    records: progress.stages,
    showScore: cfg.showScore,
    onPick: startGame,
    onBack: goAge
  }), { age });
}

function goDex() {
  detachGame();
  show(dexScreen({
    dinos: TILE_TYPES.filter(t => t.kind === 'dino'),
    dex: progress.dex,
    unlockText: d => {
      if (!d.unlockStageId) return '처음부터 함께해요';
      const st = getStage(d.unlockStageId);
      return st ? `${getAgeConfig(st.age).labelKo} ${st.number}단계 클리어` : '';
    },
    onBack: goTitle
  }));
}

// ── 게임 ──
function startGame(stageId) {
  const stage = getStage(stageId);
  if (!stage || !isStageUnlocked(progress, stageId)) return;
  const game = createGame({
    stageId,
    unlockedDinoIds: getUnlockedDinoIds(progress),
    timeLimitSec: stage.age === 'adult' ? progress.settings.adultTimeLimitSec : 0
  });
  storage.saveGame(game.toSnapshot());
  attachGame(game);
}

function continueGame() {
  const snap = storage.loadGame();
  const game = snap ? restoreGame(snap) : null;
  if (!game) {
    storage.clearGame();
    toast('이어할 게임이 없어요');
    goTitle();
    return;
  }
  attachGame(game);
}

function attachGame(game) {
  detachGame();
  const state = game.getState();
  const stage = getStage(state.stageId);
  const cfg = getAgeConfig(state.age);
  const view = new GameView({
    age: state.age, stage, ageConfig: cfg, getTypeName: typeName,
    onSelect: id => game.select(id),
    onHint: () => game.hint(),
    onShuffle: () => game.shuffle(),
    onUndo: () => game.undo(),
    onPause: () => game.pause()
  });
  cur = { game, view, stage, cfg, unsub: null, timer: null, overlay: null, ended: false };
  show(view.el, { bg: stage.background, age: state.age });
  view.build(state);
  requestAnimationFrame(() => view.fit());
  cur.unsub = game.subscribe(onGameEvent);
  cur.timer = setInterval(onTick, 250);
  document.addEventListener('keydown', onKey);
  if (state.status === 'paused') openPause();
}

function detachGame() {
  if (!cur) return;
  cur.unsub && cur.unsub();
  clearInterval(cur.timer);
  closePause();
  cur.view.destroy();
  document.removeEventListener('keydown', onKey);
  cur = null;
}

function onTick() {
  if (!cur || cur.ended) return;
  const ev = cur.game.tick(); // 시간 초과면 lost 이벤트가 구독으로도 온다
  if (!ev) cur.view.renderHud(cur.game.getState());
}

function onGameEvent(ev, state) {
  if (!cur) return;
  const { view, game } = cur;
  switch (ev.type) {
    case 'restarted':
      closePause();
      view.build(state);
      break;
    case 'blocked':
      view.render(state);
      view.board.pulse(ev.tileId, 'nudge', 170);
      break;
    case 'mismatch':
      view.render(state);
      for (const id of ev.tileIds) view.board.pulse(id, 'bad', 320);
      break;
    case 'matched':
      view.render(state);
      if (ev.combo >= 2) view.floatText(`콤보 x${ev.combo}!`);
      break;
    case 'shuffled':
      view.render(state);
      view.board.flipAll();
      if (ev.auto) view.bubble('섞을게요!', 'triceratops');
      break;
    case 'stuck':
      view.render(state);
      if (!cur.cfg.autoShuffle) view.stuck();
      break;
    case 'fail':
      view.render(state);
      view.failed(ev);
      break;
    case 'paused':
      view.render(state);
      openPause();
      break;
    case 'resumed':
      view.render(state);
      closePause();
      break;
    case 'won':
      view.render(state);
      onWon(ev.result);
      return;
    case 'lost':
      view.render(state);
      onLost(ev.reason);
      return;
    default: // selected, deselected, hint, undone, ignored
      view.render(state);
  }
  if (state.status === 'playing' || state.status === 'paused') storage.saveGame(game.toSnapshot());
}

function onWon(result) {
  const { stage } = cur;
  cur.ended = true;
  clearInterval(cur.timer);
  storage.clearGame();
  const rec = recordClear(progress, result);
  progress = rec.progress;
  saveProgress();
  const unlocked = rec.newlyUnlockedDinoIds.map(getTileType).filter(Boolean);
  const hero = unlocked[0] || pickHero(result);
  setTimeout(() => {
    detachGame();
    show(clearScreen({
      age: stage.age, result, stage, record: rec, unlocked, hero,
      onNext: rec.nextStageId && isStageUnlocked(progress, rec.nextStageId) ? () => startGame(rec.nextStageId) : null,
      onRetry: () => startGame(stage.id),
      onStages: () => goStages(stage.age)
    }), { bg: stage.background, age: stage.age });
    document.body.append(confetti(['#FFD86B', '#7CC6A4', '#FFB5A7', '#A8D8F0', '#CDB4DB']));
  }, 450);
}

function pickHero(result) {
  const dinos = Object.entries(result.matchedTypes || {})
    .filter(([id]) => (getTileType(id) || {}).kind === 'dino')
    .sort((a, b) => b[1] - a[1]);
  return getTileType(dinos.length ? dinos[0][0] : 'trex');
}

function onLost(reason) {
  const { stage } = cur;
  cur.ended = true;
  clearInterval(cur.timer);
  storage.clearGame();
  setTimeout(() => {
    detachGame();
    show(failScreen({
      reason,
      onRetry: () => startGame(stage.id),
      onStages: () => goStages(stage.age)
    }), { bg: stage.background, age: stage.age });
  }, 500);
}

function openPause() {
  if (!cur || cur.overlay) return;
  const { game, stage } = cur;
  cur.overlay = pauseOverlay({
    onResume: () => game.resume(),
    onRestart: () => game.restart(),
    onExit: () => { storage.saveGame(game.toSnapshot()); goStages(stage.age); }
  });
  document.body.append(cur.overlay);
}

function closePause() {
  if (!cur || !cur.overlay) return;
  cur.overlay.remove();
  cur.overlay = null;
  cur.view.board.el.focus({ preventScroll: true });
}

// ── 키보드 (ui-spec 7절) ──
function onKey(e) {
  if (!cur || cur.ended || e.ctrlKey || e.metaKey || e.altKey) return;
  const { game, view } = cur;
  const k = e.key;
  if (cur.overlay) {
    if (k === 'Escape' || k === 'p' || k === 'P') { e.preventDefault(); game.resume(); }
    return; // 오버레이 버튼은 Tab/Enter로 조작
  }
  const dirs = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  if (dirs[k]) { e.preventDefault(); view.board.moveCursor(dirs[k]); return; }
  if (k === 'Enter' || k === ' ') {
    // 도구 버튼에 포커스가 있으면 그 버튼이 처리한다
    if (document.activeElement && document.activeElement.closest('.tools, .hud')) return;
    e.preventDefault();
    view.board.activateCursor();
    return;
  }
  const lower = k.toLowerCase();
  if (lower === 'h') game.hint();
  else if (lower === 's') game.shuffle();
  else if (lower === 'z' || lower === 'u') game.undo();
  else if (lower === 'p' || k === 'Escape') game.pause();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && cur && !cur.ended) cur.game.pause();
});

// 개발 확인용 표식
appEl.dataset.ready = '1';
goTitle();
