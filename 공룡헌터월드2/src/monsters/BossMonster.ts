import { Monster } from './Monster';
import { angDiff, pick, rand } from '../core/util';
import { sfx } from '../audio/AudioManager';
import type { GameScene } from '../scenes/GameScene';
import type { Species } from '../characters/DinosaurData';

type Pattern = 'melee' | 'charge' | 'slam' | 'roar' | 'rain' | 'tornado';
/** 보스별 사용 기술. 앞쪽일수록 자주 쓰는 고유 기술 */
const KIT: Record<string, Pattern[]> = {
  trex: ['rain', 'rain', 'roar', 'slam', 'charge'],
  trike: ['charge', 'charge', 'charge', 'slam', 'roar'],
  megatank: ['rain', 'tornado', 'charge', 'rain', 'roar'],
  spino: ['tornado', 'tornado', 'roar', 'slam', 'rain'],
};
export class BossMonster extends Monster {
  pat: Pattern | null = null; pt = 0; cool = 2; phase = 0; private cx = 0; private cz = 0; private left = 0; rage = false; private hitOnce = false;
  constructor(g: GameScene, sp: Species, lv: number) {
    super(g, sp, lv, sp.scale * 2.1);
    this.boss = true; this.temper = 'aggressive'; this.kbMul = 0.14; this.provoked = true;
    this.maxHp = this.hp = this.dispHp = Math.round(sp.hp * 4.6 * (1 + 0.16 * (lv - 1))); this.atk = sp.atk * 0.85 * (1 + 0.09 * (lv - 1)); this.def = sp.def * 0.7;
    this.state = 'chase';
  }
  private begin(p: Pattern) { this.pat = p; this.pt = 0; this.phase = 0; this.hitOnce = false; this.left = this.sp.id === 'trike' && p === 'charge' ? (this.rage ? 3 : 2) : 1; }
  private end() { this.pat = null; this.cool = rand(1.1, 2) * (this.rage ? 0.6 : 1); }
  protected think(dt: number) {
    const g = this.g, p = this.target(), d = this.distTo(p), up = p.hp > 0 && g.state === 'play';
    if (!this.rage && this.hp < this.maxHp * 0.5) { this.rage = true; this.say('🔥', 2); sfx('roar'); g.hud.banner('보스가 화났어요!', '더 빠르게 공격해요. 조심!'); this.start('roar', 1); g.fx.ring(this.pos.x, this.pos.z, 9, 0xff5a1f, 0.7); this.cool = 1.3; }
    if (this.rage && this.flash <= 0) { this.flashColor = 0xff2a00; this.flash = 0.22; }
    if (!up) { this.pat = null; return; }
    if (!this.pat) {
      this.cool -= dt;
      const near = d < this.radius + 3.6;
      if (this.action === 'roar') return;
      if (this.cool <= 0) return this.begin(near && Math.random() < 0.45 ? 'melee' : pick(KIT[this.sp.id] ?? ['charge', 'slam', 'roar']));
      if (!near) { this.anim.run = d > 9; this.walk(this.yawTo(p), this.sp.spd * (d > 9 ? 0.85 : 0.55), dt, 4); } else this.turn(this.yawTo(p), 3, dt);
      return;
    }
    this.pt += dt; const t = this.pt;
    const hit = (x: number, z: number, r: number, mul: number, kb: number) => { for (const q of g.targets()) if (q.hp > 0 && Math.hypot(q.pos.x - x, q.pos.z - z) < r + q.radius * 0.5) q.hurt(this.atk * mul, this.pos, kb); };
    switch (this.pat) {
      case 'melee':
        if (this.phase === 0) { this.phase = 1; this.start(this.weaponId ? 'slash' : 'bite', 1.2); this.say('💢', 0.6); }
        if (t < 0.45) this.turn(this.yawTo(p), 4, dt);
        if (this.phase === 1 && t > 0.62) { this.phase = 2; sfx('swingBig'); if (d < this.radius + 4.2 && Math.abs(angDiff(this.yaw, this.yawTo(p))) < 1.1) p.hurt(this.atk, this.pos, 13); }
        if (t > 1.2) this.end(); break;
      case 'charge':
        if (this.phase === 0) { this.phase = 1; this.yaw = this.yawTo(p); g.warnL(this.pos.x, this.pos.z, this.yaw, 18, this.radius * 2.2, 0.9); sfx('warn'); this.start('charge', 1.9); this.hitOnce = false; }
        if (t > 0.9 && t < 1.7) {
          this.pos.x += Math.sin(this.yaw) * 22 * dt; this.pos.z += Math.cos(this.yaw) * 22 * dt; this.moving = 1; g.fx.puff(this.pos.x, 0.4, this.pos.z, g.map.dust, 2, 0.7); g.fx.shake(0.12);
          if (!this.hitOnce && d < this.radius + p.radius + 0.4) { this.hitOnce = true; p.hurt(this.atk * 1.4, this.pos, 20); }
        }
        if (t > 1.95) { if (--this.left > 0) { this.pt = 0; this.phase = 0; } else this.end(); } break;
      case 'slam':
        if (this.phase === 0) { this.phase = 1; this.cx = p.pos.x; this.cz = p.pos.z; g.warnC(this.cx, this.cz, 5, 1.25); sfx('warn'); this.start('leap', 1.6); this.yaw = this.yawTo(p); }
        if (t > 0.35 && t < 1.25) { const u = (t - 0.35) / 0.9, k = dt / Math.max(0.05, 1.25 - t); this.pos.x += (this.cx - this.pos.x) * Math.min(1, k); this.pos.z += (this.cz - this.pos.z) * Math.min(1, k); this.pos.y = Math.sin(u * Math.PI) * 5; this.vy = 0; }
        if (this.phase === 1 && t >= 1.25) { this.phase = 2; this.pos.y = 0; this.quake(this.pos.x, this.pos.z, 5); hit(this.pos.x, this.pos.z, 5, 1.3, 17); }
        if (t > 1.8) this.end(); break;
      case 'roar':
        if (this.phase === 0) { this.phase = 1; g.warnC(this.pos.x, this.pos.z, 7.5, 1.1); sfx('warn'); this.start('roar', 2.2); this.cx = this.pos.x; this.cz = this.pos.z; }
        if (this.phase === 1 && t > 1.1) { this.phase = 2; sfx('roar'); g.fx.ring(this.cx, this.cz, 8, 0xffb03a, 0.6, 1); g.fx.ring(this.cx, this.cz, 8, 0xffffff, 0.7); g.fx.shake(0.5); hit(this.cx, this.cz, 7.5, 1.1, 18); }
        if (t > 2.2) this.end(); break;
      case 'rain':
        if (this.phase === 0) { this.phase = 1; this.start('roar', 1.5); sfx('roar'); const n = this.rage ? 9 : 6; for (let i = 0; i < n; i++) g.enemyMeteor(i ? p.pos.x + rand(-8, 8) : p.pos.x, i ? p.pos.z + rand(-8, 8) : p.pos.z, 2.4, 1.1 + i * 0.16, this.atk * 1.05); }
        if (t > 2) this.end(); break;
      case 'tornado':
        if (this.phase === 0) { this.phase = 1; this.start('whirl', 1.6); sfx('warn'); }
        if (this.phase === 1 && t > 0.8) { this.phase = 2; sfx('whirl'); const n = this.rage ? 5 : 3; for (let i = 0; i < n; i++) g.combat.shoot(this.pos.x, this.pos.z, this.yawTo(p) + (i - (n - 1) / 2) * 0.5, { mine: false, dmg: this.atk, speed: 6.5, r: 0.9, life: 3.6, home: 0.7, look: this.sp.unit ? 'shell' : 'tornado' }); }
        if (t > 1.8) this.end(); break;
    }
  }
  private quake(x: number, z: number, r: number) { const g = this.g; g.fx.ring(x, z, r, 0xffb03a, 0.5); g.fx.burst(x, 0.3, z, [g.map.dust, 0xffffff], 20, 'chip', 8, 0.35); g.fx.shake(0.55); sfx('quake'); }
}
