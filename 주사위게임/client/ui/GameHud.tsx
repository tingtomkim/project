import { useEffect, useState } from 'react';
import { DIFFS, MAPS, MODES } from '../../shared/balance.ts';
import { sharkLevel } from '../../shared/engine.ts';
import { charById } from '../characters/characters';
import { STAGE_NAMES } from '../characters/progress';
import { again, overview, quit, roll } from '../game/Controller';
import { set, useUI } from '../store';
import { GameChat } from './Chat';
import { Toggles } from './Menu';

const URGE = ['여유만만', '조금 급해요', '긴장돼요', '얼굴이 빨개져요!', '한계예요!!', '으아앙!'];
const SHARK = ['', '멀리 있어요', '가까워져요', '주변을 맴돌아요', '바로 뒤예요!', '공격한다!!'];
export function GameHud() {
  const u = useUI(), v = u.view!, n = v.map.tiles.length - 1, cur = v.players[v.current], me = v.players.find(p => p.id === u.me) ?? v.players[0], alive = v.players.filter(p => p.status === 'play').length, [menu, setMenu] = useState(false), toilet = v.mode === 'toilet';
  const dist = v.shark ? Math.max(0, Math.ceil(me.pos - v.shark.pos)) : 0, lv = v.shark ? sharkLevel(me.pos - v.shark.pos) : 1, hue = me.urge >= 85 ? '#3d6df0' : me.urge >= 60 ? '#e8352e' : me.urge >= 35 ? '#ff9a2e' : '#49b85a';
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.code === 'Space' || e.code === 'Enter') { if ((e.target as HTMLElement).tagName !== 'BUTTON' && !menu) { e.preventDefault(); roll(); } }
      else if (e.code === 'KeyL') roll(true); else if (e.code === 'KeyM') overview(); else if (e.code === 'Escape') setMenu(m => !m);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [menu]);
  return <div className="hud">
    <div className="top">
      <div className="bar"><b>{toilet ? '🚽' : '🦈'} {MODES[v.mode]}</b><span>{DIFFS[v.difficulty]} · {MAPS[v.map.type]}</span><span>{v.round}라운드</span><span>생존 {alive}명</span><button onClick={overview} className={u.overview ? 'on' : ''} aria-label="지도 전체 보기">🗺️</button><button onClick={() => setMenu(true)} aria-label="메뉴">☰</button></div>
      <div className="track" aria-label={`진행률 ${Math.round(me.pos / n * 100)}%`}><div className="line"><i style={{ width: `${me.pos / n * 100}%` }} />
        {v.shark && <span className="pin shark" style={{ left: `${Math.max(-3, v.shark.pos / n * 100)}%` }}>🦈</span>}
        {v.players.map(p => p.status !== 'out' && <span key={p.id} className={'pin' + (p.id === u.me ? ' me' : '')} style={{ left: `${p.pos / n * 100}%` }}>{u.thumbs[p.charId] ? <img src={u.thumbs[p.charId]} alt={p.name} /> : '●'}</span>)}</div><em>{toilet ? '🚽' : '🏝️'}</em><small>{Math.round(me.pos / n * 100)}%</small></div>
      {v.players.length > 1 && <div className="chips">{v.players.map(p => <div key={p.id} className={'chip' + (p === cur && !v.over ? ' cur' : '') + (p.status === 'out' ? ' out' : '')}>{u.thumbs[p.charId] && <img src={u.thumbs[p.charId]} alt="" />}<span><b>{p.id === u.me ? '나' : p.name}</b>{toilet ? <i className="mini"><i style={{ width: `${p.urge}%`, background: p.urge >= 85 ? '#3d6df0' : p.urge >= 60 ? '#e8352e' : '#ffb13d' }} /></i> : <small>{p.status === 'out' ? '잡힘' : `${Math.max(0, Math.ceil(p.pos - v.shark!.pos))}칸`}</small>}</span>{p.stop > 0 && <u>💤{p.stop}</u>}</div>)}</div>}
    </div>
    {u.net === 'lost' && u.online && <p className="lost" role="status">연결이 끊겼어요. 다시 잇는 중...</p>}
    <GameChat />
    {u.banner && <div className={'banner' + (/^\d/.test(u.banner) ? ' num' : '')} role="status" key={u.banner}>{u.banner}</div>}
    {toilet && !v.over && me.urge >= 70 && me.status === 'play' && <div className={'vignette' + (me.urge >= 85 ? ' blue' : '')} />}
    {!toilet && !v.over && lv >= 4 && me.status === 'play' && <div className="vignette" />}
    <div className="bottom">
      {toilet
        ? <div className={'gauge' + (me.urge >= 70 ? ' hot' : '')} role="meter" aria-label="급함 게이지" aria-valuenow={me.urge} aria-valuemin={0} aria-valuemax={100}><label><b>급함 {me.urge}</b><span>{URGE[Math.min(5, Math.floor(me.urge / 20))]}</span></label><div><i style={{ width: `${me.urge}%`, background: hue }} /></div></div>
        : <div className={'gauge' + (lv >= 4 ? ' hot' : '')}><label><b>상어와 {dist}칸</b><span>{SHARK[lv]}</span></label><div><i style={{ width: `${Math.min(100, dist / 12 * 100)}%`, background: lv >= 4 ? '#e8352e' : lv >= 3 ? '#ff9a2e' : '#3fb8f0' }} /></div></div>}
      <div className="ctl">
        <div className="who">{(me.shield > 0 || me.invincible > 0 || me.safe > 0 || me.diceBonus > 0) && <p>{me.shield > 0 && `🛡️ 방어막 ${me.shield} `}{me.invincible > 0 && '⭐ 무적 '}{me.safe > 0 && '🐢 보호 '}{me.diceBonus > 0 && `🎲 +${me.diceBonus}`}</p>}<b>{v.over ? '게임 끝' : me.status === 'out' ? '구경하는 중' : u.canRoll ? '내 차례예요!' : cur?.id === u.me ? '두근두근...' : `${cur?.name} 차례`}</b></div>
        <button className="lucky" disabled={!u.canRoll || me.lucky < 1} onClick={() => roll(true)} title="주사위 두 개를 굴려 큰 수를 써요 (L)">🍀<small>행운 {me.lucky}</small></button>
        <button className={'dice' + (u.canRoll ? ' go' : '')} disabled={!u.canRoll} onClick={() => roll()}>🎲<small>굴리기</small></button>
      </div>
    </div>
    {menu && !u.result && <div className="modal"><div className="panel"><h2>잠깐 멈춤</h2><Toggles /><button className="btn big primary wide" onClick={() => setMenu(false)}>계속하기</button><button className="btn wide" onClick={quit}>{u.online ? '방 나가기' : '그만하기'}</button></div></div>}
    {u.result && <ResultCard />}
  </div>;
}
function ResultCard() {
  const u = useUI(), r = u.result!, rw = r.reward, me = u.view?.players.find(p => p.id === u.me);
  return <div className={'result ' + (r.win ? 'win' : 'lose')}><h1>{r.title}</h1><div className="panel">
    <p className="big">{r.text}</p>
    {rw && <p className="how">{me && charById(me.charId).name} 경험치 +{rw.xp}</p>}
    {rw?.missions.map(m => <p key={m} className="good">✅ 미션 완료: {m}</p>)}
    {rw?.unlocked != null && <p className="good">🎉 새 스킨이 열렸어요: {STAGE_NAMES[rw.unlocked]}!</p>}
    {r.canWatch && <button className="btn wide" onClick={() => set({ result: null })}>구경하기</button>}
    {(!u.online || r.final) && <button className="btn big primary wide" onClick={again}>{u.online ? '대기실로' : '다시하기'}</button>}
    <button className="btn wide" onClick={quit}>{u.online ? '방 나가기' : '메인으로'}</button>
  </div></div>;
}
