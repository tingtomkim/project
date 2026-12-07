import { useState } from 'react';
import { DIFFS, MAPS, MODES } from '../../shared/balance.ts';
import type { Difficulty, MapType, Mode } from '../../shared/types.ts';
import { audio } from '../audio/Audio';
import { charById } from '../characters/characters';
import { STAGE_NAMES, persist, save, skinOf } from '../characters/progress';
import { go, online, startSolo } from '../game/Controller';
import { lastSeat } from '../net/Online';
import { set, useUI } from '../store';

export function Title() {
  const play = (mode: Mode) => { set({ mode }); go('setup'); }, seat = lastSeat();
  return <div className="title">
    <h1 className="logo"><span>똥 참기</span><span>대작전!</span></h1>
    <nav>
      <button className="btn big primary" onClick={() => play('toilet')}>🚽 화장실을 찾아라!</button>
      <button className="btn big sea" onClick={() => play('shark')}>🦈 상어를 피해라!</button>
      <button className="btn big friend" onClick={() => go('friends')}>👫 친구와 함께하기</button>
      {seat && <button className="btn" onClick={() => online({ t: 'resume', code: seat.code, token: seat.token })}>🔄 하던 방 {seat.code} 이어하기</button>}
      <div className="row"><button className="btn" onClick={() => go('dex')}>캐릭터 도감</button><button className="btn" onClick={() => go('skins')}>스킨 컬렉션</button><button className="btn" onClick={() => go('settings')} aria-label="게임 설정">⚙️</button></div>
    </nav>
  </div>;
}
export function Pick<K extends string>({ list, value, on, disabled }: { list: Record<K, string>; value: K; on(k: K): void; disabled?: boolean }) {
  return <div className="pick">{(Object.keys(list) as K[]).map(k => <button key={k} disabled={disabled} className={k === value ? 'on' : ''} aria-pressed={k === value} onClick={() => on(k)}>{list[k]}</button>)}</div>;
}
export const MAP_LIST = { random: '난이도에 맞게', ...MAPS } as Record<MapType | 'random', string>;
export function MeCard({ back }: { back: 'setup' | 'friends' | 'lobby' }) {
  const u = useUI(), c = charById(save.char);
  return <button className="mecard" onClick={() => { set({ charBack: back }); go('char'); }}>{u.thumbs[c.id] && <img src={u.thumbs[c.id]} alt="" />}<span><b>{c.name}</b><small>{c.species} · {STAGE_NAMES[skinOf(c.id)]}</small></span><em>바꾸기</em></button>;
}
export function Setup() {
  const u = useUI(), toilet = u.mode === 'toilet';
  return <div className="sheet"><div className="panel">
    <header><button className="back" onClick={() => go('title')} aria-label="뒤로">←</button><h2>{toilet ? '🚽' : '🦈'} {MODES[u.mode]}</h2></header>
    <p className="how">{toilet ? '주사위를 굴려 화장실까지! 급함 게이지가 100이 되기 전에 도착하세요. 작은 숫자가 나올수록 더 급해져요.' : '주사위를 굴려 무인도까지 헤엄쳐요! 상어가 점점 빨라지니 잡히기 전에 도착하세요.'}</p>
    <MeCard back="setup" />
    <h3>난이도</h3><Pick<Difficulty> list={DIFFS} value={u.difficulty} on={difficulty => set({ difficulty })} />
    <h3>같이 뛸 컴퓨터 친구</h3><Pick<string> list={{ '0': '혼자', '1': '1명', '2': '2명', '3': '3명' }} value={String(u.bots)} on={b => set({ bots: +b })} />
    <h3>맵</h3><select value={u.mapType} aria-label="맵" onChange={e => set({ mapType: e.target.value as MapType })}>{Object.entries(MAP_LIST).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    <button className="btn big primary wide" onClick={startSolo}>게임 시작!</button>
  </div></div>;
}
export function Toggles() {
  const [, r] = useState(0), flip = (k: 'music' | 'sfx') => { save[k] = !save[k]; persist(); audio.set(save.music, save.sfx); r(n => n + 1); };
  return <div className="row"><button className={'btn toggle' + (save.music ? ' on' : '')} aria-pressed={save.music} onClick={() => flip('music')}>🎵 음악 {save.music ? '켜짐' : '꺼짐'}</button><button className={'btn toggle' + (save.sfx ? ' on' : '')} aria-pressed={save.sfx} onClick={() => flip('sfx')}>🔊 효과음 {save.sfx ? '켜짐' : '꺼짐'}</button></div>;
}
export function Settings() {
  const [name, setName] = useState(save.name);
  return <div className="sheet"><div className="panel">
    <header><button className="back" onClick={() => go('title')} aria-label="뒤로">←</button><h2>게임 설정</h2></header>
    <h3>소리</h3><Toggles />
    <h3>내 이름</h3><input value={name} maxLength={10} placeholder="별명" aria-label="내 이름" onChange={e => { setName(e.target.value); save.name = e.target.value.trim(); persist(); }} />
    <h3>조작</h3><p className="how">주사위: 버튼 또는 스페이스바 · 행운 주사위: L · 지도 전체 보기: M<br />화면을 끌면 둘러보고, 휠이나 두 손가락으로 확대해요.</p>
  </div></div>;
}
