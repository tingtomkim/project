import { Monster } from './Monster';
import { updateAI } from './MonsterAI';
import { angDiff, rand } from '../core/util';
import { sfx } from '../audio/AudioManager';

/** 도시의 적. 군인·헬기는 멀리서 총을 쏘고, 탱크는 포탄(예고 원)을 쏜다. 장갑차는 돌진해서 들이받는다 */
export class UnitMonster extends Monster {
  private fireT = rand(1.5, 3); private orbit = Math.random() < 0.5 ? 1 : -1; private shots = 0; private shotT = 0;
  protected think(dt: number) {
    const k = this.sp.plan, p = this.target(), d = this.distTo(p), up = p.hp > 0 && this.g.state === 'play';
    if (k === 'car' || !up || d > 22 || this.state === 'flee') return updateAI(this, dt);
    if (this.state === 'idle' || this.state === 'wander') { this.state = 'alert'; this.st = 0.5; this.say('❗'); sfx('cry'); }
    if (this.state === 'alert') { this.turn(this.yawTo(p), 8, dt); if ((this.st -= dt) <= 0) this.state = 'chase'; return; }
    if (this.state === 'hit') { if ((this.st -= dt) <= 0) this.state = 'chase'; return; }
    this.state = 'chase'; this.fireT -= dt;
    // 거리 유지: 군인 6~10, 헬기는 주위를 빙글빙글, 탱크 8~13
    const [lo, hi] = k === 'soldier' ? [6, 10] : k === 'heli' ? [6, 9] : [8, 13];
    const yaw = this.yawTo(p);
    if (d > hi) { this.anim.run = d > hi + 4; this.walk(yaw, this.sp.spd * 0.8, dt); }
    else if (d < lo) this.walk(yaw + Math.PI, this.sp.spd * 0.55, dt, 3);
    else if (k === 'heli') this.walk(yaw + this.orbit * 1.35, this.sp.spd * 0.6, dt, 3);
    if (!this.moving || k !== 'heli') this.turn(yaw, 6, dt); else this.turn(yaw, 2, dt);
    if (this.shots > 0 && (this.shotT -= dt) <= 0) this.fire();
    if (this.fireT <= 0 && d < hi + 3 && Math.abs(angDiff(this.yaw, yaw)) < 0.5) {
      this.fireT = k === 'tank' ? rand(3.2, 4.5) : rand(2, 3.2); this.start('shoot', 0.6); this.say('🎯', 0.5); this.flash = 0.6; this.flashColor = 0xff5a1f;
      this.shots = k === 'heli' ? 3 : 1; this.shotT = 0.35;
    }
  }
  private fire() {
    const g = this.g, p = this.target(), k = this.sp.plan; this.shots--; this.shotT = 0.16;
    if (k === 'tank') { sfx('hitBig'); g.fx.puff(this.pos.x + Math.sin(this.yaw) * 2.4, 1.4, this.pos.z + Math.cos(this.yaw) * 2.4, 0x8a8a8a, 4, 0.6); g.enemyMeteor(p.pos.x + rand(-1, 1), p.pos.z + rand(-1, 1), 2, 1.3, this.atk * 1.1); return; }
    sfx('pop'); g.combat.shoot(this.pos.x + Math.sin(this.yaw) * 0.9, this.pos.z + Math.cos(this.yaw) * 0.9, this.yawTo(p) + rand(-0.08, 0.08), { mine: false, dmg: this.atk * 0.7, speed: 13, r: 0.4, life: 1.5, look: 'bullet', y: k === 'heli' ? 2.2 : 1.3 });
  }
}
