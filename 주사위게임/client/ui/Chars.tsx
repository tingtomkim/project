import { useEffect, useState } from 'react';
import { BALANCE } from '../../shared/balance.ts';
import { CHARACTERS, charById } from '../characters/characters';
import { MISSIONS, STAGE_NAMES, persist, save, skinOf, totalSkins, unlocked, xpOf } from '../characters/progress';
import { charView, go, send } from '../game/Controller';
import { get, useUI } from '../store';

const ACTS = ['걷기', '달리기', '점프', '놀람', '아픔', '울음', '승리', '패배', '급해요'];
/** char: 선택 / dex: 도감(동작 보기) / skins: 5단계 스킨과 미션 */
export function Chars({ kind }: { kind: 'char' | 'dex' | 'skins' }) {
  const u = useUI(), [id, setId] = useState(save.char), [stage, setStage] = useState(skinOf(save.char)), [missions, setMissions] = useState(false);
  const c = charById(id), un = unlocked(id), xp = xpOf(id), next = BALANCE.growth.stageXp[un + 1];
  useEffect(() => charView()?.show(id, stage), [id, stage]);
  const choose = (i: string) => { setId(i); setStage(kind === 'dex' ? 2 : skinOf(i)); charView()?.play(''); };
  const done = () => { save.skin[id] = stage; save.char = id; persist(); if (kind === 'char') { send({ t: 'char', charId: id, stage: skinOf(id) }); go(get().charBack); } else go('title'); };
  return <div className="chars">
    <header><button className="back" onClick={() => go(kind === 'char' ? u.charBack : 'title')} aria-label="뒤로">←</button><h2>{kind === 'char' ? '캐릭터 선택' : kind === 'dex' ? '캐릭터 도감' : `스킨 컬렉션 ${totalSkins()}/100`}</h2>{kind === 'skins' && <button className="btn" onClick={() => setMissions(!missions)}>미션 {save.done.length}/{MISSIONS.length}</button>}</header>
    <div className="roster">{CHARACTERS.map(k => <button key={k.id} className={'card' + (k.id === id ? ' on' : '')} aria-pressed={k.id === id} onClick={() => choose(k.id)}>{u.thumbs[k.id] ? <img src={u.thumbs[k.id]} alt="" /> : <i />}<b>{k.name}</b>{kind === 'skins' && <small>{unlocked(k.id) + 1}/5</small>}</button>)}</div>
    <div className="info">
      <h3>{c.name} <small>{c.species}</small></h3><p>{c.desc}</p>
      {kind === 'dex'
        ? <><div className="pick sm">{STAGE_NAMES.map((n, i) => <button key={n} className={i === stage ? 'on' : ''} onClick={() => setStage(i)}>{n}</button>)}</div><div className="pick sm">{ACTS.map(a => <button key={a} onClick={() => charView()?.play(a)}>{a}</button>)}</div></>
        : <><div className="pick sm">{STAGE_NAMES.map((n, i) => <button key={n} className={i === stage ? 'on' : ''} onClick={() => setStage(i)}>{i > un ? '🔒' : ''}{n}</button>)}</div>
          <div className="xp"><i style={{ width: next ? `${Math.min(100, xp / next * 100)}%` : '100%' }} /><span>{next ? `경험치 ${xp} / ${next} (${STAGE_NAMES[un + 1]})` : '최고 단계!'}</span></div>
          <button className="btn big primary wide" disabled={stage > un} onClick={done}>{stage > un ? '더 놀면 열려요' : kind === 'char' ? '이 친구로 할래!' : '이 스킨 입기'}</button></>}
    </div>
    {missions && <div className="modal" onClick={() => setMissions(false)}><div className="panel" onClick={e => e.stopPropagation()}><h2>미션</h2><p className="how">미션을 깨면 그 판에 쓴 캐릭터가 경험치를 받아요.</p><ul className="missions">{MISSIONS.map(m => <li key={m.id} className={save.done.includes(m.id) ? 'ok' : ''}><span>{save.done.includes(m.id) ? '✅' : '⬜'} {m.text}</span><b>{Math.min(m.n, save.stats[m.key])}/{m.n} · +{m.xp}</b></li>)}</ul><button className="btn wide" onClick={() => setMissions(false)}>닫기</button></div></div>}
  </div>;
}
