import './styles/game.css';
import { Game } from './core/Game.js';

/** 돌아온 원시인 (THE RETURN OF CAVEMAN) 시작점 */
const ui = document.getElementById('ui');
const load = document.createElement('div'); load.className = 'loading';
load.innerHTML = '<b>🦴 돌아온 원시인</b><div class="lbar"><i></i></div><small>정글을 만드는 중…</small>';
ui.append(load);
const rot = document.createElement('div'); rot.className = 'rotate'; rot.innerHTML = '<b>📱↻</b><span>휴대폰을 가로로 돌려 주세요</span>'; ui.append(rot);

const game = new Game(document.getElementById('gl'), ui);
if (location.hash.includes('test')) window.__game = game;
game.init((k) => { load.querySelector('i').style.width = k * 100 + '%'; })
  .then(() => load.remove())
  .catch((e) => { console.error(e); load.innerHTML = `<b>앗, 문제가 생겼어요</b><small>${String(e?.message ?? e)}</small><button onclick="location.reload()">다시 시도</button>`; });
