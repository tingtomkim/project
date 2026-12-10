import type { SpeciesId } from '../characters/SpeciesData';

export type Phase = 'boot' | 'menu' | 'playing' | 'paused' | 'result';

/** 한 판(run) 동안의 기록. HUD 와 결과 화면이 이것을 읽는다. */
export interface RunStats {
  hp: number;
  maxHp: number;
  gold: number;
  gems: number;
  squad: number;
  rescued: SpeciesId[];
  kills: number;
  distance: number;
  progress: number; // 0~1
  time: number;
  speed: number;
  cleared: boolean;
  over: boolean;
}

export function createRunStats(maxHp: number): RunStats {
  return { hp: maxHp, maxHp, gold: 0, gems: 0, squad: 0, rescued: [], kills: 0, distance: 0, progress: 0, time: 0, speed: 0, cleared: false, over: false };
}

/** 게임 상태를 한 곳에서 관리. phase 가 바뀌면 구독자에게 알린다. */
export class GameState {
  private _phase: Phase = 'boot';
  run: RunStats = createRunStats(100);
  private listeners = new Set<(phase: Phase, prev: Phase) => void>();

  get phase(): Phase { return this._phase; }

  setPhase(next: Phase): void {
    if (next === this._phase) return;
    const prev = this._phase;
    this._phase = next;
    for (const l of this.listeners) l(next, prev);
  }

  onPhase(l: (phase: Phase, prev: Phase) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  score(): number {
    const r = this.run;
    return Math.round(r.distance + r.gold * 2 + r.rescued.length * 100 + r.kills * 25 + (r.cleared ? 500 : 0));
  }
}
