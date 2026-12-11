import { Dinosaur } from './Dinosaur.js';
import { updateHazards, clearHazards } from './DinosaurCombat.js';
import { save, persist } from '../core/SaveManager.js';

/** 공룡 생성·갱신·재등장 (화면 밖 멀리 있는 공룡은 AI 를 쉬게 해서 성능 절약) */
export class DinosaurManager {
  constructor(game) { this.game = game; this.list = []; this.hazards = []; this.respawns = []; this.boss = null; }
  build(data) {
    for (const [sp, grade, x, x0, x1] of data.dinos) this.spawn(sp, grade, x, [x0, x1]);
    this.bossData = data.boss;
  }
  spawn(sp, grade, x, range, boss = false) {
    const d = new Dinosaur(this.game, sp, grade, x, range, boss); this.list.push(d);
    if (!save.unlocked.includes(sp)) { save.unlocked.push(sp); persist(); }
    return d;
  }
  spawnBoss() {
    if (this.boss) return this.boss;
    const b = this.bossData; this.boss = this.spawn(b.species, b.grade, b.x, b.range, true); this.boss.face = -1;
    return this.boss;
  }
  scheduleRespawn(d) { if (!d.boss) this.respawns.push({ t: 15, sp: d.sp.id, grade: d.gradeIdx, x: d.home.x, range: d.home.range }); }
  update(dt) {
    const g = this.game, cx = g.player.x;
    for (const d of this.list) {
      if (!d.alive) continue;
      // 멀리 있는 공룡은 가끔만 갱신 (모델도 숨긴다)
      const far = Math.abs(d.x - cx) > 45 && d.state !== 'mounted';
      d.model.root.visible = !far;
      if (far) { d.hearts.visible(false); continue; }
      d.update(dt);
    }
    // 공룡끼리 겹치지 않게 살짝 밀어낸다
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const a = this.list[i], b = this.list[j]; if (!a.alive || !b.alive || a.state === 'death' || b.state === 'death') continue;
      const dx = b.x - a.x, min = (a.hw + b.hw) * 0.7;
      if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 1.5) { const push = (min - Math.abs(dx)) * 0.5 * (dx < 0 ? -1 : 1); if (a.state !== 'mounted') a.x -= push * 0.5; if (b.state !== 'mounted') b.x += push * 0.5; }
    }
    this.list = this.list.filter((d) => d.alive);
    for (const r of this.respawns) { r.t -= dt; if (r.t <= 0 && Math.abs(r.x - cx) > 25) this.spawn(r.sp, r.grade, r.x, r.range); }
    this.respawns = this.respawns.filter((r) => r.t > 0 || Math.abs(r.x - cx) <= 25);
    updateHazards(g, dt);
  }
  /** 근접 공격 판정 상자에 들어온 공룡들 */
  inBox(x0, x1, y0, y1) { return this.list.filter((d) => d.canBeHit && d.x + d.hw > x0 && d.x - d.hw < x1 && d.y + d.hh > y0 && d.y < y1); }
  clear() { clearHazards(this.game); for (const d of this.list) d.remove(); this.list = []; this.boss = null; this.respawns = []; }
}
