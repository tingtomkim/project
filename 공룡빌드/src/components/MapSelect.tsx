import type { Game } from '../game/core/Game';
import { MAPS } from '../data/maps';
import { saves } from '../game/save/SaveManager';
import { setUI } from '../store';

/** 맵 카드. 일시정지 메뉴에서도 재사용한다 */
export function MapCards({ game, charId }: { game: Game; charId: string }) {
  return (
    <div className="maps">
      {MAPS.map(m => {
        const open = saves.data.maxLevel >= m.unlock || saves.data.unlockedMaps.includes(m.id);
        return (
          <button key={m.id} className={`mapcard ${m.id}`} disabled={!open} onClick={() => game.start(charId, m.id)}>
            <span className="icon">{open ? m.icon : '🔒'}</span>
            <span className="diff">{m.difficulty}</span>
            <b>{m.name}</b>
            <small>{open ? m.desc : `아무 괴수나 Lv.${m.unlock}이 되면 열려요`}</small>
            <em>경험치 ×{m.xpMul}</em>
          </button>
        );
      })}
    </div>
  );
}
export function MapSelect({ game, charId }: { game: Game; charId: string }) {
  return (
    <div className="screen mapsel">
      <button className="back" aria-label="뒤로" onClick={() => setUI({ screen: 'select' })}>←</button>
      <h2>어디로 갈까?</h2>
      <MapCards game={game} charId={charId} />
    </div>
  );
}
