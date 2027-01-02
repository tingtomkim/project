import * as THREE from 'three';
import './ui/style.css';
import { speciesById } from './characters/DinosaurData';
import { GameScene } from './scenes/GameScene';
import { Showcase } from './scenes/Showcase';
import { persist, save , qLv } from './save/SaveManager';
import { finishHunt, mapPlan, type HuntPlan } from './meta/Meta';
import { frame as fr } from './core/frame';
import { bgm, suspendAudio, unlockAudio } from './audio/AudioManager';
import { buildThumbs } from './ui/Thumbs';
import { Post } from './core/post';
import * as S from './ui/Screens';
import { coopState, friendsScreen, gameChat, leaveCoop, lobbyScreen } from './ui/CoopScreens';

const canvas = document.getElementById('gl') as HTMLCanvasElement;
let renderer: THREE.WebGLRenderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { document.getElementById('ui')!.innerHTML = '<p class="fatal">이 브라우저에서는 3D 화면을 켤 수 없어요. 다른 브라우저로 열어 주세요.</p>'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
// 색을 살리는 톤매핑 (밝은 하늘·용암도 하얗게 날아가지 않게)
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
buildThumbs(renderer);
/** 화면 후처리 (빛 번짐·색감·구석 그림자): 그래픽 '높음' 이상 */
const post = new Post(renderer);

const show = new Showcase();
let game: GameScene | null = null, mode = 'menu';

/** 모바일 화면 하나로만 그린다: 넓은 화면에서는 가운데에 세로 화면을 둔다 */
function resize() {
  const { w, h } = fr(), root = document.documentElement.style;
  root.setProperty('--fw', w + 'px'); root.setProperty('--fl', Math.round((innerWidth - w) / 2) + 'px');
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.3, 1.7, 2][qLv()])); renderer.shadowMap.enabled = qLv() > 0; renderer.setSize(w, h); post.setSize(w, h); post.setLevel(qLv());
  show.shift = mode === 'result' || mode === 'maps' ? { x: 0, y: 0 } : mode === 'menu' ? { x: 0, y: -0.04 } : { x: 0, y: 0.31 };
  show.dist = mode === 'select' ? 1.5 : 1.15;
  root.setProperty('--z', String(Math.max(0.5, Math.min(1.6, w / 400))));
  show.resize(w, h); game?.resize(w, h);
}
addEventListener('resize', resize);

function endGame() { game?.dispose(); game = null; renderer.renderLists.dispose(); }
function setMode(m: string) { mode = m; show.victory = m === 'result'; document.body.dataset.mode = m; resize(); }

const app: S.AppApi = {
  go(s) {
    endGame(); bgm('menu'); setMode(s === 'dexDino' || s === 'friends' ? 'select' : s === 'dexGear' || s === 'pets' ? 'dexWeapon' : s);
    if (s !== 'friends' && coopState.c) leaveCoop();
    const f: Record<S.Go, () => void> = {
      friends: () => friendsScreen(app), menu: () => S.menuScreen(app), select: () => S.dinoScreen(app, false), dexDino: () => S.dinoScreen(app, true), maps: () => S.mapScreen(app),
      dexWeapon: () => S.weaponDex(app, false), dexGear: () => S.weaponDex(app, true), settings: () => S.settingsScreen(app), missions: () => S.missionScreen(app), attend: () => S.attendScreen(app), shop: () => S.shopScreen(app), pets: () => S.petScreen(app), stats: () => S.statScreen(app), skills: () => S.skillScreen(app),
    };
    f[s]();
  },
  play(plan: HuntPlan, seed = 0) {
    endGame(); S.clearScreen(); setMode('game');
    const c = seed ? coopState.c : null;
    if (!save.owned[save.dino]) save.dino = Object.keys(save.owned)[0];
    const g: GameScene = new GameScene(save.dino, plan, canvas, r => {
      const rw = finishHunt(save, { dino: save.dino, kills: r.kills, combo: r.combo, specials: r.specials, time: r.time, mats: Object.values(r.mats).reduce((a, b) => a + (b ?? 0), 0), drops: r.weapons.length + r.gear.length, plan: r.plan });
      persist(true);
      endGame(); show.set(save.dino, true); bgm('menu'); setMode('result');
      if (c?.alive) { c.endRound(); coopState.where = 'result'; S.resultScreen(app, r, rw, true); } else S.resultScreen(app, r, rw);
    }, w => openMenu(w), c ? { c, seed } : undefined);
    game = g; g.input.onKey = c => {
      if (c === 'Enter' && g.net) openMenu('chat');
      else if (c === 'Escape' || c === 'KeyP') { if (g.paused) app.resume(); else openMenu('pause'); }
    };
    resize();
  },
  preview: id => show.set(id, true), demo: (a?: string[]) => show.demo(a as Parameters<typeof show.demo>[0]), quality: resize,
  resume() { if (!game) return; S.clearScreen(); game.paused = false; game.menuOpen = false; game.input.clear(); },
  quit: () => app.go('menu'),
  coopPlay: (map, seed) => app.play(mapPlan(save, map), seed),
  coopLost(text) { if (game?.net) { game.net.solo(); game.hud.toast(`<b>${text}</b><br>혼자서 계속 사냥해요`); } },
  lobby() { endGame(); bgm('menu'); setMode('select'); if (coopState.c?.alive) lobbyScreen(app); else friendsScreen(app); },
  bagChanged() { if (!game) { show.set(save.dino, true); return; } game.player.refreshWeapon(); game.player.refreshStats(); game.hud.refresh(); },
};
let closeChat: (() => void) | null = null;
function openMenu(w: 'pause' | 'bag' | 'chat') {
  if (!game || game.state !== 'play') return;
  if (w === 'chat') { if (closeChat) return closeChat(); const g = game, c = coopState.c; if (!c) return; g.menuOpen = true; closeChat = gameChat(c, () => { closeChat = null; g.menuOpen = false; g.hud.refresh(); }); return; }
  closeChat?.();
  // 같이하기 중에는 게임을 멈추지 않는다 (친구들은 계속 싸우는 중)
  if (game.net) game.menuOpen = true; else game.paused = true;
  game.input.clear();
  S.pauseScreen(app); // 게임 중에는 가방을 열 수 없다 (장비는 사냥 전에만)
}

for (const t of ['pointerdown', 'keydown']) addEventListener(t, unlockAudio, true);
document.addEventListener('visibilitychange', () => { suspendAudio(document.hidden); if (document.hidden && game && !game.paused && !game.net) openMenu('pause'); });
document.addEventListener('gesturestart', e => e.preventDefault());

let last = performance.now();
function tick(dt: number) { if (game) { game.update(dt); if (game) { post.light(game.scene); post.draw(game.scene, game.camera); } } else if (mode !== 'dexWeapon' && mode !== 'settings' && mode !== 'missions' && mode !== 'attend' && mode !== 'shop' && mode !== 'stats') { show.update(dt); post.light(show.scene); post.draw(show.scene, show.camera); } }
renderer.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(0.1, (n - last) / 1000); last = n; tick(dt); });
app.go('menu');

// 자동 테스트용 (#test 로 열었을 때만)
if (location.hash === '#test') Object.assign(window, { __dh: { app, save, show, renderer, post, get game() { return game; }, step(n: number, dt = 1 / 60) { for (let i = 0; i < n; i++) if (game) game.update(dt); } } });
