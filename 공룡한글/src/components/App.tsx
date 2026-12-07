import { useEffect, useRef, useState } from 'react';
import { Game } from '../game/core/Game';
import { saves } from '../game/save/SaveManager';
import { setUI, useUI } from '../store';
import { Title } from './Title';
import { CharacterSelect } from './CharacterSelect';
import { MapSelect } from './MapSelect';
import { GameUI } from './GameUI';
import { Book } from './Book';
import { SettingsPanel } from './SettingsPanel';

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), overlay = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null), [err, setErr] = useState('');
  const ui = useUI();
  const [charId, setCharId] = useState(saves.data.char || 'trex');
  useEffect(() => {
    if (game) return;
    let off = false;
    const font = Promise.race([document.fonts.load('40px Jua', '가ㄱA1'), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    void font.then(() => { if (off) return;
      try {
        const g = new Game(canvas.current!, overlay.current!);
        g.showPreview(saves.data.char || 'trex', saves.data.char ? g.prog.stage : 2, false);
        if (import.meta.env.DEV || location.search.includes('debug')) (window as any).__game = g;
        setGame(g); setUI({ screen: 'title' });
      } catch (e) { console.error(e); setErr('이 브라우저에서 3D(WebGL)를 사용할 수 없어요. 크롬이나 엣지 최신 버전으로 열어 주세요.'); }
    });
    return () => { off = true; };
  }, []);
  return (
    <>
      <canvas ref={canvas} className="stage" />
      <div ref={overlay} className="overlay" />
      {ui.screen === 'loading' && <div className="loading"><div className="egg">🥚</div><p>{err || '알을 품는 중…'}</p></div>}
      {game && ui.screen === 'title' && <Title game={game} onChar={setCharId} />}
      {game && ui.screen === 'select' && <CharacterSelect game={game} charId={charId} setCharId={setCharId} />}
      {game && ui.screen === 'map' && <MapSelect game={game} charId={charId} />}
      {game && ui.screen === 'play' && <GameUI game={game} />}
      {game && ui.bookOpen && <Book game={game} />}
      {game && ui.settingsOpen && <SettingsPanel game={game} />}
    </>
  );
}
