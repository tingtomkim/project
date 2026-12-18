import type { Game } from '../game/core/Game';
import { saves } from '../game/save/SaveManager';
import { charById } from '../data/characters';
import { mapById } from '../data/maps';
import { STAGES, stageOf } from '../data/config';
import { setUI } from '../store';
import { openFriends } from '../net/monsterCoop';

export function Title({ game, onChar }: { game: Game; onChar: (id: string) => void }) {
  const d = saves.data, c = d.char ? charById(d.char) : null, lv = c ? saves.char(c.id).level : 1;
  const select = () => { game.audio.unlock(); game.audio.play('click'); if (c) onChar(c.id); setUI({ screen: 'select' }); };
  return (
    <div className="screen title">
      <header>
        <p className="eyebrow">글자를 먹고 쑥쑥 자라요</p>
        <h1 className="logo"><span>공룡</span><span>한글</span></h1>
      </header>
      <nav>
        {c && (
          <button className="btn primary big" onClick={() => { game.audio.unlock(); game.start(c.id, d.map); }}>
            이어하기<small>{c.name} · Lv.{lv} {STAGES[stageOf(lv)].name} · {mapById(d.map).name}</small>
          </button>
        )}
        <button className={'btn big' + (c ? '' : ' primary')} onClick={select}>{c ? '캐릭터 선택' : '게임 시작'}</button>
        <button className="btn" onClick={() => { game.audio.unlock(); setUI({ bookOpen: true }); }}>글자 도감</button>
        <button className="btn" onClick={() => { game.audio.unlock(); openFriends(game, { game: 'dino-hangul', title: '공룡한글', startText: '📚 함께 시작!', scoreName: '점', score: g => g.mission.done * 20 + g.prog.s.destroyed, info: g => `미션 ${g.mission.done}개` }); }}>👫 친구와 함께하기</button>
        <button className="btn ghost" onClick={() => { game.audio.unlock(); setUI({ settingsOpen: true }); }}>설정</button>
      </nav>
    </div>
  );
}
