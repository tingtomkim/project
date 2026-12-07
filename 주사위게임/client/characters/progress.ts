/** 성장·미션·설정 저장 (이 기기에만) */
import { BALANCE } from '../../shared/balance.ts';
import type { Difficulty, Mode } from '../../shared/types.ts';
import { CHARACTERS, charById } from './characters';

export const STAGE_NAMES = ['아기', '형', '어른', '왕', '신'];
interface Stats { plays: number; wins: number; toiletWins: number; sharkWins: number; horse: number; urgentWin: number; extreme: number; friend: number }
interface Save { name: string; char: string; xp: Record<string, number>; skin: Record<string, number>; stats: Stats; done: string[]; music: boolean; sfx: boolean; server: string }
const KEY = 'poop-dash-save';
const fresh: Save = { name: '', char: 'trex', xp: {}, skin: {}, stats: { plays: 0, wins: 0, toiletWins: 0, sharkWins: 0, horse: 0, urgentWin: 0, extreme: 0, friend: 0 }, done: [], music: true, sfx: true, server: '' };
export const save: Save = (() => {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { ...fresh, ...s, stats: { ...fresh.stats, ...s.stats } }; } catch { return structuredClone(fresh); }
})();
save.char = charById(save.char).id;
if (!save.name) { try { save.name = String(JSON.parse(localStorage.getItem('dino-portal-user') ?? '{}').name ?? '').slice(0, 10); } catch { /* 놀이터 로그인 없음 */ } }
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장이 막힌 브라우저 */ } }

export const xpOf = (id: string) => save.xp[id] ?? 0;
export const unlocked = (id: string) => BALANCE.growth.stageXp.filter(x => xpOf(id) >= x).length - 1;
/** 지금 입고 있는 스킨 단계 */
export const skinOf = (id: string) => Math.min(unlocked(id), save.skin[id] ?? 4);

export const MISSIONS: { id: string; text: string; xp: number; key: keyof Stats; n: number }[] = [
  { id: 'first', text: '처음으로 이기기', xp: 20, key: 'wins', n: 1 },
  { id: 'toilet3', text: '화장실에 3번 도착하기', xp: 40, key: 'toiletWins', n: 3 },
  { id: 'shark3', text: '상어에게서 3번 탈출하기', xp: 40, key: 'sharkWins', n: 3 },
  { id: 'horse', text: '말·돌고래 5번 타기', xp: 30, key: 'horse', n: 5 },
  { id: 'urgent', text: '급함 80 이상에서 이기기', xp: 50, key: 'urgentWin', n: 1 },
  { id: 'friend', text: '친구와 온라인으로 놀기', xp: 30, key: 'friend', n: 1 },
  { id: 'extreme', text: '극한 난이도에서 이기기', xp: 100, key: 'extreme', n: 1 },
  { id: 'plays', text: '20판 놀기', xp: 60, key: 'plays', n: 20 },
];
export interface Reward { xp: number; missions: string[]; unlocked: number | null }
export function reward(o: { char: string; mode: Mode; difficulty: Difficulty; win: boolean; urge: number; rides: number; online: boolean }): Reward {
  const g = BALANCE.growth, s = save.stats, before = unlocked(o.char);
  s.plays++; s.horse += o.rides; if (o.online) s.friend++;
  if (o.win) { s.wins++; if (o.mode === 'toilet') { s.toiletWins++; if (o.urge >= 80) s.urgentWin++; } else s.sharkWins++; if (o.difficulty === 'extreme') s.extreme++; }
  let xp = Math.round((g.play + (o.win ? g.win : 0)) * g.diffMul[o.difficulty]);
  const missions: string[] = [];
  for (const m of MISSIONS) if (!save.done.includes(m.id) && s[m.key] >= m.n) { save.done.push(m.id); xp += m.xp; missions.push(m.text); }
  save.xp[o.char] = xpOf(o.char) + xp;
  const after = unlocked(o.char); if (after > before) save.skin[o.char] = after;
  persist();
  return { xp, missions, unlocked: after > before ? after : null };
}
export const totalSkins = () => CHARACTERS.reduce((n, c) => n + unlocked(c.id) + 1, 0);
