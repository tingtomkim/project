import { useEffect, useState } from 'react';
import { DIFFS, MODES } from '../../shared/balance.ts';
import type { Difficulty, MapType, Mode } from '../../shared/types.ts';
import { charById } from '../characters/characters';
import { STAGE_NAMES, persist, save, skinOf } from '../characters/progress';
import { go, online, quit, send } from '../game/Controller';
import type { LobbyRoom } from '../net/Cloud';
import { set, useUI } from '../store';
import { ChatBox } from './Chat';
import { MAP_LIST, MeCard, Pick } from './Menu';

export function Friends() {
  const u = useUI(), [name, setName] = useState(save.name), [rooms, setRooms] = useState<LobbyRoom[] | null>(null), [listErr, setListErr] = useState(''), wait = u.net === 'connecting';
  const invite = new URLSearchParams(location.search).get('room')?.toUpperCase().slice(0, 4) ?? '';
  const me = () => { save.name = name.trim().slice(0, 10) || charById(save.char).name; persist(); return { name: save.name, charId: save.char, stage: skinOf(save.char) }; };
  const leave = () => { quit(); if (location.search) history.replaceState(null, '', location.pathname); };
  const join = (code: string) => { if (location.search) history.replaceState(null, '', location.pathname); online({ t: 'join', code, ...me() }); };
  useEffect(() => {
    let stop: (() => void) | null = null, dead = false;
    void import('../net/Cloud').then(({ watchRooms }) => { if (!dead) stop = watchRooms((r, e) => { setRooms(r); setListErr(e ?? ''); }); });
    return () => { dead = true; stop?.(); };
  }, []);
  return <div className="sheet"><div className="panel">
    <header><button className="back" onClick={leave} aria-label="뒤로">←</button><h2>👫 친구와 함께하기</h2></header>
    <h3>내 이름</h3><input value={name} maxLength={10} placeholder="별명을 적어요" aria-label="내 이름" onChange={e => setName(e.target.value)} />
    <h3>내 캐릭터</h3><MeCard back="friends" />
    {invite && <button className="btn big friend wide" disabled={wait} onClick={() => join(invite)}>초대받은 방 {invite} 들어가기</button>}
    <h3>방 목록</h3>
    {rooms === null && !listErr && <p className="how" role="status">방 목록을 불러오는 중...</p>}
    {rooms && rooms.length > 0 && <ul className="rooms">{rooms.map(r => <li key={r.code}>
      {u.thumbs[r.charId] && <img src={u.thumbs[r.charId]} alt="" />}
      <span><b>{r.name}</b><small>{r.mode === 'shark' ? '🦈' : '🚽'} {MODES[r.mode] ?? ''} · {DIFFS[r.difficulty] ?? ''}</small></span>
      <em>{r.count}/4</em>
      <button className="btn friend" disabled={wait} onClick={() => join(r.code)}>들어가기</button>
    </li>)}</ul>}
    {rooms && rooms.length === 0 && <p className="how empty-rooms">지금 열린 방이 없어요.<br />방을 만들고 친구를 불러 보세요!</p>}
    {listErr && <p className="error" role="alert">{listErr}</p>}
    <button className="btn big primary wide" disabled={wait} onClick={() => online({ t: 'create', ...me() })}>{rooms && rooms.length === 0 ? '➕ 방 만들기' : '➕ 새 방 만들기'}</button>
    {wait && <p className="how" role="status">연결하는 중...</p>}
    {u.error && <p className="error" role="alert">{u.error}</p>}
  </div></div>;
}
export function Lobby() {
  const u = useUI(), r = u.room, [copied, setCopied] = useState(false); if (!r) return null;
  const host = r.host === u.me, me = r.players.find(p => p.id === u.me), ok = r.players.length >= 2 && r.players.every(p => p.id === r.host || p.ready);
  const link = () => {
    const url = `${location.origin}${location.pathname}?room=${r.code}`;
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) void navigator.share({ title: '똥 참기 대작전!', text: `방 코드 ${r.code}`, url }).catch(() => {});
    else if (navigator.clipboard) void navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
  };
  return <div className="sheet"><div className="panel">
    <header><button className="back" onClick={quit} aria-label="방 나가기">←</button><h2>대기실</h2></header>
    <div className="roomcode"><small>방 코드</small><b>{r.code}</b>{<button className="btn" onClick={link}>{copied ? '복사했어요!' : '초대 링크'}</button>}</div>
    {u.net === 'lost' && <p className="error" role="status">연결이 끊겼어요. 다시 잇는 중...</p>}
    <ul className="seats">{[0, 1, 2, 3].map(i => { const p = r.players[i]; return <li key={i} className={p ? '' : 'empty'}>{p ? <>{u.thumbs[p.charId] && <img src={u.thumbs[p.charId]} alt="" />}<span><b>{p.name}{p.id === u.me ? ' (나)' : ''}</b><small>{charById(p.charId).name} · {STAGE_NAMES[p.stage]}</small></span><em className={p.id === r.host ? 'host' : p.ready ? 'ok' : ''}>{!p.online ? '연결 끊김' : p.id === r.host ? '방장' : p.ready ? '준비 완료' : '준비 중'}</em></> : '빈자리'}</li>; })}</ul>
    <h3>💬 채팅</h3><ChatBox small />
    <button className="btn wide" onClick={() => { set({ charBack: 'lobby' }); go('char'); }}>캐릭터 바꾸기</button>
    <h3>게임</h3><Pick<Mode> list={MODES} value={r.mode} disabled={!host} on={mode => send({ t: 'options', mode })} />
    <h3>난이도</h3><Pick<Difficulty> list={DIFFS} value={r.difficulty} disabled={!host} on={difficulty => send({ t: 'options', difficulty })} />
    <h3>맵</h3><select value={r.mapType} disabled={!host} aria-label="맵" onChange={e => send({ t: 'options', mapType: e.target.value as MapType })}>{Object.entries(MAP_LIST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    {u.error && <p className="error" role="alert">{u.error}</p>}
    {host ? <button className="btn big primary wide" disabled={!ok} onClick={() => send({ t: 'start' })}>{r.players.length < 2 ? '친구를 기다리는 중...' : ok ? '게임 시작!' : '모두 준비하면 시작할 수 있어요'}</button>
      : <button className={'btn big wide ' + (me?.ready ? 'friend' : 'primary')} onClick={() => send({ t: 'ready', ready: !me?.ready })}>{me?.ready ? '준비 완료! (누르면 취소)' : '준비하기'}</button>}
  </div></div>;
}
