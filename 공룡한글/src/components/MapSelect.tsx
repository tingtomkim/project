import { useState } from 'react';
import type { Game } from '../game/core/Game';
import { MAPS } from '../data/maps';
import { courseOf } from '../data/learn';
import { saves } from '../game/save/SaveManager';
import { setUI } from '../store';

/** 마을 카드. 일시정지 메뉴에서도 재사용한다 */
export function MapCards({ game, charId }: { game: Game; charId: string }) {
  const [, tick] = useState(0);
  const choose = (map: string, id: string) => { game.audio.play('click'); saves.data.group[map] = id; saves.save(); tick(n => n + 1); };
  return (
    <div className="maps">
      {MAPS.map(m => {
        const sel = saves.data.group[m.id] ?? 'mix', opts: [string, string][] = [['mix', '섞어서'], ...courseOf(m.id).groups.map(g => [g.id, g.name] as [string, string])];
        return (
          <div key={m.id} className={`mapcard ${m.id}`}>
            <span className="icon">{m.icon}</span>
            <b>{m.name}</b>
            <small>{m.desc}</small>
            <div className="chips" role="group" aria-label="배울 것">{opts.map(([id, n]) => <button key={id} className={sel === id ? 'on' : ''} aria-pressed={sel === id} onClick={() => choose(m.id, id)}>{n}</button>)}</div>
            <button className="btn primary" onClick={() => game.start(charId, m.id)}>들어가기</button>
          </div>
        );
      })}
    </div>
  );
}
export function MapSelect({ game, charId }: { game: Game; charId: string }) {
  return (
    <div className="screen mapsel">
      <button className="back" aria-label="뒤로" onClick={() => setUI({ screen: 'select' })}>←</button>
      <h2>어느 마을로 갈까?</h2>
      <MapCards game={game} charId={charId} />
    </div>
  );
}
