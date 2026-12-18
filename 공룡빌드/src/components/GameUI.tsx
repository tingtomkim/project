import { useEffect, useRef, useState } from 'react';
import { leaveFriends } from '../net/monsterCoop';
import type { Game } from '../game/core/Game';
import { STAGES } from '../data/config';
import { saves } from '../game/save/SaveManager';
import { getUI, setUI, useUI } from '../store';
import { MobileControls } from './MobileControls';
import { MapCards } from './MapSelect';

const touch = matchMedia('(pointer: coarse)').matches;

export function GameUI({ game }: { game: Game }) {
  const ui = useUI(), def = game.player.def, mini = useRef<HTMLCanvasElement>(null), [help, setHelp] = useState(true);
  useEffect(() => { game.minimap = mini.current; const t = setTimeout(() => setHelp(false), 12000); return () => { game.minimap = null; clearTimeout(t); }; }, []);
  const st = STAGES[ui.stage], max = ui.need === 0;
  return (
    <div className={'hud' + (ui.evolving ? ' cine' : '')}>
      <div className="top">
        <div className="ident" style={{ '--st': st.color } as any}>
          <div className="lv"><small>LV</small>{ui.level}</div>
          <div><b>{def.name}</b><span className="stage">{st.name}</span><small>{ui.stage < 4 ? `다음 진화 Lv.${STAGES[ui.stage + 1].from}` : def.species}</small></div>
        </div>
        {ui.bossName ? <div className="boss"><b>{ui.bossName}</b><div className="bar"><i style={{ width: `${ui.bossHp}%` }} /></div></div>
          : ui.gauge >= 0 && <div className="boss gauge"><b>보스 출현까지</b><div className="bar"><i style={{ width: `${ui.gauge}%` }} /></div></div>}
        <div className="right"><button className="round" aria-label="일시정지" onClick={() => game.setPaused(true)}>Ⅱ</button><canvas ref={mini} width={220} height={220} className="mini" /></div>
      </div>

      {ui.combo >= 5 && <div className="combo" key={Math.floor(ui.combo / 5)}><b>{ui.combo}</b>콤보</div>}
      {ui.banner && <div key={ui.banner.id} className={'banner ' + ui.banner.kind}><b>{ui.banner.title}</b><span>{ui.banner.sub}</span></div>}
      {ui.toast && <div key={ui.toast.id} className="toast">{ui.toast.text}</div>}
      {help && !touch && <div className="help"><kbd>W A S D</kbd>이동 <kbd>Shift</kbd>달리기 <kbd>Space</kbd>점프 <kbd>Q</kbd>{def.ability.name} <kbd>드래그</kbd>카메라</div>}
      {help && <div className="hint">몸으로 들이받아 부수세요!</div>}

      <div className="bottom">
        <div className="bar hp"><i style={{ width: `${ui.hp / ui.maxHp * 100}%` }} /><span>HP {ui.hp} / {ui.maxHp}</span></div>
        <div className="bar xp"><i style={{ width: max ? '100%' : `${ui.xp / ui.need * 100}%` }} /><span>{max ? '최고 레벨!' : `EXP ${Math.floor(ui.xp).toLocaleString()} / ${ui.need.toLocaleString()}`}</span></div>
      </div>
      <MobileControls game={game} touch={touch} cd={ui.cd} />

      {ui.hurtFlash > 0 && <div key={'h' + ui.hurtFlash} className="flash red" />}
      {ui.whiteFlash > 0 && <div key={'w' + ui.whiteFlash} className="flash white" />}
      {ui.paused && !ui.settingsOpen && <Pause game={game} />}
    </div>
  );
}

function Pause({ game }: { game: Game }) {
  const s = game.prog.s, [maps, setMaps] = useState(false), m = Math.floor(s.playTime / 60);
  return (
    <div className="modal">
      <div className={'panel' + (maps ? ' wide' : '')}>
        <h2>{maps ? '맵 이동' : '잠깐 쉬기'}</h2>
        {maps ? <><MapCards game={game} charId={game.player.def.id} /><button className="btn" onClick={() => setMaps(false)}>뒤로</button></> : <>
          <p className="stat">부순 물체 <b>{s.destroyed.toLocaleString()}</b> · 보스 격파 <b>{s.bosses}</b> · 플레이 <b>{m}분</b></p>
          <button className="btn primary" onClick={() => game.setPaused(false)}>계속하기</button>
          <button className="btn" onClick={() => setMaps(true)}>맵 이동</button>
          <button className="btn" onClick={() => setUI({ settingsOpen: true })}>설정</button>
          <button className="btn ghost" onClick={() => { saves.save(); leaveFriends(game); game.toMenu(); setUI({ rev: getUI().rev + 1 }); }}>저장하고 나가기</button>
        </>}
      </div>
    </div>
  );
}
