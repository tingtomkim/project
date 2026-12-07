import type { Game } from '../game/core/Game';
import { RAINBOW } from '../data/learn';
import { useUI } from '../store';

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
/** 화면 위쪽 미션칸. 누르면 다시 읽어 준다 */
export function MissionBar({ game }: { game: Game }) {
  const { mission: m, rainbow } = useUI();
  if (!m) return null;
  return (
    <button className={'mission' + (m.ok ? ' ok' : '') + (m.seq ? ' rb' : '')} key={m.id} aria-label="미션 다시 듣기" onClick={() => game.mission.speak()}>
      {m.seq ? <span className="seq">{m.seq.map((s, i) => <i key={i} className={i < m.at! ? 'done' : i === m.at ? 'now' : ''} style={{ '--c': hex(RAINBOW[i]) } as any}>{s}</i>)}</span>
        : <>{m.emoji && <span className="em">{m.emoji}</span>}<b>{m.big}</b><span>{m.rest}</span>{m.total && <em>{m.count} / {m.total}</em>}</>}
      {!m.ok && <span className="spk" aria-hidden="true">🔊</span>}
      {rainbow > 0 && <u style={{ width: `${rainbow * 100}%` }} />}
    </button>
  );
}
