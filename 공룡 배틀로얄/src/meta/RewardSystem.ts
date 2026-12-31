import { SPECIES } from '../characters/DinosaurData';
import { bossOf } from '../boss/BossData';
import { META } from './MetaConfig';
import { addCard, draw } from './CardSystem';
import { bossReady, topRegion, trackOf, winBoss, winMap } from './MapProgress';
import { REGIONS } from '../game/Regions';
import { track, type MatchSum } from './MissionSystem';
import type { Profile } from './Profile';

export interface Gift { cards?: number; wild?: number; gold?: number; list?: string[] }
/** 보상 지급. cards 는 뽑은 공룡 목록으로 돌려준다 */
export function give(p: Profile, g: Gift, rnd = Math.random): Gift {
  const list: string[] = []; let wild = g.wild ?? 0;
  for (let i = 0; i < (g.cards ?? 0); i++) { const id = draw(p, rnd); if (id) { addCard(p, id); list.push(id); } else wild++; }
  p.wild += wild; p.gold += g.gold ?? 0; return { cards: list.length, wild, gold: g.gold ?? 0, list };
}
export const TINTS: Record<string, { name: string; color: number }> = {
  none: { name: '기본 색', color: 0xffffff }, lava: { name: '용암 빛', color: 0xff9a78 }, ice: { name: '얼음 빛', color: 0x9fdcff }, toxic: { name: '독안개 빛', color: 0xc6ff8a }, gold: { name: '황금 빛', color: 0xffd65a }, star: { name: '별밤 빛', color: 0xb9a8ff },
  dawn: { name: '새벽 빛', color: 0xffc9e2 }, forest: { name: '숲속 빛', color: 0xa8e8b0 },
};
const TITLES: [string, (p: Profile) => boolean][] = [
  ['첫 우승', p => p.wins >= 1], ['공룡 친구 5', p => Object.keys(p.owned).length >= 5], ['공룡 박사', p => Object.keys(p.owned).length >= 25], ['전설의 수집가', p => Object.keys(p.owned).length >= SPECIES.length],
  ['초원의 주인', p => p.maps.main.lv >= 10], ['세계 여행자', p => p.maps.main.lv >= 50], ['보스 사냥꾼', p => p.maps.main.boss >= 1], ['별 다섯 스승', p => Object.values(p.owned).some(o => o.star >= 5)], ['개근 탐험가', p => p.attend.count >= 28], ['백전노장', p => p.games >= 100],
];
/** 조건을 채운 칭호와 꾸미기 색을 준다 */
export function grant(p: Profile) {
  const out: string[] = []; for (const [n, f] of TITLES) if (!p.titles.includes(n) && f(p)) { p.titles.push(n); out.push(n); }
  const tint = (id: string, ok: boolean) => { if (ok && !p.tints.includes(id)) p.tints.push(id); }; tint('dawn', p.attend.count >= 7); tint('forest', Object.keys(p.owned).length >= 10); return out;
}
export interface MatchReward { gift: Gift; event: number; mapUp: boolean; opened: boolean; themeGift: Gift | null; bossGift: Gift | null; bossOpen: boolean; tint: string; titles: string[]; level: number; region: number } // region: 새로 열린 지역 (없으면 0)
/** 한 판이 끝났을 때의 모든 보상을 한 번에 처리한다 */
export function finishMatch(p: Profile, m: MatchSum, kidsBoss = false, now = new Date(), rnd = Math.random): MatchReward {
  const t = trackOf(p, m.mode === 'boss' && kidsBoss ? 'kids' : m.mode), day = now.getDay(), weekend = m.win && (day === 0 || day === 6) ? META.weekend : 0;
  p.games++; p.bestLv = Math.max(p.bestLv, m.level); if (m.mode === 'basic' || m.mode === 'special') p.bestRank = Math.min(p.bestRank, m.rank); if (m.win) p.wins++;
  const o = p.owned[m.dino]; if (o) { o.games++; if (m.win) o.wins++; o.best = Math.max(o.best, m.level); o.xp += 10 + m.kills * 2 + (m.win ? 20 : 0); }
  const out: MatchReward = { gift: {}, event: weekend, mapUp: false, opened: false, themeGift: null, bossGift: null, bossOpen: false, tint: '', titles: [], level: 0, region: 0 };
  const kids = t === p.maps.kids, was = topRegion(p.maps.main), at = Math.min(was, m.region ?? was), mul = kids ? 1 : REGIONS[at].gold; // 아래 지역에서 이기면 맵 레벨은 그대로
  if (m.mode === 'boss') { if (m.win && bossReady(t)) { const b = bossOf(t.boss); winBoss(t); if (!p.tints.includes(b.tint)) { p.tints.push(b.tint); out.tint = b.tint; } out.bossGift = give(p, META.boss, rnd); } }
  else if (m.win && (kids || at === was)) { const r = winMap(t); out.mapUp = r.up; out.opened = r.opened; if (r.opened) out.themeGift = give(p, { cards: META.theme }, rnd); out.bossOpen = bossReady(t); }
  out.gift = give(p, { cards: m.win ? META.win.cards + weekend : 0, gold: Math.round((META.play.gold + m.kills * META.play.perKill + (m.win ? META.win.gold : 0)) * mul) }, rnd);
  const top = topRegion(p.maps.main); if (top > was) out.region = p.region = top;
  track(p, m); out.titles = grant(p); out.level = t.lv; return out;
}
/** 숙련도 등급 */
export const mastery = (xp: number) => { const L = [0, 60, 200, 500, 1000, 2000]; let i = 0; while (i < L.length - 1 && xp >= L[i + 1]) i++; return { rank: i, name: ['새싹', '친구', '단짝', '달인', '명인', '전설'][i], next: L[i + 1] ?? null }; };
