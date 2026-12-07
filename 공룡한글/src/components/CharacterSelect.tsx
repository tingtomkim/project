import { useEffect, useState } from 'react';
import type { Game } from '../game/core/Game';
import { CHARACTERS, charById } from '../data/characters';
import { STAGES, stageOf } from '../data/config';
import { saves } from '../game/save/SaveManager';
import { renderThumbs } from '../game/character/MonsterModel';
import { setUI } from '../store';

const thumbs: Record<string, string> = {};
let gen: Generator<[string, string]> | null = null;

export function CharacterSelect({ game, charId, setCharId }: { game: Game; charId: string; setCharId: (id: string) => void }) {
  const c = charById(charId), sv = saves.data.chars[charId];
  const [stage, setStage] = useState(sv ? stageOf(sv.level) : 0);
  const [, tick] = useState(0);
  useEffect(() => { game.showPreview(charId, stage, true); }, [charId, stage]);
  useEffect(() => {
    let on = true;
    gen ??= renderThumbs(CHARACTERS, 2);
    const step = () => { if (!on) return; const r = gen!.next(); if (!r.done) { thumbs[r.value[0]] = r.value[1]; tick(n => n + 1); setTimeout(step, 16); } };
    setTimeout(step, 60);
    return () => { on = false; };
  }, []);
  const pick = (id: string) => { game.audio.play('click'); setCharId(id); const s = saves.data.chars[id]; setStage(s ? stageOf(s.level) : 0); };
  const stats: [string, number][] = [['공격력', c.atk], ['속도', c.spd], ['체력', c.hp], ['충돌', c.impact], ['크기', c.size]];
  return (
    <div className="screen select">
      <button className="back" aria-label="뒤로" onClick={() => { setUI({ screen: 'title' }); game.showPreview(charId, stage, false); }}>←</button>
      <section className="roster" aria-label="캐릭터 목록">
        {CHARACTERS.map(v => {
          const s = saves.data.chars[v.id];
          return (
            <button key={v.id} className={'card' + (v.id === charId ? ' on' : '')} onClick={() => pick(v.id)}>
              {thumbs[v.id] ? <img src={thumbs[v.id]} alt="" /> : <i />}
              <b>{v.name}</b>{s && s.level > 1 && <em>Lv.{s.level}</em>}
            </button>
          );
        })}
      </section>
      <div className="stages" role="group" aria-label="진화 단계 미리보기">
        {STAGES.map((s, i) => <button key={s.name} className={i === stage ? 'on' : ''} onClick={() => { game.audio.play('click'); setStage(i); }}>{s.name}<small>Lv.{s.from}</small></button>)}
      </div>
      <section className="detail">
        <p className="eyebrow">{c.species}</p>
        <h2>{c.name}</h2>
        <p className="desc">{c.desc}</p>
        <dl>{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><i style={{ width: `${Math.min(100, (v - .6) / 1.2 * 100)}%` }} /></dd></div>)}</dl>
        <p className="abil"><span>{c.ability.icon}</span><b>{c.ability.name}</b><small>{c.ability.desc}</small></p>
        <button className="btn primary big" onClick={() => { game.audio.play('click'); setUI({ screen: 'map' }); }}>{sv && sv.level > 1 ? `Lv.${sv.level} 이어서 키우기` : '이 괴수로 시작'}</button>
      </section>
    </div>
  );
}
