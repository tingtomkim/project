import * as THREE from 'three';
import './ui/style.css';
import { bgm, sfx, suspendAudio, unlockAudio } from './audio/AudioManager';
import type { World } from './game/World';
import { BattleScene } from './scenes/BattleScene';
import { Showcase } from './scenes/Showcase';
import { persist, save } from './save/SaveManager';
import { Screens, type App } from './ui/Screens';
import { buildThumbs } from './ui/Thumbs';

const $ = (id: string) => document.getElementById(id)!;
const ui = $('ui'), ov = $('ov') as HTMLCanvasElement;

function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('gl') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  buildThumbs(renderer);
  const show = new Showcase(); let battle: BattleScene | null = null, recorded = false, stage = true; // stage: 무대 화면을 보여 줄지

  const size = () => {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, save.set.quality === 'high' ? 1.75 : 1.1);
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); show.resize(w, h); battle?.resize(w, h, Math.min(2, devicePixelRatio || 1));
  };
  const end = () => { battle?.dispose(); battle = null; stage = true; };
  const record = (w: World) => {
    if (recorded) return; recorded = true; const p = w.player; save.games++; save.bestLv = Math.max(save.bestLv, p.level); if (!w.kids) save.bestRank = Math.min(save.bestRank, p.rank || 20);
    if (w.winner === p) { save.wins++; if (!save.won.includes(p.sp.id)) save.won.push(p.sp.id); } persist();
  };
  const app: App = {
    play() {
      end(); screens.close(); recorded = false; stage = false; unlockAudio();
      battle = new BattleScene(ov, ui, { map: save.map, dino: save.dino, diff: save.set.diff }, {
        over(w) { record(w); if (w.winner === w.player) stage = true; else sfx('warn'); screens.result(w, w.over ? null : () => { /* 남은 경기를 구경 */ }); },
        pause() { if (!battle || battle.paused || (!battle.world.player.alive && document.querySelector('.result'))) return; battle.paused = true; screens.pause(); },
      });
      size();
    },
    show(id, mode, x, y, tier = 0) { show.set(id, mode, tier); show.shift = { x, y }; show.apply(); },
    quality: size,
    resume() { screens.close(); if (battle) { battle.paused = false; battle.input.clear(); } },
    quit() { end(); bgm('menu'); screens.menu(); },
  };
  const screens = new Screens(ui, app);
  addEventListener('resize', size); size();
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => unlockAudio());
  document.addEventListener('visibilitychange', () => { suspendAudio(document.hidden); if (document.hidden && battle && !battle.world.over && battle.world.player.alive && !battle.paused) { battle.paused = true; screens.pause(); } });
  bgm('menu'); screens.menu();

  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.06, (now - last) / 1000); last = now;
    if (battle && !stage) battle.update(dt);
    $('ov').style.visibility = stage ? 'hidden' : ''; ui.classList.toggle('onstage', stage);
    if (stage) { show.update(dt); renderer.render(show.scene, show.camera); } else if (battle) renderer.render(battle.scene, battle.camera);
  });
  Object.assign(window, { __br: { get battle() { return battle; }, renderer, app, screens, save } }); // 테스트용
}
try { boot(); } catch (e) { console.error(e); ui.innerHTML = '<p class="fatal">이 기기에서는 3D 화면을 켤 수 없어요. 다른 브라우저로 열어 주세요.</p>'; }
