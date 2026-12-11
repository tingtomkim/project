import { damp, rand, sign } from '../core/util.js';
import { startAttack, updateAttack } from './DinosaurCombat.js';
import { sfx } from '../audio/SoundManager.js';

/**
 * 공룡 FSM
 *  Idle → Patrol(영역 순찰) → DetectPlayer(발견: 울음) → Chase(추격) → Attack(공격)
 *  Hit(피격) / Stunned·Rideable(기절: 탑승 가능) / Escape(깨어나 도망) / Death(강·낭떠러지)
 */
export function updateAI(d, dt) {
  const g = d.game, p = g.player, w = g.world, st = d.st;
  const tx = p.riding ? p.riding.x : p.x, ty = p.riding ? p.riding.y : p.y;
  const dx = tx - d.x, dist = Math.abs(dx);
  const detect = d.boss ? 30 : 6 + st.scale * 3, sameLevel = Math.abs(ty - d.y) < 3.5;
  const [r0, r1] = d.home.range;
  const walk = (to, speed) => {
    const dir = sign(to - d.x);
    // 낭떠러지·영역 밖으로는 가지 않는다
    if (w.ledgeAhead(d.x, d.y, dir, d.hw + 0.4) || (dir < 0 && d.x < r0 - 6) || (dir > 0 && d.x > r1 + 6)) { d.vx = damp(d.vx, 0, 10, dt); return false; }
    d.face = dir; d.vx = damp(d.vx, dir * speed, 6, dt); return true;
  };
  // 길들인 공룡: 그 자리에서 기다린다 (E 로 다시 탄다)
  if (d.friendly && !d.stunned) { d.vx = damp(d.vx, 0, 8, dt); if (d.state !== 'waiting') d.set('waiting'); if (d.t > 3 && Math.abs(dx) > 3) d.face = sign(dx); return; }
  const canSee = !p.dead && sameLevel && dist < detect && !g.cutscene && tx > r0 - 8 && tx < r1 + 8;

  switch (d.state) {
    case 'idle':
      d.vx = damp(d.vx, 0, 8, dt);
      if (canSee) d.set(d.seen ? 'chase' : 'detect');
      else if (d.t > rand(1.2, 2.6)) { d.patrolTo = rand(r0, r1); d.set('patrol'); }
      break;
    case 'patrol':
      if (canSee) { d.set(d.seen ? 'chase' : 'detect'); break; }
      if (Math.abs(d.patrolTo - d.x) < 0.6 || !walk(d.patrolTo, st.speed * 0.45) || d.t > 6) d.set('idle');
      break;
    case 'detect': // 플레이어 발견: 멈춰서 울음
      d.face = sign(dx); d.vx = 0;
      if (d.t < dt * 1.5) { sfx(d.st.scale > 1.2 ? 'roarBig' : 'roar'); g.hitfx.text(d.x, d.y + d.hh + 0.9, 0, '!', 'alert'); g.cam.shake(d.boss ? 0.5 : 0.1, 0.4); }
      if (d.t > 0.8) { d.seen = true; d.set('chase'); }
      break;
    case 'chase':
      if (p.dead || dist > detect + 7 || !sameLevel && dist > 4) { d.set('patrol'); d.patrolTo = d.home.x; break; }
      if (dist < st.range + d.hw && d.cool <= 0) { startAttack(d); break; }
      if (dist > d.hw + 0.6) walk(tx, st.speed); else { d.vx = damp(d.vx, 0, 8, dt); d.face = sign(dx); }
      break;
    case 'windup': case 'charge': case 'recover': case 'stomp': case 'roar': case 'bite':
      updateAttack(d, dt);
      break;
    case 'hit':
      if (d.t > 0.32) d.set('chase');
      break;
    case 'stunned': case 'rideable':
      d.vx = damp(d.vx, 0, 6, dt); d.stunT -= dt;
      d.set(Math.abs(p.x - d.x) < d.hw + 1.4 && !p.riding && d.sp.rideable ? 'rideable' : 'stunned');
      if (d.stunT <= 0) { // 깨어나서 도망
        d.hp = Math.ceil(d.maxHp * 0.6); d.hearts.set(d.hp, d.maxHp); d.set('escape'); sfx('roar');
        g.hitfx.text(d.x, d.y + d.hh, 0, '깨어났다!', 'alert');
      }
      break;
    case 'escape':
      walk(d.x - sign(dx) * 10, st.speed * 1.2);
      if (d.t > 3) { d.set('patrol'); d.patrolTo = d.home.x; d.cool = 2; }
      break;
    default: d.set('idle');
  }
  // 몸으로 부딪혀도 아프다 (공격 중이 아니어도)
  if (d.dangerous && !p.dead && Math.abs(dx) < d.hw + 0.3 && ty < d.y + d.hh * 0.9 && ty + 1.6 > d.y) {
    g.hurtPlayer(d.state === 'charge' ? d.st.attack : 0.5, d.x, d);
  }
}
