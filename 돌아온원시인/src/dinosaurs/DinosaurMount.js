import { damp, sign, clamp } from '../core/util.js';
import { save, persist } from '../core/SaveManager.js';
import { sfx } from '../audio/SoundManager.js';
import { JUMP_PHYS } from '../player/PlayerController.js';

/**
 * 공룡 탑승.
 *  - 플레이어 모델을 공룡의 안장 지점(SaddlePoint)에 붙인다 → 공룡이 움직이면 같이 움직인다
 *  - 이동 입력은 공룡에게 전달 (공룡마다 속도·점프력이 다르다)
 *  - J: 공룡 고유 기술 (트리케라톱스: 돌진 → 바위·상자를 부수고 공룡을 날린다)
 *  - E: 내리기 (공룡 옆으로 폴짝 내려온다). 내린 공룡은 길들여져 그 자리에서 기다린다
 */
export class DinosaurMount {
  constructor(game) { this.game = game; }
  /** E 로 탈 수 있는 공룡 */
  candidate(p) {
    let best = null, bd = 1e9;
    for (const d of this.game.dinos.list) {
      if (!d.alive || !d.sp.rideable || !(d.state === 'rideable' || d.state === 'stunned' || d.state === 'waiting')) continue;
      const dist = Math.abs(d.x - p.x); if (dist < d.hw + 1.4 && Math.abs(d.y - p.y) < 2.5 && dist < bd) { best = d; bd = dist; }
    }
    return best;
  }
  mount(d) {
    const g = this.game, p = g.player;
    p.riding = d; d.rider = p; d.friendly = true; d.rideT = 0; d.cool = 0; d.abilityT = 0; d.set('mounted'); d.hp = d.maxHp; d.hearts.set(d.hp, d.maxHp); d.stunT = 0; d.vx = 0;
    d.face = p.face; d.yaw = d.face > 0 ? Math.PI / 2 : -Math.PI / 2;
    const r = p.model.root, s = d.st.scale;
    d.model.saddle.add(r); r.position.set(0, -0.42 / s, 0.05); r.rotation.set(0, 0, 0); r.scale.setScalar(1 / s);
    d.model.saddleMesh.visible = true; p.vx = p.vy = 0;
    sfx('mount'); g.fx.sparkle(d.x, d.y + d.hh, 0.4, 0xfff2a8, 14, d.hw);
    if (!save.tamed.includes(d.sp.id)) { save.tamed.push(d.sp.id); g.hud?.banner(`🦕 ${d.sp.name} 길들이기 성공!`, `J: ${d.sp.ability.name} · E: 내리기`); }
    else g.hud?.toast(`${d.sp.name} 탑승! J: ${d.sp.ability.name}`);
    if (!save.unlocked.includes(d.sp.id)) save.unlocked.push(d.sp.id);
    persist(); g.hud?.refresh();
  }
  /** 내리기: 공룡 옆에 자연스럽게 */
  dismount(thrown = false) {
    const g = this.game, p = g.player, d = p.riding; if (!d) return;
    const r = p.model.root; d.model.saddle.remove(r); g.scene.add(r); r.scale.setScalar(1); r.rotation.set(0, 0, 0);
    d.model.saddleMesh.visible = false; d.rider = null; p.riding = null;
    const side = thrown ? -d.face : -d.face;
    p.x = d.x + side * (d.hw + 0.5); p.y = d.y + d.hh * 0.6; p.vx = side * (thrown ? 7 : 3); p.vy = thrown ? 7 : 6; p.onGround = false;
    if (g.world.solidAt(p.x, p.y + 0.5)) { p.x = d.x; p.y = d.y + d.hh; }
    if (thrown) { d.friendly = false; d.stun(); d.stunT = 4; }
    else { d.set('waiting'); sfx('dismount'); }
    g.hud?.refresh();
  }
  /** 탄 공룡 조종 (Dinosaur.update 에서 호출) */
  updateRidden(d, dt) {
    const g = this.game, p = g.player, inp = g.input, st = d.st;
    d.rideT = (d.rideT ?? 0) + dt;
    const ax = g.cutscene ? 0 : inp.axis, run = inp.held('run') ? 1.3 : 1;
    if (d.abilityT > 0) {
      d.abilityT -= dt;
      if (d.sp.ability.id === 'charge') {
        d.vx = d.face * st.speed * 2.9;
        if (Math.random() < 0.7) g.fx.dust(d.x - d.face * d.hw, d.y, 0.3, 1);
        // 앞의 바위·상자·공룡을 들이받는다
        g.items.hitBreakables(d.x + d.face * (d.hw + 0.2), d.y + 1.0, 0.6, 3, d.face, 'charge');
        this.ram(d, 1.5 * st.grade.abilityPower);
      } else if (!d.hitDone && d.abilityT < 0.3) { d.hitDone = true; this.ram(d, 1.5 * st.grade.abilityPower, d.hw + 1.4); }
    } else {
      if (ax) d.face = sign(ax);
      d.vx = damp(d.vx, ax * st.speed * 1.45 * run * (p.speedT > 0 ? 1.3 : 1), d.onGround ? 8 : 3, dt);
    }
    d.attackP = d.abilityT > 0 ? 1 - d.abilityT / 0.6 : 0;
    d.cool -= dt;
    if (!g.cutscene) {
      // 점프: 원시인과 같은 높이 · 코요테 타임 · 입력 버퍼 · 길게 누르면 높이. 공중에서 또 뛰는 2단 점프는 없다
      d.coyote = d.onGround ? 0.1 : (d.coyote ?? 0) - dt;
      d.jumpBuf = inp.pressed('jump') ? 0.13 : (d.jumpBuf ?? 0) - dt;
      if (d.jumpBuf > 0 && d.coyote > 0) { d.vy = JUMP_PHYS.JUMP * (p.jumpT > 0 ? 1.3 : 1); d.coyote = 0; d.jumpBuf = 0; d.jumping = true; sfx('jump'); g.fx.dust(d.x, d.y, 0.3, 5); }
      if (d.jumping && !inp.held('jump') && d.vy > 4) d.vy = damp(d.vy, 4, 18, dt);
      if (d.vy <= 0) d.jumping = false;
      if (inp.pressed('attack') && d.cool <= 0) this.ability(d);
      if (inp.pressed('throw')) p.combat.throw();
      if (inp.pressed('interact') && d.rideT > 0.25) { this.dismount(); return; }
    }
    d.vy = Math.max(JUMP_PHYS.MAXFALL, d.vy - JUMP_PHYS.GRAV * dt);
    const wasAir = !d.onGround;
    g.world.move(d, dt, { step: 0.6 * st.scale });
    if (wasAir && d.onGround) { sfx('stepBig'); g.fx.dust(d.x, d.y, 0.3, 6); }
    if (d.onGround && Math.abs(d.vx) > 1 && Math.random() < dt * 6) sfx('stepBig');
    // 강·낭떠러지: 마지막으로 안전했던 땅으로 헤엄쳐 돌아온다 (하트 1 감소)
    if (d.onGround && d.ground && !d.ground.move) p.safe = { x: d.x, y: d.y };
    if (d.y < -4 || (g.world.inWater(d.x, d.y) && d.sp.ability.id !== 'swim')) {
      g.fx.splash(d.x, -1.1, 0, 16); sfx('splash');
      d.x = p.safe.x; d.y = p.safe.y + 0.5; d.vx = 0; d.vy = 0; this.hurtMount(1, d.x - d.face);
    }
    // 플레이어 위치 = 공룡 위 (아이템 줍기·카메라용)
    p.x = d.x; p.y = d.y + d.hh * 0.45; p.face = d.face;
  }
  ability(d) {
    const g = this.game, a = d.sp.ability.id;
    d.cool = 0.9; d.abilityT = 0.6; d.hitDone = false; d.rammed = new Set();
    p_anim(g);
    if (a === 'charge') { sfx('charge'); g.cam.shake(0.15, 0.3); } else sfx('roar');
  }
  /** 돌진·물기에 앞의 야생 공룡이 맞는다 */
  ram(d, dmg, reach = d.hw + 0.4) {
    for (const o of this.game.dinos.list) {
      if (o === d || !o.canBeHit || d.rammed?.has(o)) continue;
      if (Math.abs(o.x - (d.x + d.face * reach * 0.5)) < o.hw + reach * 0.6 && Math.abs(o.y - d.y) < 2) {
        d.rammed?.add(o); o.damage(dmg, d.face, { effect: 'knockback' });
      }
    }
  }
  /** 탄 공룡이 맞으면 공룡의 하트가 줄고, 0 이 되면 플레이어가 떨어진다 */
  hurtMount(dmg, fromX) {
    const g = this.game, d = g.player.riding; if (!d) return;
    d.hp = Math.max(0, d.hp - dmg); d.hearts.set(d.hp, d.maxHp); d.hearts.pop(); d.flashT = 0.2;
    d.vx = sign(d.x - fromX) * 5; d.vy = 3; sfx('dinoHit'); g.cam.shake(0.25, 0.2);
    g.hitfx.text(d.x, d.y + d.hh + 1.5, 0, `-${dmg}♥`, 'dmg');
    if (d.hp <= 0) { this.dismount(true); g.hud?.toast('공룡에서 떨어졌어요!'); }
    g.hud?.refresh();
  }
}
function p_anim(g) { const p = g.player; p.combat.rideSwing = 0.5; }
export { clamp };
