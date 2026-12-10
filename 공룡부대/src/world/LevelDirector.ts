import { ALLY_SPECIES, type SpeciesId } from '../characters/SpeciesData';
import { CONFIG } from '../config/GameConfig';
import { OBSTACLE_KINDS, type ObstacleKind } from './Obstacles';

export type SpawnEvent = { at: number } & (
  | { kind: 'obstacle'; obstacle: ObstacleKind }
  | { kind: 'coin'; y: number }
  | { kind: 'gem'; y: number }
  | { kind: 'baby'; species: SpeciesId }
  | { kind: 'wave'; count: number; hp: number }
  | { kind: 'finish' }
);

/**
 * 정글 월드 한 판의 배치표를 거리(m) 기준으로 만든다.
 * 아기 공룡 10마리, 적 무리, 장애물(뒤로 갈수록 촘촘), 코인 아치·줄, 보석.
 */
export function buildLevel(length: number, rand: () => number = Math.random): SpawnEvent[] {
  const ev: SpawnEvent[] = [];
  const shuffled = [...ALLY_SPECIES].sort(() => rand() - 0.5);
  const babyAt = Array.from({ length: 10 }, (_, i) => 100 + i * ((length - 260) / 9));
  babyAt.forEach((at, i) => ev.push({ at, kind: 'baby', species: shuffled[i % shuffled.length] }));

  const waves: number[] = [];
  for (let at = 215; at < length - 120; at += 150 + rand() * 60) {
    const p = at / length;
    const count = Math.min(5, 1 + Math.floor(p * 3.6 + rand() * 0.8));
    waves.push(at);
    ev.push({ at, kind: 'wave', count, hp: CONFIG.enemy.baseHp + CONFIG.enemy.hpGrowth * p });
  }

  const blocked = (d: number) => babyAt.some(b => Math.abs(b - d) < 14) || waves.some(w => d > w - 16 && d < w + 34);
  let gems = 0;
  for (let d = 55; d < length - 40;) {
    const p = d / length;
    if (blocked(d)) { d += 6; continue; }
    const kind = OBSTACLE_KINDS[Math.floor(rand() * OBSTACLE_KINDS.length)];
    ev.push({ at: d, kind: 'obstacle', obstacle: kind });
    if (rand() < 0.55) {
      // 점프 궤적을 따라 코인 아치
      for (let i = -2; i <= 2; i++) ev.push({ at: d + i * 1.3, kind: 'coin', y: 1.4 + 1.7 * (1 - (i / 2.6) ** 2) });
      if (gems < 6 && rand() < 0.12) { ev.push({ at: d, kind: 'gem', y: 4.1 }); gems++; }
    }
    const gap = 30 - 11 * p + rand() * 12;
    if (gap > 24 && rand() < 0.6) for (let i = 0; i < 5; i++) ev.push({ at: d + gap * 0.5 - 3 + i * 1.5, kind: 'coin', y: 0.9 });
    d += gap;
  }
  ev.push({ at: length, kind: 'finish' });
  return ev.sort((a, b) => a.at - b.at);
}

/** 플레이어가 그 지점에 가까워지면(spawnAhead) 하나씩 꺼내 준다 */
export class LevelDirector {
  private i = 0;
  constructor(readonly events: readonly SpawnEvent[]) {}

  update(distance: number, ahead: number, spawn: (e: SpawnEvent, offset: number) => void): void {
    while (this.i < this.events.length && this.events[this.i].at - distance <= ahead) {
      const e = this.events[this.i++];
      spawn(e, e.at - distance);
    }
  }

  get remaining(): number { return this.events.length - this.i; }
}
