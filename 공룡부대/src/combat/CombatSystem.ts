import { CONFIG } from '../config/GameConfig';
import type { Run } from '../core/Run';
import type { Blocker } from '../enemies/EnemyManager';
import type { EnemyDino } from '../enemies/EnemyDino';
import type { Ally } from '../squad/Ally';

export interface DamageRoll { amount: number; crit: boolean }

/**
 * 전투 규칙을 한 곳에 모았다.
 *  - 동료: 적 탐지 → 대상 선택(가까운 적, 몰린 적은 피함) → 사거리 판정 → 공격 모션 → 피해
 *  - 플레이어: 물기(공격 키), 밟기(위에서 떨어지기)
 *  - 적: 앞을 막은 상대를 물기
 *  - 처치 보상: 골드, 가끔 보석
 */
export class CombatSystem {
  private biteWindup = -1;
  maxCombo = 0;

  constructor(private readonly run: Run) {}

  roll(base: number, mult: number, critChance = 0.12): DamageRoll {
    const crit = Math.random() < critChance;
    const amount = Math.max(1, Math.round(base * mult * (0.85 + Math.random() * 0.3) * (crit ? 1.7 : 1)));
    return { amount, crit };
  }

  private get allyMult(): number { return 1 + 0.15 * this.run.upgrades.squad; }
  private get biteMult(): number { return 1 + 0.2 * this.run.upgrades.bite; }

  /** 적 탐지 + 대상 선택 */
  assignTargets(allies: readonly Ally[], enemies: readonly EnemyDino[]): void {
    for (const e of enemies) e.attackers = 0;
    for (const a of allies) if (a.target?.alive) a.target.attackers++;
    const range = CONFIG.squad.detectRange;
    for (const a of allies) {
      if (a.target && (!a.target.alive || a.target.x < -7 || a.target.x > range + 2)) { a.target.attackers--; a.target = null; }
      if (a.target) continue;
      let best: EnemyDino | null = null, bestScore = Infinity;
      for (const e of enemies) {
        if (!e.alive || e.x > range || e.x < -6) continue;
        const score = Math.abs(e.x - a.x) + Math.abs(e.z - a.z) * 0.5 + e.attackers * 2.5;
        if (score < bestScore) { bestScore = score; best = e; }
      }
      if (best) { a.target = best; best.attackers++; }
    }
  }

  /** 사거리 안이면 공격 모션 → 잠시 뒤 피해 */
  updateAllyAttacks(dt: number): void {
    for (const a of this.run.squad.allies) {
      const t = a.target;
      if (a.windup >= 0) {
        a.windup -= dt;
        if (a.windup < 0 && t?.alive && Math.abs(t.x - a.x) <= a.stats.range + 0.6) {
          const r = this.roll(a.stats.damage, this.allyMult);
          a.hits++;
          this.hitEnemy(t, r, 1.2, a.y + 0.8);
        }
        continue;
      }
      if (!t?.alive || a.stun > 0 || a.attackCd > 0) continue;
      const dx = t.x - a.x;
      if (dx > -0.5 && dx <= a.stats.range && Math.abs(t.z - a.z) < 1.6) {
        a.attackCd = a.stats.cooldown;
        a.windup = 0.15;
        a.actor.trigger('Attack');
      }
    }
  }

  /** 공격 키: 플레이어 물기 */
  playerAttack(): void {
    const p = this.run.player;
    if (!p.startAttack()) return;
    this.biteWindup = 0.12;
    this.run.hooks.sfx('bite');
  }

  update(dt: number): void {
    const p = this.run.player;
    if (this.biteWindup >= 0) {
      this.biteWindup -= dt;
      if (this.biteWindup < 0) {
        let best: EnemyDino | null = null;
        for (const e of this.run.enemies.list) {
          const dx = e.x - p.x;
          if (e.alive && dx > -0.8 && dx < CONFIG.player.attackRange && Math.abs(e.z) < 1.8 && (!best || e.x < best.x)) best = e;
        }
        if (best) this.hitEnemy(best, this.roll(CONFIG.player.attackDamage, this.biteMult, 0.2), 3, 2.2);
      }
    }
    // 밟기: 떨어지면서 적 머리 위에 닿으면
    if (!p.grounded && p.vy < 0) {
      for (const e of this.run.enemies.list) {
        if (!e.alive || Math.abs(e.x - p.x) > 1.5 || Math.abs(e.z) > 1.2) continue;
        if (p.y > e.height * 0.45 && p.y < e.height + 0.4) {
          this.hitEnemy(e, this.roll(CONFIG.player.stompDamage, this.biteMult, 0), 2, e.height + 0.4, '쿵!');
          p.bounce(12);
          this.run.hooks.sfx('stomp');
          this.run.hooks.shake(0.25);
          break;
        }
      }
    }
  }

  hitEnemy(e: EnemyDino, r: DamageRoll, knock: number, textY: number, label?: string): void {
    const fx = this.run.fx;
    const died = e.damage(r.amount, knock);
    fx.text.spawn(label ? `${label} ${r.amount}` : String(r.amount), e.x, textY + 0.6, e.z, r.crit ? 'crit' : 'dmg');
    fx.particles.emit(e.x - 0.3, 1.2, e.z + 0.4, { color: r.crit ? ['#fff176', '#ff8a65'] : ['#ffffff', '#ffd54f'], count: r.crit ? 14 : 7, speed: 4, up: 2, life: 0.4, world: true });
    this.run.hooks.sfx('hit');
    if (r.crit) this.run.hooks.shake(0.12);
    if (died) this.reward(e);
  }

  private reward(e: EnemyDino): void {
    const E = CONFIG.enemy, s = this.run.stats, fx = this.run.fx;
    const gold = E.goldMin + Math.floor(Math.random() * (E.goldMax - E.goldMin + 1)) + Math.floor(s.progress * 6);
    s.gold += gold;
    s.kills++;
    fx.text.spawn(`+${gold} G`, e.x, e.height + 1.4, e.z, 'gold', 1.1);
    fx.particles.emit(e.x, 1.2, e.z, { color: ['#ffd23f', '#ffb300', '#fff59d'], count: 22, speed: 5, up: 5, life: 0.8, world: true });
    fx.particles.emit(e.x, 0.6, e.z, { color: ['#b39ddb', '#7e57c2'], count: 10, speed: 2.5, up: 1.5, life: 0.6, gravity: -2, world: true });
    if (Math.random() < E.gemChance) this.run.pickups.spawn('gem', e.x + 0.5, 1.3);
    this.run.hooks.sfx('kill');
  }

  /** 적이 앞을 막은 상대를 물었다 */
  enemyStrike(e: EnemyDino, b: Blocker): void {
    if (!e.alive) return;
    const fx = this.run.fx;
    if (b.isPlayer) {
      const p = this.run.player;
      if (p.y > 1.3 || Math.abs(e.x - p.x) > CONFIG.enemy.contact + 0.5) return;
      if (p.hurt(CONFIG.enemy.damage)) {
        fx.text.spawn(`-${CONFIG.enemy.damage}`, p.x, 3.2, 0, 'hurt');
        this.run.onPlayerHurt();
        e.knockV = 4; // 문 뒤 살짝 물러남
      }
    } else {
      const a = b.ref as Ally;
      a.hurt(1.2);
      fx.text.spawn('아야!', a.x, a.actor.height + 0.6, a.z, 'info', 0.6);
    }
  }
}
