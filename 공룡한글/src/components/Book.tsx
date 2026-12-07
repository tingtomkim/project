import type { Game } from '../game/core/Game';
import { COURSES, RAINBOW, type Lang } from '../data/learn';
import { saves } from '../game/save/SaveManager';
import { setUI } from '../store';

const NAMES: Record<string, string> = { hangul: '한글', number: '숫자', abc: '영어' };
/** 글자 도감: 먹은 글자에 색이 칠해지고 별이 붙는다. 누르면 소리를 들려준다 */
export function Book({ game }: { game: Game }) {
  const L = saves.data.learn;
  const weak = Object.entries(L).filter(([k, v]) => k !== '더하기' && v.no >= 2 && v.no > v.ok).sort((a, b) => b[1].no - a[1].no).slice(0, 6).map(v => v[0]);
  return (
    <div className="modal" onClick={e => e.target === e.currentTarget && setUI({ bookOpen: false })}>
      <div className="panel book">
        <h2>글자 도감</h2>
        <p className="stat">끝낸 미션 <b>{saves.data.missions}</b>{weak.length > 0 && <> · 더 연습할 글자 <b>{weak.join(', ')}</b></>}</p>
        {COURSES.map(c => {
          const seen = new Set<string>();
          const items = c.groups.flatMap(g => [...g.items, ...g.words]).filter(i => !seen.has(i.show) && seen.add(i.show));
          return (
            <section key={c.map}>
              <h3>{NAMES[c.map]} <small>{items.filter(i => L[i.show]?.ok).length} / {items.length}</small></h3>
              <div className="letters">{items.map((i, k) => {
                const ok = L[i.show]?.ok ?? 0, st = ok >= 6 ? 3 : ok >= 3 ? 2 : ok ? 1 : 0;
                return <button key={i.show} className={st ? 'got' : ''} style={st ? { background: '#' + RAINBOW[k % 7].toString(16).padStart(6, '0') } : undefined} onClick={() => game.speech.say([[i.say, i.lang as Lang]])}>{'emoji' in i ? `${i.emoji} ` : ''}{i.show}<small>{'★'.repeat(st) || '·'}</small></button>;
              })}</div>
            </section>
          );
        })}
        <button className="btn primary" onClick={() => setUI({ bookOpen: false })}>닫기</button>
      </div>
    </div>
  );
}
