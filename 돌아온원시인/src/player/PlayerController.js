import { damp, clamp } from '../core/util.js';
import { sfx } from '../audio/SoundManager.js';

/**
 * 이동: 걷기·달리기(Shift)·점프·이중 점프·구르기(L)·덩굴 타기(↑)·발판 아래로 내려가기(S+Space)
 * 코요테 타임(발판 끝에서 살짝 늦게 눌러도 점프)과 점프 입력 버퍼, 길게 누르면 더 높이 뜀.
 */
const WALK = 4.6, RUN = 7.6, GRAV = 32, JUMP = 12.4, JUMP2 = 10.6, MAXFALL = -22;
/** 공룡을 탔을 때도 원시인과 똑같이 뛴다 (2단 점프는 없음) */
export const JUMP_PHYS = { GRAV, JUMP, MAXFALL };
export class PlayerController {
  constructor(p) { this.p = p; this.coyote = 0; this.buffer = 0; this.jumps = 0; this.runHold = 0; this.stepT = 0; }
  update(dt) {
    const p = this.p, g = p.game, inp = g.input, w = g.world;
    const ax = p.hurtT > 0 || g.cutscene ? 0 : inp.axis;
    // 모바일은 방향을 0.5초 이상 누르고 있으면 저절로 달린다
    this.runHold = ax ? this.runHold + dt : 0;
    const running = inp.held('run') || (g.touch && this.runHold > 0.5);
    const boost = p.speedT > 0 ? 1.3 : 1, jumpK = p.jumpT > 0 ? 1.3 : 1;
    p.running = running && ax !== 0;

    // ── 덩굴 타기
    const vine = w.vineAt(p.x, p.y + 0.6);
    if (!p.climbing && vine && (inp.held('up')) && p.hurtT <= 0) { p.climbing = vine; p.vx = 0; p.vy = 0; this.jumps = 0; }
    if (p.climbing) {
      const v = p.climbing, up = (inp.held('up') ? 1 : 0) - (inp.held('down') ? 1 : 0);
      p.x = damp(p.x, v.x, 14, dt); p.vy = up * 3.6; p.vx = 0; p.y += p.vy * dt; p.climbSpeed = Math.abs(up);
      if (p.y >= v.y1) { p.y = v.y1; }
      if (p.y <= v.y0) { p.y = v.y0; p.climbing = null; }
      if (inp.pressed('jump')) { p.climbing = null; p.vy = JUMP * 0.85; p.vx = (ax || p.face) * 5; if (ax) p.face = ax; sfx('jump'); this.jumps = 1; }
      else if (ax && p.y >= v.y1 - 0.05) { p.climbing = null; p.vy = 5; p.vx = ax * 3; p.face = ax; } // 꼭대기에서 옆으로 내리기
      return;
    }
    // ── 구르기 (짧은 무적)
    if (inp.pressed('dodge') && p.dodgeT <= 0 && p.dodgeCool <= 0 && p.hurtT <= 0 && !g.cutscene) {
      p.dodgeT = 0.42; p.dodgeCool = 0.7; p.vx = (ax || p.face) * 9.5; if (ax) p.face = ax; sfx('dodge'); g.fx.dust(p.x, p.y, 0.3, 4);
    }
    if (p.dodgeT > 0) { p.dodgeT -= dt; p.vx = damp(p.vx, 0, 2, dt); }
    else if (p.hurtT <= 0) {
      const target = g.cutscene ? (p.autoWalk ?? 0) : ax * (running ? RUN : WALK) * boost;
      p.vx = damp(p.vx, target, p.onGround ? (ax ? 14 : 18) : 7, dt);
      if (ax && p.attackT <= 0) p.face = ax;
    } else p.vx = damp(p.vx, 0, 3, dt);
    p.dodgeCool -= dt;

    // ── 점프
    this.coyote = p.onGround ? 0.1 : this.coyote - dt;
    this.buffer = inp.pressed('jump') && !g.cutscene ? 0.13 : this.buffer - dt;
    if (p.onGround) this.jumps = 0;
    if (this.buffer > 0 && p.hurtT <= 0) {
      if (inp.held('down') && p.onGround && p.ground?.oneWay) { p.dropT = 0.25; p.onGround = false; this.buffer = 0; } // 발판 아래로
      else if (this.coyote > 0) { p.vy = JUMP * jumkMul(jumpK); this.coyote = 0; this.buffer = 0; this.jumps = 1; p.jumpKind = 'jump'; p.jumpAt = 0; sfx('jump'); g.fx.dust(p.x, p.y, 0.3, 4); }
      else if (this.jumps < 2) { p.vy = JUMP2 * jumkMul(jumpK); this.buffer = 0; this.jumps = 2; p.jumpKind = 'jump2'; p.jumpAt = 0; sfx('jump2'); g.fx.sparkle(p.x, p.y + 0.3, 0, 0xffffff, 6, 0.4); }
    }
    // 버튼을 일찍 떼면 낮게 뜀
    if (!inp.held('jump') && p.vy > 4 && p.jumpKind === 'jump') p.vy = damp(p.vy, 4, 18, dt);
    p.vy = Math.max(MAXFALL, p.vy - GRAV * dt);

    const wasAir = !p.onGround, vy0 = p.vy;
    w.move(p, dt);
    if (p.onGround && wasAir) { p.landT = 0.18; if (vy0 < -8) { sfx('land'); g.fx.dust(p.x, p.y, 0.3, vy0 < -14 ? 8 : 4); } }
    if (p.onGround && p.ground && !p.ground.move && !w.inWater(p.x, p.y)) p.safe = { x: p.x, y: p.y };
    // 발소리
    if (p.onGround && Math.abs(p.vx) > 1) { this.stepT -= dt * Math.abs(p.vx); if (this.stepT <= 0) { this.stepT = 2.2; sfx('step'); if (p.running) g.fx.dust(p.x, p.y, 0.3, 1); } }
    p.climbSpeed = 0;
    void clamp;
  }
}
const jumkMul = (k) => k;
