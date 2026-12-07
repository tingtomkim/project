/** 난이도별 승률 확인: npm run balance */
import { act, createGame, currentPlayer } from '../shared/engine.ts';
import type { Difficulty, Mode } from '../shared/types.ts';
const N = 4000;
for (const mode of ['toilet', 'shark'] as Mode[]) for (const difficulty of ['easy', 'normal', 'hard', 'extreme'] as Difficulty[]) {
  const row: string[] = [];
  for (const n of [1, 3]) {
    let win = 0, me = 0, rounds = 0;
    for (let i = 0; i < N; i++) {
      const s = createGame({ mode, difficulty, mapType: 'random', seed: i * 7919 + n, seats: Array.from({ length: n }, (_, k) => ({ id: 'p' + k, name: 'P' + k, charId: 'trex', stage: 0, bot: false })) });
      for (let k = 0; !s.over && k < 2000; k++) { const p = currentPlayer(s); act(s, p.id, Math.random, p.lucky > 0 && (s.shark ? p.pos - s.shark.pos < 4.5 : p.urge > 45)); }
      if (s.winner) win++; if (s.winner === 'p0') me++; rounds += s.round;
    }
    row.push(`${n}명: 누군가 도착 ${(win / N * 100).toFixed(0)}% / 1번 승 ${(me / N * 100).toFixed(0)}% / 평균 ${(rounds / N).toFixed(1)}라운드`);
  }
  console.log(mode.padEnd(7), difficulty.padEnd(8), row.join('   |   '));
}
