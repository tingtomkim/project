import { CFG } from '../game/GameConfig';
import { TAU } from '../core/util';
import type { BattleScene } from '../scenes/BattleScene';

export class MiniMap {
  private s = 0; private k = 1;
  constructor(private cv: HTMLCanvasElement, private g: BattleScene) { }
  resize() { this.s = 0; }
  private get ground() { return '#' + this.g.look.ground[1].toString(16).padStart(6, '0'); }
  draw() {
    const cv = this.cv, w = this.g.world, p = w.player, me = this.g.focus, css = cv.clientWidth; if (!css) return;
    if (css !== this.s) { this.s = css; this.k = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = css * this.k; }
    const c = cv.getContext('2d')!, S = css, h = S / 2, q = (h - 3) / (CFG.mapR + 2), X = (x: number) => h + x * q, circle = (x: number, z: number, r: number) => { c.beginPath(); c.arc(X(x), X(z), Math.max(0, r * q), 0, TAU); };
    c.setTransform(this.k, 0, 0, this.k, 0, 0); c.clearRect(0, 0, S, S);
    c.save(); circle(0, 0, CFG.mapR + 2); c.clip();
    c.fillStyle = '#a8423c'; c.fillRect(0, 0, S, S); // 위험지역
    circle(0, 0, w.zone.r); c.fillStyle = this.ground; c.fill();
    c.fillStyle = '#' + this.g.look.water.toString(16).padStart(6, '0'); for (const a of w.map.waters) { circle(a.x, a.z, a.r); c.fill(); }
    c.lineWidth = 2.5; c.strokeStyle = '#35e0ff'; circle(0, 0, w.zone.r); c.stroke();
    if (w.zone.nextR < w.zone.r - 0.5) { c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.setLineDash([4, 4]); circle(0, 0, w.zone.nextR); c.stroke(); c.setLineDash([]); }
    for (const f of w.food.list) if (f.kind.diet === 'gold') { c.fillStyle = '#ffd23a'; circle(f.x, f.z, 1.6); c.fill(); }
    for (const i of w.items.list) { c.fillStyle = '#ffffff'; circle(i.x, i.z, 1.5); c.fill(); }
    for (const d of w.alive) { // 주변 공룡만 (마지막 5마리는 모두)
      if (d === p || (!w.final && Math.hypot(d.x - me.x, d.z - me.z) > 38 && !w.sees(p, d)) || (p.alive && w.skills.hidden(d, p))) continue;
      c.fillStyle = !p.alive || d.level === p.level ? '#fff' : d.level > p.level ? '#ff2f45' : '#b6ff5a'; c.strokeStyle = '#10262b'; c.lineWidth = 1; c.beginPath(); c.arc(X(d.x), X(d.z), 3.4, 0, TAU); c.fill(); c.stroke();
    }
    c.restore();
    const d = p.alive ? p : me; c.save(); c.translate(X(d.x), X(d.z)); c.rotate(Math.PI - d.yaw); c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fillStyle = '#ffe14a'; c.strokeStyle = '#10262b'; c.lineWidth = 2; c.stroke(); c.fill(); c.restore();
    c.lineWidth = 3; c.strokeStyle = '#10262b'; circle(0, 0, CFG.mapR + 2); c.stroke();
  }
}
