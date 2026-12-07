import { useEffect, useRef } from 'react';
import { audio } from '../audio/Audio';
import { CHARACTERS } from '../characters/characters';
import { renderThumbs } from '../characters/MonsterModel';
import { save } from '../characters/progress';
import { boot, go } from '../game/Controller';
import { get, set, useUI } from '../store';
import { Chars } from './Chars';
import { Friends, Lobby } from './Friends';
import { GameHud } from './GameHud';
import { Settings, Setup, Title } from './Menu';

export function App() {
  const ref = useRef<HTMLCanvasElement>(null), u = useUI();
  useEffect(() => {
    if (!ref.current || (window as any).__game) return;
    boot(ref.current); audio.set(save.music, save.sfx);
    const un = () => audio.unlock(); addEventListener('pointerdown', un); addEventListener('keydown', un);
    addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) audio.play('click'); });
    const it = renderThumbs(CHARACTERS, 1);
    const step = () => { const n = it.next(); if (n.done) return; set({ thumbs: { ...get().thumbs, [n.value[0]]: n.value[1] } }); setTimeout(step, 30); };
    setTimeout(step, 600);
    if (new URLSearchParams(location.search).get('room')) go('friends');
  }, []);
  return <>
    <canvas ref={ref} className="stage" />
    {u.screen === 'title' && <Title />}
    {u.screen === 'setup' && <Setup />}
    {(u.screen === 'char' || u.screen === 'dex' || u.screen === 'skins') && <Chars kind={u.screen} key={u.screen} />}
    {u.screen === 'friends' && <Friends />}
    {u.screen === 'lobby' && <Lobby />}
    {u.screen === 'settings' && <Settings />}
    {u.screen === 'game' && u.view && <GameHud />}
  </>;
}
