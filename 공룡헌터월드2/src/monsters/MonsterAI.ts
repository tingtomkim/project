import { CFG } from '../config/gameConfig';
import { angDiff, rand } from '../core/util';
import { sfx } from '../audio/AudioManager';
import type { Monster } from './Monster';

/** 대기 · 이동 · 발견 · 추적 · 공격 · 피격 · 도망 · 기절 */
export type AIState = 'idle' | 'wander' | 'alert' | 'chase' | 'attack' | 'hit' | 'flee' | 'down';

export function updateAI(m: Monster, dt: number) {
  const p = m.target(), d = m.distTo(p), up = p.hp > 0 && m.g.state === 'play';
  m.st -= dt; m.atkCd -= dt;
  const hostile = up && (m.temper === 'aggressive' || m.provoked), map = m.g.map;
  // 지형: 덤불 속에 있으면 가까이 와야 찾고, 큰 바위·나무·절벽 뒤는 보이지 않는다
  const sight = (m.provoked ? 30 : 18) * (map.inBush(p.pos.x, p.pos.z) ? 0.35 : 1), seen = () => d < 5 || map.los(m.pos.x, m.pos.z, p.pos.x, p.pos.z);
  const home = (s: AIState, t: number) => { m.state = s; m.st = t; };
  switch (m.state) {
    case 'idle': case 'wander':
      if (hostile && d < sight && seen()) { home('alert', 0.55); m.say('❗'); sfx('cry'); return; }
      if (m.temper === 'timid' && up && !m.provoked && d < 5.5) { home('flee', 1.8); m.say('💨'); return; }
      if (m.state === 'idle') { if (m.st <= 0) { const a = rand(0, 6.28), r = rand(4, 10); m.tx = m.pos.x + Math.sin(a) * r; m.tz = m.pos.z + Math.cos(a) * r; const l = Math.hypot(m.tx, m.tz), R = CFG.worldR - 5; if (l > R) { m.tx *= R / l; m.tz *= R / l; } home('wander', rand(2, 5)); } }
      else { m.anim.run = false; m.walk(Math.atan2(m.tx - m.pos.x, m.tz - m.pos.z), m.sp.spd * 0.4, dt, 4); if (m.st <= 0 || Math.hypot(m.tx - m.pos.x, m.tz - m.pos.z) < 0.8) home('idle', rand(1, 3.5)); }
      return;
    case 'alert': m.turn(m.yawTo(p), 8, dt); if (m.st <= 0) home('chase', 12); return;
    case 'hit': if (m.st <= 0) home(hostile ? 'chase' : 'idle', 8); return;
    case 'chase': {
      if (!hostile || d > 40) { home('idle', 1); m.provoked = false; return; }
      // 엄폐물 뒤로 숨어 오래 안 보이면 놓친다
      if (d > 8 && !seen()) { if ((m.lost += dt) > 3.5) { m.lost = 0; m.say('❓'); home('idle', 1.5); return; } } else m.lost = 0;
      m.turn(m.yawTo(p), 8, dt);
      if (d < m.atkRange + p.radius * 0.6) {
        if (m.atkCd <= 0 && m.g.monsters.filter(x => x !== m && x.state === 'attack').length < CFG.maxAttackers) { // 준비 동작을 길게 줘서 피할 수 있게 한다
          home('attack', 1.05); m.hitDone = false; m.start(m.weaponId ? (Math.random() < 0.3 ? 'smash' : 'slash') : 'bite', 1.05); m.anim.alt = Math.random() < 0.5 ? 0 : 1; m.say('💢', 0.5); m.flash = 0.8; m.flashColor = 0xff5a1f;
        }
      } else { m.anim.run = d > 5; m.walk(m.yawTo(p), m.sp.spd * (d > 5 ? 0.82 : 0.62), dt); }
      return;
    }
    case 'attack': {
      const t = m.prog; if (t < 0.4) m.turn(m.yawTo(p), 5, dt);
      if (!m.hitDone && t >= 0.55) {
        m.hitDone = true; sfx('swing');
        if (up && d < m.atkRange + p.radius && Math.abs(angDiff(m.yaw, m.yawTo(p))) < 0.95) p.hurt(m.atk * (m.action === 'smash' ? 1.4 : 1), m.pos, 9 * m.sp.kb);
      }
      if (m.st <= 0 || !m.action) { m.atkCd = rand(1, 2.2); home('chase', 10); }
      return;
    }
    case 'flee': m.anim.run = true; m.walk(m.yawTo(p) + Math.PI, m.sp.spd * 0.9, dt); if (m.st <= 0) home(m.provoked ? 'chase' : 'idle', 6); return;
  }
}
