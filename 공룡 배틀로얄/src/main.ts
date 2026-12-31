import * as THREE from 'three';
import './ui/style.css';
import { bgm, sfx, suspendAudio, unlockAudio } from './audio/AudioManager';
import type { World } from './game/World';
import { BattleScene } from './scenes/BattleScene';
import { Showcase } from './scenes/Showcase';
import { isTouch, persist, save } from './save/SaveManager';
import { ONLINE, Screens, type App } from './ui/Screens';
import { buildThumbs } from './ui/Thumbs';
import { openTogether, type Together } from './net/together';
import { MAPS } from './maps/MapData';
import type { MapId } from './game/GameConfig';
import { bossOf } from './boss/BossData';
import { songOf } from './audio/AudioManager';
import { bossNow, bossReady, placeOf, playLevel, regionNow, trackOf } from './meta/MapProgress';
import { placeAt } from './maps/Themes';
import { skillOf } from './meta/Growth';
import { finishMatch, type MatchReward } from './meta/RewardSystem';
import { refresh } from './meta/MissionSystem';
import { skinTier } from './characters/Skins';

const $ = (id: string) => document.getElementById(id)!;
const ui = $('ui'), ov = $('ov') as HTMLCanvasElement;

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('gl') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  ui.innerHTML = '<div class="splash"><b>공룡 배틀로얄</b><span>공룡들을 깨우는 중...</span><i><u></u></i></div>'; const fill = ui.querySelector<HTMLElement>('u')!; await buildThumbs(renderer, v => fill.style.width = `${v * 100}%`); ui.innerHTML = '';
  const show = new Showcase(); let battle: BattleScene | null = null, reward: MatchReward | null = null, replay: () => void = () => app.play(), stage = true, fit = 1, zone = 0; // stage: 무대 화면을 보여 줄지, fit: 느린 휴대폰에서 자동으로 낮추는 해상도 비율, zone: 이번 경기의 지역

  const size = () => {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, save.set.quality === 'high' ? 1.75 : isTouch ? 1.4 : 1.1) * fit;
    // 메뉴 자동 맞춤: 기준 화면(세로 400×780, 가로 820×400)보다 작은 휴대폰이면 메뉴 전체를 같은 비율로 줄여 잘리지 않게 한다
    const z = Math.max(0.72, Math.min(1, h > w ? Math.min(w / 400, h / 780) : Math.min(w / 820, h / 400))); document.documentElement.style.setProperty('--z', z.toFixed(3));
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); show.resize(w, h); battle?.resize(w, h, Math.min(2, devicePixelRatio || 1)); screens.relayout();
  };
  /** 휴대폰: 경기를 시작할 때 주소창을 숨기고 화면을 꽉 채운다 */
  const full = () => { if (isTouch && save.set.full && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => { /* 막힌 브라우저는 그대로 */ }); };
  const end = () => { battle?.dispose(); battle = null; stage = true; };
  /** 경기 하나의 보상은 한 번만 */
  const record = (w: World, kidsBoss: boolean) => {
    if (reward) return reward; const p = w.player, win = w.winner === p; refresh(save);
    reward = finishMatch(save, { mode: w.boss ? 'boss' : w.map.id, dino: p.sp.id, win, rank: p.rank || 20, level: p.level, food: p.ate, kills: p.kills, time: win ? w.time : p.diedAt, skills: p.skills, items: p.itemUsed, stage: skinTier(p.level), region: zone }, kidsBoss); persist(); return reward;
  };
  const start = (map: MapId, boss: boolean, practice = false) => {
      end(); screens.close(); reward = null; stage = false; unlockAudio(); replay = () => boss ? app.play(map) : app.play(map, practice && bossReady(trackOf(save, map)));
      const c = coop, t = trackOf(save, map), kid = map === 'kids', lv = playLevel(save, map), pl = boss ? placeOf(t) : placeAt(lv, kid), def = boss ? bossOf(t.boss) : undefined, kids = map === 'kids';
      zone = regionNow(save, map); full(); const song = pl.theme || pl.cycle ? songOf(`t${pl.theme}-${pl.cycle}`, pl.def.music, pl.mood.tempo, pl.mood.key, pl.cycle) : undefined;
      battle = new BattleScene(ov, ui, { map: boss ? 'boss' : map, dino: save.dino, diff: kids ? 'easy' : save.set.diff, star: save.owned[save.dino]?.star ?? 1, level: lv, up: save.up, skill: skillOf(save, save.dino), tint: save.tint, boss: def, song }, {
        over(w) {
          const r = record(w, kids); if (w.winner === w.player) stage = true; else sfx('warn');
          if (c && coop === c) { const p = w.player; c.finish(p.level, w.winner === p ? '🏆 우승!' : `${p.rank}위`); return; }
          screens.result(w, w.over ? null : () => { /* 남은 경기를 구경 */ }, r);
        },
        pause() { if (!battle || battle.paused || (!battle.world.player.alive && document.querySelector('.result'))) return; battle.paused = true; screens.pause(); },
      });
      if (def && kids) { battle.world.player.hearts = 3; battle.world.boss!.boss.speedMul *= 0.8; }
      size();
  };
  // 친구와 함께하기: 같은 맵에서 동시에 시작, 친구 공룡이 이름표를 달고 보이고, 끝나면 레벨로 순위
  let coop: Together | null = null;
  const leaveCoop = () => { coop?.leave(); coop = null; };
  const app: App = {
    play(map: MapId = save.map, practice = false) { if (!coop && !practice && bossNow(save, map)) app.boss(map === 'kids'); else start(map, false, practice); },
    boss(kids) { end(); const t = trackOf(save, kids ? 'kids' : 'basic'), b = bossOf(t.boss); show.boss(b); sfx('roar'); bgm('final'); screens.bossIntro(b, () => start(kids ? 'kids' : save.map === 'kids' ? 'basic' : save.map, true)); },
    again() { replay(); },
    show(id, mode, x, y, tier = 0, tint = 0xffffff, far = 1) { show.far = far; show.set(id, mode, tier, tint); show.shift = { x, y }; show.apply(); },
    quality() { fit = 1; size(); },
    friends() {
      if (!ONLINE) return;
      leaveCoop(); screens.close();
      coop = openTogether({
        game: 'dino-royale', title: '공룡 배틀로얄', startText: '🦖 함께 시작!', scoreName: '레벨',
        options: { label: '맵', list: MAPS.map(m => ({ id: m.id, name: m.name })) },
        onStart: (t, info) => {
          coop = t; app.play(info.opt as MapId);
          const names = new Map<string, string>();
          t.onFriend = (f, id) => { if (f) names.set(id, `${f.face} ${f.name}`); battle?.setFriend(id, f?.st ?? null, names.get(id) ?? ''); };
          t.onBackToLobby = () => { end(); bgm('menu'); };
        },
        onExit: () => { coop = null; app.quit(); },
      });
    },
    get coop() { return !!coop; },
    resume() { screens.close(); if (battle) { battle.paused = false; battle.input.clear(); } },
    quit() { leaveCoop(); end(); bgm('menu'); screens.menu(); },
  };
  const screens = new Screens(ui, app);
  addEventListener('resize', size); size();
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => unlockAudio());
  document.addEventListener('visibilitychange', () => { suspendAudio(document.hidden); if (document.hidden && battle && !battle.world.over && battle.world.player.alive && !battle.paused) { battle.paused = true; screens.pause(); } });
  bgm('menu'); screens.menu();

  // 안드로이드 뒤로 가기: 앱을 바로 닫지 않고 이전 화면이나 일시정지로
  if (isTouch) {
    let bye = 0; const arm = () => history.pushState({ br: 1 }, ''); arm();
    addEventListener('popstate', () => {
      if (battle && !screens.shown && !coop) { if (!battle.world.player.alive || battle.world.over) app.quit(); else { battle.paused = true; screens.pause(); } arm(); return; }
      if (coop) { app.quit(); arm(); return; }
      if (screens.back()) { arm(); return; }
      if (performance.now() - bye < 2500) { history.back(); return; }
      bye = performance.now(); screens.note('한 번 더 누르면 나가요'); arm();
    });
  }

  let last = performance.now(), slow = 0, seen = 0;
  renderer.setAnimationLoop(() => {
    const now = performance.now(), raw = (now - last) / 1000, dt = Math.min(0.06, raw); last = now;
    // 60프레임 동안 평균 38프레임보다 느리면 해상도를 한 단계 낮춘다
    if (battle && !stage && !battle.paused && raw < 0.25) { slow += raw; if (++seen >= 60) { if (slow / seen > 1 / 38 && fit > 0.6) { fit = Math.max(0.6, fit * 0.85); size(); } slow = seen = 0; } }
    if (battle && !stage) battle.update(dt);
    if (coop && battle && !stage) { const p = battle.world.player; coop.pl({ x: p.x, z: p.z, y: p.yaw, l: p.level, sp: p.sp.id, m: p.moving, al: p.alive ? 1 : 0, s: p.level }); }
    $('ov').style.visibility = stage ? 'hidden' : ''; ui.classList.toggle('onstage', stage);
    if (stage) { show.update(dt); renderer.render(show.scene, show.camera); } else if (battle) renderer.render(battle.scene, battle.camera);
  });
  Object.assign(window, { __br: { get battle() { return battle; }, renderer, app, screens, save } }); // 테스트용
}
boot().catch(e => { console.error(e); ui.innerHTML = '<p class="fatal">이 기기에서는 3D 화면을 켤 수 없어요. 다른 브라우저로 열어 주세요.</p>'; });
