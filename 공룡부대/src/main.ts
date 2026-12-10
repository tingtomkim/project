import './ui/style.css';
import { Game } from './core/Game';

const canvas = document.getElementById('game') as HTMLCanvasElement | null;
if (!canvas) throw new Error('#game canvas missing');

const game = new Game(canvas);
game.boot().catch(err => {
  console.error(err);
  const p = document.querySelector('#loading p');
  if (p) p.textContent = '게임을 시작하지 못했어요. 브라우저가 WebGL 을 지원하는지 확인해 주세요.';
});

// 개발 중 파일을 고치면(HMR) 이전 게임을 깨끗이 정리한다
if (import.meta.hot) import.meta.hot.dispose(() => game.dispose());
// 테스트용 핸들 (개발 서버에서만)
if (import.meta.env.DEV) (window as unknown as { __dino: Game }).__dino = game;
