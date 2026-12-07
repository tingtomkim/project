import type { Game } from '../core/Game';
import { CFG } from '../../data/config';

/** 특수 능력 8종. 캐릭터 데이터의 ability 설정(kind/power/range/color)으로 동작이 정해진다. */
export class AbilityManager {
  cd = 0;
  private run: { kind: string; t: number; tick: number; dur: number } | null = null;
  private drops: { x: number; z: number; t: number }[] = [];
  constructor(private g: Game) {}
  get ratio() { return Math.max(0, this.cd / this.g.player.def.ability.cd); }
  /** 레벨이 오를수록 강해진다 (Lv.50 에서 약 +60%) */
  private get pow() { return this.g.player.def.ability.power * (1 + this.g.prog.level * .012); }
  private get rng() { return this.g.player.def.ability.range * this.g.player.H * (1 + this.g.prog.level * .004) + 1.5; }

  use() {
    const g = this.g, p = g.player, a = p.def.ability;
    if (this.cd > 0 || g.mode !== 'play') return;
    this.cd = a.cd; p.roar = 1.3; g.text.add(p.x, p.y + p.H * 1.4, p.z, `${a.icon} ${a.name}!`, 'skill');
    const F = g.fx;
    switch (a.kind) {
      case 'nova': g.audio.play('roar', Math.min(1, p.H / 12)); F.ring(p.x, p.z, this.rng, a.color, .7); F.ring(p.x, p.z, this.rng * .7, 0xffffff, .5); F.sparks(p.x, p.H * .5, p.z, 40, .4 + p.H * .12, a.color, this.rng * 1.5, .6, 4); F.addShake(.6); this.area(p.x, p.z, this.rng, this.pow); break;
      case 'charge': g.audio.play('roar', .4); p.dash = { t: .75, power: this.pow, speed: (18 + p.H * 2.6) * a.range }; F.ring(p.x, p.z, p.H * 1.4, a.color); break;
      case 'slam': g.audio.play('jump'); p.vy = Math.sqrt(2 * g.map.gravity * (1 + p.H * .1) * (2.5 + p.H * 1.1)); p.onGround = false; p.y += .1; p.slam = { power: this.pow, range: this.rng, phase: 0 }; break;
      case 'spin': g.audio.play('whoosh'); this.run = { kind: 'spin', t: 0, tick: 0, dur: 1.6 }; break;
      case 'breath': g.audio.play('breath'); this.run = { kind: 'breath', t: 0, tick: 0, dur: 1.7 }; break;
      case 'frenzy': g.audio.play('howl'); F.ring(p.x, p.z, p.H * 2.5, a.color, .8); p.speedMul = a.range; p.dmgMul = this.pow; this.run = { kind: 'frenzy', t: 0, tick: 0, dur: 7 }; break;
      case 'chain': {
        const ts: { x: number; z: number; h: number }[] = [];
        for (const e of g.enemies.inCircle(p.x, p.z, this.rng)) ts.push({ x: e.x, z: e.z, h: 1 });
        for (const o of g.world.inCircle(p.x, p.z, this.rng).filter(o => !o.d.decor && o.d.minLevel <= g.prog.level + CFG.abilityLevelBonus).sort((x, y) => y.d.xp - x.d.xp).slice(0, 9)) ts.push({ x: o.x, z: o.z, h: 1 });
        for (const t of ts.slice(0, 10)) { F.bolt(t.x, t.z, 14 + p.H * 3, a.color); F.ring(t.x, t.z, p.H * .8 + 1, a.color); this.area(t.x, t.z, 1 + p.H * .5, this.pow); }
        if (!ts.length) { F.bolt(p.x, p.z, 14 + p.H * 3, a.color); this.area(p.x, p.z, p.H * 1.5, this.pow); }
        g.audio.play('thunder'); F.addShake(.5); break;
      }
      case 'meteor': g.audio.play('roar', .5); for (let i = 0; i < 10; i++) { const q = Math.random() * 6.28, d = Math.sqrt(Math.random()) * this.rng; this.drops.push({ x: p.x + Math.cos(q) * d, z: p.z + Math.sin(q) * d, t: .3 + i * .13 }); } break;
    }
  }
  slamLand(s: { power: number; range: number }) {
    const g = this.g, p = g.player, c = p.def.ability.color;
    g.fx.ring(p.x, p.z, s.range, c, .6); g.fx.ring(p.x, p.z, s.range * .6, 0xffffff, .4); g.fx.puff(p.x, .2, p.z, 14, p.H * .45); g.fx.chunks(p.x, .5, p.z, [0x8a7a60, 0xa8946f], 14, .15 + p.H * .06, 6 + p.H); g.fx.addShake(.9); g.audio.play('collapse', .7); g.vibrate(100);
    this.area(p.x, p.z, s.range, s.power);
  }
  /** 범위 피해: 물체와 적 모두 */
  private area(x: number, z: number, r: number, power: number, filter?: (x: number, z: number) => boolean) {
    const g = this.g, dmg = g.player.attack * power;
    for (const o of g.world.inCircle(x, z, r)) { if (filter && !filter(o.x, o.z)) continue; if (g.mode !== 'play') return; o.cd = 0; g.world.hit(o, dmg, o.x - g.player.x, o.z - g.player.z, CFG.abilityLevelBonus); }
    for (const e of g.enemies.inCircle(x, z, r)) if (!filter || filter(e.x, e.z)) g.enemies.damage(e, dmg);
  }
  update(dt: number) {
    const g = this.g, p = g.player, a = p.def.ability; this.cd -= dt;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.t -= dt; const h = Math.max(0, d.t) * 40; if (d.t < .6) g.fx.sparks(d.x, h, d.z, 2, .5 + p.H * .14, a.color, 1, 1, 0);
      if (d.t <= 0) { g.fx.ring(d.x, d.z, 1 + p.H * .9, a.color); g.fx.sparks(d.x, .5, d.z, 14, .5 + p.H * .12, 0xffb03c, 5 + p.H); g.fx.addShake(.3); g.audio.play('smash', .6); this.area(d.x, d.z, 1 + p.H * .75, this.pow); this.drops.splice(i, 1); }
    }
    const r = this.run; if (!r) return;
    r.t += dt; r.tick -= dt;
    if (r.kind === 'spin') { p.spin = r.t * 17; if (r.tick <= 0) { r.tick = .16; g.fx.ring(p.x, p.z, this.rng, a.color, .3, .3 + p.H * .25); g.fx.puff(p.x, .1, p.z, 2, p.H * .2); this.area(p.x, p.z, this.rng, this.pow); } }
    if (r.kind === 'breath') {
      p.breath = true; p.roar = .5; const dx = Math.sin(p.heading), dz = Math.cos(p.heading), len = this.rng;
      g.fx.cone(p.x + dx * p.H * .6, p.y + p.H * .68, p.z + dz * p.H * .6, dx, dz, len, a.color, .3 + p.H * .12);
      if (r.tick <= 0) { r.tick = .18; g.fx.addShake(.15); this.area(p.x + dx * len * .55, p.z + dz * len * .55, len * .6, this.pow, (x, z) => { const ox = x - p.x, oz = z - p.z, q = Math.hypot(ox, oz); return (ox * dx + oz * dz) / (q || 1) > .72 || q < p.H * .8; }); }
    }
    if (r.kind === 'frenzy') g.fx.sparks(p.x, p.H * .4, p.z, 1, .25 + p.H * .07, a.color, p.H * .8, 1, 0);
    if (r.t >= r.dur) { p.breath = false; p.spin = 0; p.speedMul = p.dmgMul = 1; this.run = null; }
  }
  reset() { this.run = null; this.drops = []; this.cd = 0; }
}
