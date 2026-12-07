import { useState } from 'react';
import { DIFFS, MODES } from '../../shared/balance.ts';
import type { Difficulty, MapType, Mode } from '../../shared/types.ts';
import { charById } from '../characters/characters';
import { STAGE_NAMES, persist, save, skinOf } from '../characters/progress';
import { go, online, quit, send } from '../game/Controller';
import { serverUrl } from '../net/Online';
import { set, useUI } from '../store';
import { MAP_LIST, MeCard, Pick } from './Menu';

export function Friends() {
  const u = useUI(), [name, setName] = useState(save.name), [code, setCode] = useState(new URLSearchParams(location.search).get('room')?.toUpperCase().slice(0, 4) ?? ''), [srv, setSrv] = useState(save.server), wait = u.net === 'connecting';
  const me = () => { save.name = name.trim().slice(0, 10) || charById(save.char).name; persist(); return { name: save.name, charId: save.char, stage: skinOf(save.char) }; };
  const leave = () => { quit(); if (location.search) history.replaceState(null, '', location.pathname); };
  return <div className="sheet"><div className="panel">
    <header><button className="back" onClick={leave} aria-label="뒤로">←</button><h2>👫 친구와 함께하기</h2></header>
    <h3>내 이름</h3><input value={name} maxLength={10} placeholder="별명을 적어요" aria-label="내 이름" onChange={e => setName(e.target.value)} />
    <MeCard back="friends" />
    <button className="btn big primary wide" disabled={wait} onClick={() => online({ t: 'create', ...me() })}>방 만들기</button>
    <h3>방 코드로 들어가기</h3>
    <form className="row" onSubmit={e => { e.preventDefault(); if (code.length === 4) online({ t: 'join', code, ...me() }); }}><input className="code" value={code} maxLength={4} placeholder="ABCD" aria-label="방 코드" autoCapitalize="characters" autoComplete="off" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /><button className="btn big friend" disabled={wait || code.length !== 4}>들어가기</button></form>
    {wait && <p className="how" role="status">서버에 연결하는 중...</p>}
    {u.error && <p className="error" role="alert">{u.error}</p>}
    <details open={!serverUrl()}><summary>서버 주소</summary><p className="how">비워 두면 이 페이지를 연 주소로 접속해요. 같은 와이파이에서는 서버를 켠 컴퓨터의 주소로 페이지를 열면 됩니다.</p><input value={srv} placeholder="wss://내서버.onrender.com" aria-label="서버 주소" autoComplete="off" onChange={e => { setSrv(e.target.value); save.server = e.target.value.trim(); persist(); }} /></details>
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
    <button className="btn wide" onClick={() => { set({ charBack: 'lobby' }); go('char'); }}>캐릭터 바꾸기</button>
    <h3>게임</h3><Pick<Mode> list={MODES} value={r.mode} disabled={!host} on={mode => send({ t: 'options', mode })} />
    <h3>난이도</h3><Pick<Difficulty> list={DIFFS} value={r.difficulty} disabled={!host} on={difficulty => send({ t: 'options', difficulty })} />
    <h3>맵</h3><select value={r.mapType} disabled={!host} aria-label="맵" onChange={e => send({ t: 'options', mapType: e.target.value as MapType })}>{Object.entries(MAP_LIST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    {u.error && <p className="error" role="alert">{u.error}</p>}
    {host ? <button className="btn big primary wide" disabled={!ok} onClick={() => send({ t: 'start' })}>{r.players.length < 2 ? '친구를 기다리는 중...' : ok ? '게임 시작!' : '모두 준비하면 시작할 수 있어요'}</button>
      : <button className={'btn big wide ' + (me?.ready ? 'friend' : 'primary')} onClick={() => send({ t: 'ready', ready: !me?.ready })}>{me?.ready ? '준비 완료! (누르면 취소)' : '준비하기'}</button>}
  </div></div>;
}
