import { useRef } from 'react';
import type { Game } from '../game/core/Game';

/** 왼쪽 가상 조이스틱(누른 자리에 생김) + 오른쪽 점프/특수 능력 버튼 */
export function MobileControls({ game, touch, cd }: { game: Game; touch: boolean; cd: number }) {
  const base = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), p = useRef<{ id: number; x: number; y: number } | null>(null);
  const R = 58;
  const down = (e: React.PointerEvent) => { if (p.current) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); p.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; base.current!.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; base.current!.classList.add('on'); };
  const move = (e: React.PointerEvent) => {
    const q = p.current; if (!q || q.id !== e.pointerId) return;
    let dx = e.clientX - q.x, dy = e.clientY - q.y; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
    knob.current!.style.transform = `translate(${dx}px,${dy}px)`; game.input.stick = d < 8 ? { x: 0, y: 0 } : { x: dx / R, y: -dy / R };
  };
  const up = (e: React.PointerEvent) => { if (p.current?.id !== e.pointerId) return; p.current = null; game.input.stick = { x: 0, y: 0 }; knob.current!.style.transform = ''; base.current!.style.cssText = ''; base.current!.classList.remove('on'); };
  const a = game.player.def.ability;
  return (
    <>
      {touch && <div className="joyzone" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><div className="joy" ref={base}><div ref={knob} /></div></div>}
      <div className="acts">
        <button className={'act skill' + (cd > 0 ? ' wait' : '')} style={{ '--cd': cd } as any} aria-label={a.name} onPointerDown={e => { e.preventDefault(); game.useAbility(); }}><span>{a.icon}</span><small>{touch ? a.name : 'Q'}</small></button>
        <button className="act jump" aria-label="점프" onPointerDown={e => { e.preventDefault(); game.input.pressJump(); game.input.touchJump = true; }} onPointerUp={() => (game.input.touchJump = false)} onPointerCancel={() => (game.input.touchJump = false)} onPointerLeave={() => (game.input.touchJump = false)}><span>⬆</span><small>{touch ? '점프' : 'Space'}</small></button>
      </div>
    </>
  );
}
