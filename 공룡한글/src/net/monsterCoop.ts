/** 친구와 함께하기: 같은 맵에 함께 들어가 서로의 괴수(이름표)를 보며 3분 동안 점수를 겨룬다 */
import * as T from 'three';
import type { Game } from '../game/core/Game';
import { MonsterModel } from '../game/character/MonsterModel';
import { charById } from '../data/characters';
import { MAPS } from '../data/maps';
import { saves } from '../game/save/SaveManager';
import { openTogether, type Together } from './together';
import { nameTag } from './nametag';

interface Pal { m: MonsterModel; tag: T.Sprite; key: string; x: number; y: number; z: number; h: number; hd: number; to: any }

export interface CoopSetup { game: string; title: string; startText: string; scoreName: string; score(g: Game): number; info(g: Game): string }

let coop: Together | null = null;
export const inCoop = () => !!coop;

export function openFriends(game: Game, o: CoopSetup) {
  leaveFriends(game);
  const pals = new Map<string, Pal>();
  let base = 0;
  const drop = (id: string) => { const p = pals.get(id); if (p) { p.m.dispose(); p.tag.removeFromParent(); pals.delete(id); } };
  const clear = () => { for (const id of [...pals.keys()]) drop(id); };
  coop = openTogether({
    game: o.game, title: o.title, startText: o.startText, scoreName: o.scoreName, time: 180, hudTop: 128,
    options: { label: '맵', list: MAPS.map(m => ({ id: m.id, name: m.name })) },
    onStart: (t, info) => {
      coop = t; clear();
      game.audio.unlock(); game.start(saves.data.char || 'trex', MAPS.some(m => m.id === info.opt) ? info.opt : MAPS[0].id);
      base = o.score(game);
      t.onFriend = (f, id) => {
        if (!f?.st) { drop(id); return; }
        const st = f.st, key = `${st.c}:${st.g}`; let p = pals.get(id);
        if (p && p.key !== key) { drop(id); p = undefined; }
        if (!p) {
          let def; try { def = charById(String(st.c)); } catch { return; } if (!def) return;
          const m = new MonsterModel(def, Number(st.g) || 0), tag = nameTag(`${f.face} ${f.name}`, '#ffce3a', 1.4);
          game.scene.add(m.root, tag); p = { m, tag, key, x: st.x, y: st.y, z: st.z, h: st.h, hd: st.r, to: st }; pals.set(id, p);
        }
        p.to = st;
      };
      t.onBackToLobby = () => { clear(); game.coopTick = null; if (game.mode !== 'menu') game.toMenu(); };
      game.coopTick = dt => {
        const P = game.player; if (!P) return;
        t.pl({ x: P.x, y: P.y, z: P.z, r: P.heading, h: P.H, c: P.def.id, g: game.prog.stage, v: Math.hypot(P.vx, P.vz), s: Math.max(0, o.score(game) - base) });
        for (const p of pals.values()) {
          const to = p.to, k = Math.min(1, dt * 8); p.x += (to.x - p.x) * k; p.y += (to.y - p.y) * k; p.z += (to.z - p.z) * k; p.h += (to.h - p.h) * k;
          p.hd += Math.atan2(Math.sin(to.r - p.hd), Math.cos(to.r - p.hd)) * k;
          const R = p.m.root; R.position.set(p.x, p.y, p.z); R.rotation.y = p.hd; R.scale.setScalar(p.h);
          p.m.update(dt, { speed: Math.min(1.5, (to.v || 0) / Math.max(1, p.h * 2)), run: (to.v || 0) > p.h * 3, air: to.y > 0.1, vy: 0, bash: 0, roar: 0, spin: 0, breath: false });
          p.tag.position.set(p.x, p.y + p.h * 1.25 + 0.3, p.z); { const k = 0.32 + p.h * 0.07; p.tag.scale.set(p.tag.scale.x / p.tag.scale.y * k, k, 1); }
        }
      };
    },
    onTimeUp: t => { if (game.mode === 'menu') return; const s = Math.max(0, o.score(game) - base); t.finish(s, o.info(game)); game.setPaused(true); },
    onExit: () => { clear(); coop = null; game.coopTick = null; if (game.mode !== 'menu') game.toMenu(); },
  });
}
/** 메뉴로 나가면 방에서도 나간다 */
export function leaveFriends(game: Game) { const c = coop; coop = null; game.coopTick = null; c?.leave(); }
