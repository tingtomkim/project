import './ui/styles.css';
import { Game } from './core/Game.js';

const canvas = document.getElementById('gl'), ui = document.getElementById('ui');
try {
  await Promise.race([document.fonts.load('20px Jua', '가A1'), new Promise(r => setTimeout(r, 1500))]); // 글꼴을 먼저 읽어 이름표가 깨지지 않게
  const game = new Game(canvas, ui);
  if (new URLSearchParams(location.search).has('debug')) window.game = game; // 테스트용: 주소 끝에 ?debug
} catch (e) {
  console.error(e); ui.innerHTML = '<div style="position:fixed;inset:0;display:grid;place-items:center;text-align:center;padding:24px;color:#fff;font-size:20px;line-height:1.6">이 기기에서 3D 화면을 열지 못했어요.<br>브라우저를 최신 버전으로 바꾸거나 다른 브라우저로 열어 주세요.</div>';
}
