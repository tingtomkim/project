import { MAX_LEVEL, stageOf, xpNeed } from '../../data/config';
import type { CharSave } from '../save/SaveManager';

/** 경험치와 레벨. 저장 객체를 직접 갱신하므로 값이 항상 일치한다. */
export class Progress {
  constructor(public s: CharSave) {}
  get level() { return this.s.level; }
  get xp() { return this.s.xp; }
  get need() { return xpNeed(this.s.level); }
  get stage() { return stageOf(this.s.level); }
  get max() { return this.s.level >= MAX_LEVEL; }
  /** 오른 레벨 목록을 돌려준다. 진화 레벨에 닿으면 거기서 멈추고 남은 경험치는 보관한다. */
  add(n: number): number[] {
    const ups: number[] = [];
    if (this.max) return ups;
    this.s.xp += n;
    while (!this.max && this.s.xp >= this.need) {
      this.s.xp -= this.need; this.s.level++; ups.push(this.s.level);
      if (this.s.level % 10 === 0 && stageOf(this.s.level) !== stageOf(this.s.level - 1)) break;
    }
    if (this.max) this.s.xp = 0;
    return ups;
  }
}
