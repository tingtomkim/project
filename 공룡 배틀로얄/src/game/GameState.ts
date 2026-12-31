import type { Species } from '../characters/DinosaurData';
import type { FoodKind } from '../items/FoodData';
import type { Brain } from '../ai/AIController';
import { statsOf, type Stats } from '../characters/DinosaurStats';
import type { ItemId } from '../items/PowerItems';
import type { Buffs } from '../skills/SkillSystem';
import { NO_UP, type Up } from './Regions';

export interface Dino {
  id: number; sp: Species; isPlayer: boolean; brain: Brain;
  x: number; z: number; y: number; vx: number; vz: number; vy: number; yaw: number;
  kx: number; kz: number;                 // 밀려나는 속도
  inX: number; inZ: number; run: boolean; // 조작 입력
  wantDash: boolean; wantGrab: boolean; moving: number; running: boolean;
  level: number; ate: number; kills: number; sta: number; tired: boolean; speedMul: number;
  alive: boolean; rank: number; diedAt: number; killer: Dino | null; killerLv: number; outside: boolean;
  hearts: number; safeT: number; eatAt: number; // 유아용 맵: 하트, 무적 시간, 다음에 먹을 수 있는 시각(AI)
  star: number; stage: number; power: number; up: Up; skill: string; st: Stats; buf: Buffs; instinct: boolean; big: number; noEat: boolean; // 별, 성장 단계, 개체 차이, 골드로 찍은 능력치, 고유 스킬, 능력치, 스킬 효과, 본능 사용 여부, 보스 크기
  tier: number; // 쓸 수 있는 기술: 0 걷기만 · 1 달리기 · 2 + 순간 가속 · 3 모두 (Balance.foeTier)
  wantSkill: boolean; skillCd: number; skillMax: number; dashMax: number; skills: number; wantItem: boolean; item: ItemId | null; itemUsed: number;
  dashT: number; dashCd: number; dashX: number; dashZ: number; grabCd: number;
  stunT: number; slipT: number; slow: number; trapCd: number;
  combo: number; comboT: number; streak: number; streakT: number;
}
/** fx,fz: 튀어나온 자리 / fly: 날아오는 시간 / fall: 하늘에서 떨어짐 / drop: 탈락한 공룡이 남긴 먹이 */
export interface Food { kind: FoodKind; x: number; z: number; fx: number; fz: number; fly: number; flyT: number; fall: boolean; drop: boolean; gone: boolean }
export type Cause = 'fight' | 'zone';
/** 규칙 → 화면으로 보내는 사건 */
export type Ev =
  | { t: 'eat'; d: Dino; f: Food; gain: number } | { t: 'bump'; a: Dino; b: Dino }
  | { t: 'kill'; a: Dino | null; b: Dino; cause: Cause } | { t: 'dash'; d: Dino } | { t: 'skill'; d: Dino; name: string } | { t: 'guard'; d: Dino; by: Dino } | { t: 'blink'; x: number; z: number } | { t: 'gust'; x: number; z: number; r: number } | { t: 'item'; d: Dino; id: ItemId; use: boolean } | { t: 'bossAim'; x: number; z: number; dir: number; len: number; dur: number } | { t: 'launch'; d: Dino; kind: 'pad' | 'shroom' } | { t: 'slip'; d: Dino }
  | { t: 'boom'; x: number; z: number; r: number } | { t: 'bolt'; x: number; z: number; r: number } | { t: 'boltWarn'; x: number; z: number; r: number; dur: number } | { t: 'log'; d: Dino } | { t: 'box'; x: number; z: number }
  | { t: 'event'; name: string } | { t: 'final' } | { t: 'shrink' } | { t: 'heart'; d: Dino } | { t: 'win'; d: Dino };

export const newDino = (id: number, sp: Species, isPlayer: boolean, brain: Brain, x: number, z: number, star = 1, power = 0): Dino => ({
  id, sp, isPlayer, brain, x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw: Math.atan2(-x, -z), kx: 0, kz: 0, inX: 0, inZ: 0, run: false, wantDash: false, wantGrab: false, moving: 0, running: false,
  level: 1, ate: 0, kills: 0, sta: 100, star, power, up: NO_UP, skill: sp.id, stage: 0, st: statsOf(sp, star, 0, power), buf: {}, instinct: false, big: 1, noEat: false, tier: 3, wantSkill: false, skillCd: 0, skillMax: 1, dashMax: 1, skills: 0, wantItem: false, item: null, itemUsed: 0, tired: false, speedMul: 1, alive: true, rank: 0, diedAt: 0, killer: null, killerLv: 0, outside: false, hearts: 1, safeT: 0, eatAt: 0,
  dashT: 0, dashCd: 0, dashX: 0, dashZ: 0, grabCd: 0, stunT: 0, slipT: 0, slow: 1, trapCd: 0, combo: 0, comboT: 0, streak: 0, streakT: 0,
});
